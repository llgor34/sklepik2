// Repository context shared by all guards: paths, git, task records, ownership.
// GUARD_HOME = where the guard code and ownership.yml come from (a trusted copy from main);
// ROOT = the repository being checked (GUARD_REPO_ROOT, default: the guard's own repo).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchesAny } from './glob.mjs';
import { parseYaml } from './yaml.mjs';

export const GUARD_HOME = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const ROOT = resolve(process.env.GUARD_REPO_ROOT || GUARD_HOME);
export const TASK_BRANCH = /^task\/\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const STAGES = ['0', '1a', '1b', '2', '3', '4', '5', '6', '7', '8'];

// Git Bash style "/c/Users/..." → "C:/Users/..." on Windows; "\" → "/".
export function toNativePath(rawPath) {
  let path = String(rawPath ?? '').replace(/\\/g, '/');
  const drive = path.match(/^\/([a-zA-Z])\/(.*)$/);
  if (process.platform === 'win32' && drive) path = `${drive[1]}:/${drive[2]}`;
  return path;
}

// True when a path cannot be known before the shell expands it ($VAR, ~, `…`).
export function isUnknownPath(rawPath) {
  return /[$`]|^~/.test(String(rawPath ?? ''));
}

function relativeToRoot(absolute) {
  const rel = relative(ROOT, absolute).replace(/\\/g, '/');
  if (rel === '') return '.';
  if (rel.startsWith('..') || isAbsolute(rel)) return null;
  return rel;
}

// Resolves symlinks of the nearest existing parent so a link cannot disguise its target.
export function realAbsolute(absolute) {
  let existing = absolute;
  const rest = [];
  while (!existsSync(existing) && dirname(existing) !== existing) {
    rest.unshift(basename(existing));
    existing = dirname(existing);
  }
  try {
    return join(realpathSync(existing), ...rest);
  } catch {
    return absolute;
  }
}

// Converts any path (absolute, relative to cwd, Windows or Git Bash style) to a
// repository-relative path with "/" separators, following symlinks. Null = outside the repo.
export function toRepoPath(rawPath, cwd = ROOT) {
  if (!rawPath || isUnknownPath(rawPath)) return null;
  let path = toNativePath(rawPath);
  // Windows ignores trailing dots/spaces in names (".env." is ".env").
  if (process.platform === 'win32') path = path.split('/').map((part) => (/^\.+$/.test(part) ? part : part.replace(/[. ]+$/, ''))).join('/');
  const absolute = isAbsolute(path) ? path : resolve(toNativePath(cwd), path);
  return relativeToRoot(realAbsolute(absolute));
}

export function git(args, options = {}) {
  try {
    return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
      ...options,
    }).trim();
  } catch (error) {
    if (options.allowFail) return null;
    throw error;
  }
}

export function currentBranch() {
  return git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFail: true }) ?? git(['symbolic-ref', '--short', 'HEAD'], { allowFail: true });
}

export function taskNumber(branch) {
  const match = (branch ?? '').match(/^task\/(\d{3})-/);
  return match ? match[1] : null;
}

// Parses status records in docs/TASKS.md (format: skill pipeline-control).
export function parseTasks(text) {
  const tasks = new Map();
  const blocks = text.split(/\n(?=TASK-\d{3} \|)/);
  for (const block of blocks) {
    const head = block.match(/^TASK-(\d{3}) \|([^|\n]*)\|\s*branch\s+(\S+)/m);
    if (!head) continue;
    const stageLine = block.match(/^\s*0 .*$/m)?.[0] ?? '';
    const stages = {};
    for (const match of stageLine.matchAll(/(\d[ab]?)\s+(✓|skip|…|–|-|✗)/g)) stages[match[1]] = match[2];
    tasks.set(head[1], {
      number: head[1],
      title: head[2].trim(),
      branch: head[3],
      module: block.match(/Module:\s*([LABCD])\b/)?.[1] ?? null,
      paused: /Paused:\s*yes/i.test(block),
      open: block.match(/Open:\s*([^|\n]*)/)?.[1]?.trim() ?? '',
      stages,
    });
  }
  return tasks;
}

export function readTasks(source = 'worktree', ref = 'HEAD') {
  const text = source === 'worktree'
    ? (existsSync(resolve(ROOT, 'docs/TASKS.md')) ? readFileSync(resolve(ROOT, 'docs/TASKS.md'), 'utf8') : '')
    : git(['show', `${ref}:docs/TASKS.md`], { allowFail: true }) ?? '';
  return parseTasks(text);
}

// Returns the list of problems that stop the task on `branch` from being pushed.
export function pipelineProblems(tasks, branch) {
  const number = taskNumber(branch);
  if (!number) return [`branch "${branch}" is not a task branch (task/NNN-short-name)`];
  const task = tasks.get(number);
  if (!task) return [`no status record for TASK-${number} in docs/TASKS.md`];
  const problems = [];
  if (task.branch !== branch) problems.push(`TASK-${number} record names branch ${task.branch}, not ${branch}`);
  for (const stage of STAGES.slice(0, -1)) {
    const mark = task.stages[stage];
    if (mark !== '✓' && mark !== 'skip') problems.push(`stage ${stage} not passed (${mark ?? 'missing'})`);
  }
  if (task.paused) problems.push('task is paused');
  if (task.open && !/^none$/i.test(task.open)) problems.push(`open findings: ${task.open}`);
  return problems;
}

let ownershipCache = null;
export function loadOwnership() {
  if (!ownershipCache) ownershipCache = parseYaml(readFileSync(resolve(GUARD_HOME, 'scripts/guards/ownership.yml'), 'utf8'));
  return ownershipCache;
}

function expand(globs, ownership, module) {
  const out = [];
  for (const glob of globs ?? []) {
    const placeholder = glob.match(/^\{(\w+)\}$/);
    if (!placeholder) out.push(glob);
    else if (placeholder[1] === 'module') out.push(...(module ? ownership.modules?.[module] ?? [] : []));
    else out.push(...(ownership.groups?.[placeholder[1]] ?? []));
  }
  return out;
}

// What a role may do with a path: 'write', 'create' (new files only) or null.
export function roleAccess(role, path, module) {
  const ownership = loadOwnership();
  const spec = ownership.roles?.[role];
  if (!spec) return null;
  if (matchesAny(path, expand(spec.except, ownership, module))) return null;
  if (matchesAny(path, expand(spec.write, ownership, module))) return 'write';
  if (matchesAny(path, expand(spec.create, ownership, module))) return 'create';
  return null;
}

export function isProtected(path) {
  return matchesAny(path, loadOwnership().protected ?? []);
}

export function taskModule(branch, tasks = readTasks()) {
  const number = taskNumber(branch);
  return number ? tasks.get(number)?.module ?? null : null;
}

export function fileExists(path) {
  return existsSync(resolve(ROOT, path));
}
