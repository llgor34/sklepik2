// Guards protect themselves: hook configs, guard scripts, CI, agent and skill files, git
// config. Subagents are denied; the main (lead/orchestrator) session must ask the user.
// Backups are read-only for everyone.
import { matchesAny } from '../lib/glob.mjs';
import { bashWriteTargets } from '../lib/actions.mjs';
import { isProtected, loadOwnership } from '../lib/repo.mjs';
import { changesApprovals, isApprovalsFile, mentionsApprovalsFile } from '../lib/plan.mjs';
import { flagSet, isLongOption } from '../lib/shell.mjs';

export const name = 'guards-protected';

function protectedDecision(action, path) {
  if (matchesAny(path, loadOwnership().readonly ?? [])) return { decision: 'deny', reason: `${path} is read-only (backups).` };
  if (!isProtected(path)) return null;
  return action.isSubagent
    ? { decision: 'deny', reason: `${path} is a protected guard/config file; agents MUST NOT edit it (skill guard-blocked).` }
    : { decision: 'ask', reason: `${path} is a protected guard/config file. Change it only with user approval (skill guard-maintenance).` };
}

const deny = (reason) => ({ decision: 'deny', reason });

// "git config core.hooksPath X" / "--unset core.hooksPath": only ".githooks" is allowed.
function hooksPathChange(args) {
  const keyIndex = args.findIndex((arg) => /^core\.hookspath$/i.test(arg));
  if (keyIndex < 0) return null;
  if (args.some((arg) => /^--(unset|unset-all|remove-section)$/.test(arg))) return deny('core.hooksPath MUST NOT be unset (guards protect themselves).');
  const value = args[keyIndex + 1];
  if (value !== undefined && value !== '.githooks') return deny('core.hooksPath must stay ".githooks" (guards protect themselves).');
  return null;
}

function checkGitConfig(action, args) {
  const results = [hooksPathChange(args)];
  const keyIndex = args.findIndex((arg, index) => index > 1 && !arg.startsWith('-'));
  const key = (args[keyIndex] ?? '').toLowerCase();
  const isRead = args[keyIndex + 1] === undefined || args.some((arg) => /^--(get|get-all|get-regexp|list|show-origin)$/.test(arg) || arg === '-l');
  if (!isRead && /^(include|includeif)\./.test(key)) results.push(deny('git config include.* can load hidden hook settings; not allowed.'));
  if (!isRead && /^alias\./.test(key)) results.push(action.isSubagent ? deny('Agents MUST NOT define git aliases.') : { decision: 'ask', reason: 'A git alias can hide commands from the guards; confirm with the user.' });
  return results;
}

const APPROVALS_ONLY_USER = 'Plan approvals are made only by the user, in their own terminal (guard.sh approve NNN); agents MUST NOT create, change or revoke them.';

export function check(action) {
  const results = [];
  if (action.kind === 'write' && (isApprovalsFile(action.rawPath) || isApprovalsFile(action.realPath))) results.push(deny(APPROVALS_ONLY_USER));
  if (action.kind === 'write' && action.path) results.push(protectedDecision(action, action.path));
  if (action.kind !== 'bash') return results.filter(Boolean);

  if (mentionsApprovalsFile(action.command)) results.push(deny(APPROVALS_ONLY_USER));
  for (const target of bashWriteTargets(action)) {
    if (isApprovalsFile(target.raw)) results.push(deny(APPROVALS_ONLY_USER));
    // A .git folder outside this checkout is the main repository of a linked worktree (SEC-021).
    if (target.path === null && /(^|[\\/])\.git([\\/]|$)/i.test(target.raw)) results.push(protectedDecision(action, '.git/'));
    if (target.path) results.push(protectedDecision(action, target.path));
  }
  for (const segment of action.segments) {
    const { name: cmd, args, env } = segment;
    if (changesApprovals(segment)) results.push(deny(APPROVALS_ONLY_USER));
    const flags = flagSet(args);
    if (args.some((arg) => isLongOption(arg, '--no-verify', 6)) || (cmd === 'git' && args.includes('commit') && flags.has('-n'))) {
      results.push(deny('--no-verify skips the git guards; it is never allowed.'));
    }
    if (env.some((assignment) => /^(GIT_(CONFIG|DIR|WORK_TREE|INDEX_FILE|EXEC_PATH|OBJECT_DIRECTORY|ALTERNATE)|GUARD_|XDG_CACHE_HOME=|HOME=|NODE_OPTIONS=)/.test(assignment))) {
      results.push(deny('GIT_CONFIG_*/GIT_DIR/GUARD_*/HOME-style variables can switch off or redirect the guards; not allowed.'));
    }
    if (cmd !== 'git') continue;
    args.forEach((arg, index) => {
      const value = arg === '-c' ? args[index + 1] ?? '' : arg.startsWith('--config-env') ? arg : null;
      if (value !== null && /^(alias\.|core\.|include|includeif)/i.test(value.replace(/^--config-env=?/, ''))) {
        results.push(deny(`git -c ${value.split('=')[0]} overrides hooks/aliases; not allowed.`));
      }
    });
    if (args.includes('config')) results.push(...checkGitConfig(action, args));
    if (/\bupdate-index\b.*--(skip-worktree|assume-unchanged)/.test(args.join(' '))) {
      results.push(deny('Hiding file changes from git (skip-worktree/assume-unchanged) is not allowed.'));
    }
  }
  return results.filter(Boolean);
}
