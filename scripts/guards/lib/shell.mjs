// Shell command parser for guard rules. Splits a command line into segments (on ; && || | &
// and newlines). Each segment has: name, args (quotes removed), redirects (> targets),
// inputs (< sources), heredocs, pipedFrom, env (leading VAR=… assignments) and opaque
// (constructs the guard cannot verify: $( ), backticks, process substitution, variables in
// command position, shell keywords, subshells). Rules deny opaque commands for subagents.
// Nested shells (bash -c / -lc …), eval, find -exec and heredocs fed to a shell are re-parsed.

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'pwsh', 'powershell', 'cmd', 'cmd.exe', 'powershell.exe', 'pwsh.exe']);
const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'fi', 'for', 'while', 'until', 'do', 'done', 'case', 'esac', 'select', 'function', '!', '[[', ']]', 'in', 'coproc']);

// Wrappers that run another command: [flags that take a value, number of positionals to skip].
const WRAPPERS = {
  sudo: [['-u', '-g', '-C', '-D', '-h', '-p', '-r', '-t', '-U', '--user', '--group'], 0],
  doas: [['-u', '-C'], 0],
  env: [['-u', '-C', '--unset', '--chdir'], 0],
  time: [['-f', '-o', '--format', '--output'], 0],
  nohup: [[], 0],
  command: [[], 0],
  builtin: [[], 0],
  exec: [['-a'], 0],
  xargs: [['-n', '-I', '-i', '-P', '-L', '-l', '-d', '-s', '-E', '-e', '-a', '--max-args', '--max-procs', '--arg-file', '--delimiter', '--replace'], 0],
  timeout: [['-s', '-k', '--signal', '--kill-after'], 1],
  nice: [['-n', '--adjustment'], 0],
  ionice: [['-c', '-n', '-p', '-t', '--class', '--classdata'], 0],
  stdbuf: [['-i', '-o', '-e', '--input', '--output', '--error'], 0],
  chrt: [[], 1],
  taskset: [[], 1],
  watch: [['-n', '-d', '--interval'], 0],
  caffeinate: [[], 0],
  unbuffer: [[], 0],
  setsid: [[], 0],
};

// Splits a command line into raw segments; one method per concern (spec §16 sizes).
class Lexer {
  constructor(command) {
    this.command = command;
    this.segments = [];
    this.current = '';
    this.hasToken = false;
    this.quote = null;
    this.pending = null; // 'redirect' | 'input' | 'herestring'
    this.pendingHeredocs = [];
    this.newSegment(false);
  }

  newSegment(pipedFrom) {
    Object.assign(this, { tokens: [], redirects: [], inputs: [], heredocs: [], opaque: [], pipedFrom });
  }

  append(text) {
    this.current += text;
    this.hasToken = true;
  }

  pushToken() {
    if (!this.hasToken) return;
    const target = { redirect: this.redirects, input: this.inputs }[this.pending];
    if (target) target.push(this.current);
    else if (this.pending === 'herestring') this.heredocs.push({ text: this.current });
    else this.tokens.push(this.current);
    this.pending = null;
    this.current = '';
    this.hasToken = false;
  }

  pushSegment(nextPiped) {
    this.pushToken();
    const { tokens, redirects, inputs, heredocs, opaque, pipedFrom } = this;
    if (tokens.length || redirects.length || inputs.length || heredocs.length) {
      this.segments.push({ tokens, redirects, inputs, heredocs, opaque, pipedFrom });
    }
    this.newSegment(nextPiped);
  }

  // A file-descriptor number before < or > ("2>") is not a token.
  dropFdNumber() {
    if (/^\d$/.test(this.current) && this.hasToken) {
      this.current = '';
      this.hasToken = false;
    } else this.pushToken();
  }

