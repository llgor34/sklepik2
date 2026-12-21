# MAP   (updated: TASK-000)

Start here. Open deeper files only when your task needs them.
Full specification: [BreakPoint-Proposal.md](../BreakPoint-Proposal.md) (sections §01–§17).

## Repository
| Path | Content |
|---|---|
| `db/` | Local MariaDB in Docker (dev) |
| `backend/` | Spring Boot (not created yet) |
| `frontend/` | Angular (not created yet) |
| `docs/` | This documentation |

## Need… → Read
| Need… | Read |
|---|---|
| Run the database, credentials, DB settings | [areas/dev-environment.md](areas/dev-environment.md) |
| Why MariaDB runs in Docker | [decisions/ADR-001-mariadb-in-docker.md](decisions/ADR-001-mariadb-in-docker.md) |
| Why DB collation is `polish_as_ci` | [decisions/ADR-002-collation-polish-as-ci.md](decisions/ADR-002-collation-polish-as-ci.md) |
| What changed recently | [CHANGELOG.md](CHANGELOG.md) |
