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
