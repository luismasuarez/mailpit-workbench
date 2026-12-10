#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

API="${MAILPIT_API:-http://127.0.0.1:8025}"
OUT="packages/mailpit-client/openapi/mailpit-v1.34.1.json"
HASH_FILE="packages/mailpit-client/openapi/mailpit-v1.34.1.sha256"
TMP="$(mktemp)"

cleanup() {
  rm -f "$TMP"
}
trap cleanup EXIT

curl -fsS "$API/api/v1/openapi.json" -o "$TMP"
jq -e '.openapi == "3.1.0" and .info.version == "v1"' "$TMP" >/dev/null

mv "$TMP" "$OUT"
sha256sum "$OUT" | cut -d' ' -f1 > "$HASH_FILE"
pnpm --filter @mpw/mailpit-client openapi:generate

echo "Vendored $OUT"
echo "SHA-256: $(cat "$HASH_FILE")"
