// Downloads (spec §14): curl/wget allowed, but downloaded content MUST NOT be piped
// into an interpreter, made executable, run, sourced or committed; files go to downloads/.
import { toRepoPath } from '../lib/repo.mjs';
import { positional } from '../lib/shell.mjs';

export const name = 'downloads';

const FETCHERS = new Set(['curl', 'wget', 'iwr', 'invoke-webrequest', 'invoke-restmethod', 'irm']);
const INTERPRETERS = new Set(['sh', 'bash', 'zsh', 'dash', 'node', 'python', 'python3', 'perl', 'ruby', 'php', 'pwsh', 'powershell', 'iex', 'invoke-expression', 'source', '.', 'java', 'deno', 'bun']);
const deny = (reason) => ({ decision: 'deny', reason });

function inDownloads(raw, cwd) {
  const path = toRepoPath(raw, cwd);
  return path !== null && (path === 'downloads' || path.startsWith('downloads/'));
}

function outputPaths(segment) {
  const out = [...segment.redirects];
  segment.args.forEach((arg, index) => {
    const next = segment.args[index + 1];
    if (/^(-o|--output|-O|--output-document|-P|--directory-prefix|-OutFile)$/i.test(arg) && next && !(segment.name === 'curl' && arg === '-O')) out.push(next);
    const inline = arg.match(/^(--output|--output-document|--directory-prefix)=(.+)$/);
    if (inline) out.push(inline[2]);
  });
  if (segment.name === 'curl' && segment.args.some((arg) => /^-[a-zA-Z]*O/.test(arg) || arg === '--remote-name')) out.push('.');
  if (segment.name === 'wget' && !segment.args.some((arg) => /^(-O|-P|--output-document|--directory-prefix)/.test(arg)) && !out.length) out.push('.');
  return out;
}

export function check(action) {
  if (action.kind !== 'bash') return [];
  const results = [];
  const { segments, cwd } = action;
  segments.forEach((segment, index) => {
    if (FETCHERS.has(segment.name)) {
      const outside = outputPaths(segment).filter((raw) => raw !== '-' && raw !== '/dev/null' && !inDownloads(raw, cwd));
      if (outside.length) results.push(deny(`Downloads go only to downloads/ (git-ignored); refused output: ${outside.join(', ')}.`));
      const next = segments[index + 1];
      if (next?.pipedFrom && INTERPRETERS.has(next.name)) results.push(deny(`Piping downloaded content into ${next.name} is never allowed.`));
    }
    const runsFile = INTERPRETERS.has(segment.name) ? positional(segment.args)[0] : segment.args[0];
    if (runsFile && inDownloads(runsFile, cwd)) results.push(deny(`Running or sourcing downloaded files is not allowed: ${runsFile}.`));
    if (segment.name === 'chmod' && positional(segment.args).some((path) => inDownloads(path, cwd))) results.push(deny('Downloaded files MUST NOT be made executable.'));
    if (segment.name === 'git' && segment.args[1] === 'add' && segment.args.slice(2).some((path) => inDownloads(path, cwd) || path === '-f')) {
      results.push(deny('Downloaded files MUST NOT be committed (and git add -f is not allowed).'));
    }
  });
  const executed = segments.filter((segment) => /^(eval|bash|sh|zsh|source|\.|node|python3?)$/.test(segment.name));
  if (executed.some((segment) => /(<\(|\$\(|`)\s*(curl|wget)\b/.test(segment.args.join(' ')))) {
    results.push(deny('Executing downloaded content through process substitution is never allowed.'));
  }
  return results;
}
