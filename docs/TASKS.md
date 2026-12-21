# TASKS — task board and status records   (Orchestrator only)

Format: skill `pipeline-control`. One record per task; stages `✓` passed, `skip` (short path), `…` running, `–` not started, `✗` failed.
`Module:` (L/A/B/C/D) decides which module paths the implementer and tester may write. The push guard reads the record of the branch's task.

## Active

TASK-001 | foundation: agents, skills, guards | branch task/001-agents-skills-guards
Module: L | Owner: Lead | Claimed: 2026-12-21
Stage: 7 (docs) | Round: 2/3 | Paused: no
0 ✓  1a skip  1b ✓  2 ✓  3 skip  4 ✓  5 ✓  6 ✓  7 …  8 –
Open: none | Disputes: none | CRs: none
GUARD: secrets blocked bug-reviewer writing reviews/bugs-001.md (example password in BUG-008; false positive BUG-023) → user approved saving it reworded; Lead saved it.
Round 1: user approved the fix plan, CI pipeline check (BUG-001) and saving bugs-001 (2026-12-21). Fixes: trusted guard copy, opaque-command rule, scoped disputes, exact dependency versions, lockfile hosts, stage evidence in CI, per-ref pre-push, pull_request_target workflow, SHA-pinned actions; 187 guard tests.
Round 2: re-review skipped by the user ("enough security", 2026-12-21). Deferred to sprint 1: SEC-013 (subagent output as untrusted).
Stage 6: run 1 no-go (REL-001 function size) → fixed 7de433c; REL-002 fixed 023d5b8; run 2 go. REL-003 (low, descriptive comments) deferred to sprint 1 by the Orchestrator (low, non-blocking).
Follow-up (sprint 1): post-hook flags every subagent reply that mentions scripts/guards (false positive).
Notes: bootstrap task — guards built by the Lead with their fixtures (1a skipped: no agents existed yet). Next: stage 7 docs, then push + PR (user approved 2026-12-21).

## Done

TASK-000 | dev environment: local MariaDB in Docker | committed directly to main (initial commit, before guards existed)
