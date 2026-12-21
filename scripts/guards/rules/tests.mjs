// Test integrity (spec §09, §14): no skipped or focused tests. Implementers not
// editing tests is enforced by the ownership rule; counts and assertions in CI/pre-commit.
import { SKIP_MARKERS, isTestFile } from '../lib/patterns.mjs';

export const name = 'test-integrity';

export function check(action) {
  if (action.kind !== 'write' || !action.path || !isTestFile(action.path)) return [];
  const marker = action.added.match(SKIP_MARKERS);
  if (!marker) return [];
  return [{ decision: 'deny', reason: `Skipped/focused tests are not allowed ("${marker[0]}" in ${action.path}). A wrong test goes to a test dispute.` }];
}
