#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ts="$root/ts"
api="${MPW_MAILPIT_API:-http://127.0.0.1:8025}"
chaos="${MPW_MAILPIT_API_CHAOS:-http://127.0.0.1:8125}"
result="$root/results/2026-12-10/ts.json"

for cmd in curl jq docker pnpm node; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "missing prerequisite: $cmd" >&2
    exit 1
  fi
done

echo "== shared Mailpit =="
if ! curl -fsS "$api/api/v1/info" >/dev/null 2>&1; then
  echo "Mailpit is not reachable at $api" >&2
  exit 1
fi
curl -fsS "$api/api/v1/info" | jq -e '.Version == "v1.34.1"' >/dev/null

pinned="$(cat "$root/contract/mailpit-v1.34.1.sha256")"
live="$(curl -fsS "$api/api/v1/openapi.json" | sha256sum | cut -d' ' -f1)"
if [ "$live" != "$pinned" ]; then
  echo "WARN: OpenAPI drift: live=$live pinned=$pinned" >&2
fi

echo "== isolated Mailpit =="
docker compose -f "$root/compose.mailpit.yml" up -d --wait
cleanup() {
  docker compose -f "$root/compose.mailpit.yml" down -v >/dev/null 2>&1 || true
}
trap cleanup EXIT

for _ in $(seq 1 40); do
  if curl -fsS "$chaos/api/v1/info" >/dev/null 2>&1; then
    break
  fi
  sleep 0.25
done
curl -fsS "$chaos/api/v1/info" | jq -e '.Version == "v1.34.1"' >/dev/null
curl -fsS "$chaos/api/v1/chaos" >/dev/null

echo "== install =="
install_start="$(date +%s%N)"
(cd "$ts" && pnpm install --frozen-lockfile >/dev/null)
install_ms=$(( ($(date +%s%N) - install_start) / 1000000 ))
install_s="$(awk -v ms="$install_ms" 'BEGIN { printf "%.3f", ms / 1000 }')"

echo "== typecheck =="
(cd "$ts" && pnpm typecheck)

echo "== tests =="
(cd "$ts" && pnpm test)
export MPW_TYPECHECK_OK=1
export MPW_TESTS_OK=1

cold_start_s="$({ (cd "$ts" && /usr/bin/time -f '%e' pnpm exec tsx src/main.ts info >/dev/null); } 2>&1 | tail -1)"
cold_start_ms="$(awk -v s="$cold_start_s" 'BEGIN { printf "%.0f", s * 1000 }')"
loc="$(cd "$ts" && find src test -name '*.ts' -not -path '*/generated/*' -print0 | xargs -0 wc -l | tail -1 | awk '{print $1}')"

mkdir -p "$(dirname "$result")"
echo "== probes =="
MPW_INSTALL_S="$install_s" \
MPW_COLD_START_MS="$cold_start_ms" \
MPW_LOC="$loc" \
MPW_RESULT="$result" \
  "$ts/run.sh"

echo "== result =="
jq -e '.summary.fail == 0 and .summary.error == 0' "$result" >/dev/null
jq -r '.probes | to_entries[] | [.key, .value.status, (.value.reason // "")] | @tsv' "$result" |
while IFS=$'\t' read -r probe status reason; do
  printf '%-10s %-6s %s\n' "$probe" "$status" "$reason"
done
jq -r '"pass=\(.summary.pass) fail=\(.summary.fail) skip=\(.summary.skip) error=\(.summary.error) cold_start_ms=\(.metrics.cold_start_ms) rss_kb=\(.metrics.rss_kb) loc=\(.metrics.loc)"' "$result"
