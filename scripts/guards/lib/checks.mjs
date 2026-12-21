// Repository checks shared by the git hooks (pre-commit, commit-msg) and CI.
// Each check returns a list of problem strings; an empty list means pass.
import { dependencyChanges } from './dependencies.mjs';
import { matchesAny } from './glob.mjs';
import { SKIP_MARKERS, countTests, findSecrets, isSecretFile, isTestFile, testsWithoutAssertions } from './patterns.mjs';
import { git, isProtected, loadOwnership, roleAccess } from './repo.mjs';
import { DROP_STATEMENT, isMigration } from '../rules/migrations.mjs';

const SCAN_EXEMPT = ['scripts/guards/tests/**'];

// A "snapshot" reads file text at one point: the index (":"), a commit, or nothing.
export function snapshot(ref) {
  return {
    ref,
    read: (path) => git(['show', ref === ':' ? `:${path}` : `${ref}:${path}`], { allowFail: true }),
    list: () => (ref === ':' ? git(['ls-files']) : git(['ls-tree', '-r', '--name-only', ref])).split('\n').filter(Boolean),
  };
}

export function changedFiles(diffArgs) {
  const out = git(['diff', '--name-status', '--no-renames', ...diffArgs]);
  return out.split('\n').filter(Boolean).map((line) => {
    const [status, path] = line.split('\t');
    return { status: status[0], path };
  });
}

export function addedLines(diffArgs, path) {
  const diff = git(['diff', '-U0', ...diffArgs, '--', path], { allowFail: true }) ?? '';
  return diff.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++')).map((line) => line.slice(1)).join('\n');
}

function approvedDecision(head, prefix, needle, status) {
  return head.list().some((path) => {
    if (!path.startsWith(`docs/decisions/${prefix}`)) return false;
    const text = head.read(path) ?? '';
    return new RegExp(`Status:\\s*${status}`, 'i').test(text) && (!needle || text.includes(needle));
  });
}

// `applied` = the snapshot whose migrations count as applied (main).
export function contentChecks(files, head, diffArgs, applied) {
  const problems = [];
  for (const { status, path } of files) {
    if (status === 'D') {
      if (isMigration(path) && applied.read(path) !== null) problems.push(`${path}: applied migrations MUST NOT be deleted`);
      continue;
    }
    if (isSecretFile(path)) problems.push(`${path}: secret files MUST NOT be committed`);
    if (path === 'downloads' || path.startsWith('downloads/')) problems.push(`${path}: downloaded files MUST NOT be committed`);
    if (!matchesAny(path, SCAN_EXEMPT)) {
      const secrets = findSecrets(addedLines(diffArgs, path));
      if (secrets.length) problems.push(`${path}: possible secret (${secrets.join(', ')})`);
    }
    const text = head.read(path) ?? '';
    if (isTestFile(path) && !matchesAny(path, SCAN_EXEMPT)) {
      const marker = text.match(SKIP_MARKERS);
      if (marker) problems.push(`${path}: skipped/focused test "${marker[0]}"`);
      const empty = testsWithoutAssertions(text);
      if (empty.length) problems.push(`${path}: tests without assertions at line(s) ${empty.join(', ')}`);
    }
    if (isMigration(path)) {
      if (status !== 'A' && applied.read(path) !== null) problems.push(`${path}: applied migrations are frozen; add a new migration`);
      if (status === 'A' && DROP_STATEMENT.test(text) && !approvedDecision(head, 'CR-', path.split('/').pop(), 'approved')) {
        problems.push(`${path}: DROP TABLE/COLUMN needs an approved change request (docs/decisions/CR-NNN, "Status: approved", naming the file)`);
      }
    }
  }
  return problems;
}

export function roleTrailer(message) {
  const roles = [...message.matchAll(/^Role:\s*([a-z-]+)\s*$/gim)].map((match) => match[1].toLowerCase());
  return roles.length === 1 ? roles[0] : roles.length ? 'multiple' : null;
}

// One writer per folder: every file in a commit must belong to the commit's Role.
export function ownershipChecks(files, role, module) {
  if (role === 'multiple') return ['commit has more than one "Role:" trailer; one commit = one writer'];
  if (!role) return ['commit message needs a "Role: <role>" trailer (e.g. Role: lead)'];
  if (!loadOwnership().roles?.[role]) return [`unknown role "${role}" in Role: trailer`];
  const problems = [];
  for (const { status, path } of files) {
    if (isProtected(path) && role !== 'lead') {
      problems.push(`${path}: protected file; only the Lead changes it (with user approval)`);
      continue;
    }
    const access = roleAccess(role, path, module);
    if (access === 'write' || (access === 'create' && status === 'A')) continue;
    problems.push(`${path}: not writable by role ${role}${module ? ` (module ${module})` : ''}`);
  }
  return problems;
}

function testTotals(snap) {
  const total = { tests: 0, assertions: 0 };
  for (const path of snap.list().filter((file) => isTestFile(file) && !matchesAny(file, SCAN_EXEMPT))) {
    const counts = countTests(snap.read(path) ?? '');
    total.tests += counts.tests;
    total.assertions += counts.assertions;
  }
  return total;
}

export function testCountCheck(head, base) {
  const before = testTotals(base);
  const after = testTotals(head);
  if (after.tests >= before.tests && after.assertions >= before.assertions) return [];
  if (approvedDecision(head, 'TD-', null, 'accepted')) return [];
  return [`test count ${before.tests}→${after.tests}, assertions ${before.assertions}→${after.assertions} dropped without an accepted test dispute (docs/decisions/TD-NNN, "Status: accepted")`];
}

export function dependencyCheck(files, head, base) {
  const problems = [];
  const deps = loadOwnership().groups?.dependencies ?? [];
  const approvals = head.read('docs/decisions/DEPENDENCIES.md') ?? '';
  const approvedRow = (name, version) => approvals.split('\n').some((row) => row.includes(`| ${name} |`) && /\|\s*approved\s*\|/i.test(row) && (version === '(managed)' || row.includes(version)));
  const changed = new Set(files.map((file) => file.path));
  for (const { status, path } of files) {
    if (status === 'D' || !matchesAny(path, deps) || path.endsWith('.properties')) continue;
    for (const change of dependencyChanges(path, base.read(path) ?? '', head.read(path) ?? '')) {
      if (!approvedRow(change.name, change.to)) problems.push(`${path}: ${change.name} ${change.from || '(new)'} → ${change.to} is not approved in docs/decisions/DEPENDENCIES.md`);
    }
  }
  for (const { path } of files) {
    if (/package-lock\.json$/.test(path) && !changed.has(path.replace('package-lock.json', 'package.json')) && !changed.has('docs/decisions/DEPENDENCIES.md')) {
      problems.push(`${path}: lockfile changed without an approved package.json change`);
    }
  }
  return problems;
}
