@echo off
setlocal
rem Stops the local MariaDB container. Data stays in the breakpoint-mariadb-data volume.
cd /d "%~dp0"

docker info >nul 2>&1
if errorlevel 1 (
    echo [db] Docker is not running - nothing to stop.
    goto :fail
)

echo [db] Stopping MariaDB...
docker compose down
if errorlevel 1 (
    echo [db] Failed to stop MariaDB.
    goto :fail
)

echo [db] MariaDB stopped. Data is kept in volume breakpoint-mariadb-data.
exit /b 0

:fail
rem Keep the window open so the error is readable when double-clicked
pause
exit /b 1
