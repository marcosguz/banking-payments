#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEB_DIR="$ROOT_DIR/banking-payments-web"
LOG_DIR="$ROOT_DIR/verification-logs/frontend"

E2E_PROJECT="banking-payments-verify-$(date +%s)-$$"

SKIP_E2E=false
E2E_STARTED=false

fail() {
    printf '[ERROR] %s\n' "$1" >&2
    exit 1
}

info() {
    printf '[INFO] %s\n' "$1"
}

run_logged() {
    local name="$1"
    local logfile="$2"
    shift 2

    info "Starting: $name"

    if "$@" 2>&1 | tee "$LOG_DIR/$logfile"; then
        echo "[OK] $name"
    else
        fail "$name failed. See $LOG_DIR/$logfile"
    fi
}

compose() {
    docker compose \
        --env-file "$ROOT_DIR/.env.example" \
        -f "$ROOT_DIR/docker-compose.yml" \
        -p "$E2E_PROJECT" \
        "$@"
}

cleanup() {
    local status=$?

    trap - EXIT

    if [[ "$E2E_STARTED" == "true" ]]; then
        info "Collecting container logs..."

        compose logs --no-color \
            > "$LOG_DIR/container-logs.log" 2>&1 || true

        info "Removing isolated verification environment..."

        if ! compose down -v --remove-orphans; then
            echo "[ERROR] Isolated environment cleanup failed." >&2
            status=1
        fi
    fi

    exit "$status"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

case "${1:-}" in
    --skip-e2e)
        SKIP_E2E=true
        ;;
    "")
        ;;
    *)
        fail "Usage: bash scripts/verify-frontend.sh [--skip-e2e]"
        ;;
esac

mkdir -p "$LOG_DIR"

echo "========================================"
echo " Banking Payments - Frontend Verification"
echo "========================================"

# Validate frontend prerequisites
for tool in node npm tee; do
    command -v "$tool" >/dev/null 2>&1 \
        || fail "Required command not found: $tool"
done

NODE_VERSION=$(node --version)

[[ "$NODE_VERSION" =~ ^v24\.([0-9]+)\. ]] \
    || fail "Node.js 24 is required."

[[ "${BASH_REMATCH[1]}" -ge 15 ]] \
    || fail "Node.js 24.15.0 or newer is required."

cd "$WEB_DIR"

[[ -s package-lock.json ]] \
    || fail "package-lock.json is missing or empty."

# Static checks, tests and production build
run_logged "Dependency installation" \
    "01-npm-ci.log" \
    npm ci --no-audit --no-fund

run_logged "Formatting validation" \
    "02-format-check.log" \
    npm run format:check

run_logged "ESLint validation" \
    "03-lint.log" \
    npm run lint

run_logged "Unit and component tests" \
    "04-unit-tests.log" \
    npm run test:coverage

run_logged "Production build" \
    "05-build.log" \
    npm run build

# Optional end-to-end verification
if [[ "$SKIP_E2E" == "true" ]]; then
    info "E2E verification skipped."
else
    command -v docker >/dev/null 2>&1 \
        || fail "Docker is required for E2E verification."

    docker info >/dev/null 2>&1 \
        || fail "Docker is not running."

    docker compose version >/dev/null 2>&1 \
        || fail "Docker Compose is required."

    cd "$ROOT_DIR"

    # Independent verification environment
    export COMPOSE_PROJECT_NAME="$E2E_PROJECT"

    export DB_PORT=25432
    export SERVER_PORT=28080
    export WEB_PORT=24200

    export DB_NAME=banking_payments
    export DB_USERNAME=banking_app
    export DB_PASSWORD=change_me

    export CORS_ALLOWED_ORIGINS="http://127.0.0.1:$WEB_PORT"
    export LOG_LEVEL=INFO

    E2E_STARTED=true

    run_logged "Docker clean build" \
        "06-docker-build.log" \
        compose build --no-cache

    run_logged "Docker startup and health checks" \
        "07-docker-up.log" \
        compose up -d --wait --wait-timeout 180

    run_logged "Container status" \
        "08-docker-status.log" \
        compose ps

    cd "$WEB_DIR"

    run_logged "Playwright browser installation" \
        "09-playwright-install.log" \
        npx playwright install chromium

    export E2E_BASE_URL="http://127.0.0.1:$WEB_PORT"

    run_logged "Playwright E2E tests" \
        "10-e2e-tests.log" \
        npm run e2e
fi

echo "========================================"
echo "[OK] Frontend verification completed."
echo "Logs: $LOG_DIR"
echo "========================================"