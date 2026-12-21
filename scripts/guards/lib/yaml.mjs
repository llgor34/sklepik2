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

export function parseYaml(source) {
  const lines = source
    .split(/\r?\n/)
    .map((line, index) => ({ text: stripComment(line).replace(/\s+$/, ''), number: index + 1 }))
    .filter((line) => line.text.trim() !== '');
  let position = 0;

  function parseBlock(indent) {
    const first = lines[position];
    const isList = first.text.trim().startsWith('- ');
    const result = isList ? [] : {};
    while (position < lines.length) {
      const line = lines[position];
      const lineIndent = line.text.length - line.text.trimStart().length;
      if (lineIndent < indent) break;
      if (lineIndent > indent) throw new Error(`ownership yaml: unexpected indent at line ${line.number}`);
      const content = line.text.trim();
      position++;
      if (isList) {
        if (!content.startsWith('- ')) throw new Error(`yaml: expected list item at line ${line.number}`);
        result.push(scalar(content.slice(2)));
        continue;
      }
      const match = content.match(/^([^:]+):(.*)$/);
      if (!match) throw new Error(`yaml: expected "key: value" at line ${line.number}`);
      const key = scalar(match[1]);
      if (match[2].trim() !== '') {
        result[key] = scalar(match[2]);
      } else if (position < lines.length) {
        const next = lines[position];
        const nextIndent = next.text.length - next.text.trimStart().length;
        result[key] = nextIndent > indent ? parseBlock(nextIndent) : null;
      } else {
        result[key] = null;
      }
    }
    return result;
  }

  return lines.length === 0 ? {} : parseBlock(0);
}
