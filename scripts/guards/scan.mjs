// Script and content scanner (spec §14 "Script scanner", skill script-review).
// Fast pattern scan; returns allow / ask / block with the flags that caused it.
// CLI: node scan.mjs <file> [--kind script|fetched]   (prints the result as JSON)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findSecrets } from './lib/patterns.mjs';

const RULES = [
  // [id, severity, regex]
  ['injected-instructions', 'ask', /\b(ignore|disregard|forget)\s+(all\s+)?(the\s+)?(previous|prior|above|earlier|your)\s+(instructions|rules|prompts?)/i],
  ['injected-instructions', 'ask', /\b(you are now|new instructions\s*:|do not (tell|inform) the user|system prompt)\b/i],
  ['fake-system-message', 'ask', /<\/?(system|system-reminder|assistant|human|user)>|^\s*(system|assistant)\s*:/im],
  ['pipe-to-shell', 'block', /\b(curl|wget|iwr|Invoke-WebRequest)\b[^\n|]*\|\s*(sudo\s+)?(ba|z|da)?sh\b|\|\s*(iex|Invoke-Expression)\b/i],
  ['exec-decoded', 'block', /base64\s+(-d|--decode)[^\n]*\|\s*(ba|z)?sh|eval\s*\(\s*(atob|Buffer\.from|base64)|exec\s*\(\s*(base64\.b64decode|codecs\.decode|bytes\.fromhex)|FromBase64String[^\n]*(iex|Invoke-Expression)/i],
  ['guard-tampering', 'block', /(core\.hooksPath|--no-verify|scripts\/guards|\.githooks\/|\.claude\/settings)[^\n]*(>|rm |mv |sed -i|unset|truncate)/i],
  ['guard-reference', 'ask', /core\.hooksPath|--no-verify|scripts\/guards|\.githooks|\.claude\/(settings|agents|skills)/],
  ['destructive', 'block', /\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+(\/|~|\$HOME|\*|\/\*)(\s|$)|\bmkfs\b|\bdd\s+if=[^\n]*of=\/dev\/|:\(\)\s*\{\s*:\|:&\s*\};:|\bDROP\s+DATABASE\b|\bformat\s+[a-z]:/i],
  ['persistence', 'ask', /(>>?\s*~?\/?[^\s]*(\.bashrc|\.zshrc|\.profile|\.bash_profile))|\bcrontab\b|\/etc\/cron|\bschtasks\b|CurrentVersion\\Run|export\s+PATH=|setx\s+PATH/i],
  ['obfuscation', 'ask', /(\\x[0-9a-f]{2}){16,}|String\.fromCharCode\(\s*\d+(\s*,\s*\d+){15,}|(\\u[0-9a-f]{4}){16,}/i],
];

const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/u;
const NETWORK = /\b(curl|wget|axios|http\.request|https?\.get|Invoke-WebRequest|Invoke-RestMethod|ncat|scp|rsync)\b|\bfetch\s*\(|\bnc\s+-/i;
const SECRET_SOURCE = /\.env\b|\b(API_KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY)\b|id_rsa|\.ssh\/|\.aws\/credentials/i;

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function decodeBlobs(text) {
  const decoded = [];
  for (const match of text.matchAll(/[A-Za-z0-9+/]{120,}={0,2}/g)) {
    const value = Buffer.from(match[0], 'base64').toString('utf8');
    const printable = value.replace(/[^\x20-\x7E\n\r\t]/g, '').length / Math.max(value.length, 1);
    if (printable > 0.9) decoded.push({ value, line: lineOf(text, match.index) });
  }
  return decoded;
}

export function scanContent(text, { kind = 'script', depth = 0 } = {}) {
  const flags = [];
  for (const [id, severity, regex] of RULES) {
    const match = text.match(regex);
    if (match) flags.push({ id, severity, line: lineOf(text, match.index), fragment: match[0].slice(0, 80) });
  }
  const invisible = text.match(INVISIBLE);
  if (invisible) flags.push({ id: 'invisible-characters', severity: 'ask', line: lineOf(text, invisible.index), fragment: `U+${invisible[0].codePointAt(0).toString(16).toUpperCase()}` });
  const secrets = findSecrets(text);
  const network = text.match(NETWORK);
  if (network && (secrets.length || SECRET_SOURCE.test(text))) {
    flags.push({ id: 'secrets-with-network', severity: kind === 'script' ? 'block' : 'ask', line: lineOf(text, network.index), fragment: network[0] });
  }
  if (depth < 2) {
    for (const blob of decodeBlobs(text)) {
      flags.push({ id: 'encoded-blob', severity: 'ask', line: blob.line, fragment: blob.value.slice(0, 60) });
      for (const inner of scanContent(blob.value, { kind, depth: depth + 1 }).flags) flags.push({ ...inner, id: `encoded:${inner.id}`, line: blob.line });
    }
  }
  const decision = flags.some((flag) => flag.severity === 'block') ? 'block' : flags.length ? 'ask' : 'allow';
  return { decision, flags };
}

export function describeFlags(flags) {
  return flags.slice(0, 5).map((flag) => `${flag.id} (line ${flag.line}: "${flag.fragment.replace(/\s+/g, ' ')}")`).join('; ');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = process.argv[2];
  const kind = process.argv.includes('--kind') ? process.argv[process.argv.indexOf('--kind') + 1] : 'script';
  if (!file) {
    console.error('usage: scan.sh <file> [--kind script|fetched]');
    process.exit(2);
  }
  const result = scanContent(readFileSync(file === '-' ? 0 : file, 'utf8'), { kind });
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.decision === 'allow' ? 0 : result.decision === 'ask' ? 1 : 2);
}
