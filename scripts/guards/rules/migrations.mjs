// Frozen migrations (spec §14): a Flyway migration that exists on main is applied
// and MUST NOT change. New DROP TABLE / DROP COLUMN needs user approval.
import { bashWriteTargets } from '../lib/actions.mjs';
import { matchesAny } from '../lib/glob.mjs';
import { git, loadOwnership } from '../lib/repo.mjs';

export const name = 'frozen-migrations';

export const DROP_STATEMENT = /\bdrop\s+(table|column)\b|\balter\s+table\b[^;]*\bdrop\b(?!\s+(constraint|index|foreign|primary|default))/i;

export function isMigration(path) {
  return Boolean(path) && matchesAny(path, loadOwnership().groups?.migrations ?? []);
}

export function onMain(path) {
  for (const ref of ['origin/main', 'main']) {
    if (git(['cat-file', '-e', `${ref}:${path}`], { allowFail: true }) !== null) return true;
  }
  return false;
}

export function check(action) {
  const results = [];
  const frozen = (path) => ({ decision: 'deny', reason: `${path} is an applied migration (on main) and is frozen. Add a new migration instead.` });
  if (action.kind === 'write' && isMigration(action.path)) {
    if (onMain(action.path)) results.push(frozen(action.path));
    else if (DROP_STATEMENT.test(action.added ?? '')) results.push({ decision: 'ask', reason: `New DROP TABLE/COLUMN in ${action.path} needs user approval (data loss).` });
  }
  if (action.kind === 'bash') {
    for (const target of bashWriteTargets(action)) if (isMigration(target.path) && onMain(target.path)) results.push(frozen(target.path));
  }
  return results;
}
