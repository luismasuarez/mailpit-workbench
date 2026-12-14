#!/usr/bin/env bash
# Runs the real release E2E against two local Mailpit instances.
#
#   ./e2e/relay/run.sh                      # uses axllent/mailpit:v1.35.1
#   MAILPIT_E2E_IMAGE=axllent/mailpit:v1.34.1 ./e2e/relay/run.sh
#   E2E_KEEP_RELAY=1 ./e2e/relay/run.sh     # keep the containers for debugging
#
# Playwright starts Vite on 5175 through the `webServer` entry, with
# MAILPIT_URL pointing at the source Mailpit (8027). The containers, network
# and their temporary databases are removed on exit unless E2E_KEEP_RELAY=1.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
compose=(docker compose -f "$root/e2e/relay/docker-compose.yml")

export MAILPIT_E2E_IMAGE="${MAILPIT_E2E_IMAGE:-axllent/mailpit:v1.35.1}"
export E2E_RELAY=1
export RELAY_MAILPIT_URL="${RELAY_MAILPIT_URL:-http://127.0.0.1:8027}"
export RELAY_SINK_URL="${RELAY_SINK_URL:-http://127.0.0.1:8028}"
export MAILPIT_URL="$RELAY_MAILPIT_URL"
export PLAYWRIGHT_BASE_URL="${PLAYWRIGHT_BASE_URL:-http://127.0.0.1:5175}"

cleanup() {
  if [[ "${E2E_KEEP_RELAY:-0}" != "1" ]]; then
    "${compose[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

echo "Starting relay fixture with $MAILPIT_E2E_IMAGE"
"${compose[@]}" up -d --wait

cd "$root"
pnpm exec playwright test e2e/relay.spec.ts "$@"
