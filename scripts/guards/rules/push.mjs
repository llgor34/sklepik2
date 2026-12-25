// Git push: never to main, never forced, never deleting. Task branches can be pushed any time.
// The pre-push git hook checks the same on the real refs (guard.mjs).
import { flagSet, isLongOption, positional } from '../lib/shell.mjs';
import { isMain } from '../lib/repo.mjs';

export const name = 'git-push';

const GLOBAL_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--super-prefix', '--config-env']);
const PUSH_WITH_VALUE = new Set(['-o', '--push-option', '--receive-pack', '--exec', '--repo']);
const REFUSED = ['--force', '--force-with-lease', '--force-if-includes', '--mirror', '--all', '--branches', '--delete', '--prune'];
const deny = (reason) => ({ decision: 'deny', reason });

// Arguments from "push" on, or null when the segment is not a git push.
function pushArgs(args) {
  let index = 1;
  while (args[index]?.startsWith('-')) index += GLOBAL_WITH_VALUE.has(args[index]) ? 2 : 1;
  return args[index] === 'push' ? args.slice(index) : null;
}

function checkPush(rest, branch) {
  const args = rest.filter((arg, index) => !PUSH_WITH_VALUE.has(rest[index - 1]));
  const flags = flagSet(args);
  if (flags.has('-f') || flags.has('-d') || args.some((arg) => REFUSED.some((option) => isLongOption(arg, option)))) {
    return deny('Force push, mirror, delete and --all pushes are not allowed.');
  }
  const refspecs = positional(args).slice(1);
  if (refspecs.some((spec) => spec.startsWith('+') || spec.startsWith(':'))) return deny('Forced (+) or deleting (:) refspecs are not allowed.');
  const targets = refspecs.length ? refspecs.map((spec) => spec.split(':').pop()) : ['HEAD'];
  if (targets.some((target) => isMain(target === 'HEAD' || target === '@' ? branch : target))) return deny('Pushing to main is not allowed; push a branch and open a pull request.');
  return null;
}

export function check(action, { branch }) {
  if (action.kind !== 'bash') return [];
  return action.segments
    .filter((segment) => segment.name === 'git')
    .map((segment) => pushArgs(segment.args))
    .filter(Boolean)
    .map((rest) => checkPush(rest, branch))
    .filter(Boolean);
}
