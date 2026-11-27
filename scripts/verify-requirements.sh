#!/usr/bin/env bash

set -euo pipefail

fail() {
    printf '[ERROR] %s\n' "$1" >&2
    exit 1
}

echo "========================================"
echo " Banking Payments - Requirements"
echo "========================================"

for tool in java javac mvn node npm; do
    command -v "$tool" >/dev/null 2>&1 \
        || fail "Required command not found: $tool"
done

# Validate Java
JAVA_VERSION=$(java -version 2>&1 | awk -F '"' 'NR==1 {print $2}')

[[ "${JAVA_VERSION%%.*}" == "21" ]] \
    || fail "Java 21 is required. Detected: $JAVA_VERSION"

echo "[OK] Java $JAVA_VERSION"

# Validate Java compiler
JAVAC_VERSION=$(javac -version 2>&1 | awk '{print $2}')

[[ "${JAVAC_VERSION%%.*}" == "21" ]] \
    || fail "Java compiler 21 is required."

echo "[OK] Java compiler $JAVAC_VERSION"

# Validate Maven
MAVEN_INFO=$(mvn -B -Dstyle.color=never -version 2>&1)

MAVEN_VERSION=$(printf '%s\n' "$MAVEN_INFO" \
    | awk '/Apache Maven/ {print $3; exit}')

[[ "$MAVEN_VERSION" =~ ^3\.9\.[0-9]+ ]] \
    || fail "Maven 3.9.x is required."

[[ "$MAVEN_INFO" =~ Java\ version:\ 21\. ]] \
    || fail "Maven must run with Java 21."

echo "[OK] Maven $MAVEN_VERSION"

# Validate Node.js
NODE_VERSION=$(node --version)
NODE_VERSION="${NODE_VERSION#v}"

IFS='.' read -r NODE_MAJOR NODE_MINOR NODE_PATCH <<< "$NODE_VERSION"

[[ "$NODE_MAJOR" == "24" && "$NODE_MINOR" -ge 15 ]] \
    || fail "Node.js >=24.15.0 and <25 is required."

echo "[OK] Node.js $NODE_VERSION"

# Validate npm availability
echo "[OK] npm $(npm --version)"

echo "========================================"
echo "[OK] All required tools are available."
echo "========================================"