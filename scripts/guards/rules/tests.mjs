// Test integrity (spec §09, §14): no skipped or focused tests. Implementers not
// editing tests is enforced by the ownership rule; counts and assertions in CI/pre-commit.
import { SKIP_MARKERS, isTestFile } from '../lib/patterns.mjs';

export const name = 'test-integrity';

const ALL_MARKERS = new RegExp(SKIP_MARKERS.source, 'g');
const count = (text) => (String(text ?? '').match(ALL_MARKERS) ?? []).length;

export function check(action) {
  if (action.kind !== 'write' || !action.path || !isTestFile(action.path)) return [];
  // Compare the whole file before and after, so an edit that only adds the "x" of "xit(" is caught.
  const unchanged = action.content === action.oldContent;
  if (unchanged ? count(action.added) === 0 : count(action.content) <= count(action.oldContent)) return [];
  const marker = (unchanged ? action.added : action.content).match(SKIP_MARKERS)?.[0] ?? 'skip marker';
  return [{ decision: 'deny', reason: `Skipped/focused tests are not allowed ("${marker}" in ${action.path}). A wrong test goes to a test dispute.` }];
}