  readHeredocBodies(start) {
    let index = start;
    for (const { delimiter, strip, holder } of this.pendingHeredocs) {
      const lines = [];
      while (index < this.command.length) {
        const end = this.command.indexOf('\n', index);
        const line = this.command.slice(index, end < 0 ? this.command.length : end);
        index = end < 0 ? this.command.length : end + 1;
        if ((strip ? line.replace(/^\t+/, '') : line) === delimiter) break;
        lines.push(line);
      }
      holder.text = lines.join('\n');
    }
    this.pendingHeredocs = [];
    return index - 1;
  }

  // Inside quotes: returns the index when the character was consumed, else null.
  quoted(i, ch, next) {
    if (this.quote === "'") {
      if (ch === "'") this.quote = null;
      else this.current += ch;
      return i;
    }
    if (ch === '`') this.opaque.push('backtick command substitution');
    if (ch === '$' && next === '(') this.opaque.push('$( ) command substitution');
    if (this.quote !== '"') return null;
    if (ch === '"') this.quote = null;
    else if (ch === '\\' && i + 1 < this.command.length) this.current += this.command[++i];
    else this.current += ch;
    return i;
  }

  heredocStart(i) {
    this.pushToken();
    i += 2;
    const strip = this.command[i] === '-';
    if (strip) i++;
    while (this.command[i] === ' ' || this.command[i] === '\t') i++;
    const match = this.command.slice(i).match(/^(['"])(.*?)\1|^[^\s;&|<>]+/);
    const delimiter = match ? (match[2] ?? match[0]) : '';
    const holder = { text: '' };
    this.heredocs.push(holder);
    this.pendingHeredocs.push({ delimiter, strip, holder });
    return i + (match?.[0].length ?? 0) - 1;
  }

  outputRedirect(i, next) {
    this.dropFdNumber();
    if (next === '>' || next === '|') i++;
    if (this.command[i + 1] !== '&') {
      this.pending = 'redirect';
      return i;
    }
    i++;
    while (/[\d-]/.test(this.command[i + 1] ?? '')) i++;
    return i;
  }

  // < > << <<< <( >( ; returns the new index, or null when ch is not a redirect.
  redirect(i, ch, next) {
    if ((ch === '<' || ch === '>') && next === '(') {
      this.opaque.push('process substitution');
      this.append(ch);
      return i;
    }
    if (ch === '>') return this.outputRedirect(i, next);
    if (ch !== '<') return null;
    if (next === '<' && this.command[i + 2] === '<') {
      this.pushToken();
      this.pending = 'herestring';
      return i + 2;
    }
    if (next === '<') return this.heredocStart(i);
    this.dropFdNumber();
    this.pending = 'input';
    return i;
  }

  // ; && || | |& & and newlines; returns the new index, or null.
  separator(i, ch, next) {
    if (ch === '\n' && this.pendingHeredocs.length) {
      this.pushSegment(false);
      return this.readHeredocBodies(i + 1);
    }
    if (ch === '\n' || ch === ';') return this.pushSegment(false), i;
    if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) return this.pushSegment(false), i + 1;
    if (ch === '|') return this.pushSegment(true), next === '&' ? i + 1 : i;
    if (ch === '&' && this.command[i - 1] !== '>' && next !== '>') return this.pushSegment(false), i;
    return null;
  }

  step(i) {
    const ch = this.command[i];
    const next = this.command[i + 1];
    const inQuote = this.quoted(i, ch, next);
    if (inQuote !== null) return inQuote;
    if (ch === "'" || ch === '"') {
      this.quote = ch;
      this.hasToken = true;
      return i;
    }
    if (ch === '\\' && i + 1 < this.command.length) {
      if (next !== '\n') this.append(next);
      return i + 1;
    }
    const moved = this.redirect(i, ch, next) ?? this.separator(i, ch, next);
    if (moved !== null) return moved;
    if (/\s/.test(ch)) this.pushToken();
    else this.append(ch);
    return i;
  }

  run() {
    for (let i = 0; i < this.command.length; i++) i = this.step(i);
    this.pushSegment(false);
    return this.segments;
  }
}

function tokenize(command) {
  return new Lexer(command).run();
}

// Removes leading keywords, "(", "{" and trailing ")", "}" so rules see the real command.
function stripSyntax(tokens, opaque) {
  const out = [...tokens];
  while (out.length) {
    const first = out[0];
    if (KEYWORDS.has(first)) {
      opaque.push(`shell keyword "${first}"`);
      out.shift();
    } else if (/^[({]/.test(first)) {
      opaque.push(first[0] === '(' ? 'subshell ( )' : 'group { }');
      const rest = first.replace(/^[({]+/, '');
      if (rest) out[0] = rest;
      else out.shift();
    } else break;
  }
  while (out.length && /^[)}]+$/.test(out[out.length - 1])) out.pop();
  if (out.length) out[out.length - 1] = out[out.length - 1].replace(/[)}]+$/, '') || out[out.length - 1];
  return out;
}

export function commandStart(tokens) {
  let index = 0;
  while (index < tokens.length) {
    const token = tokens[index];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(token)) {
      index++;
      continue;
    }
    const wrapper = WRAPPERS[token.replace(/^.*[\\/]/, '')];
    if (!wrapper) break;
    const [valueFlags, positionals] = wrapper;
    index++;
    while (index < tokens.length && tokens[index].startsWith('-') && tokens[index] !== '--') {
      const flag = tokens[index].split('=')[0];
      index += valueFlags.includes(flag) && !tokens[index].includes('=') ? 2 : 1;
    }
    if (tokens[index] === '--') index++;
    while (index < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[index])) index++;
    index += positionals;
  }
  return index;
}

