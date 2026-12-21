// Destructive commands (spec §14): rm -rf only in build output folders; no volume
// removal; no DROP/TRUNCATE from the shell; no flyway clean.
import { flagSet, positional } from '../lib/shell.mjs';

export const name = 'destructive';

const BUILD_DIRS = new Set(['target', 'dist', 'node_modules']);
const deny = (reason) => ({ decision: 'deny', reason });

function insideBuildDir(raw) {
  if (/[$*?`]|^~/.test(raw)) return false;
  const parts = raw.replace(/\\/g, '/').split('/').filter((part) => part && part !== '.');
  if (parts.includes('..')) return false;
  return parts.some((part) => BUILD_DIRS.has(part));
}

function recursiveDelete(segment) {
  const { name: cmd, args } = segment;
  const flags = flagSet(args);
  if (cmd === 'rm' && (flags.has('-r') || flags.has('-R') || flags.has('--recursive'))) return positional(args);
  if (cmd === 'rmdir' && args.some((arg) => /^\/s$/i.test(arg))) return args.slice(1).filter((arg) => !arg.startsWith('/'));
  if (/^(remove-item|rm|ri|del)$/i.test(cmd) && args.some((arg) => /^-r(ecurse)?$/i.test(arg))) return args.slice(1).filter((arg) => !arg.startsWith('-'));
  if (cmd === 'find' && args.includes('-delete')) return [args[1] ?? '.'];
  return null;
}

export function check(action) {
  if (action.kind !== 'bash') return [];
  const results = [];
  for (const segment of action.segments) {
    const targets = recursiveDelete(segment);
    if (targets) {
      const bad = targets.length ? targets.filter((target) => !insideBuildDir(target)) : ['(none given)'];
      if (bad.length) results.push(deny(`Recursive delete only inside target/, dist/ or node_modules/; refused: ${bad.join(', ')}.`));
    }
    const joined = segment.args.join(' ');
    if (/^docker(-compose)?\b/.test(joined)) {
      if (/\bdown\b/.test(joined) && /(\s-v\b|--volumes|\s-[a-z]*v[a-z]*\b)/.test(joined)) results.push(deny('docker compose down -v deletes the database volume; use "down" without -v.'));
      if (/\bvolume\s+(rm|remove|prune)\b/.test(joined)) results.push(deny('Removing Docker volumes is not allowed (database data).'));
      if (/\bsystem\s+prune\b/.test(joined) && /--volumes/.test(joined)) results.push(deny('docker system prune --volumes is not allowed.'));
    }
    if (segment.name === 'flyway' && /\bclean\b/.test(joined)) results.push(deny('flyway clean drops the schema; not allowed.'));
  }
  if (sqlSentToDatabase(action.segments).some((sql) => DESTRUCTIVE_SQL.test(sql))) {
    results.push(deny('DROP/TRUNCATE from the shell is not allowed. Schema changes go through a new Flyway migration.'));
  }
  return results;
}

const DB_CLIENT = /^(mysql|mariadb|mysqladmin|mariadb-admin|psql|sqlcmd)$/i;
const DESTRUCTIVE_SQL = /\b(drop\s+(table|database|schema|column|user|view)|truncate(\s+table)?\s+[`"\w])|^drop\b|\sdrop\s+\w/i;

// SQL text that reaches a database client: its arguments (-e '…', docker exec … mariadb …),
// heredoc bodies, and whatever is piped into it.
function sqlSentToDatabase(segments) {
  const texts = [];
  segments.forEach((segment, index) => {
    const clientAt = segment.args.findIndex((arg) => DB_CLIENT.test(arg.replace(/^.*[\\/]/, '')));
    if (clientAt < 0 || (clientAt > 0 && segment.name !== 'docker' && segment.name !== 'podman')) return;
    texts.push(segment.args.slice(clientAt + 1).join(' '), ...segment.heredocs.map((heredoc) => heredoc.text));
    if (segment.pipedFrom && segments[index - 1]) texts.push(segments[index - 1].args.join(' '));
  });
  return texts;
}
