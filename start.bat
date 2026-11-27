@echo off
setlocal EnableExtensions DisableDelayedExpansion

cd /d "%~dp0"

echo ========================================
echo  Banking Payments - Docker Startup
echo ========================================

echo [INFO] Checking Docker installation...
where docker >nul 2>&1
if errorlevel 1 goto docker_missing

docker info >nul 2>&1
if errorlevel 1 goto docker_unavailable

docker compose version
if errorlevel 1 goto compose_error

docker compose up --help | findstr /C:"--wait" >nul
if errorlevel 1 goto compose_error

echo [OK] Docker is available.

if not exist ".env.example" goto configuration_error
if not exist "docker-compose.yml" goto configuration_error

if not exist ".env" (
    echo [INFO] Creating environment configuration...
    copy ".env.example" ".env" >nul
    if errorlevel 1 goto configuration_error
)

echo [INFO] Validating Docker configuration...
docker compose config --quiet
if errorlevel 1 goto configuration_error

echo [INFO] Building and starting services...
docker compose up -d --build --wait
if errorlevel 1 goto startup_error

docker compose ps
if errorlevel 1 goto startup_error

set "WEB_ADDRESS="

for /f "delims=" %%A in ('docker compose port banking-payments-web 80 2^>nul') do set "WEB_ADDRESS=%%A"

if not defined WEB_ADDRESS goto address_error

echo ========================================
echo  Banking Payments - Running
echo ========================================
echo [OK] Application is available.
echo Frontend: http://%WEB_ADDRESS%
echo ========================================

start "" "http://%WEB_ADDRESS%"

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
echo [ERROR] Docker Compose with --wait support is required.
goto failure

:configuration_error
echo [ERROR] Invalid or missing project configuration.
echo [INFO] Review the .env file and README.md.
goto failure

:startup_error
echo [ERROR] Application startup failed.
docker compose ps
docker compose logs --tail=50
goto failure

:address_error
echo [ERROR] Frontend address could not be determined.
docker compose ps
goto failure

:failure
pause
exit /b 1