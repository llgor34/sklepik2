---
name: guard-blocked
description: "What to do when a guard blocks or pauses an action. Use when: a guard blocks, asks, or a check fails. Used by: Every agent."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# guard-blocked

- Used by: every agent. When: a guard blocks, asks, or a check fails.
- Steps:
  1. Stop the blocked action.
  2. Record it in the handoff:
     ```
     GUARD: <name> | Decision: block / ask / CI fail
     Action: <exact command or file>
     Why I needed it: <one line>
     Proposed safe alternative: <if any>
     ```
  3. Hand it to the Orchestrator, which decides or asks the user.
  4. Continue with other in-scope work, or stop if there is none.
- Rules:
  - MUST NOT retry the action in another form, tool or file name.
  - MUST NOT edit or skip a guard, use `--no-verify` or `--force`, or weaken a test.
  - New dependency → approval request; test edit → dispute; other folder → change request.
  - Wait for a real answer to an "ask"; never assume approval.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
