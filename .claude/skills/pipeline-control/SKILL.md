---
name: pipeline-control
description: "The four steps, sorting findings, status record. Use when: running every task. Used by: Orchestrator."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# pipeline-control

- Used by: Orchestrator. When: running every task.
- Status record template (in `docs/TASKS.md`):
  ```
  TASK-014 | orders: status locking | branch task/014-orders-status-lock
  Module: D | Step: 3 review | Reviewed: a1b2c3d | Re-check: no / done | Paused: no
  Must fix: REV-003 | Waiting for user: none
  ```
- Steps:
  1. Plan: write `docs/decisions/plans/TASK-NNN.md` (behaviours to build and test, files, new dependencies); wait for the user's approval.
  2. Build: start the Implementer with the plan.
  3. Review: commit the work and note the commit in the record, then start one full review; for login, payments or permissions also a security-focused one, in parallel.
  4. Sort all findings once: critical and high = must fix; small medium ones = fix now; the rest = `## Backlog` in `docs/TASKS.md`. Send the fix list to the Implementer in one go.
  5. If there was a must-fix finding: one re-check with only those findings and the fix diff (`git diff <reviewed commit>..HEAD`). Otherwise no re-check; tests are enough.
  6. Still open after the re-check → the user decides: fix, backlog or accept. Never start another round yourself.
  7. Merge: load `docs-map-update`, open the pull request; the user merges when CI is green.
- Rules:
  - Never start a second full review of the same task.
  - Never mark a step done without its output.
  - Branches may be pushed any time to save work.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
