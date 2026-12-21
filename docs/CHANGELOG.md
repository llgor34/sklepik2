# Changelog

## TASK-001 · foundation: agents, skills, guards
- Behaviour: 11 Claude agents (`.claude/agents/`), 9 skills generated from spec Appendix A, guards on three layers (Claude hooks, git hooks, CI) for the sprint-0 list in §14; Node-based guard engine with 116 tests; `scripts/guards/check-all.sh` runs all CI checks locally (CI and pre-push call it).
- Interfaces: `Role: <role>` commit trailer; `Module: X` in task records; branch names `task/NNN-…`; CI check "pipeline complete".
- Docs: AGENTS.md, CLAUDE.md, MAP.md, TASKS.md, areas/guards.md, decisions/DEPENDENCIES.md.

## TASK-000b · DB collation, UTC, credentials sync
- Behaviour: collation `utf8mb4_uca1400_polish_as_ci` for server, database and connections; `.env` changes re-applied on every start by `db/sync-credentials.sh`.
- Interfaces: none.
- Docs: areas/dev-environment.md, ADR-002, db/README.md.

## TASK-000 · local MariaDB in Docker
- Behaviour: `db/` with MariaDB 12.3 (utf8mb4, Polish collation, UTC), named volume, Windows start/stop scripts.
- Interfaces: DB connection `localhost:3306/breakpoint`, values in `db/.env`.
- Docs: MAP.md, areas/dev-environment.md, ADR-001.
