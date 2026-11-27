#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
API_DIR="$ROOT_DIR/banking-payments-api"
WEB_DIR="$ROOT_DIR/banking-payments-web"
RUNTIME_DIR="$ROOT_DIR/.runtime"

ENV_FILE="${1:-$ROOT_DIR/.env}"

fail() {
    printf '[ERROR] %s\n' "$1" >&2
    exit 1
}

cd "$ROOT_DIR"

echo "========================================"
echo " Banking Payments - Local Startup"
echo "========================================"

# Validate required tools
bash "$ROOT_DIR/scripts/verify-requirements.sh"

command -v curl >/dev/null 2>&1 \
    || fail "curl is required."

# Load environment configuration
[[ -f "$ENV_FILE" ]] \
    || fail "Environment file not found: $ENV_FILE"

set -a
source "$ENV_FILE"
set +a

export DB_HOST="${DB_HOST:-127.0.0.1}"
export DB_PORT="${DB_PORT:-5432}"
export DB_NAME="${DB_NAME:-banking_payments}"
export SERVER_PORT="${SERVER_PORT:-8080}"
export WEB_PORT="${WEB_PORT:-4200}"
export SPRING_PROFILES_ACTIVE=local

export SERVER_ADDRESS=127.0.0.1

export CORS_ALLOWED_ORIGINS="${CORS_ALLOWED_ORIGINS:-http://127.0.0.1:$WEB_PORT}"

[[ -n "${DB_USERNAME:-}" ]] \
    || fail "DB_USERNAME is required."

[[ -n "${DB_PASSWORD:-}" ]] \
    || fail "DB_PASSWORD is required."

mkdir -p "$RUNTIME_DIR"

# Validate ports and database connectivity
node - "$DB_HOST" "$DB_PORT" "$SERVER_PORT" "$WEB_PORT" <<'NODE'
const net = require('node:net');
const [host, dbPort, apiPort, webPort] = process.argv.slice(2);

function validatePort(value) {
    if (!/^\d+$/.test(value) ||
        Number(value) < 1 ||
        Number(value) > 65535) {
        throw new Error(`Invalid port: ${value}`);
    }
}

function checkDatabase() {
    return new Promise((resolve, reject) => {
        const socket = net.createConnection({
            host,
            port: Number(dbPort)
        });

        socket.setTimeout(3000);

        socket.once('connect', () => {
            socket.destroy();
            resolve();
        });

        socket.once('error', reject);

        socket.once('timeout', () => {
            socket.destroy();
            reject(new Error('Database connection timeout'));
        });
    });
}

function checkAvailable(port) {
    return new Promise((resolve, reject) => {
        const server = net.createServer();

        server.once('error', () =>
            reject(new Error(`Port ${port} is unavailable`))
        );

        server.listen(Number(port), '127.0.0.1', () =>
            server.close(resolve)
        );
    });
}

async function main() {
    [dbPort, apiPort, webPort].forEach(validatePort);

    if (apiPort === webPort) {
        throw new Error('API and frontend ports must differ');
    }

    await checkDatabase();
    await checkAvailable(apiPort);
    await checkAvailable(webPort);

    console.log('[OK] Database TCP connection');
    console.log('[OK] Application ports available');
}

main().catch(error => {
    console.error(`[ERROR] ${error.message}`);
    process.exitCode = 1;
});
NODE

echo "[INFO] Database: $DB_HOST:$DB_PORT/$DB_NAME"
echo "[INFO] Backend port: $SERVER_PORT"
echo "[INFO] Frontend port: $WEB_PORT"

# Build backend
echo "[INFO] Building backend..."

cd "$API_DIR"
mvn -B clean package -DskipTests

API_JAR="$API_DIR/target/banking-payments-api-1.0.0.jar"

[[ -f "$API_JAR" ]] \
    || fail "Backend artifact not found."

# Install frontend dependencies
echo "[INFO] Installing frontend dependencies..."

cd "$WEB_DIR"
npm ci --no-audit --no-fund

# Start supervised application processes
cd "$ROOT_DIR"

node "$ROOT_DIR/scripts/run-local.mjs"