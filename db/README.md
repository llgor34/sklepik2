# Local MariaDB (dev)

MariaDB 12.3 LTS in Docker, utf8mb4 with Polish collation (`polish_as_ci`), UTC time zone.
Editing `.env` later is fine: `start.cmd` syncs users and passwords on every start.
Data lives in the named Docker volume `breakpoint-mariadb-data`, so each machine keeps its own copy.

Windows: double-click or run from any terminal:

```bat
db\start.cmd    &rem creates .env from .env.example if missing, starts, waits until healthy
db\stop.cmd     &rem stops the container; data stays in the volume
```

Manually (any OS):

```bash
cd db
cp .env.example .env              # first time only
docker compose up -d --build --wait
docker compose exec -T mariadb sync-credentials.sh   # apply .env values to existing data
docker compose down               # stop; data stays in the volume
```

Connect: `localhost:3306`, database `breakpoint`, user `breakpoint`, password `breakpoint`.
Credentials: `db/.env` (git-ignored), copied from `db/.env.example`. Dev-only values; production uses real secrets from the environment.
Port is bound to 127.0.0.1 only. Change `MARIADB_PORT` in `.env` if 3306 is taken.

Do not delete the volume (`down -v`, `docker volume rm`) unless you mean to wipe all data.
