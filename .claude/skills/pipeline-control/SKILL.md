---
name: pipeline-control
description: "The four steps, sorting findings, task file. Use when: every task that is not small. Used by: main session."
---

# pipeline-control

- Used by: main session. When: every task that is not small (`CLAUDE.md`).
- Task file: `docs/tasks/TASK-NNN.md`, copied from `docs/tasks/TEMPLATE.md`. Plan, status and backlog are all in it.
- Steps:
  1. Plan: `git fetch`, take the next number not used by any `task/` branch or task file, create branch `task/NNN-short-name` and the task file (behaviours to build and test, files, new dependencies, model per agent); say if it touches a module a teammate is working on; push the branch to claim the task; wait for the user's approval before building.
  2. Build: start the `implementer` with the plan, the doc links and the chosen model.
  3. Review: commit the work and note the commit in the task file, then start one full review; for login, payments or permissions also a security-focused one, in parallel.
  4. Sort all findings once: critical and high = must fix; small medium ones = fix now; the rest = `## Backlog` in the task file. Send the fix list to the Implementer in one go.
  5. If there was a must-fix finding: one re-check with only those findings and the fix diff (`git diff <reviewed commit>..HEAD`). Otherwise no re-check; tests are enough.
  6. Still open after the re-check → the user decides: fix, backlog or accept. Never start another round yourself.
  7. Merge: load `docs-map-update`, open the pull request; the user merges when CI is green.
- Rules:
  - Never start a second full review of the same task.
  - Never mark a step done without its output.
  - Branches may be pushed any time to save work.

Project context: rules in `AGENTS.md`; start from `docs/MAP.md`; full spec `BreakPoint-Proposal.md`.
