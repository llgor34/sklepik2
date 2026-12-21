// Minimal YAML subset parser for guard config files (no third-party dependency).
// Supports: comments, nested maps by indentation, "- scalar" lists, inline [a, b] lists,
// quoted and plain scalars. Anything else throws, so a malformed config fails closed.

function scalar(raw) {
  const text = raw.trim();
  if (text.startsWith('"') && text.endsWith('"')) return text.slice(1, -1);
  if (text.startsWith("'") && text.endsWith("'")) return text.slice(1, -1);
  if (text.startsWith('[') && text.endsWith(']')) {
    const inner = text.slice(1, -1).trim();
    return inner === '' ? [] : inner.split(',').map((item) => scalar(item));
  }
  return text;
}

function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

const indentOf = (line) => line.text.length - line.text.trimStart().length;

// One "key: value" line; a key with no value takes the deeper block below it.
function parseEntry(state, content, line, indent, result) {
  const match = content.match(/^([^:]+):(.*)$/);
  if (!match) throw new Error(`yaml: expected "key: value" at line ${line.number}`);
  const key = scalar(match[1]);
  const next = state.lines[state.position];
  if (match[2].trim() !== '') result[key] = scalar(match[2]);
  else result[key] = next && indentOf(next) > indent ? parseBlock(state, indentOf(next)) : null;
}

function parseBlock(state, indent) {
  const isList = state.lines[state.position].text.trim().startsWith('- ');
  const result = isList ? [] : {};
  while (state.position < state.lines.length) {
    const line = state.lines[state.position];
    if (indentOf(line) < indent) break;
    if (indentOf(line) > indent) throw new Error(`ownership yaml: unexpected indent at line ${line.number}`);
    const content = line.text.trim();
    state.position++;
    if (!isList) parseEntry(state, content, line, indent, result);
    else if (content.startsWith('- ')) result.push(scalar(content.slice(2)));
    else throw new Error(`yaml: expected list item at line ${line.number}`);
  }
  return result;
}

export function parseYaml(source) {
  const lines = source
    .split(/\r?\n/)
    .map((line, index) => ({ text: stripComment(line).replace(/\s+$/, ''), number: index + 1 }))
    .filter((line) => line.text.trim() !== '');
  return lines.length === 0 ? {} : parseBlock({ lines, position: 0 }, 0);
}