function nestedShellScript(name, args) {
  if (!SHELLS.has(name)) return null;
  const flag = args.findIndex((token, index) => index > 0 && (/^-[a-zA-Z]*c[a-zA-Z]*$/.test(token) || /^\/c$/i.test(token) || /^-(command|c)$/i.test(token)));
  return flag > 0 && args[flag + 1] !== undefined ? args.slice(flag + 1).join(' ') : null;
}

export function parseCommand(command, depth = 0) {
  const segments = [];
  for (const raw of tokenize(command)) {
    const opaque = [...raw.opaque];
    const tokens = stripSyntax(raw.tokens, opaque);
    const start = commandStart(tokens);
    const env = tokens.slice(0, start).filter((token) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(token));
    const args = tokens.slice(start);
    const name = (args[0] ?? '').replace(/^.*[\\/]/, '').toLowerCase();
    if (/^\$|^%/.test(args[0] ?? '')) opaque.push('variable in command position');
    if (/^-(e|encodedcommand|ec|enc)$/i.test(args[1] ?? '') && /powershell|pwsh/.test(name)) opaque.push('encoded PowerShell command');
    segments.push({ ...raw, tokens, env, name, args, opaque, depth });
    if (depth >= 4) continue;
    const script = nestedShellScript(name, args);
    if (script !== null) segments.push(...parseCommand(script, depth + 1));
    if (SHELLS.has(name)) for (const heredoc of raw.heredocs) segments.push(...parseCommand(heredoc.text, depth + 1));
    if (name === 'eval' && args.length > 1) segments.push(...parseCommand(args.slice(1).join(' '), depth + 1));
    if (name === 'find') {
      args.forEach((token, index) => {
        if (!/^-(exec|execdir|ok|okdir)$/.test(token)) return;
        const end = args.findIndex((arg, j) => j > index && (arg === ';' || arg === '+' || arg === '\\;'));
        segments.push(...parseCommand(args.slice(index + 1, end < 0 ? undefined : end).join(' '), depth + 1));
      });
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

// True when `token` is `full` or a prefix git/curl would accept (e.g. "--no-verif").
export function isLongOption(token, full, minLength = 5) {
  const name = token.split('=')[0];
  return name.startsWith('--') && name.length >= minLength && full.startsWith(name);
}

export function positional(args) {
  return args.slice(1).filter((token) => !token.startsWith('-'));
}
