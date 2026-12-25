---
name: guard-blocked
description: "What to do when a guard blocks or pauses an action. Use when: a guard blocks or asks. Used by: Every agent."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# guard-blocked

- Used by: every agent. When: a guard blocks or asks.
- Steps:
  1. Stop the blocked action; do not retry it in another form.
  2. Tell the user (or put in the handoff) what was blocked, why it was needed and a safe alternative.
  3. Continue with other work, or wait for the answer.
- Rules:
  - MUST NOT edit or skip a guard or use `--no-verify` or `--force`.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
