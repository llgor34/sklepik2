# MAP   (updated: TASK-013)

Start here. Open deeper files only when your task needs them.
Full specification: [BreakPoint-Proposal.md](../BreakPoint-Proposal.md) (sections §01–§17).
Agent roles and rules: [AGENTS.md](../AGENTS.md).

## Repository
| Path | Content |
|---|---|
| `db/` | Local MariaDB in Docker (dev) |
| `backend/` | Spring Boot: login, contracts between modules, products |
| `frontend/` | Angular: login, app frame, shared list and form, products |
| `docs/` | This documentation; `tasks/` = one file per task |
| `scripts/guards/` | Guards: secrets, destructive commands, git push |
| `.claude/` | Agents (`agents/`), skills (`skills/`), hook config |

## Need… → Read
| Need… | Read |
|---|---|
| What is left to build, who does what | [TEAM-TASKS.md](TEAM-TASKS.md) |
| Who may write what, workflow, handoff | [../AGENTS.md](../AGENTS.md) |
| Task plan, status, backlog | `tasks/TASK-NNN.md` ([template](tasks/TEMPLATE.md)) |
| A guard blocked me / changing guards / rules on `main` | [areas/guards.md](areas/guards.md) |
| Login, permissions, errors, clock, dates, app frame, module rules | [areas/foundation.md](areas/foundation.md) |
| Run the database, credentials, DB settings | [areas/dev-environment.md](areas/dev-environment.md) |
| Build a feature: products as the example to copy | [areas/catalog.md](areas/catalog.md) |
| Tables and who owns them | [uml/tables.puml](uml/tables.puml) |
| How modules get each other's data | [spec](../BreakPoint-Proposal.md) §06 |
| API contract backend ↔ frontend | [api-v1.md](api-v1.md) |
| What changed recently | [CHANGELOG.md](CHANGELOG.md) |
