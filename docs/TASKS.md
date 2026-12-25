# TASKS — task board and status records   (Orchestrator only)

Format: skill `pipeline-control`, one record per task. Records up to TASK-004 use the old stages 0–8.
`Module:` (L/A/B/C/D) names the module the task belongs to (spec §05).

## Active

TASK-004 | guards: keep three; workflow: 3 agents, 4 steps | branch task/004-simplify-guards
Module: L | Owner: Lead | Claimed: 2026-12-25
Stage: 8 (ready for PR) | Round: 0/3 | Paused: no
0 ✓  1a ✓  1b ✓  2 skip  3 skip  4 ✓  5 skip  6 skip  7 ✓  8 –
Open: none | Disputes: none | CRs: none
Notes: user decided 2026-12-25 that there were too many guards and chose the three to keep. No separate review was run. Same day the user chose the 3-agent workflow with tests alongside the code and one re-check of fixes only. Backend skeleton moves to TASK-005 and frontend skeleton to TASK-006 (older notes below use the previous numbers).

## Backlog

Findings and ideas not fixed in their task: `REV-NNN (TASK-NNN, severity): one line`.

## Done

TASK-003 | foundation prep: ownership for root configs, Maven wrapper, CI build | branch task/003-foundation-prep
Module: L | Owner: Lead | Claimed: 2026-12-23
Stage: 8 done — PR #3 merged | Round: 0/3 | Paused: no
0 ✓  1a skip  1b ✓  2 skip  3 skip  4 ✓  5 skip  6 skip  7 ✓  8 ✓
Open: none | Disputes: none | CRs: none
Notes: short path, user decided 2026-12-23 "no additional checks, running late" (reviews, council and release check skipped). Plan approved by the user (prep first, then TASK-004 backend + TASK-005 frontend in parallel, API contract v1 kept by the Lead). Module L gains backend/*, backend/config/**, frontend/*, frontend/public/** (dependency and protected files still excluded); 4 ownership fixtures, 259 guard tests pass. CI build.yml jobs no-op until backend/pom.xml / frontend/package.json exist.

TASK-002 | guards: auto-allow inside an approved plan | branch task/002-plan-approval
Module: L | Owner: Lead | Claimed: 2026-12-23
Stage: 8 done — PR #2 open | Round: 2/3 | Paused: no
0 ✓  1a ✓  1b ✓  2 ✓  3 skip  4 ✓  5 ✓  6 ✓  7 ✓  8 ✓
Open: none | Disputes: none | CRs: none
Round 1: reviews found the shell-command auto-allow unsafe (silent writes to .claude/settings.json, agent self-approval, trusted ref repoint); fix plan proposed to the user (narrow scope). User approved the narrower fix 2026-12-23: auto-allow only file tools in scope, listed agents, exactly-listed commands (only `cd X &&` before; build commands listable, trade-off stated on the approval screen); no shell writes, no read-only list; approve only interactively (no --yes); agents denied anything mentioning approve/revoke; trusted main refs protected. Round 1 fixes b21a8e7 (241 tests); BUG-006 deferred to sprint 1 (older gap, documented). Round 2: security-auditor re-check found SEC-014 (high, nested .npmrc / pom repositories) + SEC-015..021; Lead fixed them within the approved design (255 tests); rests documented as known limits in areas/guards.md. Stage 6: go (reviews/release-002.md); REL-001 fixed, REL-002/003 (low: unused exports, descriptive headers) deferred to sprint 1. Stage 7: docs written by the Lead during stages 1b/5 (CHANGELOG, areas/guards.md, MAP.md, plans/TEMPLATE.yml). Stage 3 skip: Lead merged findings (all point at one root cause).
Notes: user approved the design 2026-12-23 (plan file in docs/decisions/plans/, user approves it in their own terminal with `guard.sh approve NNN`; in-scope actions are allowed without prompts; denies and protected/opaque/push asks unchanged). Guard change → Lead writes fixtures (1a) and code (1b); tester/implementer cannot write scripts/guards. Takes effect after merge (trusted copy). Next: TASK-003 backend skeleton, TASK-004 frontend skeleton in parallel, Lead keeps the API contract.

TASK-001 | foundation: agents, skills, guards | branch task/001-agents-skills-guards
Module: L | Owner: Lead | Claimed: 2026-12-21
Stage: 8 done — PR #1 open, merge with owner bypass (ADR-003) | Round: 2/3 | Paused: no
0 ✓  1a skip  1b ✓  2 ✓  3 skip  4 ✓  5 ✓  6 ✓  7 ✓  8 ✓
Open: none | Disputes: none | CRs: none
GUARD: secrets blocked bug-reviewer writing reviews/bugs-001.md (example password in BUG-008; false positive BUG-023) → user approved saving it reworded; Lead saved it.
Round 1: user approved the fix plan, CI pipeline check (BUG-001) and saving bugs-001 (2026-12-21). Fixes: trusted guard copy, opaque-command rule, scoped disputes, exact dependency versions, lockfile hosts, stage evidence in CI, per-ref pre-push, pull_request_target workflow, SHA-pinned actions; 187 guard tests.
Round 2: re-review skipped by the user ("enough security", 2026-12-21). Deferred to sprint 1: SEC-013 (subagent output as untrusted).
Stage 6: run 1 no-go (REL-001 function size) → fixed 7de433c; REL-002 fixed 023d5b8; run 2 go. REL-003 (low, descriptive comments) deferred to sprint 1 by the Orchestrator (low, non-blocking).
Follow-up (sprint 1): post-hook flags every subagent reply that mentions scripts/guards (false positive).
Notes: bootstrap task — guards built by the Lead with their fixtures (1a skipped: no agents existed yet). Next: user merges PR #1 (https://github.com/llgor34/sklepik2/pull/1), then adds the "pipeline complete" required check to the main ruleset.

TASK-000 | dev environment: local MariaDB in Docker | committed directly to main (initial commit, before guards existed)
