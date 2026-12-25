# TASKS — task board and status records

Format: skill `pipeline-control`, one record per task. Records up to TASK-004 use the old stages 0–8.
`Module:` (L/A/B/C/D) names the module the task belongs to (spec §05).

## Active

TASK-004 | guards: keep three; workflow: main session + 2 agents, 4 steps | branch task/004-simplify-guards
Module: L | Owner: Lead | Claimed: 2026-12-25
Stage: 8 (ready for PR) | Round: 0/3 | Paused: no
0 ✓  1a ✓  1b ✓  2 skip  3 skip  4 ✓  5 skip  6 skip  7 ✓  8 –
Open: none | Disputes: none | CRs: none
Notes: user decided 2026-12-25 that there were too many guards and chose the three to keep. No separate review was run. Same day the user chose a small workflow (main session, implementer, reviewer) with tests alongside the code and one re-check of fixes only. Backend skeleton moves to TASK-005 and frontend skeleton to TASK-006 (TASK-003 used the previous numbers).

## Backlog

Findings and ideas not fixed in their task: `REV-NNN (TASK-NNN, severity): one line`.

## Done

- TASK-003 | foundation prep: Maven wrapper, build CI, API contract v1 | PR #3 merged
- TASK-002 | guards: approved plans (removed again in TASK-004) | PR #2 merged
- TASK-001 | agents, skills, guards | PR #1 merged
- TASK-000 | local MariaDB in Docker | initial commit
