// Script scanning (spec §14): scripts are scanned before running — script files,
// the command behind npm run — for prompt injection and dangerous behaviour.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { ROOT, isProtected, toNativePath, toRepoPath } from '../lib/repo.mjs';
import { positional } from '../lib/shell.mjs';
import { describeFlags, scanContent } from '../scan.mjs';

export const name = 'script-scan';

const RUNNERS = new Set(['bash', 'sh', 'zsh', 'dash', 'node', 'python', 'python3', 'pwsh', 'powershell', 'source', '.', 'perl', 'ruby', 'deno', 'bun', 'tsx', 'ts-node']);
const SCRIPT_FILE = /\.(sh|bash|zsh|mjs|cjs|js|ts|py|ps1|psm1|pl|rb|cmd|bat)$/i;
const MAX_BYTES = 512 * 1024;

function readScript(raw, cwd) {
  const absolute = resolve(toNativePath(cwd), toNativePath(raw));
  if (!existsSync(absolute) || !statSync(absolute).isFile() || statSync(absolute).size > MAX_BYTES) return null;
  const repoPath = toRepoPath(absolute);
  if (repoPath && isProtected(repoPath) && !repoPath.startsWith('scripts/guards/tests/')) return null;
  return { label: repoPath ?? raw, text: readFileSync(absolute, 'utf8') };
}

function packageScript(cwd, scriptName) {
  for (const dir of [cwd, resolve(ROOT, 'frontend'), ROOT]) {
    const file = resolve(dir, 'package.json');
    if (!existsSync(file)) continue;
    const scripts = JSON.parse(readFileSync(file, 'utf8')).scripts ?? {};
    const parts = [`pre${scriptName}`, scriptName, `post${scriptName}`].map((key) => scripts[key]).filter(Boolean);
    if (parts.length) return { label: `npm script "${scriptName}"`, text: parts.join('\n'), dir: dirname(file) };
  }
  return null;
}

function scriptsRun(action) {
  const found = [];
  for (const segment of action.segments) {
    const { name: cmd, args } = segment;
    if (RUNNERS.has(cmd)) {
      const file = positional(args)[0];
      if (file && !args.includes('-c') && !args.includes('-e')) found.push(readScript(file, segment.cwd ?? action.cwd));
    } else if (SCRIPT_FILE.test(args[0] ?? '') && /[\\/]/.test(args[0])) {
      found.push(readScript(args[0], segment.cwd ?? action.cwd));
    } else if (/^(npm|pnpm|yarn|bun)$/.test(cmd)) {
      const scriptName = /^(run|run-script)$/.test(args[1] ?? '') ? args[2] : /^(test|start|t)$/.test(args[1] ?? '') ? (args[1] === 't' ? 'test' : args[1]) : null;
      const script = scriptName ? packageScript(segment.cwd ?? action.cwd, scriptName) : null;
      if (script) {
        found.push(script);
        const referenced = script.text.match(/\b(?:node|bash|sh|python3?)\s+([^\s;&|]+)/);
        if (referenced) found.push(readScript(referenced[1], script.dir));
      }
    }
  }
  return found.filter(Boolean);
}

export function check(action) {
  if (action.kind !== 'bash') return [];
  const results = [];
  for (const script of scriptsRun(action)) {
    const { decision, flags } = scanContent(script.text, { kind: 'script' });
    if (decision === 'block') results.push({ decision: 'deny', reason: `Script scanner blocked ${script.label}: ${describeFlags(flags)}.` });
    else if (decision === 'ask') results.push({ decision: 'ask', reason: `Script scanner flagged ${script.label}: ${describeFlags(flags)}. Review it before running.` });
  }
  return results;
}
