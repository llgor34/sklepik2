# Changelog

## TASK-000b · DB collation, UTC, credentials sync
- Behaviour: collation `utf8mb4_uca1400_polish_as_ci` for server, database and connections; `.env` changes re-applied on every start by `db/sync-credentials.sh`.
- Interfaces: none.
- Docs: areas/dev-environment.md, ADR-002, db/README.md.

## TASK-000 · local MariaDB in Docker
- Behaviour: `db/` with MariaDB 12.3 (utf8mb4, Polish collation, UTC), named volume, Windows start/stop scripts.
- Interfaces: DB connection `localhost:3306/breakpoint`, values in `db/.env`.
- Docs: MAP.md, areas/dev-environment.md, ADR-001.
