// Destructive commands (spec §14): rm -rf only in build output folders; no volume
// removal; no DROP/TRUNCATE from the shell; no flyway clean.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, toNativePath } from '../lib/repo.mjs';
import { flagSet, positional } from '../lib/shell.mjs';

export const name = 'destructive';

const BUILD_DIRS = new Set(['target', 'dist', 'node_modules']);
const deny = (reason) => ({ decision: 'deny', reason });

// True when the path is inside target/, dist/ or node_modules/. Globs are allowed only
// after the build folder (dist/* yes, */dist no); variables and ~ never.
function insideBuildDir(raw) {
  if (/[$`]|^~/.test(raw)) return false;
  const parts = raw.replace(/\\/g, '/').split('/').filter((part) => part && part !== '.');
  if (parts.includes('..')) return false;
  const buildIndex = parts.findIndex((part) => BUILD_DIRS.has(part));
  const globIndex = parts.findIndex((part) => /[*?[]/.test(part));
  return buildIndex >= 0 && (globIndex < 0 || globIndex > buildIndex);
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

function readSqlFile(raw, cwd) {
  try {
    const file = resolve(toNativePath(cwd ?? ROOT), toNativePath(raw));
    if (!existsSync(file) || statSync(file).size > 5 * 1024 * 1024) return 'DROP unknown-input';
    return readFileSync(file, 'utf8');
  } catch {
    return 'DROP unknown-input';
  }
}

// SQL text that reaches a database client: its arguments (-e '…', docker exec … mariadb …),
// heredoc bodies, and whatever is piped into it.
function sqlSentToDatabase(segments) {
  const texts = [];
  segments.forEach((segment, index) => {
    const clientAt = segment.args.findIndex((arg) => DB_CLIENT.test(arg.replace(/^.*[\\/]/, '')));
    if (clientAt < 0 || (clientAt > 0 && segment.name !== 'docker' && segment.name !== 'podman')) return;
    texts.push(segment.args.slice(clientAt + 1).join(' '), ...segment.heredocs.map((heredoc) => heredoc.text));
    for (const input of segment.inputs) texts.push(readSqlFile(input, segment.cwd));
    if (segment.pipedFrom && segments[index - 1]) texts.push(segments[index - 1].args.join(' '));
  });
  return texts;
}
