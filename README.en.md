# Mailpit Workbench

[English](README.en.md) · [Español](README.md)

[![CI](https://github.com/luismasuarez/mailpit-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/luismasuarez/mailpit-workbench/actions/workflows/ci.yml)

Desktop UI for testing transactional email locally on top of [Mailpit](https://mailpit.axllent.org/).
Mailpit remains the engine (SMTP, API, tags and preview); this workbench adds a readable inbox
with tag filters, HTML/source/headers reading, checks, composer and safe actions.

> Unofficial community project. Not affiliated with or endorsed by Mailpit.

Current state: **inbox-first and feature-parity with Mailpit**. There is no project registry or
authentication. Mailpit's `wb.project.*` tags are the projects: the sidebar detects them and uses
them as a filter. To separate emails, the sending app adds `X-Tags: wb.project.<slug>`.

## Demo

[![Workbench demo](docs/demo/workbench-demo-poster.jpg)](docs/demo/workbench-demo.mp4)

A ~25-second tour through the inbox, project filter, message, headers, attachments, composer and
checks. Generated with `pnpm demo:record`; details in [`docs/demo/README.md`](docs/demo/README.md).

## Requirements

- Node 20.19+ and pnpm.
- Mailpit listening on `http://127.0.0.1:8025` (HTTP/API) and `127.0.0.1:1025` (SMTP).

## Getting started

```bash
pnpm install
pnpm dev        # http://127.0.0.1:5173
pnpm build      # tsc -b && vite build
pnpm lint       # oxlint
pnpm test       # Vitest + Testing Library
pnpm check      # lint + typecheck + build
pnpm gen:api    # regenerate src/api/types.gen.ts from the pinned OpenAPI
```

Mailpit types are generated from `src/api/mailpit-openapi.json`, pinned to v1.35.1. The generated
file is versioned; `pnpm gen:api` is deterministic and does not need the server running. The
compatibility matrix is in [`docs/product/mailpit-compatibility.md`](docs/product/mailpit-compatibility.md).

If another project occupies port 5173, Vite picks the next free port and prints it in the console.
`MAILPIT_URL` points to another instance (defaults to `http://127.0.0.1:8025`); the Vite proxy
rewrites `Origin` because Mailpit rejects foreign origins. The same proxy forwards the `/api/events`
WebSocket that feeds the `live` indicator and controls the CSP of `/view`. `VITE_MAILPIT_SMTP`
changes the SMTP address shown in the sidebar (defaults to `127.0.0.1:1025`).

## Docker

```bash
docker compose up --build
```

- Workbench: <http://localhost:8080>
- Official Mailpit UI: <http://localhost:8025>
- SMTP: `localhost:1025`

For a single image with Mailpit and the workbench in the same container (UI on `8025`, SMTP on
`1025`):

```bash
docker build -f Dockerfile.mailpit -t mailpit-workbench:local .
docker run --rm -p 1025:1025 -p 8025:8025 mailpit-workbench:local
```

Deployment, authentication, TLS and limits in [`docs/deploy.md`](docs/deploy.md). For Dokploy
(GHCR image, Traefik Basic Auth and internal SMTP from other projects), see
[`deploy/dokploy/README.md`](deploy/dokploy/README.md).

## Structure

```
src/
  api/            Mailpit client, generated types, keys and errors
  app/            router, providers (preferences + i18n), shell, realtime and error boundary
  components/     message, headers, source and ui/ primitives (shadcn)
  features/       mailbox, message, composer, taxonomy, chaos, instance and settings
  hooks/          use-mobile
  lib/            tags, formatting, events, preferences and utilities
  lib/i18n/       en/es catalogs, locale resolution and translation
  styles/         Instrument Glass tokens, base and highlighting
  test/           Vitest setup and fixtures
DESIGN.md         visual contract and component layer
docs/product/     parity analysis, component mapping and architecture
```

The UI uses **shadcn/ui (Radix + Tailwind v4)**. The shadcn theme is fed from
`src/styles/tokens.css`; the default neutral theme is not used. `highlight.js` handles HTML source
highlighting and is loaded on demand.

## Implemented baseline

The S0–S11 plan is implemented and verified:

- Strict TypeScript, Vitest + Testing Library, and theme/density/motion bootstrap before paint.
- Types generated from Mailpit's OpenAPI v1.35.1; `src/api/*` layer with typed fetch, errors and URLs.
- Router with inbox state in the URL (`tag`, `q`, `page`, `pageSize`, `id`) and deep links.
- TanStack Query, WebSocket invalidation, polling only as a fallback and optimistic mutations.
- `useCapabilities()` as the single source for relay, spam, chaos, duplicates and `hideDeleteAllButton`.
- Shared `ErrorState` and route error boundary.
- Local preferences: language (`system`/`en`/`es`), system/light/dark theme, density, reduced
  motion, rows per page, time zone and mark as read on open.

## Language

The UI supports English and Spanish with no new dependencies. The `locale` preference lives in
`wb.prefs` (`system` by default) and is controlled in Settings › Appearance. `system` resolves
`navigator.languages` and falls back to `en` when there is no match; an explicit `en`/`es` value
always wins. The `index.html` bootstrap sets `<html lang>` before paint and the provider keeps it in
sync when the preference changes.

The i18n migration is complete for the entire UI: foundation, shell (sidebar, breadcrumbs and
Settings fallback), inbox, message (header, preview, headers, source, attachments, inspector and
release), checks, composer, Settings chrome, every Settings section with content (Appearance, Inbox,
Mailpit, Delivery, Tags, Chaos and About), global Chaos banner, dialogs and accessible labels.
Brand names and technical terms are not translated, and content returned by Mailpit is shown as-is.

Message surfaces:

- Attachments with thumbnails for images, per-row menu and a 640 px preview sheet with
  MD5/SHA1/SHA256 checksums, read-only viewer and download.
- Source with Rendered, HTML source, Text and Raw modes. Text and Raw are requested on demand.
- `List-Unsubscribe` in the inspector, with `mailto:`/`http(s):` links and validation errors.
- Remote images blocked by default, with explicit loading per message. The proxy extends
  `img-src` only when the `/view/` request carries `allowremote=1`.
- Checks: HTML with score, stacked bar, platforms and warnings; links with manual execution and
  2xx/3xx/4xx/timeout states; spam conditional on SpamAssassin/Rspamd.

Actions:

- “Create message” composer with recipients, Text/HTML, project, tags, custom headers and
  base64/inline attachments. It saves directly to Mailpit; it does not go through SMTP or chaos.
- Per-message tag editor and project reassignment with diff and Undo.
- Global tag administration in Settings, with rename of non-project tags and typed confirmation
  deletion for projects.
- Release to real SMTP with recipient validation, relay summary and a “What changes” block.
  The highest verifiable state is “Accepted”; never “Delivered”.
- Chaos with three triggers, 400–599 code, 0–100 probability, persistent hazard banner and
  “Disable all”. No invented master switch, audit trail or auto-disable.

## Performance

The initial bundle settled at ~856 kB (260 kB gzip). Composer, Settings, Checks and `SourcePanel`
(including `highlight.js`) load in lazy chunks; the composer preloads on hover/focus or pressing
`⌘N`/`Ctrl+N`. Vite keeps the >500 kB initial chunk warning; that is the pending performance debt
along with self-hosted fonts.

## Design

The visual system is **Instrument Glass**: smoked-glass chrome over a teal-green background, data on
solid surfaces and a single violet accent. The tokens live in `src/styles/tokens.css` and derive
from `DESIGN.md`.

Email is read in a sandboxed iframe with a white background. The source view offers highlighted
HTML, Mailpit text and raw, copy and download of the `.eml`; headers are shown in a table with filter
and copy. Attachments open a solid 640 px sheet with a dark well, checksums and download.

## Product documentation

- [`docs/product/parity-analysis.md`](docs/product/parity-analysis.md): what Mailpit exposes, what is
  missing, where each capability lives and how they relate.
- [`docs/product/component-mapping.md`](docs/product/component-mapping.md): the best visual
  representative for each feature, with components, states, density and motion.
- [`docs/product/frontend-architecture-review.md`](docs/product/frontend-architecture-review.md):
  review of `portal_cloud/apps/console` and the workbench's target architecture.
- [`docs/product/decision-log.md`](docs/product/decision-log.md): resolution of contradictions and
  decisions pending approval. It is the source of truth on conflict.

## License

This workbench is released under the [MIT license](LICENSE). The inventory of production
dependencies and web fonts is in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).

Mailpit is a separate project, maintained by its own author and under its own MIT license; this
repository does not redistribute its code or notices.

## Product rules

- Destructive actions always confirm; bulk deletion is limited to the active tag or search.
- “Mark all read” and “Delete all” respect the current scope, never the whole mailbox when a tag is active.
- Read/unread state syncs with Mailpit and the toggle works both ways; every change shows a toast
  with Undo.
- An unavailable check is SKIP with a reason, never PASS.
- The highest release state is `accepted`; “delivered” is not used.
- The email preview is a sandboxed iframe; remote images load only on explicit action.
- Project tags are not edited as free text: they are reassigned from the message.
- UI copy lives in `en`/`es` catalogs; Spanish is neutral and technical terms keep their real name.
- Out of this cut: project CRUD, templates, scenarios, runs, auth, CORS/TLS and self-hosted
  fonts; i18n is complete and the UI covers English and Spanish (see [Language](#language)).
