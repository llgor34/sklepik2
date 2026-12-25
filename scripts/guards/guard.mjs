// Guard entry point (called by guard.sh). Three guards: secrets, destructive, git-push. Modes:
//   claude-pre          Claude Code PreToolUse hook (JSON on stdin)
//   pre-commit          secrets in staged files
//   pre-push            git's ref list on stdin: no pushes to main, no force, no deletes
//   ci --base --head    secrets in the changes of a pull request
// Fail closed: any error blocks the action (exit 2).
import { readFileSync, writeSync } from 'node:fs';
import { evaluate } from './lib/engine.mjs';
import { findSecretValues, isSecretFile } from './lib/patterns.mjs';
import { git, isMain } from './lib/repo.mjs';

const EMPTY = /^0+$/;
const TEST_FIXTURES = 'scripts/guards/tests/'; // invented secrets that the guard tests need

function fail(title, problems) {
  if (!problems.length) return 0;
  writeSync(2, `✗ ${title}:\n${problems.map((problem) => `  - ${problem}`).join('\n')}\n`);
  return 2;
}

async function claudePre() {
  const { decision, reasons } = await evaluate(JSON.parse(readFileSync(0, 'utf8')));
  if (decision === 'allow') return 0;
  writeSync(1, `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reasons.join('\n') } })}\n`);
  return 0;
}

// Secret files and secret-looking added lines in a diff.
function secretProblems(diffArgs) {
  const problems = [];
  const files = git(['diff', '--name-only', '-z', '--no-renames', '--diff-filter=d', ...diffArgs]).split('\0').filter(Boolean);
  for (const path of files.filter((file) => !file.startsWith(TEST_FIXTURES))) {
    if (isSecretFile(path)) problems.push(`${path}: secret files MUST NOT be committed`);
    const diff = git(['diff', '-U0', '--no-renames', '--no-ext-diff', ...diffArgs, '--', `:(literal)${path}`]);
    const added = diff.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++ ')).map((line) => line.slice(1)).join('\n');
    // In Markdown the loose "password = '…'" heuristic is skipped (examples in docs).
    const found = findSecretValues(added).filter((item) => !(item.id === 'hardcoded-secret' && path.endsWith('.md')));
    if (found.length) problems.push(`${path}: possible secret (${found.map((item) => item.id).join(', ')})`);
  }
  return problems;
}

function prePush() {
  const problems = [];
  for (const line of readFileSync(0, 'utf8').split('\n').filter(Boolean)) {
    const [, localSha, remoteRef, remoteSha] = line.split(' ');
    if (isMain(remoteRef)) problems.push('pushing to main is not allowed; open a pull request');
    if (EMPTY.test(localSha)) problems.push(`deleting ${remoteRef} is not allowed`);
    else if (!EMPTY.test(remoteSha) && git(['merge-base', '--is-ancestor', remoteSha, localSha], { allowFail: true }) === null) {
      problems.push(`${remoteRef}: force push is not allowed (if the remote has newer commits, git pull first)`);
    }
  }
  return fail('pre-push', problems);
}

function ci(args) {
  const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  const head = option('--head', 'HEAD');
  return fail('secrets', secretProblems([git(['merge-base', option('--base', 'origin/main'), head]), head]));
}

async function main() {
  const [mode, ...args] = process.argv.slice(2);
  switch (mode) {
    case 'claude-pre': return claudePre();
    case 'pre-commit': return fail('pre-commit', secretProblems(['--cached']));
    case 'pre-push': return prePush();
    case 'ci': return ci(args);
    default: return fail('guard', [`unknown mode "${mode}"`]);
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    writeSync(2, `Guard error (fail closed, action blocked): ${error?.stack ?? error}\n`);
    process.exitCode = 2;
  });
