// Repository checks shared by the git hooks (pre-commit, commit-msg) and CI.
// Each check returns a list of problem strings; an empty list means pass.
import { dependencyChanges } from './dependencies.mjs';
import { matchesAny } from './glob.mjs';
import { SKIP_MARKERS, countTests, findSecretValues, isSecretFile, isTestFile, testsWithoutAssertions } from './patterns.mjs';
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

// Added lines of one file in a diff; null when git could not produce the diff.
export function addedLines(diffArgs, path) {
  const diff = git(['diff', '-U0', ...diffArgs, '--', path], { allowFail: true });
  if (diff === null) return null;
  return diff.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++')).map((line) => line.slice(1)).join('\n');
}

// An approval counts only if its decision file is part of this change (changedPaths) and
// names this task (TASK-NNN) plus, when given, the file it approves.
function approvedDecision(head, prefix, status, { changedPaths, task, needle }) {
  return [...changedPaths].some((path) => {
    if (!path.startsWith(`docs/decisions/${prefix}`)) return false;
    const text = head.read(path) ?? '';
    return new RegExp(`Status:\\s*${status}`, 'i').test(text) && (!task || text.includes(`TASK-${task}`)) && (!needle || text.includes(needle));
  });
}

// `applied` = the snapshot whose migrations count as applied (main); `task` = TASK number.
export function contentChecks(files, head, diffArgs, applied, task = null) {
  const problems = [];
  const changedPaths = new Set(files.map((file) => file.path));
  for (const { status, path } of files) {
    if (status === 'D') {
      if (isMigration(path) && applied.read(path) !== null) problems.push(`${path}: applied migrations MUST NOT be deleted`);
      continue;
    }
    if (isSecretFile(path)) problems.push(`${path}: secret files MUST NOT be committed`);
    if (path === 'downloads' || path.startsWith('downloads/')) problems.push(`${path}: downloaded files MUST NOT be committed`);
    if (!matchesAny(path, SCAN_EXEMPT)) {
      const added = addedLines(diffArgs, path);
      if (added === null) problems.push(`${path}: could not read the diff to scan for secrets`);
      // In Markdown the loose "password = '…'" heuristic is skipped (examples in reviews/docs).
      const secrets = findSecretValues(added ?? '').filter((item) => !(item.id === 'hardcoded-secret' && path.endsWith('.md')));
      if (secrets.length) problems.push(`${path}: possible secret (${secrets.map((item) => item.label).join(', ')})`);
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
      if (status === 'A' && DROP_STATEMENT.test(text) && !approvedDecision(head, 'CR-', 'approved', { changedPaths, task, needle: path.split('/').pop() })) {
        problems.push(`${path}: DROP TABLE/COLUMN needs an approved change request in this change (docs/decisions/CR-NNN, "Status: approved", naming the file and TASK-${task ?? 'NNN'})`);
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

export function testCountCheck(head, base, { changedPaths = new Set(), task = null } = {}) {
  const before = testTotals(base);
  const after = testTotals(head);
  if (after.tests >= before.tests && after.assertions >= before.assertions) return [];
  if (approvedDecision(head, 'TD-', 'accepted', { changedPaths, task })) return [];
  return [`test count ${before.tests}→${after.tests}, assertions ${before.assertions}→${after.assertions} dropped without an accepted test dispute in this change (docs/decisions/TD-NNN, "Status: accepted", naming TASK-${task ?? 'NNN'})`];
}

// Rows of docs/decisions/DEPENDENCIES.md: | Dependency | Version | Purpose | Status | … |
function approvals(text) {
  return (text ?? '').split('\n').filter((row) => row.startsWith('|')).map((row) => row.split('|').slice(1, -1).map((cell) => cell.trim()));
}

const ALLOWED_HOSTS = { lock: /^https:\/\/registry\.npmjs\.org\//, wrapper: /^https:\/\/repo(1)?\.maven\.(apache\.)?org\//};

function lockfileProblems(path, text) {
  try {
    const packages = JSON.parse(text ?? '{}').packages ?? {};
    const bad = Object.entries(packages).filter(([name, entry]) => name && entry.resolved && (!ALLOWED_HOSTS.lock.test(entry.resolved) || !entry.integrity));
    return bad.slice(0, 5).map(([name, entry]) => `${path}: ${name} resolves to ${entry.resolved}${entry.integrity ? '' : ' without integrity'} (only registry.npmjs.org with integrity)`);
  } catch {
    return [`${path}: unreadable lockfile`];
  }
}

export function dependencyCheck(files, head, base) {
  const problems = [];
  const deps = loadOwnership().groups?.dependencies ?? [];
  const rows = approvals(head.read('docs/decisions/DEPENDENCIES.md'));
  // Exact match on name and version cells; "(managed)" needs a row saying "(managed)".
  const approved = (name, version) => rows.some((cells) => cells[0] === name && cells[1] === version && /^approved$/i.test(cells[3] ?? ''));
  const changed = new Set(files.map((file) => file.path));
  for (const { status, path } of files) {
    if (status === 'D') continue;
    if (/maven-wrapper\.properties$/.test(path)) {
      const url = (head.read(path) ?? '').match(/^distributionUrl=(.+)$/m)?.[1]?.replace(/\\:/g, ':') ?? '';
      if (!ALLOWED_HOSTS.wrapper.test(url)) problems.push(`${path}: distributionUrl must point to Maven Central (got "${url}")`);
      if (!changed.has('docs/decisions/DEPENDENCIES.md')) problems.push(`${path}: Maven wrapper change needs an approval row in docs/decisions/DEPENDENCIES.md`);
      continue;
    }
    if (/package-lock\.json$/.test(path)) {
      problems.push(...lockfileProblems(path, head.read(path)));
      if (!changed.has(path.replace('package-lock.json', 'package.json')) && !changed.has('docs/decisions/DEPENDENCIES.md')) {
        problems.push(`${path}: lockfile changed without an approved package.json change`);
      }
      continue;
    }
    if (!matchesAny(path, deps)) continue;
    for (const change of dependencyChanges(path, base.read(path) ?? '', head.read(path) ?? '')) {
      if (!approved(change.name, change.to)) problems.push(`${path}: ${change.name} ${change.from || '(new)'} → ${change.to} is not approved in docs/decisions/DEPENDENCIES.md (exact name and version)`);
    }
  }
  return problems;
}

// Adds "Role: lead" when no Role trailer exists, before git's scissors line and trailing
// comment lines (so "git commit -v" cleanup does not drop it).
export function addRoleTrailer(message) {
  if (roleTrailer(message)) return message;
  const lines = message.split('\n');
  const scissors = lines.findIndex((line) => /^# -+ >8 -+$/.test(line));
  let end = scissors >= 0 ? scissors : lines.length;
  while (end > 0 && (lines[end - 1].startsWith('#') || lines[end - 1].trim() === '')) end--;
  const body = lines.slice(0, end).join('\n').trimEnd();
  const tail = lines.slice(end).join('\n');
  return `${body}\n\nRole: lead\n${tail ? `${tail.replace(/^\n+/, '\n')}` : ''}`;
}

// A ✓ in the status record needs its evidence in the repository (SEC-005).
export function stageEvidence(task, snap) {
  if (!task) return [];
  const files = snap.list();
  const n = task.number;
  const problems = [];
  const has = (regex) => files.some((path) => regex.test(path));
  if (task.stages['2'] === '✓' && !has(new RegExp(`^(reviews/(bugs|quality|security)|council/(advocate|critic))-${n}\\.md$`))) {
    problems.push(`stage 2 marked ✓ but no reviews/*-${n}.md or council/*-${n}.md exists`);
  }
  if (task.stages['3'] === '✓' && !has(new RegExp(`^council/verdict-${n}\\.md$`))) problems.push(`stage 3 marked ✓ but council/verdict-${n}.md is missing`);
  if (task.stages['6'] === '✓' && !/^Decision:\s*go\b/m.test(snap.read(`reviews/release-${n}.md`) ?? '')) {
    problems.push(`stage 6 marked ✓ but reviews/release-${n}.md does not say "Decision: go"`);
  }
  if (task.stages['7'] === '✓' && !(snap.read('docs/CHANGELOG.md') ?? '').includes(`TASK-${n}`)) problems.push(`stage 7 marked ✓ but docs/CHANGELOG.md has no TASK-${n} entry`);
  return problems;
}
