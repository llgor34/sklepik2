// Runs every rule on one normalised action and combines the answers:
// any deny → deny; else any ask → ask; else allow. Inside an approved plan (lib/plan.mjs) an
// allow, or a dependency pause the plan lists, becomes an explicit allow without a prompt.
import * as dependencies from '../rules/dependencies.mjs';
import * as destructive from '../rules/destructive.mjs';
import * as downloads from '../rules/downloads.mjs';
import * as git from '../rules/git.mjs';
import * as migrations from '../rules/migrations.mjs';
import * as opaque from '../rules/opaque.mjs';
import * as ownership from '../rules/ownership.mjs';
import * as protect from '../rules/protect.mjs';
import * as scripts from '../rules/scripts.mjs';
import * as secrets from '../rules/secrets.mjs';
import * as tests from '../rules/tests.mjs';
import { normalise } from './actions.mjs';
import { asksCovered, inScope, planStatus } from './plan.mjs';
import { currentBranch, readTasks, taskModule } from './repo.mjs';

// Network rules (dependencies) run last and are skipped once anything is denied.
export const RULES = [protect, opaque, git, ownership, tests, secrets, destructive, migrations, downloads, scripts, dependencies];

export function createContext(overrides = {}) {
  let tasks = null;
  const ctx = {
    branch: overrides.branch ?? currentBranch(),
    tasks: () => (tasks ??= overrides.tasks ?? readTasks()),
    module: () => overrides.module ?? taskModule(ctx.branch, ctx.tasks()),
    plan: () => ('plan' in overrides ? overrides.plan : planStatus(ctx.branch).plan ?? null),
  };
  return ctx;
}

export async function evaluate(input, ctxOverrides = {}) {
  const action = normalise(input);
  const ctx = createContext(ctxOverrides);
  const findings = [];
  for (const rule of RULES) {
    if (rule.usesNetwork && findings.some((finding) => finding.decision === 'deny')) continue;
    for (const result of await rule.check(action, ctx)) findings.push({ ...result, rule: rule.name });
  }
  const deny = findings.filter((finding) => finding.decision === 'deny');
  const ask = findings.filter((finding) => finding.decision === 'ask');
  const plan = deny.length ? null : ctx.plan();
  const chosen = deny.length ? deny : ask;
  const unique = [...new Set(chosen.map((finding) => `[guard:${finding.rule}] ${finding.reason}`))];
  const result = { action, decision: deny.length ? 'deny' : ask.length ? 'ask' : 'allow', reasons: unique };
  if (plan && inScope(action, plan) && asksCovered(ask, plan)) {
    // `without` = the decision when auto-allow is suspended (flagged session, SEC-021).
    return { action, decision: 'allow', approved: plan.task, reasons: [`[guard:plan] inside the approved plan TASK-${plan.task}`], without: result };
  }
  return result;
}
