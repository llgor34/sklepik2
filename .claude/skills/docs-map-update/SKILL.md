---
name: docs-map-update
description: "Changelog, area files and map within size limits. Use when: stage 7 of every task. Used by: Documentation Keeper."
---

<!-- GENERATED from BreakPoint-Proposal.md Appendix A by scripts/skills/generate.mjs. Do not edit; change the spec and regenerate (skill guard-maintenance). -->

# docs-map-update

- Used by: Documentation Keeper. When: stage 7 of every task.
- Steps:
  1. Read only the diff, the task entry and the final findings.
  2. Add a changelog entry:
     ```
     ## TASK-014 · orders: status locking
     - Behaviour: …
     - Interfaces: …
     - Docs: …
     ```
  3. Update the module spec, and `SPEC.md` for user-visible behaviour.
  4. Create or update the area file:
     ```
     # <area>   owner: <member>   pattern: <pattern>   updated: TASK-NNN
     Purpose: one line
     Entry points: file → class.method
     Depends on: …   Used by: …
     Flow: a → b → c
     Key decisions: ADR-NNN   Known limits: …
     Details: ../modules/<module>.md
     ```
  5. Adjust only changed lines of `MAP.md`; update UML if structure or flow changed.
- Rules:
  - `MAP.md` ≤ 60 lines; area files ≤ 150 lines.
  - Link to code and specs; never paste or duplicate them.
  - Stamp each entry with its task number.
  - Fold old changelog entries into milestone summaries.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
