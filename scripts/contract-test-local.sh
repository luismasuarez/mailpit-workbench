#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

PROJECT="${MPW_CONTRACT_PROJECT:-mpw-contract}"
API_PORT="${MPW_CONTRACT_API_PORT:-8125}"
SMTP_PORT="${MPW_CONTRACT_SMTP_PORT:-1125}"

cleanup() {
  docker compose -p "$PROJECT" --profile contract down -v >/dev/null 2>&1 || true
}
trap cleanup EXIT

MPW_CONTRACT_API_PORT="$API_PORT" MPW_CONTRACT_SMTP_PORT="$SMTP_PORT" \
  docker compose -p "$PROJECT" --profile contract up -d --wait mailpit-contract

MAILPIT_CONTRACT_API="${MAILPIT_CONTRACT_API:-http://127.0.0.1:$API_PORT}" \
MAILPIT_CONTRACT_SMTP_PORT="${MAILPIT_CONTRACT_SMTP_PORT:-$SMTP_PORT}" \
  pnpm test:contract
