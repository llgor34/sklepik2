// Runs the three guards on one normalised action: any deny → deny; else any ask → ask; else allow.
import * as destructive from '../rules/destructive.mjs';
import * as push from '../rules/push.mjs';
import * as secrets from '../rules/secrets.mjs';
import { normalise } from './actions.mjs';
import { currentBranch } from './repo.mjs';

const RULES = [secrets, destructive, push];

export async function evaluate(input, { branch = currentBranch() } = {}) {
  const action = normalise(input);
  const findings = RULES.flatMap((rule) => rule.check(action, { branch }).map((result) => ({ ...result, rule: rule.name })));
  const deny = findings.filter((finding) => finding.decision === 'deny');
  const chosen = deny.length ? deny : findings;
  return { decision: deny.length ? 'deny' : findings.length ? 'ask' : 'allow', reasons: [...new Set(chosen.map((finding) => `[guard:${finding.rule}] ${finding.reason}`))] };
}
