// Guards protect themselves: hook configs, guard scripts, CI, agent and skill files.
// Subagents are denied; the main (lead/orchestrator) session must ask the user.
// Backups are read-only for everyone.
import { matchesAny } from '../lib/glob.mjs';
import { bashWriteTargets } from '../lib/actions.mjs';
import { isProtected, loadOwnership } from '../lib/repo.mjs';

export const name = 'guards-protected';

function protectedDecision(action, path) {
  if (matchesAny(path, loadOwnership().readonly ?? [])) return { decision: 'deny', reason: `${path} is read-only (backups).` };
  if (!isProtected(path)) return null;
  return action.isSubagent
    ? { decision: 'deny', reason: `${path} is a protected guard/config file; agents MUST NOT edit it (skill guard-blocked).` }
    : { decision: 'ask', reason: `${path} is a protected guard/config file. Change it only with user approval (skill guard-maintenance).` };
}

export function check(action) {
  const results = [];
  if (action.kind === 'write' && action.path) results.push(protectedDecision(action, action.path));
  if (action.kind !== 'bash') return results.filter(Boolean);

  for (const target of bashWriteTargets(action)) if (target.path) results.push(protectedDecision(action, target.path));
  for (const segment of action.segments) {
    const { name: cmd, args } = segment;
    if (args.includes('--no-verify') || (cmd === 'git' && args[1] === 'commit' && args.includes('-n'))) {
      results.push({ decision: 'deny', reason: '--no-verify skips the git guards; it is never allowed.' });
    }
    if (cmd !== 'git') continue;
    const joined = args.join(' ');
    const hooksPath = joined.match(/core\.hookspath(?:[ =]+(\S+))?/i);
    if (hooksPath && (args.includes('--unset') || args.includes('--unset-all') || (hooksPath[1] && hooksPath[1] !== '.githooks'))) {
      results.push({ decision: 'deny', reason: 'core.hooksPath must stay ".githooks" (guards protect themselves).' });
    }
    if (/\bupdate-index\b.*--(skip-worktree|assume-unchanged)/.test(joined)) {
      results.push({ decision: 'deny', reason: 'Hiding file changes from git (skip-worktree/assume-unchanged) is not allowed.' });
    }
  }
  return results.filter(Boolean);
}
