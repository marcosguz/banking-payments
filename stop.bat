@echo off
setlocal EnableExtensions DisableDelayedExpansion

cd /d "%~dp0"

echo ========================================
echo  Banking Payments - Docker Shutdown
echo ========================================

where docker >nul 2>&1
if errorlevel 1 goto docker_missing

docker info >nul 2>&1
if errorlevel 1 goto docker_unavailable

docker compose version >nul 2>&1
if errorlevel 1 goto compose_error

if not exist "docker-compose.yml" goto configuration_error
if not exist ".env" goto configuration_error

echo [INFO] Stopping application services...

docker compose down
if errorlevel 1 goto shutdown_error

echo ========================================
echo [OK] Application stopped successfully.
echo [OK] PostgreSQL persistent data preserved.
echo ========================================

pause
exit /b 0

:docker_missing
echo [ERROR] Docker is not installed or not available in PATH.
goto failure

:docker_unavailable
echo [ERROR] Docker Engine is unavailable.
echo [INFO] Start Docker Desktop and try again.
goto failure

:compose_error
echo [ERROR] Docker Compose is unavailable.
goto failure

:configuration_error
echo [ERROR] Missing project configuration.
echo [INFO] Review the .env file and README.md.
goto failure

:shutdown_error
echo [ERROR] Application shutdown failed.
docker compose ps -a
goto failure

:failure
pause
exit /b 1