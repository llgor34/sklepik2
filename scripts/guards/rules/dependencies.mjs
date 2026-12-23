// Dependencies (spec §14, §16): installing and building are allowed; adding or
// upgrading a dependency pauses for user approval with an existence/age check.
// Lockfiles and the Maven wrapper are never written by hand.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { LOOKUP_DEADLINE_MS, dependencyChanges, mavenInfo, npmInfo } from '../lib/dependencies.mjs';
import { matchesAny } from '../lib/glob.mjs';
import { ROOT, loadOwnership } from '../lib/repo.mjs';
import { positional } from '../lib/shell.mjs';

export const name = 'dependencies';
export const usesNetwork = true;

const NODE_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const ADD = new Set(['install', 'i', 'add', 'isntall', 'in', 'ins', 'inst', 'insta', 'instal', 'isnt', 'isnta', 'isntal']);
const UPGRADE = new Set(['update', 'upgrade', 'up', 'uninstall', 'remove', 'rm', 'un', 'r', 'link']);
const GLOBAL_WITH_VALUE = new Set(['--prefix', '-C', '--dir', '--cwd', '-w', '--workspace', '--filter', '-F', '--registry', '--userconfig', '--cache', '--loglevel']);
const LOCKFILES = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/;
const DLX = new Set(['npx', 'bunx', 'pnpx']);

// packages: exact name@version specs, so an approved plan that lists them can cover the pause.
function approval(what, notes, packages = []) {
  if (notes.some((note) => /does NOT exist|not a valid/.test(note))) {
    return { decision: 'deny', reason: `${what}: ${notes.join('; ')}. Possibly a mistyped or invented package name.` };
  }
  return {
    decision: 'ask',
    packages,
    reason: `New/changed dependency needs user approval (spec §16): ${what}. ${notes.join('; ')}. Tell the user name, version, purpose and why existing deps are not enough; record approval in docs/decisions/DEPENDENCIES.md.`,
  };
}

function localBin(name) {
  return ['node_modules/.bin', 'frontend/node_modules/.bin'].some((dir) => existsSync(resolve(ROOT, dir, name)));
}

// npm/pnpm/yarn: skip global options (--prefix x, -C x …) to find the subcommand.
function managerCommand(args) {
  let index = 1;
  while (index < args.length && args[index].startsWith('-')) {
    index += GLOBAL_WITH_VALUE.has(args[index]) && !args[index].includes('=') ? 2 : 1;
  }
  const rest = args.slice(index + 1);
  const packages = [];
  for (let i = 0; i < rest.length; i++) {
    if (GLOBAL_WITH_VALUE.has(rest[i])) i++;
    else if (!rest[i].startsWith('-')) packages.push(rest[i]);
  }
  return { sub: args[index], rest, packages };
}

async function checkNode(segment, signal) {
  const { name: cmd, args } = segment;
  if (DLX.has(cmd) || (/^(pnpm|yarn)$/.test(cmd) && managerCommand(args).sub === 'dlx')) {
    const pkg = DLX.has(cmd) ? positional(args)[0] : managerCommand(args).packages[0];
    if (!pkg || localBin(pkg)) return null;
    return approval(`run not-installed package "${pkg}" via ${cmd}`, [(await npmInfo(pkg, signal)).note]);
  }
  if (cmd === 'ng' && /^(add|update)$/.test(args[1] ?? '')) return approval(`ng ${args.slice(1).join(' ')}`, ['Angular schematics change package.json']);
  if (!NODE_MANAGERS.has(cmd)) return null;
  const { sub, rest, packages } = managerCommand(args);
  if (sub === 'audit' && rest.includes('fix')) return approval(`${cmd} audit fix`, ['upgrades dependencies']);
  if (UPGRADE.has(sub)) return approval(`${cmd} ${sub} ${rest.join(' ')}`.trim(), ['changes installed dependency versions']);
  if (!ADD.has(sub) || !packages.length) return null;
  const notes = await Promise.all(packages.map(async (pkg) => `${pkg}: ${(await npmInfo(pkg, signal)).note}`));
  return approval(`${cmd} ${sub} ${packages.join(' ')}`, notes, packages);
}

function checkSystem(segment) {
  const { name: cmd, args } = segment;
  if (/^(mvn|mvnw|mvnw\.cmd)$/.test(cmd) && args.some((arg) => /^versions:(use|update|set)|^dependency:(get|copy)|^wrapper:wrapper/.test(arg))) {
    return approval(args.join(' '), ['changes or downloads Maven dependencies']);
  }
  if (/^(pip|pip3|uv|pipx|apt|apt-get|brew|choco|winget|scoop|cargo|go|gem)$/.test(cmd) && /^(install|add|get)$/.test(args[1] ?? '')) {
    return approval(args.join(' '), ['installs a tool on the machine']);
  }
  return null;
}

async function checkWrite(action, signal) {
  if (LOCKFILES.test(action.path)) return [{ decision: 'deny', reason: `${action.path} is generated; run the package manager instead of editing it.` }];
  if (/maven-wrapper\.properties$/.test(action.path)) return [approval(`edit of ${action.path}`, ['changes which Maven distribution every build downloads'])];
  if (!matchesAny(action.path, loadOwnership().groups?.dependencies ?? [])) return [];
  const repositories = (text) => (text ?? '').match(/<(repositories|pluginRepositories|distributionManagement)>[\s\S]*?<\/\1>|"publishConfig"\s*:\s*\{[^}]*\}/g)?.join('\n') ?? '';
  const registryChange = repositories(action.oldContent) !== repositories(action.content) ? [approval(`edit of ${action.path}`, ['changes where dependencies are downloaded from (repositories / registry)'])] : [];
  const changes = dependencyChanges(action.path, action.oldContent, action.content);
  if (!changes.length) return registryChange;
  const notes = await Promise.all(changes.map(async (change) => {
    const info = action.path.endsWith('pom.xml') ? await mavenInfo(change.name, signal) : await npmInfo(`${change.name}@${change.to}`, signal);
    return `${change.name} ${change.from || '(new)'} → ${change.to}: ${info.note}`;
  }));
  return [...registryChange, approval(`edit of ${action.path}`, notes, changes.map((change) => `${change.name}@${change.to}`))];
}

export async function check(action) {
  // One deadline for all lookups, well below the hook timeout (fail to "ask", never open).
  const signal = AbortSignal.timeout(LOOKUP_DEADLINE_MS);
  if (action.kind === 'write' && action.path) return checkWrite(action, signal);
  if (action.kind !== 'bash') return [];
  const results = await Promise.all(action.segments.map(async (segment) => (await checkNode(segment, signal)) ?? checkSystem(segment)));
  return results.filter(Boolean);
}
