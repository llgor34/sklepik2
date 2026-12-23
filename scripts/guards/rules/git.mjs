// Pipeline and Git (spec §11 push rule, §14): no push or merge before the pipeline is complete,
// no direct commits to main, no force push / reset --hard / clean, task branch names.
// Subagents may only run read-only git commands (allow-list).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { flagSet, isLongOption, positional } from '../lib/shell.mjs';
import { TASK_BRANCH, pipelineProblems, taskNumber, toNativePath } from '../lib/repo.mjs';

export const name = 'pipeline-git';

const SUBAGENT_READ_ONLY = new Set(['status', 'diff', 'log', 'show', 'blame', 'grep', 'ls-files', 'ls-tree', 'rev-parse', 'describe', 'shortlog', 'cat-file', 'merge-base', 'rev-list', 'name-rev', 'for-each-ref', 'help', 'version', 'whatchanged', 'annotate', 'diff-tree', 'show-ref']);
const MAIN = /^(refs\/heads\/)?(main|master)$/;
// Refs the trusted guard copy is read from (guard.sh): moving them would swap the guards (SEC-003).
const TRUSTED_REF = /^(refs\/heads\/|refs\/remotes\/origin\/|remotes\/origin\/|origin\/)?(main|master)$/i;
const GLOBAL_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--super-prefix', '--config-env', '--list-cmds']);
const BRANCH_READ_FLAGS = ['-d', '-D', '--delete', '-m', '-M', '--move', '-c', '-C', '--copy', '-l', '--list', '-a', '--all', '-r', '--remotes', '--show-current', '-v', '-vv', '--verbose', '--merged', '--no-merged', '--contains', '--no-contains', '--points-at', '-u', '--set-upstream-to', '--unset-upstream', '--format', '--sort', '--edit-description', '--column', '--no-column'];
const FORCE_OPTIONS = ['--force', '--force-with-lease', '--force-if-includes', '--mirror', '--all', '--delete', '--prune'];
const deny = (reason) => ({ decision: 'deny', reason });

function gitSubcommand(args) {
  let index = 1;
  while (index < args.length && args[index].startsWith('-')) {
    const option = args[index].split('=')[0];
    index += GLOBAL_WITH_VALUE.has(option) && !args[index].includes('=') ? 2 : 1;
  }
  return { sub: args[index] ?? '', rest: args.slice(index) };
}

function pushGate(ctx, label, branch = ctx.branch) {
  const problems = pipelineProblems(ctx.tasks(), branch);
  if (problems.length) return deny(`${label} denied: pipeline not complete for ${branch} — ${problems.join('; ')}. No override (spec §11).`);
  return { decision: 'ask', reason: `Stage 8: ${label} of TASK-${taskNumber(branch)} (${branch}). All stages passed; confirm with the user.` };
}

