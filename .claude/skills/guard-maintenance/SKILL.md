---
name: guard-maintenance
description: "Add, change and test guards safely. Use when: adding or changing a guard. Used by: Lead, with user approval."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# guard-maintenance

- Used by: Lead only, with user approval. When: adding or changing a guard.
- Structure: `scripts/guards/rules/` (one file per guard), `scripts/guards/tests/fixtures/` (allowed and blocked cases per guard), `scripts/guards/guard.mjs` (hook, git and CI modes).
- Steps:
  1. Write allowed and blocked fixtures first.
  2. Change the rule; keep it fast and simple.
  3. Run `node --test "scripts/guards/tests/*.test.mjs"`.
  4. Update `docs/areas/guards.md` and the changelog.
- Rules:
  - Fail closed: any guard error blocks the action.
  - Add a guard only for mistakes that are hard to undo.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
