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

`MAILPIT_URL` overrides the Mailpit base URL used by the API helpers.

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
| `checks.spec.ts` | The Checks tab renders the local HTML compatibility report and makes no external requests. |

## Out of scope (and why)

- **Actual release**: requires a Mailpit instance started with a real SMTP relay
  and credentials. The suite only asserts the disabled path; it never sends mail
  outside Mailpit.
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
