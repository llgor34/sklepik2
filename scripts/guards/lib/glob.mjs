// Glob matching for repository-relative paths ("/" separators).
// ** = any number of folders, * = anything except "/", ? = one character except "/".
// A pattern ending in "/**" also matches the folder itself ("backups/**" matches "backups").

const cache = new Map();

function toRegex(glob) {
  let pattern = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '/' && glob.slice(i) === '/**') {
      pattern += '(?:/.*)?';
      break;
    } else if (ch === '*' && glob[i + 1] === '*') {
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

// Could a shell glob token (e.g. "db/.env*", ".en[v]") match one of the given names?
export function shellGlobCouldMatch(token, names) {
  if (!/[*?[]/.test(token)) return false;
  const base = token.replace(/^.*[\\/]/, '');
  if (base.replace(/[*?]|\[[^\]]*\]/g, '').length < 2) return false;
  let pattern = '';
  for (let i = 0; i < base.length; i++) {
    const ch = base[i];
    if (ch === '*') pattern += '.*';
    else if (ch === '?') pattern += '.';
    else if (ch === '[') {
      const end = base.indexOf(']', i + 1);
      if (end < 0) pattern += '\\[';
      else {
        pattern += `[${base.slice(i + 1, end).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`;
        i = end;
      }
    } else pattern += ch.replace(/[.+^${}()|\\]/g, '\\$&');
  }
  const regex = new RegExp(`^${pattern}$`, 'i');
  // Like the shell: a glob that does not start with "." never matches dotfiles.
  return names.some((name) => (!name.startsWith('.') || base.startsWith('.') || base.startsWith('[.')) && regex.test(name));
}
