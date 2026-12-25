---
name: pipeline-control
description: "Status, approvals, disputes, pausing. Use when: running every task. Used by: Orchestrator."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# pipeline-control

- Used by: Orchestrator. When: running every task.
- Status record template (in `docs/TASKS.md`):
  ```
  TASK-014 | orders: status locking | branch task/014-orders-status-lock
  Stage: 2 (review) | Round: 1/3 | Paused: no
  0 ✓  1a ✓  1b ✓  2 …  3 –  4 –  5 –  6 –  7 –  8 –
  Open: BUG-003, QUAL-001 | Disputes: none | CRs: none
  ```
- Steps:
  1. Keep the status record per task.
  2. Run stages 0–8 in order (§12), stage 2 in parallel, max three fix rounds.
  3. At stage 4 give the user a plain-language summary of impact and proposed fixes; wait for approval.
  4. Decide test disputes (`docs/decisions/TD-NNN.md`); route change requests (`CR-NNN.md`) to module owners.
  5. On interruption: checkpoint, propose a fitting agent or offer to help, ask before resuming (§13).
- Rules:
  - Only you write the status record.
  - No merge until every stage is `✓` or `skip`; branches may be pushed any time.
  - Escalate interface/spec/scope changes, disagreements, security trade-offs, new dependencies.
  - Never mark a stage passed without its output.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
