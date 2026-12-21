// Pipeline and Git (spec §11 push rule, §14): no push before the pipeline is complete,
// no direct commits to main, no force push / reset --hard / clean, task branch names.
import { flagSet, positional } from '../lib/shell.mjs';
import { TASK_BRANCH, pipelineProblems, taskNumber } from '../lib/repo.mjs';

export const name = 'pipeline-git';

const SUBAGENT_DENIED = new Set(['commit', 'push', 'merge', 'rebase', 'reset', 'cherry-pick', 'revert', 'checkout', 'switch', 'branch', 'tag', 'pull', 'stash', 'am', 'filter-branch', 'update-ref', 'worktree']);
const MAIN = /^(refs\/heads\/)?(main|master)$/;

function gitSubcommand(args) {
  let index = 1;
  while (index < args.length && args[index].startsWith('-')) index += /^(-C|-c|--git-dir|--work-tree)$/.test(args[index]) ? 2 : 1;
  return { sub: args[index] ?? '', rest: args.slice(index) };
}

function pushGate(action, ctx, label, branch = ctx.branch) {
  const problems = pipelineProblems(ctx.tasks(), branch);
  if (problems.length) {
    return { decision: 'deny', reason: `${label} denied: pipeline not complete for ${branch} — ${problems.join('; ')}. No override (spec §11).` };
  }
  return { decision: 'ask', reason: `Stage 8: ${label} of TASK-${taskNumber(branch)} (${branch}). All stages passed; confirm with the user.` };
}

function checkPush(action, rest, ctx) {
  const flags = flagSet(rest);
  if (['--force', '-f', '--force-with-lease', '--force-if-includes', '--mirror', '--all', '--delete', '-d', '--prune'].some((flag) => flags.has(flag))) {
    return { decision: 'deny', reason: 'Force push, mirror, delete and --all pushes are never allowed.' };
  }
  const refspecs = positional(rest).slice(1);
  if (refspecs.some((spec) => spec.startsWith('+') || spec.startsWith(':'))) return { decision: 'deny', reason: 'Forced (+) or deleting (:) refspecs are never allowed.' };
  if (refspecs.some((spec) => MAIN.test(spec.split(':').pop()))) return { decision: 'deny', reason: 'Pushing to main is never allowed; merge through a pull request.' };
  const source = refspecs[0]?.split(':')[0];
  return pushGate(action, ctx, 'git push', source && source !== 'HEAD' ? source.replace(/^refs\/heads\//, '') : ctx.branch);
}

function checkBranchName(sub, rest) {
  const flags = flagSet(rest);
  let name = null;
  if (sub === 'checkout' && (flags.has('-b') || flags.has('-B'))) name = rest[rest.findIndex((arg) => arg === '-b' || arg === '-B') + 1];
  if (sub === 'switch' && (flags.has('-c') || flags.has('-C') || flags.has('--create'))) name = rest[rest.findIndex((arg) => /^(-c|-C|--create)$/.test(arg)) + 1];
  if (sub === 'branch' && !['-d', '-D', '--delete', '-m', '-M', '-l', '--list', '-a', '-r', '--show-current', '-v', '-vv'].some((flag) => flags.has(flag))) {
    name = positional(rest)[0] ?? null;
  }
  if (name && !TASK_BRANCH.test(name)) return { decision: 'deny', reason: `Branch "${name}" must be named task/NNN-short-name (e.g. task/014-orders-status).` };
  if ((sub === 'branch' && (flags.has('-D') || flags.has('-d'))) && positional(rest).some((branch) => MAIN.test(branch))) {
    return { decision: 'deny', reason: 'Deleting main is never allowed.' };
  }
  return null;
}

function checkGit(action, args, ctx) {
  const { sub, rest } = gitSubcommand(args);
  if (action.isSubagent && SUBAGENT_DENIED.has(sub)) {
    return { decision: 'deny', reason: `Agents do not run "git ${sub}"; the Orchestrator commits, switches branches and pushes. Write a handoff note instead.` };
  }
  const flags = flagSet(rest);
  if (sub === 'push') return checkPush(action, rest, ctx);
  if (sub === 'commit' && MAIN.test(ctx.branch ?? '')) return { decision: 'deny', reason: 'No direct commits to main: create task/NNN-short-name first.' };
  if (sub === 'reset' && flags.has('--hard')) return { decision: 'deny', reason: 'git reset --hard is never allowed (it destroys work).' };
  if (sub === 'clean' && (flags.has('-f') || flags.has('--force'))) return { decision: 'deny', reason: 'git clean -f… is never allowed (it deletes untracked work).' };
  if (sub === 'filter-branch' || sub === 'filter-repo' || (sub === 'reflog' && rest.includes('expire'))) return { decision: 'deny', reason: `git ${sub} rewrites history; not allowed.` };
  if (sub === 'update-ref' && flags.has('-d')) return { decision: 'deny', reason: 'Deleting refs is not allowed.' };
  return checkBranchName(sub, rest);
}

function checkGh(action, args, ctx) {
  const joined = args.join(' ');
  if (/^gh pr merge\b/.test(joined)) return action.isSubagent ? { decision: 'deny', reason: 'Only the Orchestrator merges.' } : pushGate(action, ctx, 'gh pr merge');
  if (/^gh api\b/.test(joined) && /(branches\/[^/\s]+\/protection|rulesets|hooks|actions\/permissions)/.test(joined) && !/(-X|--method)\s+GET/i.test(joined) && /(-X|--method|-f|-F|--input)\b/.test(joined)) {
    return action.isSubagent ? { decision: 'deny', reason: 'Agents MUST NOT change repository protection.' } : { decision: 'ask', reason: 'This changes GitHub branch protection / rulesets (guards). Confirm with the user.' };
  }
  if (/^gh (repo edit|secret|ruleset|workflow (disable|enable))\b/.test(joined)) {
    return action.isSubagent ? { decision: 'deny', reason: 'Agents MUST NOT change repository settings.' } : { decision: 'ask', reason: 'Repository settings change; confirm with the user.' };
  }
  return null;
}

export function check(action, ctx) {
  if (action.kind !== 'bash') return [];
  const results = [];
  for (const segment of action.segments) {
    if (segment.name === 'git') results.push(checkGit(action, segment.args, ctx));
    if (segment.name === 'gh') results.push(checkGh(action, segment.args, ctx));
  }
  return results.filter(Boolean);
}
