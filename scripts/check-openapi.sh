#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

SPEC="packages/mailpit-client/openapi/mailpit-v1.34.1.json"
HASH_FILE="packages/mailpit-client/openapi/mailpit-v1.34.1.sha256"
GENERATED="packages/mailpit-client/src/generated/mailpit.ts"
TMP="$(mktemp --suffix=.ts)"
DIFF_FILE="$(mktemp)"

cleanup() {
  rm -f "$TMP" "$DIFF_FILE"
}
trap cleanup EXIT

EXPECTED="$(cat "$HASH_FILE")"
ACTUAL="$(sha256sum "$SPEC" | cut -d' ' -f1)"
if [[ "$EXPECTED" != "$ACTUAL" ]]; then
  echo "FAIL: vendored OpenAPI hash mismatch: expected $EXPECTED, got $ACTUAL" >&2
  exit 1
fi

pnpm --filter @mpw/mailpit-client exec \
  openapi-typescript openapi/mailpit-v1.34.1.json -o "$TMP" >/dev/null

if ! diff -u "$GENERATED" "$TMP" >"$DIFF_FILE"; then
  echo "FAIL: generated OpenAPI types are stale. Run pnpm openapi:generate." >&2
  cat "$DIFF_FILE" >&2
  exit 1
fi

echo "OpenAPI hash and generated types are current"
