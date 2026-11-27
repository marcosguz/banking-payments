#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCK_DIR="$ROOT_DIR/.runtime/local.lock"
STOP_FILE="$LOCK_DIR/stop.request"

echo "========================================"
echo " Banking Payments - Local Shutdown"
echo "========================================"

if [[ ! -d "$LOCK_DIR" ]]; then
    echo "[INFO] No supervised local session is registered."
    exit 0
fi

# Request shutdown through the process supervisor
touch "$STOP_FILE"

echo "[INFO] Shutdown requested."

# Wait for the supervisor to complete cleanup
for ((attempt = 1; attempt <= 30; attempt++)); do
    if [[ ! -d "$LOCK_DIR" ]]; then
        echo "[OK] Supervisor completed shutdown."
        exit 0
    fi

    sleep 1
done

echo "[ERROR] Shutdown timeout." >&2
echo "[ERROR] Inspect the supervisor and runtime logs." >&2

exit 1