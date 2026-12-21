#!/bin/sh
# Makes the database, app user and passwords match the MARIADB_* values from db/.env.
# MariaDB applies those values only when the volume is first created; this runs on every start
# (db/start.cmd) so later edits to db/.env take effect without wiping data.
set -eu

sql_escape() { printf '%s' "$1" | sed "s/'/''/g"; }

if mariadb -uroot -e 'SELECT 1' >/dev/null 2>&1; then
    export MYSQL_PWD=""
elif MYSQL_PWD="$MARIADB_ROOT_PASSWORD" mariadb -uroot -e 'SELECT 1' >/dev/null 2>&1; then
    export MYSQL_PWD="$MARIADB_ROOT_PASSWORD"
else
    echo "[db] Cannot log in as root. MARIADB_ROOT_PASSWORD in db/.env differs from the one this" >&2
    echo "[db] volume was created with. Put the old value back, start, then change it again." >&2
    exit 1
fi

root_pw=$(sql_escape "$MARIADB_ROOT_PASSWORD")
user=$(sql_escape "$MARIADB_USER")
user_pw=$(sql_escape "$MARIADB_PASSWORD")
db=$(printf '%s' "$MARIADB_DATABASE" | sed 's/`/``/g')
collation=$(mariadb -uroot -N -e 'SELECT @@collation_server')

mariadb -uroot <<SQL
-- root inside the container logs in via socket, so this script never depends on the old password
ALTER USER 'root'@'localhost' IDENTIFIED VIA unix_socket OR mysql_native_password USING PASSWORD('$root_pw');
ALTER USER IF EXISTS 'root'@'%' IDENTIFIED BY '$root_pw';
CREATE DATABASE IF NOT EXISTS \`$db\`;
ALTER DATABASE \`$db\` CHARACTER SET utf8mb4 COLLATE $collation;
CREATE USER IF NOT EXISTS '$user'@'%' IDENTIFIED BY '$user_pw';
ALTER USER '$user'@'%' IDENTIFIED BY '$user_pw';
GRANT ALL PRIVILEGES ON \`$db\`.* TO '$user'@'%';
SQL

echo "[db] Credentials and database settings match db/.env"
