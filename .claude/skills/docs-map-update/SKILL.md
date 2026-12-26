---
name: docs-map-update
description: "Changelog, area docs and map within size limits. Use when: step 4 of every task. Used by: main session."
---

# docs-map-update

- Used by: main session. When: step 4 of every task.
- Steps:
  1. Read only the diff, the task entry and the final findings.
  2. Add a changelog entry:
     ```
     ## TASK-014 · orders: status locking
     - Behaviour: …
     - Interfaces: …
     - Docs: …
     ```
  3. Create or update the module's doc `docs/areas/<area>.md` (the only doc per module):
     ```
     # <area>   owner: <member>   pattern: <pattern>   updated: TASK-NNN
     Purpose: one line
     Behaviour: what users can do, rules
     Interfaces: endpoints, events
     Entry points: file → class.method
     Depends on: …   Used by: …
     Flow: a → b → c
     Key decisions: … (one line with the reason)   Known limits: …
     ```
  4. Adjust only changed lines of `MAP.md`; update UML if structure or flow changed.
- Rules:
  - `MAP.md` ≤ 60 lines; area docs ≤ 150 lines.
  - Link to code and specs; never paste or duplicate them.
  - Stamp each entry with its task number.
  - Fold old changelog entries into milestone summaries.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
