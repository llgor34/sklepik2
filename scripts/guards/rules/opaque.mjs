// Fail closed on what the guard cannot verify (TASK-001 review: SEC-001, SEC-003).
// Subagents: deny. Lead/orchestrator session: ask. The other rules still run on the parsed
// parts (e.g. a push to main inside "if …; then …; fi" is denied for everyone).
import { bashWriteTargets } from '../lib/actions.mjs';
import { ROOT, toRepoPath } from '../lib/repo.mjs';
import { positional } from '../lib/shell.mjs';

export const name = 'unverifiable';

const AGENT_CLIS = new Set(['claude', 'codex', 'gemini', 'aider', 'cursor-agent', 'copilot', 'opencode', 'goose', 'amp']);
const INTERPRETERS = new Set(['node', 'python', 'python3', 'perl', 'ruby', 'php', 'deno', 'bun', 'tsx', 'ts-node', 'pwsh', 'powershell']);
const INLINE_CODE = /^(-c|-e|-r|-p|--eval|--print|-command|-encodedcommand|-E)$/i;

function unverifiableWriter(segment) {
  const { name: cmd, args } = segment;
  if (AGENT_CLIS.has(cmd)) return `starts another AI agent (${cmd}) that would not be bound by this agent's role`;
  if (cmd === 'patch') return 'patch writes files the guard cannot see';
  if (cmd === 'ln') return 'links can disguise protected or secret files';
  if (cmd === 'tar' && args.some((arg) => /^-?[a-zA-Z]*x/.test(arg) || arg === '--extract' || arg === '--get')) return 'archive extraction writes files the guard cannot see';
  if (/^(unzip|7z|7za|bsdtar|rsync|scp|cpio)$/.test(cmd)) return `${cmd} writes files the guard cannot see`;
  if (cmd === 'git' && /^(apply|am)$/.test(args.find((arg, index) => index > 0 && !arg.startsWith('-')) ?? '')) return 'git apply/am writes files the guard cannot see';
  if (INTERPRETERS.has(cmd) && args.slice(1).some((arg) => INLINE_CODE.test(arg))) return `inline ${cmd} code can write anywhere`;
  if (INTERPRETERS.has(cmd) && segment.heredocs.length) return `${cmd} code from a heredoc can write anywhere`;
  if (/^(awk|gawk|mawk)$/.test(cmd) && args.some((arg) => /system\s*\(|print[^|]*>|-i\s*inplace/.test(arg) || arg === 'inplace')) return 'awk program writes files or runs commands';
  if (INTERPRETERS.has(cmd) || /^(bash|sh|zsh)$/.test(cmd)) {
    const file = positional(args)[0];
    if (file && toRepoPath(file, segment.cwd ?? ROOT) === null) return `runs a program from outside the repository (${file})`;
    if (!file && /^(bash|sh|zsh)$/.test(cmd) && (segment.pipedFrom || segment.inputs.length)) return 'shell reads its script from stdin';
  }
  return null;
}

export function check(action) {
  if (action.kind !== 'bash') return [];
  const reasons = [...action.opaque];
  for (const segment of action.segments) {
    const why = unverifiableWriter(segment);
    if (why) reasons.push(why);
  }
  for (const target of bashWriteTargets(action)) {
    if (target.unknown) reasons.push(`write target "${target.raw}" depends on variables or an unknown cd`);
  }
  if (!reasons.length) return [];
  const list = [...new Set(reasons)].join('; ');
  return action.isSubagent
    ? [{ decision: 'deny', reason: `The guard cannot verify this command (${list}). Use simple commands: one program per step, literal paths, no $( ), backticks, subshells, inline code or nested agents.` }]
    : [{ decision: 'ask', reason: `The guard cannot fully verify this command (${list}). Check it before running.` }];
}
