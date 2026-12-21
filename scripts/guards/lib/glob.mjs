// Glob matching for repository-relative paths ("/" separators).
// ** = any number of folders, * = anything except "/", ? = one character except "/".

const cache = new Map();

function toRegex(glob) {
  let pattern = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') {
        pattern += '(?:.*/)?';
        i += 2;
      } else {
        pattern += '.*';
        i += 1;
      }
    } else if (ch === '*') {
      pattern += '[^/]*';
    } else if (ch === '?') {
      pattern += '[^/]';
    } else {
      pattern += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${pattern}$`, process.platform === 'win32' ? 'i' : '');
}

export function matchesGlob(path, glob) {
  if (!cache.has(glob)) cache.set(glob, toRegex(glob));
  return cache.get(glob).test(path);
}

export function matchesAny(path, globs) {
  return globs.some((glob) => matchesGlob(path, glob));
}
