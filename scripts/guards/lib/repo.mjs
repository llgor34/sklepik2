// Repository context shared by the guards: paths and git.
import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

export const isMain = (ref) => /^(refs\/heads\/)?(main|master)$/.test(ref ?? '');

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
