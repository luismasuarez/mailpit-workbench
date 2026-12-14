# E2E suite

Playwright tests that drive the real app against a running Mailpit instance.
They cover the critical path through the workbench, not every screen.

## Prerequisites

- Mailpit on `http://127.0.0.1:8025` (API/UI) and `127.0.0.1:1025` (SMTP).
  The repository compose file is enough: `docker compose up -d mailpit`.
- Vite on `http://127.0.0.1:5173`. Playwright starts it with
  `pnpm dev --host 127.0.0.1 --port 5173` unless a server is already running
  (`reuseExistingServer` is enabled outside CI).
- A browser. Local runs use the system Google Chrome (`channel: 'chrome'`) when
  it exists at `/usr/bin/google-chrome`. Override it with
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chrome`, for example the cached
  Playwright Chromium. CI installs the Playwright Chromium.

## Local run

```bash
docker compose up -d mailpit   # only if Mailpit is not already running
pnpm test:e2e
```

Useful variants:

```bash
pnpm test:e2e:ui                       # interactive UI mode
pnpm exec playwright test e2e/inbox.spec.ts
PLAYWRIGHT_CHROMIUM_EXECUTABLE="$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome" pnpm test:e2e
```

`MAILPIT_URL` overrides the Mailpit base URL used by the API helpers and the
Vite proxy. `PLAYWRIGHT_BASE_URL` overrides the app URL and the port Playwright
starts Vite on (defaults to `http://127.0.0.1:5173`).

## Real release (relay) fixture

`relay.spec.ts` needs two Mailpit instances:

- **source**: UI/API on `127.0.0.1:8027`, SMTP on `127.0.0.1:1027`, started
  with `MP_SMTP_RELAY_CONFIG=/relay.yaml`. `e2e/relay/relay.yaml` points the
  relay at the `relay` service on port 1025.
- **sink**: UI/API on `127.0.0.1:8028`; it receives the released message.

Start both, run the spec, and remove them afterwards:

```bash
./e2e/relay/run.sh
```

The script starts `e2e/relay/docker-compose.yml` with
`MAILPIT_E2E_IMAGE=axllent/mailpit:v1.35.1`, lets Playwright start Vite on
5175 plugged into the source instance, and tears the stack down on exit. If
Docker Hub is unreachable, use the locally cached `v1.34.1` image:

```bash
MAILPIT_E2E_IMAGE=axllent/mailpit:v1.34.1 ./e2e/relay/run.sh
E2E_KEEP_RELAY=1 ./e2e/relay/run.sh   # keep containers for debugging
```

Equivalent manual run:

```bash
docker compose -f e2e/relay/docker-compose.yml up -d --wait
E2E_RELAY=1 \
  RELAY_MAILPIT_URL=http://127.0.0.1:8027 \
  RELAY_SINK_URL=http://127.0.0.1:8028 \
  MAILPIT_URL=http://127.0.0.1:8027 \
  PLAYWRIGHT_BASE_URL=http://127.0.0.1:5175 \
  pnpm exec playwright test e2e/relay.spec.ts
docker compose -f e2e/relay/docker-compose.yml down -v
```

Without `E2E_RELAY=1` the spec is skipped, so `pnpm test:e2e` and the normal
CI job never need the relay stack.

## Determinism

- `workers: 1` and `fullyParallel: false`: every test talks to the same Mailpit
  database; serial execution avoids cross-test races.
- `locale: 'en-US'` and `timezoneId: 'UTC'` are pinned, so assertions do not
  depend on the developer's browser language or timezone.
- Each test gets a unique suffix (`e2e-<timestamp>-<sequence>-<random>`).
  Messages are seeded with the project tag `wb.project.e2e-*` plus an `e2e-*`
  companion tag.
- The `mailbox` fixture deletes every message carrying the tags registered by
  the test, including when an assertion fails. Leftovers from an interrupted
  run are still identifiable and never match a new suffix.
- No test depends on pre-existing messages, global counters or unread state.

## Coverage

| Spec | What it checks |
| --- | --- |
| `inbox.spec.ts` | Seeded message appears; subject search filters the list; opening a message shows sender/date/size metadata, the project badge, the Headers tab and the Attachments tab with a seeded file. |
| `tags.spec.ts` | A `wb.project.e2e-*` tag appears in the sidebar and filters the inbox; tags are added and removed from the Inspector and verified through the Mailpit API. |
| `composer.spec.ts` | The composer opens, sends a message, shows the success toast and the stored message is verified through the Mailpit search API. |
| `live.spec.ts` | With the page open, a message created through the API appears without a reload (Mailpit WebSocket path). |
| `release.spec.ts` | With no relay configured, "Release to SMTP…" is disabled and carries the reason; the test never releases a message. |
| `relay.spec.ts` | Skipped unless `E2E_RELAY=1`. Releases a seeded message through the real dialog against a source Mailpit with an SMTP relay, asserts the accepted toast and verifies the message and body arrive at a sink Mailpit. |
| `checks.spec.ts` | The Checks tab renders the local HTML compatibility report and makes no external requests. |

## Out of scope (and why)

- **Deliverability**: a release is only verifiable up to "accepted" by the
  relay. `relay.spec.ts` proves Mailpit's SMTP path with a sink Mailpit; real
  delivery, SPF/DMARC and remote-provider behavior are not tested.
- **Relay auth/TLS**: the fixture relay is plain SMTP without credentials.
  Authenticated (`auth: plain|login|cram-md5`) and TLS relays are not exercised.
- **Auth**: the supported Mailpit instances expose no authentication, and the
  app assumes direct API access. There is no login flow to drive.
- **Webroot/subpath deployment**: the app is tested at `/`; a Mailpit instance
  served under a path prefix is not exercised.
- **Link checks**: depend on external URLs and network reachability. The HTML
  sub-check runs locally and is covered instead.
- **Spam checks**: Mailpit must be started with SpamAssassin or Rspamd enabled;
  neither is part of the local or CI fixture, so the Spam sub-tab is unavailable.
- **Chaos**: stateful and not part of the requested critical path.
- **Settings, mobile viewport and attachment preview sheets**: covered by unit
  tests today; add E2E coverage when those flows change.

## CI

`.github/workflows/e2e.yml` runs on pull requests, pushes to `main` and manual
dispatches. It starts the same `axllent/mailpit:v1.35.1` service on ports
1025/8025, installs Playwright Chromium with
`pnpm exec playwright install --with-deps chromium`, and runs `pnpm test:e2e`.
Traces, screenshots and videos are retained only for failures in
`test-results/`.

`.github/workflows/e2e-relay.yml` starts the relay compose fixture on ports
8027/8028 (source and sink), points `MAILPIT_URL` at the source and runs only
`e2e/relay.spec.ts`. It runs on the same triggers and pins the same action
SHAs.
