// Small shell command parser for guard rules. It is deliberately conservative:
// it splits a command line into segments (on ; && || | & and newlines), each with
// its tokens (quotes removed) and redirect targets. Nested "bash -c '…'" commands
// are parsed recursively so a rule cannot be dodged by wrapping a command.

const WRAPPERS = new Set(['sudo', 'env', 'time', 'nohup', 'command', 'exec', 'builtin', 'xargs']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'pwsh', 'powershell', 'cmd', 'cmd.exe']);

function tokenize(command) {
  const segments = [];
  let tokens = [];
  let redirects = [];
  let current = '';
  let hasToken = false;
  let quote = null;
  let pendingRedirect = false;
  let pipedFrom = false;
  let heredocs = [];
  let pendingHeredocs = [];

  const pushToken = () => {
    if (!hasToken) return;
    if (pendingRedirect) {
      redirects.push(current);
      pendingRedirect = false;
    } else {
      tokens.push(current);
    }
    current = '';
    hasToken = false;
  };
  const pushSegment = (nextPiped) => {
    pushToken();
    if (tokens.length || redirects.length) segments.push({ tokens, redirects, pipedFrom, heredocs });
    tokens = [];
    redirects = [];
    heredocs = [];
    pipedFrom = nextPiped;
  };
  // Heredoc bodies are data for the receiving command, not commands of this line.
  const readHeredocBodies = (start) => {
    let index = start;
    for (const { delimiter, strip, holder } of pendingHeredocs) {
      const lines = [];
      while (index < command.length) {
        const end = command.indexOf('\n', index);
        const line = command.slice(index, end < 0 ? command.length : end);
        index = end < 0 ? command.length : end + 1;
        if ((strip ? line.replace(/^\t+/, '') : line) === delimiter) break;
        lines.push(line);
      }
      holder.text = lines.join('\n');
    }
    pendingHeredocs = [];
    return index - 1;
  };

  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === '\\' && quote === '"' && i + 1 < command.length) current += command[++i];
      else current += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      hasToken = true;
    } else if (ch === '\\' && i + 1 < command.length) {
      if (command[i + 1] !== '\n') current += command[i + 1];
      hasToken = command[i + 1] !== '\n' || hasToken;
      i++;
    } else if (ch === '<' && command[i + 1] === '<' && command[i + 2] !== '<') {
      pushToken();
      i += 2;
      const strip = command[i] === '-';
      if (strip) i++;
      while (command[i] === ' ' || command[i] === '\t') i++;
      const delimiterMatch = command.slice(i).match(/^(['"])(.*?)\1|^[^\s;&|<>]+/);
      const delimiter = delimiterMatch ? (delimiterMatch[2] ?? delimiterMatch[0]) : '';
      i += (delimiterMatch?.[0].length ?? 0) - 1;
      const holder = { text: '' };
      heredocs.push(holder);
      pendingHeredocs.push({ delimiter, strip, holder });
    } else if (ch === '\n' && pendingHeredocs.length) {
      pushSegment(false);
      i = readHeredocBodies(i + 1);
    } else if (ch === '\n' || ch === ';') {
      pushSegment(false);
    } else if (ch === '&' && command[i + 1] === '&') {
      pushSegment(false);
      i++;
    } else if (ch === '|' && command[i + 1] === '|') {
      pushSegment(false);
      i++;
    } else if (ch === '|') {
      pushSegment(true);
    } else if (ch === '&' && command[i - 1] !== '>' && command[i + 1] !== '>') {
      pushSegment(false);
    } else if (ch === '>' && command[i - 1] !== '<') {
      if (/^\d$/.test(current) && hasToken) {
        current = '';
        hasToken = false;
      } else {
        pushToken();
      }
      if (command[i + 1] === '>') i++;
      if (command[i + 1] === '&') {
        i++;
        while (/[\d-]/.test(command[i + 1] ?? '')) i++;
        continue;
      }
      pendingRedirect = true;
    } else if (/\s/.test(ch)) {
      pushToken();
    } else {
      current += ch;
      hasToken = true;
    }
  }
  pushSegment(false);
  return segments;
}

export function commandStart(tokens) {
  let index = 0;
  while (index < tokens.length) {
    const token = tokens[index];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(token) || WRAPPERS.has(token)) index++;
    else if (index > 0 && WRAPPERS.has(tokens[index - 1]) && token.startsWith('-')) index++;
    else break;
  }
  return index;
}

export function parseCommand(command, depth = 0) {
  const segments = [];
  for (const segment of tokenize(command)) {
    const start = commandStart(segment.tokens);
    const args = segment.tokens.slice(start);
    const name = (args[0] ?? '').replace(/^.*[\\/]/, '').toLowerCase();
    segments.push({ ...segment, name, args });
    if (depth < 4 && SHELLS.has(name)) {
      const flagIndex = args.findIndex((token) => /^(-c|\/c|-command)$/i.test(token));
      if (flagIndex > 0 && args[flagIndex + 1]) {
        segments.push(...parseCommand(args.slice(flagIndex + 1).join(' '), depth + 1));
      }
    }
    if (depth < 4 && SHELLS.has(name)) {
      for (const heredoc of segment.heredocs) segments.push(...parseCommand(heredoc.text, depth + 1));
    }
    if (depth < 4 && name === 'eval' && args.length > 1) {
      segments.push(...parseCommand(args.slice(1).join(' '), depth + 1));
    }
  }
  return segments;
}

export function flagSet(args) {
  const flags = new Set();
  for (const token of args) {
    if (token.startsWith('--')) flags.add(token.split('=')[0]);
    else if (/^-[A-Za-z]+$/.test(token)) for (const letter of token.slice(1)) flags.add(`-${letter}`);
  }
  return flags;
}

export function positional(args) {
  return args.slice(1).filter((token) => !token.startsWith('-'));
}
