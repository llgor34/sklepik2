# dev-environment   owner: L   pattern: –   updated: TASK-000
Purpose: how to run the local toolchain and database, and the settings code must respect.

## Toolchain
Java 25 LTS, Node 26 LTS (npm 12), Maven. Developers use Windows.

## Database (MariaDB 12.3 LTS in Docker)
- Start / stop (Windows): `db\start.cmd` / `db\stop.cmd`. Any OS: `cd db && docker compose up -d --build --wait` / `docker compose down`.
- Connection: `localhost:3306`, database `breakpoint`, user `breakpoint`. Values in `db/.env`
  (git-ignored, created from `db/.env.example`). Keys: `MARIADB_HOST`, `MARIADB_PORT`,
  `MARIADB_DATABASE`, `MARIADB_USER`, `MARIADB_PASSWORD`, `MARIADB_ROOT_PASSWORD`.
- Data lives in the named volume `breakpoint-mariadb-data`, one per machine, no host path.
  MUST NOT run `docker compose down -v` or `docker volume rm` on it (spec §14).
- Port is bound to 127.0.0.1 only.

## Settings code MUST respect
- Collation `utf8mb4_uca1400_polish_as_ci` for server, database and connections
  ([ADR-002](../decisions/ADR-002-collation-polish-as-ci.md)): Polish sorting, accent-sensitive
  (`'Łukasz' ≠ 'Lukasz'`), case-insensitive (`'ola' = 'Ola'`, also in UNIQUE keys).
  A column that must be case-sensitive sets `utf8mb4_bin` in its Flyway migration.
- Session time zone is UTC (`+00:00`): `NOW()` = `UTC_TIMESTAMP()`. The container clock
  (Europe/Warsaw, spec §08 Docker) only affects log timestamps. Backend MUST also pin UTC
  (`hibernate.jdbc.time_zone: UTC`) and take "now" from the `Clock` bean; Warsaw time only for display.
- Config `db/conf.d/breakpoint.cnf` is copied into the image, not bind-mounted: MariaDB ignores
  world-writable config files, which Windows mounts produce. Rebuild after editing it
  (`start.cmd` does `--build`).
- `MARIADB_*` values are applied by MariaDB only on an empty volume. `db/sync-credentials.sh`
  (run by `start.cmd` after every start) re-applies them: database, app user, passwords,
  database collation. Manual start: also run `docker compose exec -T mariadb sync-credentials.sh`.
  Root inside the container logs in via socket, so changing `MARIADB_ROOT_PASSWORD` works too.

## Line endings
`.gitattributes`: everything LF, `*.cmd`/`*.bat` CRLF. Write new `.cmd` files with CRLF.

## AI agents in a sandbox
- `localhost` is the sandbox itself. The developer's DB is at `host.docker.internal:3306`
  (needs firewall approval for `localhost:3306`, already granted for sandbox `sklepik-init`).
- Do not start a second DB container in the sandbox when the host DB is reachable.

Key decisions: [ADR-001](../decisions/ADR-001-mariadb-in-docker.md)
