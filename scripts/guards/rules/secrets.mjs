// Secrets and data (spec §14): no reading/writing .env, keys or secret files;
// no secret values written into files; no access to non-local databases.
import { bashPathTokens } from '../lib/actions.mjs';
import { findSecrets, isSecretFile } from '../lib/patterns.mjs';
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

export function check(action) {
  const results = [];
  if ((action.kind === 'read' || action.kind === 'write') && isSecretFile(String(action.rawPath ?? '').replace(/\\/g, '/'))) {
    results.push(deny(`Secret files (.env, keys, credentials) MUST NOT be read or written by agents: ${action.rawPath}. Use .env.example for structure.`));
  }
  if (action.kind === 'write') {
    const secrets = findSecrets(action.added ?? '');
    if (secrets.length) results.push(deny(`Content looks like a real secret (${secrets.join(', ')}). Use environment variables and invented test data.`));
  }
  if (action.kind !== 'bash') return results;

  const secretTokens = bashPathTokens(action).filter((token) => isSecretFile(token.replace(/\\/g, '/')));
  if (secretTokens.length) results.push(deny(`Commands MUST NOT touch secret files: ${secretTokens.join(', ')}.`));
  for (const segment of action.segments) {
    if (!DB_CLIENTS.has(segment.name)) continue;
    const host = dbHost(segment.args);
    if (host && !LOCAL_HOSTS.test(host)) results.push(deny(`Database access only to the local dev database; "${host}" is not local (no production database access).`));
    if (flagSet(segment.args).has('-p') && segment.args.some((arg) => /^-p.+/.test(arg) || /^--password=.+/.test(arg))) {
      results.push(deny('Do not put database passwords on the command line; use the dev defaults from db/.env.example via docker exec.'));
    }
  }
  return results;
}
