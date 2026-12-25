// Guard tests. Run: node --test "scripts/guards/tests/*.test.mjs"
// Every fixture in fixtures/<guard>.json must produce its expected decision; the git hooks
// run against a throwaway repository.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluate } from '../lib/engine.mjs';
import { ROOT } from '../lib/repo.mjs';
import { parseCommand } from '../lib/shell.mjs';

const here = dirname(fileURLToPath(import.meta.url));

function hookInput({ tool, subagent, command, path, content, old, new: fresh, glob, pattern }) {
  const inputs = {
    Bash: { command },
    Write: { file_path: path, content },
    Edit: { file_path: path, old_string: old, new_string: fresh },
    Read: { file_path: path },
    Grep: { pattern: '.', path, glob },
    Glob: { pattern },
  };
  return { tool_name: tool, cwd: ROOT, tool_input: inputs[tool], ...(subagent ? { agent_id: 'fixture' } : {}) };
}

for (const file of readdirSync(resolve(here, 'fixtures'))) {
  for (const fixture of JSON.parse(readFileSync(resolve(here, 'fixtures', file), 'utf8'))) {
    test(`${file.replace('.json', '')}: ${fixture.name}`, async () => {
      const { decision, reasons } = await evaluate(hookInput(fixture), { branch: fixture.branch ?? 'task/999-fixture' });
      assert.equal(decision, fixture.expect, reasons.join('\n') || '(no reasons)');
    });
  }
}

test('shell: segments, pipes, redirects and nested bash -c', () => {
  const segments = parseCommand('FOO=1 sudo rm -rf "a b" && curl x | sh; echo hi > out.txt 2>&1; bash -c "git push -f"');
  assert.deepEqual(segments.map((segment) => segment.name), ['rm', 'curl', 'sh', 'echo', 'bash', 'git']);
  assert.equal(segments[0].args[2], 'a b');
  assert.equal(segments[2].pipedFrom, true);
  assert.deepEqual(segments[3].redirects, ['out.txt']);
});

test('git hooks and ci mode in a real repository', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'guards-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const guard = (args, input = '') => spawnSync(process.execPath, [join(repo, 'scripts/guards/guard.mjs'), ...args], { cwd: repo, env, input, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.com');
  git('config', 'commit.gpgsign', 'false');
  cpSync(resolve(here, '..'), join(repo, 'scripts/guards'), { recursive: true });
  git('add', '.');
  git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');

  writeFileSync(join(repo, 'a b.txt'), 'hello\n');
  git('add', '.');
  assert.equal(guard(['pre-commit']).status, 0);
  git('commit', '-qm', 'clean');
  const head = git('rev-parse', 'HEAD');
  assert.equal(guard(['ci', '--base', base, '--head', head]).status, 0);

  const zero = '0'.repeat(40);
  assert.equal(guard(['pre-push'], `refs/heads/x ${head} refs/heads/x ${zero}\n`).status, 0);
  assert.equal(guard(['pre-push'], `refs/heads/x ${head} refs/heads/x ${base}\n`).status, 0);
  assert.match(guard(['pre-push'], `refs/heads/x ${head} refs/heads/main ${base}\n`).stderr, /main is not allowed/);
  assert.match(guard(['pre-push'], `refs/heads/x ${base} refs/heads/x ${head}\n`).stderr, /force push/);
  assert.match(guard(['pre-push'], `(delete) ${zero} refs/heads/x ${head}\n`).stderr, /deleting/);

  writeFileSync(join(repo, 'a b.txt'), `key=${'AKIA'}IOSFODNN7EXAMPLE\n`);
  writeFileSync(join(repo, '.env'), 'A=1\n');
  git('add', '-f', '.');
  const commit = guard(['pre-commit']);
  assert.equal(commit.status, 2);
  assert.match(commit.stderr, /a b\.txt: possible secret/);
  assert.match(commit.stderr, /\.env: secret files/);
  git('commit', '-qm', 'leak');
  assert.equal(guard(['ci', '--base', base, '--head', 'HEAD']).status, 2);
  assert.equal(guard(['nonsense']).status, 2);
  assert.equal(guard(['claude-pre'], 'not json').status, 2);
});
