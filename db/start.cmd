@echo off
setlocal
rem Starts the local MariaDB container and waits until it is healthy.
cd /d "%~dp0"

docker info >nul 2>&1
if errorlevel 1 (
    echo [db] Docker is not running. Start Docker Desktop and try again.
    goto :fail
)

if not exist ".env" (
    echo [db] No .env found - creating it from .env.example
    copy /y ".env.example" ".env" >nul
)

echo [db] Starting MariaDB...
docker compose up -d --build --wait --wait-timeout 120
if errorlevel 1 (
    echo [db] MariaDB did not become healthy. Logs: docker compose -f "%~dp0compose.yaml" logs mariadb
    goto :fail
)

docker compose exec -T mariadb sync-credentials.sh
if errorlevel 1 goto :fail

echo [db] MariaDB is ready on localhost:3306 ^(database: breakpoint^)
exit /b 0

:fail
rem Keep the window open so the error is readable when double-clicked
pause
exit /b 1
