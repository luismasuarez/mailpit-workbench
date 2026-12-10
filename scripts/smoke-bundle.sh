#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

HTTP_PORT="${MPW_HTTP_HOST_PORT:-8080}"
SMTP_PORT="${MPW_SMTP_HOST_PORT:-1025}"
INSPECTOR_PORT="${MPW_INSPECTOR_HOST_PORT:-8025}"
COMPOSE=(docker compose)

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

pass() {
  echo "PASS: $*"
}

cleanup() {
  if [[ "${SMOKE_CLEANUP:-0}" == "1" ]]; then
    "${COMPOSE[@]}" down >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

wait_ready() {
  local body="/tmp/mpw-readyz.$$"
  for _ in $(seq 1 90); do
    if curl -fsS "http://127.0.0.1:${HTTP_PORT}/readyz" >"$body" 2>/dev/null \
      && jq -e '.status == "ready"' "$body" >/dev/null 2>&1; then
      rm -f "$body"
      return 0
    fi
    sleep 2
  done
  rm -f "$body"
  return 1
}

echo "== compose config =="
"${COMPOSE[@]}" config --quiet
"${COMPOSE[@]}" --profile inspector config --quiet
pass "compose config válido"

echo "== bundle up =="
MPW_HTTP_HOST_PORT="$HTTP_PORT" MPW_SMTP_HOST_PORT="$SMTP_PORT" \
  "${COMPOSE[@]}" up -d --build
pass "docker compose up"

wait_ready || fail "readyz no llegó a ready en 180 s"
pass "/readyz 200 y status=ready"

READY_JSON="$(curl -fsS "http://127.0.0.1:${HTTP_PORT}/readyz")"
jq -e '.mailpit.capability.version == "v1.34.1"
  and .mailpit.capability.mode == "full"
  and .mailpit.capability.openapi.status == "match"' <<<"$READY_JSON" >/dev/null \
  || fail "/readyz no reporta v1.34.1 full con hash match"
jq -e '.mailpit.capability.capabilities.relay == false
  and .mailpit.capability.capabilities.spamAssassin == false
  and .mailpit.capability.capabilities.rspamd == false
  and .mailpit.capability.capabilities.chaos == true' <<<"$READY_JSON" >/dev/null \
  || fail "la matriz de capacidades del bundle no coincide con /api/v1/webui"
pass "capacidades y hash del OpenAPI en /readyz"

CONFIG_JSON="$(MPW_HTTP_HOST_PORT="$HTTP_PORT" MPW_SMTP_HOST_PORT="$SMTP_PORT" \
  "${COMPOSE[@]}" config --format json)"

jq -e --arg p "$HTTP_PORT" \
  '.services.workbench.ports[] | select(.target == 8080 and .published == $p and .host_ip == "127.0.0.1")' \
  <<<"$CONFIG_JSON" >/dev/null || fail "workbench no publica 127.0.0.1:${HTTP_PORT}"
jq -e --arg p "$SMTP_PORT" \
  '.services.mailpit.ports[] | select(.target == 1025 and .published == $p and .host_ip == "127.0.0.1")' \
  <<<"$CONFIG_JSON" >/dev/null || fail "mailpit no publica 127.0.0.1:${SMTP_PORT}"

if jq -e '.services | to_entries[] | .value.ports[]? | select(.published == "8025")' \
  <<<"$CONFIG_JSON" >/dev/null; then
  fail "el bundle publica 8025 sin el perfil inspector"
fi
pass "solo puertos loopback; 8025 no publicado"

LOGS="$("${COMPOSE[@]}" logs workbench)"
grep -F "http://127.0.0.1:${HTTP_PORT}" <<<"$LOGS" >/dev/null || fail "banner sin URL HTTP"
grep -F "SMTP: 127.0.0.1:${SMTP_PORT}" <<<"$LOGS" >/dev/null || fail "banner sin SMTP"
grep -F "Capacidades: relay off" <<<"$LOGS" >/dev/null || fail "banner sin capacidades"
pass "banner con URL, SMTP y capacidades"

"${COMPOSE[@]}" exec -T workbench node -e "
  fetch('http://mailpit:8025/api/v1/webui')
    .then((response) => response.json())
    .then((body) => process.exit(body.ChaosEnabled ? 0 : 1))
    .catch(() => process.exit(1));
" || fail "chaos no está activo"
pass "chaos activo en el bundle"

echo "== readiness sin Mailpit =="
"${COMPOSE[@]}" stop mailpit >/dev/null
STATUS=""
BODY="/tmp/mpw-readyz-down.$$"
for _ in $(seq 1 30); do
  STATUS="$(curl -sS -o "$BODY" -w '%{http_code}' "http://127.0.0.1:${HTTP_PORT}/readyz" || true)"
  if [[ "$STATUS" == "503" ]]; then
    break
  fi
  sleep 1
done
[[ "$STATUS" == "503" ]] || fail "/readyz no devolvió 503 sin Mailpit (status=$STATUS)"
jq -e '.status == "not_ready" and (.mailpit.action | length > 0)' "$BODY" >/dev/null \
  || fail "el 503 no incluye una acción concreta"
rm -f "$BODY"
"${COMPOSE[@]}" start mailpit >/dev/null
wait_ready || fail "Mailpit no volvió a ready"
pass "503 con acción y recuperación"

echo "== inspector =="
MPW_INSPECTOR_HOST_PORT="$INSPECTOR_PORT" \
  "${COMPOSE[@]}" --profile inspector up -d inspector >/dev/null
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${INSPECTOR_PORT}/livez" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
curl -fsS "http://127.0.0.1:${INSPECTOR_PORT}/livez" >/dev/null \
  || fail "inspector no responde en ${INSPECTOR_PORT}"
MPW_INSPECTOR_HOST_PORT="$INSPECTOR_PORT" \
  "${COMPOSE[@]}" --profile inspector stop inspector >/dev/null
pass "inspector publica 8025 bajo demanda"

echo "SMOKE PASS"
