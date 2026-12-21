// Dependencies (spec §14, §16): installing and building are allowed; adding or
// upgrading a dependency pauses for user approval with an existence/age check.
// Lockfiles are generated and never written by hand.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { dependencyChanges, mavenInfo, npmInfo } from '../lib/dependencies.mjs';
import { matchesAny } from '../lib/glob.mjs';
import { ROOT, loadOwnership } from '../lib/repo.mjs';
import { positional } from '../lib/shell.mjs';

export const name = 'dependencies';

const NODE_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const ADD = new Set(['install', 'i', 'add', 'isntall', 'in', 'ins', 'inst', 'insta', 'instal', 'isnt', 'isnta', 'isntal']);
const UPGRADE = new Set(['update', 'upgrade', 'up', 'uninstall', 'remove', 'rm', 'un', 'r', 'link']);
const LOCKFILES = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/;
const DLX = new Set(['npx', 'bunx', 'pnpx']);

function approval(what, notes) {
  const missing = notes.find((note) => note.includes('does NOT exist'));
  if (missing) return { decision: 'deny', reason: `${what}: ${notes.join('; ')}. Possibly a mistyped or invented package name.` };
  return {
    decision: 'ask',
    reason: `New/changed dependency needs user approval (spec §16): ${what}. ${notes.join('; ')}. Tell the user name, version, purpose and why existing deps are not enough; record approval in docs/decisions/DEPENDENCIES.md.`,
  };
}

function localBin(name) {
  return ['node_modules/.bin', 'frontend/node_modules/.bin'].some((dir) => existsSync(resolve(ROOT, dir, name)));
}

function checkNode(segment) {
  const [cmd, sub, ...rest] = segment.args;
  if (DLX.has(segment.name) || (/^(pnpm|yarn)$/.test(cmd) && sub === 'dlx')) {
    const pkg = positional(DLX.has(segment.name) ? segment.args : segment.args.slice(1))[0];
    if (!pkg || localBin(pkg)) return null;
    return approval(`run not-installed package "${pkg}" via ${cmd}`, [npmInfo(pkg).note]);
  }
  if (cmd === 'ng' && /^(add|update)$/.test(sub ?? '')) return approval(`ng ${sub} ${rest.join(' ')}`, ['Angular schematics change package.json']);
  if (!NODE_MANAGERS.has(segment.name)) return null;
  if (sub === 'audit' && rest.includes('fix')) return approval(`${cmd} audit fix`, ['upgrades dependencies']);
  if (UPGRADE.has(sub)) return approval(`${cmd} ${sub} ${rest.join(' ')}`.trim(), ['changes installed dependency versions']);
  if (!ADD.has(sub)) return null;
  const packages = rest.filter((arg) => !arg.startsWith('-'));
  if (!packages.length) return null;
  return approval(`${cmd} ${sub} ${packages.join(' ')}`, packages.map((pkg) => `${pkg}: ${npmInfo(pkg).note}`));
}

function checkSystem(segment) {
  const { name: cmd, args } = segment;
  if (/^(mvn|mvnw|mvnw\.cmd)$/.test(cmd) && args.some((arg) => /^versions:(use|update|set)|^dependency:(get|copy)/.test(arg))) {
    return approval(args.join(' '), ['changes or downloads Maven dependencies']);
  }
  if (/^(pip|pip3|uv|pipx|apt|apt-get|brew|choco|winget|scoop|cargo|go|gem)$/.test(cmd) && /^(install|add|get)$/.test(args[1] ?? '')) {
    return approval(args.join(' '), ['installs a tool on the machine']);
  }
  return null;
}

export async function check(action) {
  if (action.kind === 'write' && action.path) {
    if (LOCKFILES.test(action.path)) return [{ decision: 'deny', reason: `${action.path} is generated; run the package manager instead of editing it.` }];
    if (!matchesAny(action.path, loadOwnership().groups?.dependencies ?? [])) return [];
    const changes = dependencyChanges(action.path, action.oldContent, action.content);
    if (!changes.length) return [];
    const notes = [];
    for (const change of changes) {
      const info = action.path.endsWith('pom.xml') ? await mavenInfo(change.name) : npmInfo(`${change.name}@${change.to}`);
      notes.push(`${change.name} ${change.from || '(new)'} → ${change.to}: ${info.note}`);
    }
    return [approval(`edit of ${action.path}`, notes)];
  }
  if (action.kind !== 'bash') return [];
  return action.segments.map((segment) => checkNode(segment) ?? checkSystem(segment)).filter(Boolean);
}
