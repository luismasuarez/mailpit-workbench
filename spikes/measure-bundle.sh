#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
compose="$root/compose.yml"
http_port="${MPW_HTTP_HOST_PORT:-8080}"
smtp_port="${MPW_SMTP_HOST_PORT:-1025}"
base="http://127.0.0.1:${http_port}"

cleanup() {
  docker compose -f "$compose" down -v --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT

cleanup

echo "== build =="
build_start="$(date +%s%N)"
docker compose -f "$compose" build
build_ms=$(( ($(date +%s%N) - build_start) / 1000000 ))

echo "== up =="
start="$(date +%s%N)"
docker compose -f "$compose" up -d

deadline=$(( $(date +%s) + 180 ))
visible=0
while [ "$(date +%s)" -lt "$deadline" ]; do
  if curl -fsS "$base/preview/latest.html?query=tag%3Awb.project.spike" 2>/dev/null \
    | grep -q 'Spike bundle ready'; then
    visible=1
    break
  fi
  sleep 0.25
done
end="$(date +%s%N)"
cold_start_ms=$(( (end - start) / 1000000 ))

if [ "$visible" -ne 1 ]; then
  echo "first message was not visible before the timeout" >&2
  docker compose -f "$compose" logs spike >&2 || true
  exit 1
fi

echo "build_ms=$build_ms"
echo "cold_start_ms=$cold_start_ms"

echo "== published ports =="
ports="$(docker compose -f "$compose" ps --format '{{.Service}} {{.Ports}}')"
echo "$ports"
echo "$ports" | grep -q "${http_port}->8080"
echo "$ports" | grep -q "${smtp_port}->1025"
if echo "$ports" | grep -q ':8025'; then
  echo "Mailpit API port 8025 must not be published" >&2
  exit 1
fi

echo "== browser surface =="
page="$(curl -fsS "$base/")"
echo "$page" | grep -q '/preview/latest.html'
if echo "$page" | grep -qE '8025|8125'; then
  echo "the page must not link to the Mailpit port" >&2
  exit 1
fi

echo "== preview and attachment proxy =="
preview="$(curl -fsS "$base/preview/latest.html?query=tag%3Awb.project.spike")"
echo "$preview" | grep -q 'Spike bundle ready'

detail="$(curl -fsS "$base/api/v1/message/latest")"
message_id="$(echo "$detail" | jq -r '.ID')"
part_id="$(echo "$detail" | jq -r '.Attachments[0].PartID // empty')"
if [ -z "$part_id" ]; then
  echo "seed message has no attachment" >&2
  exit 1
fi
attachment="$(curl -fsS "$base/api/v1/message/${message_id}/part/${part_id}")"
echo "$attachment" | grep -q 'attachment-ok'

echo "== chaos through 8080 =="
curl -fsS -X PUT "$base/api/v1/chaos" \
  -H 'content-type: application/json' \
  -d '{"Sender":{"ErrorCode":451,"Probability":100}}' >/dev/null

python3 - "$smtp_port" <<'PY'
import smtplib
import sys

port = int(sys.argv[1])
try:
    with smtplib.SMTP("127.0.0.1", port, timeout=5) as smtp:
        smtp.sendmail(
            "spike@workbench.local",
            ["inbox@workbench.local"],
            "From: spike@workbench.local\r\n"
            "To: inbox@workbench.local\r\n"
            "Subject: chaos bundle\r\n"
            "\r\n"
            "chaos",
        )
except smtplib.SMTPSenderRefused as error:
    print(f"smtp_code={error.smtp_code}")
    sys.exit(0 if error.smtp_code == 451 else 1)
except smtplib.SMTPDataError as error:
    print(f"smtp_code={error.smtp_code}")
    sys.exit(0 if error.smtp_code == 451 else 1)
else:
    print("unexpected SMTP success under chaos")
    sys.exit(1)
PY

curl -fsS -X PUT "$base/api/v1/chaos" \
  -H 'content-type: application/json' \
  -d '{}' >/dev/null
curl -fsS "$base/api/v1/chaos" \
  | jq -e '[.[] | .Probability] | max == 0' >/dev/null

echo "== no /data mount on spike =="
docker compose -f "$compose" config --format json \
  | jq -e '(.services.spike.volumes // []) | length == 0' >/dev/null

mkdir -p "$root/results/2026-12-10"
jq -n \
  --argjson build_ms "$build_ms" \
  --argjson cold_start_ms "$cold_start_ms" \
  --argjson http_port "$http_port" \
  --argjson smtp_port "$smtp_port" \
  '{
    build_ms: $build_ms,
    cold_start_ms: $cold_start_ms,
    http_host_port: $http_port,
    smtp_host_port: $smtp_port,
    services: 2,
    mailpit_image: "axllent/mailpit:v1.34.1",
    seed_visible: true,
    preview_proxy: true,
    attachment_proxy: true,
    chaos_restored: true,
    spike_data_mount: false
  }' > "$root/results/2026-12-10/bundle.json"

echo "ok"
cat "$root/results/2026-12-10/bundle.json"
