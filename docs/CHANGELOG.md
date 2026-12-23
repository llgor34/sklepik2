# Changelog

## TASK-002 · guards: auto-allow inside an approved plan
- Behaviour: while the task's plan (`docs/decisions/plans/TASK-NNN.yml`) is approved by the user and unchanged, actions every rule allows and that stay in the plan's scope run without permission prompts; denies and protected/unverifiable/push asks are unchanged; agents cannot approve, revoke or write approvals.
- Interfaces: `guard.sh approve NNN [--yes]`, `revoke NNN`, `approvals`; plan file format (TEMPLATE.yml); approvals in `<git common dir>/breakpoint-approvals.json`; session start line shows plan status.
- Docs: areas/guards.md, MAP.md, decisions/plans/TEMPLATE.yml, orchestrator agent (stage 0 writes the plan).

## TASK-001 · foundation: agents, skills, guards
- Behaviour: 11 Claude agents (`.claude/agents/`), 9 skills generated from spec Appendix A, guards on three layers (Claude hooks, git hooks, CI) for the sprint-0 list in §14; Node guard engine with 187 tests. Review fixes: hooks and CI run the guard code from main's trusted copy, never the branch's; rule `opaque` — commands the guard cannot verify are denied for subagents and ask the Lead.
- Interfaces: `Role: <role>` commit trailer; `Module: X` in task records; branch names `task/NNN-…`; CI `guards.yml` (`pull_request_target`) job **pipeline complete** — checks pipeline stages and their evidence files, required on `main` by the ADR-003 ruleset; `guards-branch.yml` runs the branch's own guard code (informational); all CI checks locally: `bash scripts/guards/guard.sh check-all` (pre-push runs it too).
- Docs: AGENTS.md, CLAUDE.md, MAP.md, TASKS.md, areas/guards.md, decisions/DEPENDENCIES.md, ADR-003.

## TASK-000b · DB collation, UTC, credentials sync
- Behaviour: collation `utf8mb4_uca1400_polish_as_ci` for server, database and connections; `.env` changes re-applied on every start by `db/sync-credentials.sh`.
- Interfaces: none.
- Docs: areas/dev-environment.md, ADR-002, db/README.md.

## TASK-000 · local MariaDB in Docker
- Behaviour: `db/` with MariaDB 12.3 (utf8mb4, Polish collation, UTC), named volume, Windows start/stop scripts.
- Interfaces: DB connection `localhost:3306/breakpoint`, values in `db/.env`.
- Docs: MAP.md, areas/dev-environment.md, ADR-001.
