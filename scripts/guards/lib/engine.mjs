// Runs every rule on one normalised action and combines the answers:
// any deny → deny; else any ask → ask; else allow.
import * as dependencies from '../rules/dependencies.mjs';
import * as destructive from '../rules/destructive.mjs';
import * as downloads from '../rules/downloads.mjs';
import * as git from '../rules/git.mjs';
import * as migrations from '../rules/migrations.mjs';
import * as ownership from '../rules/ownership.mjs';
import * as protect from '../rules/protect.mjs';
import * as scripts from '../rules/scripts.mjs';
import * as secrets from '../rules/secrets.mjs';
import * as tests from '../rules/tests.mjs';
import { normalise } from './actions.mjs';
import { currentBranch, readTasks, taskModule } from './repo.mjs';

export const RULES = [protect, git, ownership, tests, secrets, destructive, migrations, dependencies, downloads, scripts];

export function createContext(overrides = {}) {
  let tasks = null;
  const ctx = {
    branch: overrides.branch ?? currentBranch(),
    tasks: () => (tasks ??= overrides.tasks ?? readTasks()),
    module: () => overrides.module ?? taskModule(ctx.branch, ctx.tasks()),
  };
  return ctx;
}

export async function evaluate(input, ctxOverrides = {}) {
  const action = normalise(input);
  const ctx = createContext(ctxOverrides);
  const findings = [];
  for (const rule of RULES) {
    for (const result of await rule.check(action, ctx)) findings.push({ ...result, rule: rule.name });
  }
  const deny = findings.filter((finding) => finding.decision === 'deny');
  const ask = findings.filter((finding) => finding.decision === 'ask');
  const chosen = deny.length ? deny : ask;
  const unique = [...new Set(chosen.map((finding) => `[guard:${finding.rule}] ${finding.reason}`))];
  return { action, decision: deny.length ? 'deny' : ask.length ? 'ask' : 'allow', reasons: unique };
}
