#!/bin/sh
set -eu

/mailpit "$@" &
mailpit_pid=$!

caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &
caddy_pid=$!

stop() {
	trap - TERM INT
	kill -TERM "$caddy_pid" "$mailpit_pid" 2>/dev/null || true
	wait "$caddy_pid" 2>/dev/null || true
	wait "$mailpit_pid" 2>/dev/null || true
}
trap stop TERM INT

# If either process exits, stop the other and propagate the first failure.
while kill -0 "$mailpit_pid" 2>/dev/null && kill -0 "$caddy_pid" 2>/dev/null; do
	sleep 1
done

status=0
if ! kill -0 "$mailpit_pid" 2>/dev/null; then
	wait "$mailpit_pid" || status=$?
else
	wait "$caddy_pid" || status=$?
fi
stop
exit "$status"
