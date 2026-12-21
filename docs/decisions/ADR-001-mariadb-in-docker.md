# ADR-001 · MariaDB runs in Docker for development   (TASK-000, 2026-12-21)

Status: accepted

Context: Windows blocked a native MariaDB install on a developer machine. The spec (§07, §08)
already plans Docker Compose and MariaDB with utf8mb4, Polish collation and UTC.

Decision:
- Development DB is the official `mariadb:12.3` image (current LTS, supported to ~2029),
  built via `db/Dockerfile` with `db/conf.d/breakpoint.cnf` baked in.
- Data in a named volume `breakpoint-mariadb-data`, so no machine-specific paths.
- Credentials in git-ignored `db/.env`; `db/.env.example` holds the shared dev-only values
  (spec §08: `.env` MUST NOT be committed).
- Windows scripts `db/start.cmd` and `db/stop.cmd`; start waits until the DB is healthy, then
  runs `sync-credentials.sh` so `.env` edits apply to an existing volume.

Consequences: every developer needs Docker Desktop; the same image is reused later in the
full Docker Compose setup; tests use Testcontainers with MariaDB (spec §07).
