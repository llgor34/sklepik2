// Secrets and data (spec §14): no reading/writing .env, keys or secret files (directly,
// through globs, Grep globs, symlinks or tools that print them); no secret values written
// into files; no access to non-local databases.
import { bashPathTokens } from '../lib/actions.mjs';
import { shellGlobCouldMatch } from '../lib/glob.mjs';
import { SECRET_NAMES, findSecretValues, isSecretFile } from '../lib/patterns.mjs';
import { flagSet } from '../lib/shell.mjs';

export const name = 'secrets';

const DB_CLIENTS = new Set(['mysql', 'mariadb', 'mysqldump', 'mariadb-dump', 'mysqladmin', 'mariadb-admin', 'flyway']);
const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|::1|host\.docker\.internal|breakpoint-mariadb|mariadb|db)$/i;
const deny = (reason) => ({ decision: 'deny', reason });

function dbHost(args) {
  for (let i = 1; i < args.length; i++) {
    const inline = args[i].match(/^(?:--host=|-h)(.+)$/);
    if (inline) return inline[1];
    if (args[i] === '-h' || args[i] === '--host') return args[i + 1];
    const url = args[i].match(/jdbc:\w+:\/\/([^:/]+)/);
    if (url) return url[1];
  }
  return null;
}

const touchesSecret = (token) => isSecretFile(token) || shellGlobCouldMatch(token, SECRET_NAMES);

// Docker commands that print environment values (DB passwords from db/.env).
function printsContainerSecrets(args) {
  const joined = args.join(' ');
  if (/^docker(-compose)?\b/.test(joined) && /\bcompose\b.*\bconfig\b|^docker-compose\b.*\bconfig\b/.test(joined)) return 'docker compose config prints values from .env';
  if (/^docker\s+(inspect|container inspect)\b/.test(joined)) return 'docker inspect prints container environment (passwords)';
  if (/^docker\s+(exec|compose\s+exec)\b/.test(joined) && /\b(env|printenv|set|export)\s*$|\/proc\/\d*\/?\w*\/?environ/.test(joined)) return 'printing the container environment shows passwords';
  return null;
}

function checkReadOrWrite(action) {
  const results = [];
  for (const candidate of [action.rawPath, action.realPath]) {
    if (candidate && isSecretFile(String(candidate))) {
      results.push(deny(`Secret files (.env, keys, credentials) MUST NOT be read or written by agents: ${action.rawPath}. Use .env.example for structure.`));
      break;
    }
  }
  for (const pattern of [action.glob, action.pattern].filter(Boolean)) {
    if (touchesSecret(pattern) || /(^|[/{,])\.env\b(?!\.example)/i.test(pattern)) results.push(deny(`Search pattern "${pattern}" could read secret files (.env, keys).`));
  }
  return results;
}

function checkWriteContent(action) {
  const found = findSecretValues(action.added ?? '');
  if (!found.length) return [];
  const onlyHeuristic = found.every((item) => item.id === 'hardcoded-secret');
  const labels = found.map((item) => item.label).join(', ');
  if (onlyHeuristic && /\.md$/i.test(action.path ?? action.rawPath ?? '')) {
    return [{ decision: 'ask', reason: `Markdown contains a secret-looking value (${labels}). Fine if it is an invented example; never paste real credentials.` }];
  }
  return [deny(`Content looks like a real secret (${labels}). Use environment variables and invented test data.`)];
}

export function check(action) {
  const results = [];
  if (action.kind === 'read' || action.kind === 'write') results.push(...checkReadOrWrite(action));
  if (action.kind === 'write') results.push(...checkWriteContent(action));
  if (action.kind !== 'bash') return results;

  const secretTokens = bashPathTokens(action).filter(touchesSecret);
  if (secretTokens.length) results.push(deny(`Commands MUST NOT touch secret files: ${secretTokens.join(', ')}.`));
  for (const segment of action.segments) {
    const leak = printsContainerSecrets(segment.args);
    if (leak) results.push(action.isSubagent ? deny(`${leak}.`) : { decision: 'ask', reason: `${leak}; confirm it is needed.` });
    if (!DB_CLIENTS.has(segment.name)) continue;
    const host = dbHost(segment.args);
    if (host && !LOCAL_HOSTS.test(host)) results.push(deny(`Database access only to the local dev database; "${host}" is not local (no production database access).`));
    if (flagSet(segment.args).has('-p') && segment.args.some((arg) => /^-p.+/.test(arg) || /^--password=.+/.test(arg))) {
      results.push(deny('Do not put database passwords on the command line; use the dev defaults from db/.env.example via docker exec.'));
    }
  }
  return results;
}
