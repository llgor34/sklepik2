# MAP   (updated: TASK-004)

Start here. Open deeper files only when your task needs them.
Full specification: [BreakPoint-Proposal.md](../BreakPoint-Proposal.md) (sections §01–§17).
Agent roles and rules: [AGENTS.md](../AGENTS.md).

## Repository
| Path | Content |
|---|---|
| `db/` | Local MariaDB in Docker (dev) |
| `backend/` | Spring Boot (not created yet) |
| `frontend/` | Angular (not created yet) |
| `docs/` | This documentation; `TASKS.md` = task board (Orchestrator) |
| `scripts/guards/` | Guards: secrets, destructive commands, git push |
| `scripts/skills/` | Generator of `.claude/skills/` from spec Appendix A |
| `.claude/` | Agents (`agents/`), skills (`skills/`), hook config |
| `reviews/`, `council/` | Stage 2–3 findings and verdicts per task |

## Need… → Read
| Need… | Read |
|---|---|
| Who may write what, workflow, handoff | [../AGENTS.md](../AGENTS.md) |
| Task status, current stage | [TASKS.md](TASKS.md) |
| A guard blocked me / changing guards | [areas/guards.md](areas/guards.md) |
| Run the database, credentials, DB settings | [areas/dev-environment.md](areas/dev-environment.md) |
| Approved dependencies | [decisions/DEPENDENCIES.md](decisions/DEPENDENCIES.md) |
| Why MariaDB runs in Docker | [decisions/ADR-001-mariadb-in-docker.md](decisions/ADR-001-mariadb-in-docker.md) |
| Rules on GitHub `main` (PR, checks, bypass) | [decisions/ADR-003-main-ruleset.md](decisions/ADR-003-main-ruleset.md) |
| Why DB collation is `polish_as_ci` | [decisions/ADR-002-collation-polish-as-ci.md](decisions/ADR-002-collation-polish-as-ci.md) |
| What changed recently | [CHANGELOG.md](CHANGELOG.md) |
