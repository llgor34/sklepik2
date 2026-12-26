# MAP   (updated: TASK-006)

Start here. Open deeper files only when your task needs them.
Full specification: [BreakPoint-Proposal.md](../BreakPoint-Proposal.md) (sections §01–§17).
Agent roles and rules: [AGENTS.md](../AGENTS.md).

## Repository
| Path | Content |
|---|---|
| `db/` | Local MariaDB in Docker (dev) |
| `backend/` | Spring Boot skeleton (TASK-005) |
| `frontend/` | Angular skeleton (TASK-006) |
| `docs/` | This documentation; `tasks/` = one file per task |
| `scripts/guards/` | Guards: secrets, destructive commands, git push |
| `.claude/` | Agents (`agents/`), skills (`skills/`), hook config |
| `reviews/` | Review findings per task |

## Need… → Read
| Need… | Read |
|---|---|
| Who may write what, workflow, handoff | [../AGENTS.md](../AGENTS.md) |
| Task plan, status, backlog | `tasks/TASK-NNN.md` ([template](tasks/TEMPLATE.md)) |
| A guard blocked me / changing guards | [areas/guards.md](areas/guards.md) |
| Errors, clock, dates, module rules, project setup | [areas/foundation.md](areas/foundation.md) |
| Run the database, credentials, DB settings | [areas/dev-environment.md](areas/dev-environment.md) |
| Approved dependencies | [decisions/DEPENDENCIES.md](decisions/DEPENDENCIES.md) |
| Why MariaDB runs in Docker | [decisions/ADR-001-mariadb-in-docker.md](decisions/ADR-001-mariadb-in-docker.md) |
| Rules on GitHub `main` (PR, checks, bypass) | [decisions/ADR-003-main-ruleset.md](decisions/ADR-003-main-ruleset.md) |
| Why DB collation is `polish_as_ci` | [decisions/ADR-002-collation-polish-as-ci.md](decisions/ADR-002-collation-polish-as-ci.md) |
| Why PrimeNG and Angular stay on 21 | [decisions/ADR-004-primeng-21.md](decisions/ADR-004-primeng-21.md) |
| What changed recently | [CHANGELOG.md](CHANGELOG.md) |
