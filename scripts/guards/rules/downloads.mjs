// Downloads (spec §14): curl/wget allowed, but downloaded content MUST NOT be piped
// into an interpreter, made executable, run, sourced, copied out or committed;
// files go to downloads/ (git-ignored).
import { toRepoPath } from '../lib/repo.mjs';
import { positional } from '../lib/shell.mjs';

export const name = 'downloads';

const FETCHERS = new Set(['curl', 'wget', 'iwr', 'invoke-webrequest', 'invoke-restmethod', 'irm', 'aria2c', 'http', 'https', 'xh']);
const INTERPRETERS = new Set(['sh', 'bash', 'zsh', 'dash', 'node', 'python', 'python3', 'perl', 'ruby', 'php', 'pwsh', 'powershell', 'iex', 'invoke-expression', 'source', '.', 'java', 'deno', 'bun', 'eval']);
// curl short options that take a value; the rest of a cluster after one of these is its value.
const CURL_VALUE_FLAGS = new Set('XHdouAebcFTwmrxEKUyYzQCDPt'.split(''));
const CURL_FILE_OUTPUTS = new Set(['-o', '-D', '-c', '--output', '--dump-header', '--cookie-jar', '--trace', '--trace-ascii', '--libcurl', '--stderr', '--etag-save', '--hsts', '--output-dir']);
const deny = (reason) => ({ decision: 'deny', reason });

function inDownloads(raw, cwd) {
  const path = toRepoPath(raw, cwd);
  return path !== null && (path === 'downloads' || path.startsWith('downloads/'));
}

function curlOutputs(args) {
  const out = [];
  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const [option, inline] = arg.split('=');
      if (option === '--remote-name' || option === '--remote-name-all') out.push('.');
      if (CURL_FILE_OUTPUTS.has(option)) out.push(inline ?? args[++i]);
      continue;
    }
    if (!/^-[a-zA-Z]/.test(arg)) continue;
    for (let j = 1; j < arg.length; j++) {
      const letter = arg[j];
      if (letter === 'O' || letter === 'J') out.push('.');
      if (!CURL_VALUE_FLAGS.has(letter)) continue;
      const value = j + 1 < arg.length ? arg.slice(j + 1) : args[++i];
      if (CURL_FILE_OUTPUTS.has(`-${letter}`)) out.push(value);
      break;
    }
  }
  return out;
}

function outputPaths(segment) {
  if (segment.name === 'curl') return [...segment.redirects, ...curlOutputs(segment.args)];
  const out = [...segment.redirects];
  segment.args.forEach((arg, index) => {
    const next = segment.args[index + 1];
    if (/^(-O|--output-document|-P|--directory-prefix|-OutFile|-o|--output)$/i.test(arg) && next) out.push(next);
    const inline = arg.match(/^(--output-document|--directory-prefix|--output)=(.+)$/);
    if (inline) out.push(inline[2]);
  });
  if (segment.name === 'wget' && !out.length) out.push('.');
  return out;
}

const readsDownload = (segment) => [...segment.args.slice(1), ...segment.inputs].some((arg) => inDownloads(arg, segment.cwd));
const isJsonFormatter = (segment) => /^python3?$/.test(segment.name) && segment.args[1] === '-m' && segment.args[2] === 'json.tool';

// Walks up a pipeline: does anything upstream of `index` fetch or read a download?
function upstreamDownload(segments, index) {
  for (let i = index; i > 0 && segments[i].pipedFrom; i--) {
    const upstream = segments[i - 1];
    if (FETCHERS.has(upstream.name) || readsDownload(upstream)) return upstream.name;
  }
  return null;
}

export function check(action) {
  if (action.kind !== 'bash') return [];
  const results = [];
  const { segments } = action;
  segments.forEach((segment, index) => {
    const { name: cmd, args, cwd } = segment;
    if (FETCHERS.has(cmd)) {
      const outside = outputPaths(segment).filter((raw) => raw && raw !== '-' && raw !== '/dev/null' && !inDownloads(raw, cwd));
      if (outside.length) results.push(deny(`Downloads go only to downloads/ (git-ignored); refused output: ${outside.join(', ')}.`));
    }
    if (INTERPRETERS.has(cmd) && !isJsonFormatter(segment)) {
      const source = upstreamDownload(segments, index);
      if (source) results.push(deny(`Piping downloaded content (${source}) into ${cmd} is never allowed.`));
      if (segment.inputs.some((input) => inDownloads(input, cwd))) results.push(deny(`Running a downloaded file through ${cmd} is never allowed.`));
      if (args.some((arg) => /^[<>]\(\s*(curl|wget)\b/.test(arg))) results.push(deny(`Executing downloaded content through process substitution is never allowed.`));
    }
    const runsFile = INTERPRETERS.has(cmd) ? positional(args)[0] : args[0];
    if (runsFile && inDownloads(runsFile, cwd)) results.push(deny(`Running or sourcing downloaded files is not allowed: ${runsFile}.`));
    if (cmd === 'chmod' && positional(args).some((path) => inDownloads(path, cwd))) results.push(deny('Downloaded files MUST NOT be made executable.'));
    if (/^(cp|mv|install|copy-item|move-item|rsync)$/.test(cmd) && positional(args).slice(0, -1).some((path) => inDownloads(path, cwd))) {
      results.push(deny('Downloaded files MUST NOT be copied or moved out of downloads/.'));
    }
    if (cmd === 'git' && args[1] === 'add' && args.slice(2).some((path) => inDownloads(path, cwd) || path === '-f' || path === '--force')) {
      results.push(deny('Downloaded files MUST NOT be committed (and git add -f is not allowed).'));
    }
  });
  return results;
}