function checkPush(rest, ctx) {
  const flags = flagSet(rest);
  if (flags.has('-f') || flags.has('-d') || rest.some((arg) => FORCE_OPTIONS.some((option) => isLongOption(arg, option)))) {
    return deny('Force push, mirror, delete and --all pushes are never allowed.');
  }
  const refspecs = positional(rest).slice(1);
  if (refspecs.some((spec) => spec.startsWith('+') || spec.startsWith(':'))) return deny('Forced (+) or deleting (:) refspecs are never allowed.');
  if (refspecs.some((spec) => MAIN.test(spec.split(':').pop()))) return deny('Pushing to main is never allowed; merge through a pull request.');
  const source = refspecs[0]?.split(':')[0];
  return pushGate(ctx, 'git push', source && source !== 'HEAD' ? source.replace(/^refs\/heads\//, '') : ctx.branch);
}

function checkBranchName(sub, rest) {
  const flags = flagSet(rest);
  let branch = null;
  if (sub === 'checkout' && (flags.has('-b') || flags.has('-B'))) branch = rest[rest.findIndex((arg) => arg === '-b' || arg === '-B') + 1];
  if (sub === 'switch' && (flags.has('-c') || flags.has('-C') || flags.has('--create'))) branch = rest[rest.findIndex((arg) => /^(-c|-C|--create)$/.test(arg)) + 1];
  if (sub === 'branch' && !BRANCH_READ_FLAGS.some((flag) => flags.has(flag))) branch = positional(rest)[0] ?? null;
  if (branch && !TASK_BRANCH.test(branch)) return deny(`Branch "${branch}" must be named task/NNN-short-name (e.g. task/014-orders-status).`);
  if (sub === 'branch' && (flags.has('-D') || flags.has('-d') || flags.has('-m') || flags.has('-M')) && positional(rest).some((name) => TRUSTED_REF.test(name))) {
    return deny('Deleting or renaming main is never allowed.');
  }
  if (sub === 'branch' && (flags.has('-f') || flags.has('--force')) && positional(rest).some((name) => MAIN.test(name))) return deny('Moving main is never allowed.');
  return null;
}

// The commit message an Orchestrator session passes with -m / -F (null = editor).
function commitMessage(rest, cwd) {
  const parts = [];
  rest.forEach((arg, index) => {
    if (arg === '-m' || arg === '--message') parts.push(rest[index + 1] ?? '');
    else if (/^-m./.test(arg)) parts.push(arg.slice(2));
    else if (arg.startsWith('--message=')) parts.push(arg.slice(10));
    else if ((arg === '-F' || arg === '--file') && rest[index + 1] && rest[index + 1] !== '-') {
      const file = resolve(toNativePath(cwd ?? '.'), toNativePath(rest[index + 1]));
      parts.push(existsSync(file) ? readFileSync(file, 'utf8') : '');
    }
  });
  const usesStdin = rest.some((arg, index) => (arg === '-F' || arg === '--file') && rest[index + 1] === '-');
  return usesStdin ? null : parts.length ? parts.join('\n\n') : null;
}

function checkCommit(action, rest, ctx, cwd) {
  if (MAIN.test(ctx.branch ?? '')) return deny('No direct commits to main: create task/NNN-short-name first.');
  if (action.role === 'lead') return null;
  const message = commitMessage(rest, cwd);
  if (message === null) return deny('Orchestrator commits need the message on the command line (-m / -F file) with a "Role: <agent>" trailer.');
  const roles = [...message.matchAll(/^Role:\s*([a-z-]+)\s*$/gim)].map((match) => match[1].toLowerCase());
  if (roles.length !== 1) return deny('Orchestrator commits need exactly one "Role: <agent>" trailer: one commit per agent\'s output (git add only that agent\'s paths).');
  if (roles[0] === 'lead') return deny('Only the human Lead commits as "Role: lead"; use the role of the agent whose output this is.');
  return null;
}

function checkGit(action, segment, ctx) {
  const { sub, rest } = gitSubcommand(segment.args);
  if (action.isSubagent && !(SUBAGENT_READ_ONLY.has(sub) || (sub === 'branch' && checkBranchName(sub, rest) === null && !positional(rest).length) || (sub === 'config' && rest.some((arg) => /^--(get|get-all|list|get-regexp)$|^-l$/.test(arg))) || (sub === 'stash' && /^(list|show)$/.test(rest[1] ?? '')))) {
    return deny(`Agents only run read-only git commands (status, diff, log, show…), not "git ${sub}". The Orchestrator commits, switches branches and pushes. Write a handoff note instead.`);
  }
  const flags = flagSet(rest);
  if (sub === 'push') return checkPush(rest, ctx);
  if (sub === 'commit') return checkCommit(action, rest, ctx, segment.cwd);
  if (sub === 'reset' && rest.some((arg) => isLongOption(arg, '--hard', 4))) return deny('git reset --hard is never allowed (it destroys work).');
  if (sub === 'clean' && (flags.has('-f') || rest.some((arg) => isLongOption(arg, '--force')))) return deny('git clean -f… is never allowed (it deletes untracked work).');
  if (/^(filter-branch|filter-repo|replace)$/.test(sub) || (sub === 'reflog' && /^(expire|delete)$/.test(rest[1] ?? ''))) return deny(`git ${sub} rewrites history; not allowed.`);
  if (sub === 'update-ref' || sub === 'symbolic-ref') return positional(rest).some((ref) => TRUSTED_REF.test(ref) || ref === 'HEAD') || flags.has('-d') ? deny(`git ${sub} on main/origin/main/HEAD is not allowed.`) : null;
  if (sub === 'fetch' && positional(rest).some((spec) => spec.includes(':') && TRUSTED_REF.test(spec.slice(spec.lastIndexOf(':') + 1)))) return deny('git fetch into main or origin/main is not allowed (the guards are read from there); use plain "git fetch".');
  if (sub === 'tag' && positional(rest).some((name) => TRUSTED_REF.test(name))) return deny('A tag named like main would shadow it; not allowed.');
  return checkBranchName(sub, rest);
}

function checkGh(action, args, ctx) {
  const words = args.filter((arg) => !arg.startsWith('-'));
  const joined = args.join(' ');
  if (words.includes('pr') && words.includes('merge')) return action.isSubagent ? deny('Only the Orchestrator merges.') : pushGate(ctx, 'gh pr merge');
  if (words[1] !== 'api') {
    if (/^gh (repo (edit|delete|rename|archive)|secret|ruleset|variable|workflow (disable|enable))\b/.test(joined)) {
      return action.isSubagent ? deny('Agents MUST NOT change repository settings.') : { decision: 'ask', reason: 'Repository settings change; confirm with the user.' };
    }
    return null;
  }
  const method = joined.match(/(?:-X|--method)[ =]?(\w+)/)?.[1]?.toUpperCase() ?? (/\s(-f|-F|--field|--raw-field|--input)\b/.test(joined) ? 'POST' : 'GET');
  if (method === 'GET') return null;
  if (action.isSubagent) return deny('Agents MUST NOT change anything on GitHub through the API.');
  if (/pulls\/\d+\/merge|\/merges\b|git\/refs|\/contents\//.test(joined)) return pushGate(ctx, 'GitHub API merge/ref change');
  return { decision: 'ask', reason: `GitHub API ${method} changes the repository or its settings; confirm with the user.` };
}

export function check(action, ctx) {
  if (action.kind !== 'bash') return [];
  const results = [];
  for (const segment of action.segments) {
    if (segment.name === 'git') results.push(checkGit(action, segment, ctx));
    if (segment.name === 'gh') results.push(checkGh(action, segment.args, ctx));
  }
  return results.filter(Boolean);
}
