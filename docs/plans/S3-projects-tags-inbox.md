# S3 — Projects, tags and inbox index: plan de ejecución

- **Slice:** S3, dividido en S3.0 y S3.1
- **Estado:** ready; decisiones cerradas, implementación no iniciada
- **Depende de:** S2 cerrado
- **Timebox:** 8,5 días (S3.0 ≈2,0 · S3.1 ≈6,5)
- **Stack nuevo:** React Router v7, `yaml`, `@fastify/cookie`, `@node-rs/argon2`
- **Última revisión:** 2026-12-10

## 1. Objetivo

Convertir el workbench en el plano de control multi-proyecto de un único Mailpit etiquetado:

- Crear, editar y archivar proyectos desde la UI, escribiendo `project.yaml`.
- Resolver tags `wb.project.<slug>` y reglas de ingesta sin auto-crear proyectos.
- Indexar mensajes de forma idempotente por `mailpit_id`.
- Sincronizar con polling, webhook opcional y reconciliación completa.
- Mostrar bandeja y detalle con búsqueda, filtros, read/unread, headers, adjuntos y preview sandbox.
- Soportar `Unassigned`, archivado y purga separada con confirmación tipada.
- Proteger la superficie con auth local, CSRF, rate limit y auditoría.

## 2. Decisiones cerradas

Las 15 decisiones elegidas:

| # | Decisión | Elección |
|---|---|---|
| 1 | Estructura | **S3.0 (auth/router/shell) + S3.1 (proyectos/ingesta/inbox)** |
| 2 | Auth local | **Completa:** Argon2id, cookie, CSRF, rate limit, bootstrap |
| 3 | Búsqueda | **Índice local**; Mailpit search solo para sync/reconciliación |
| 4 | Checks | **Placeholder S6**, sin ejecutar |
| 5 | Command palette | **Diferida a S4**; `⌘K` enfoca la búsqueda |
| 6 | Precedencia de ingesta | **Tag explícito gana**; reglas fallback; ambigüedad → Unassigned |
| 7 | Reglas de ingesta | **`project.yaml` fuente + proyección SQLite** |
| 8 | Header rules | **Tag + recipient en S3; header en S4** |
| 9 | Leído al previsualizar | **Sí, con Undo**; aviso en `read_only` |
| 10 | Updates de UI | **Polling 2 s** visible/enfocado |
| 11 | UI de proyectos | **Lista + `/projects/:slug/settings`**; sin overview |
| 12 | Purga | **`PURGE <slug>`**; archivar no borra |
| 13 | Auth del webhook | **Basic auth + `Mailpit-Label` opcional** |
| 14 | Router | **React Router v7** |
| 15 | Breakpoints | **1440 / 1024 / 900 / 640** |

Decisiones heredadas que quedan cerradas en S3:

- **D-003:** adjuntarse a Mailpit; compose es dueño del ciclo de vida.
- **D-004:** polling por defecto; webhook + polling en el bundle.
- **D-006:** namespace `wb.*`.

Decisiones de implementación:

| ID | Decisión |
|---|---|
| S3-D1 | Índice local es la fuente de la bandeja; Mailpit search solo sync |
| S3-D2 | `wb.project.<slug>` único gana; varios → `ambiguous` → Unassigned |
| S3-D3 | `project.yaml` fuente; SQLite proyección reconstruible |
| S3-D4 | `Unassigned` virtual; nunca se auto-crea un proyecto |
| S3-D5 | Idempotencia por `mailpit_id`; poda en dos fases |
| S3-D6 | Webhook 202, Basic auth, sin trabajo lento; polling cubre pérdidas |
| S3-D7 | Preview marca leído; Undo; aviso en `read_only` |
| S3-D8 | Checks S6; release S8; solo disponibilidad |
| S3-D9 | Auth local en S3.0 |
| S3-D10 | URL es la fuente de selección y filtros |
| S3-D11 | Breakpoints medidos; actualizar `DESIGN.md` |
| S3-D12 | Adjuntos por BFF, 25 MiB, `Content-Disposition: attachment` |
| S3-D13 | “Abrir Mailpit” solo con URL pública configurada |
| S3-D14 | Purga tipada; archivar no borra |
| S3-D15 | `⌘K` enfoca búsqueda; palette S4 |
| S3-D16 | Header rules S4; S3 soporta tag + recipient |

## 3. Precondiciones y baseline

Antes de abrir S3.0:

- `pnpm check` en verde.
- `pnpm test:contract:local` 12/12.
- Smoke del bundle en verde.
- Resolver el fallo actual de `pnpm format:check` por `.opencode/opencode.jsonc` (formatearlo o excluir `.opencode/` en `.prettierignore`). No tocar los documentos de la sesión de diseño.
- Confirmar que el worktree no tiene cambios ajenos sin revisar.

Hallazgos de Mailpit que el plan asume:

- `GET /view/{id}.html?embed=1` marca leído.
- `GET /headers` no marca leído.
- El webhook entrega `MessageSummary`, sin firma, sin reintentos, 1 req/s por defecto.
- `after:` funciona con RFC3339 UTC; no usar `yyyy/mm/dd HH:MM:SS`.
- `PUT /api/v1/messages` con `{ IDs, Read }` es la vía de read/unread.
- `Attachments` del summary es un contador; el detalle trae el array.

## 4. Árbol de archivos

`+` crear · `~` modificar

```text
+ docs/plans/S3-projects-tags-inbox.md
+ docs/decisions/ADR-0007-inbox-index-and-ingest.md
+ docs/decisions/ADR-0008-local-auth.md
+ docs/runbooks/backup-restore.md
~ docs/decisions/README.md
~ ROADMAP.md
~ DESIGN.md
~ docs/architecture.md
~ docs/domain-model.md
~ docs/mailpit-contract.md
~ README.md
~ AGENTS.md
~ package.json
~ pnpm-lock.yaml
~ vitest.config.ts
~ .dependency-cruiser.cjs
~ compose.yml
~ .github/workflows/ci.yml
~ scripts/smoke-bundle.sh
+ scripts/integration-test-local.sh
+ scripts/hash-password.ts
+ .env.example

~ apps/workbench/package.json
~ apps/workbench/src/server/app.ts
~ apps/workbench/src/server/main.ts
~ apps/workbench/src/server/config.ts
~ apps/workbench/src/server/errors.ts
~ apps/workbench/src/server/logging.ts
~ apps/workbench/src/server/static.ts
~ apps/workbench/src/server/dev-vite.ts
~ apps/workbench/src/server/health/readiness.ts

+ apps/workbench/migrations/0002_mailpit_instances.sql
+ apps/workbench/migrations/0003_projects.sql
+ apps/workbench/migrations/0004_inbox.sql
+ apps/workbench/migrations/0005_ingest_jobs_audit.sql
+ apps/workbench/migrations/0006_auth.sql

+ apps/workbench/src/server/identity/index.ts
+ apps/workbench/src/server/identity/service.ts
+ apps/workbench/src/server/identity/password.ts
+ apps/workbench/src/server/identity/session.ts
+ apps/workbench/src/server/identity/csrf.ts
+ apps/workbench/src/server/identity/rate-limit.ts
+ apps/workbench/src/server/identity/bootstrap.ts
+ apps/workbench/src/server/identity/plugin.ts
+ apps/workbench/src/server/identity/routes.ts

+ apps/workbench/src/server/projects/index.ts
+ apps/workbench/src/server/projects/service.ts
+ apps/workbench/src/server/projects/project-yaml.ts
+ apps/workbench/src/server/projects/workspace.ts
+ apps/workbench/src/server/projects/routes.ts

+ apps/workbench/src/server/inbox/index.ts
+ apps/workbench/src/server/inbox/service.ts
+ apps/workbench/src/server/inbox/assignment.ts
+ apps/workbench/src/server/inbox/tag-parser.ts
+ apps/workbench/src/server/inbox/query.ts
+ apps/workbench/src/server/inbox/sync.ts
+ apps/workbench/src/server/inbox/preview.ts
+ apps/workbench/src/server/inbox/routes.ts

+ apps/workbench/src/server/webhooks/index.ts
+ apps/workbench/src/server/webhooks/service.ts
+ apps/workbench/src/server/webhooks/auth.ts
+ apps/workbench/src/server/webhooks/routes.ts

+ apps/workbench/src/server/audit/index.ts
+ apps/workbench/src/server/audit/service.ts

+ apps/workbench/src/server/jobs/index.ts
+ apps/workbench/src/server/jobs/queue.ts
+ apps/workbench/src/server/jobs/worker.ts
+ apps/workbench/src/server/jobs/handlers.ts

+ apps/workbench/src/server/system/routes.ts
+ apps/workbench/src/server/security/headers.ts

+ packages/contracts/src/project.ts
+ packages/contracts/src/inbox.ts
+ packages/contracts/src/ingest.ts
+ packages/contracts/src/auth.ts
+ packages/contracts/src/audit.ts
+ packages/contracts/src/pagination.ts
~ packages/contracts/src/index.ts
~ packages/contracts/src/error-envelope.ts
+ packages/contracts/test/project.test.ts
+ packages/contracts/test/inbox.test.ts
+ packages/contracts/test/ingest.test.ts
+ packages/contracts/test/auth.test.ts
+ packages/contracts/test/audit.test.ts

~ apps/workbench/src/web/main.tsx
~ apps/workbench/src/web/App.tsx
~ apps/workbench/src/web/routes.tsx
+ apps/workbench/src/web/lib/api.ts
+ apps/workbench/src/web/lib/auth.tsx
+ apps/workbench/src/web/lib/projects.ts
+ apps/workbench/src/web/lib/inbox.ts
+ apps/workbench/src/web/lib/use-polling.ts
+ apps/workbench/src/web/lib/use-keyboard.ts
+ apps/workbench/src/web/lib/format.ts
+ apps/workbench/src/web/components/ui/dialog.tsx
+ apps/workbench/src/web/components/ui/field.tsx
+ apps/workbench/src/web/components/ui/toast.tsx
+ apps/workbench/src/web/components/ui/skeleton.tsx
+ apps/workbench/src/web/components/ui/tabs.tsx
+ apps/workbench/src/web/components/inbox/InboxPage.tsx
+ apps/workbench/src/web/components/inbox/InboxToolbar.tsx
+ apps/workbench/src/web/components/inbox/MessageList.tsx
+ apps/workbench/src/web/components/inbox/MessageRow.tsx
+ apps/workbench/src/web/components/inbox/MessagePreview.tsx
+ apps/workbench/src/web/components/inbox/MessageInspector.tsx
+ apps/workbench/src/web/components/inbox/ProjectSwitcher.tsx
+ apps/workbench/src/web/components/inbox/EmptyInbox.tsx
+ apps/workbench/src/web/components/inbox/OfflineBanner.tsx
+ apps/workbench/src/web/components/inbox/TagRepairBanner.tsx
+ apps/workbench/src/web/components/message/MessagePage.tsx
+ apps/workbench/src/web/components/message/MessageHeader.tsx
+ apps/workbench/src/web/components/message/MessageTabs.tsx
+ apps/workbench/src/web/components/message/HeadersPanel.tsx
+ apps/workbench/src/web/components/message/AttachmentsPanel.tsx
+ apps/workbench/src/web/components/message/ChecksPanel.tsx
+ apps/workbench/src/web/components/message/ReleasePanel.tsx
+ apps/workbench/src/web/components/message/MailPreview.tsx
+ apps/workbench/src/web/components/projects/ProjectsPage.tsx
+ apps/workbench/src/web/components/projects/ProjectDialog.tsx
+ apps/workbench/src/web/components/projects/ProjectSettingsPage.tsx
+ apps/workbench/src/web/components/projects/PurgeDialog.tsx
+ apps/workbench/src/web/components/settings/SettingsPage.tsx
+ apps/workbench/src/web/components/auth/LoginPage.tsx
+ apps/workbench/src/web/components/auth/SetupPage.tsx
+ apps/workbench/src/web/components/auth/RequireAuth.tsx
~ apps/workbench/src/web/shell/AppShell.tsx
~ apps/workbench/src/web/shell/Sidebar.tsx
~ apps/workbench/src/web/shell/Topbar.tsx
~ apps/workbench/src/web/pages/EmptySection.tsx
~ apps/workbench/src/web/styles/tokens.css
~ apps/workbench/src/web/styles/globals.css

+ apps/workbench/test/helpers/temp-workspace.ts
+ apps/workbench/test/helpers/fake-mailpit.ts
+ apps/workbench/test/helpers/auth.ts
+ apps/workbench/test/projects.test.ts
+ apps/workbench/test/project-routes.test.ts
+ apps/workbench/test/ingest.test.ts
+ apps/workbench/test/inbox.test.ts
+ apps/workbench/test/inbox-sync.test.ts
+ apps/workbench/test/webhook.test.ts
+ apps/workbench/test/read-status.test.ts
+ apps/workbench/test/attachments.test.ts
+ apps/workbench/test/preview.test.ts
+ apps/workbench/test/auth.test.ts
+ apps/workbench/test/auth-routes.test.ts
+ apps/workbench/test/audit.test.ts
+ apps/workbench/test/jobs.test.ts
+ apps/workbench/test/migrations-s3.test.ts
+ apps/workbench/test/web/inbox.test.ts
+ apps/workbench/test/web/projects.test.ts
+ apps/workbench/test/web/message.test.ts
+ apps/workbench/test/web/auth.test.ts
+ apps/workbench/test/fixtures/mail/html-attachment.eml
+ apps/workbench/test/fixtures/mail/text-only.eml
+ apps/workbench/test/fixtures/mail/utf8-long.eml
+ apps/workbench/test/fixtures/mail/inline-image.eml
+ apps/workbench/test/fixtures/webhook/message-summary.json
+ apps/workbench/test/fixtures/workspace/projects/mi-proyecto/project.yaml
+ apps/workbench/test/fixtures/workspace/projects/invalid/project.yaml
+ apps/workbench/test/fixtures/boundaries/violation/inbox-to-identity.ts
+ apps/workbench/test/integration/smtp-index.test.ts
+ apps/workbench/test/integration/webhook-burst.test.ts
+ apps/workbench/test/integration/reconcile.test.ts
+ apps/workbench/test/integration/read-preview.test.ts
+ apps/workbench/test/integration/prune.test.ts
+ apps/workbench/test/integration/tag-repair.test.ts
+ apps/workbench/e2e/s3-auth.spec.ts
+ apps/workbench/e2e/s3-projects.spec.ts
+ apps/workbench/e2e/s3-inbox.spec.ts
+ apps/workbench/e2e/s3-detail.spec.ts
+ apps/workbench/e2e/s3-responsive.spec.ts
~ apps/workbench/test/config.test.ts
~ apps/workbench/test/errors.test.ts
~ apps/workbench/test/logging.test.ts
~ apps/workbench/test/banner.test.ts
~ apps/workbench/test/health.test.ts
~ apps/workbench/test/routes.test.ts
~ apps/workbench/test/boundaries.test.ts
~ apps/workbench/e2e/shell.spec.ts
```

## 5. Migraciones y modelo de datos

| Migración | Tablas |
|---|---|
| `0002_mailpit_instances.sql` | `mailpit_instances` |
| `0003_projects.sql` | `projects`, `project_ingest_rules` |
| `0004_inbox.sql` | `mailpit_messages`, `sync_state` |
| `0005_ingest_jobs_audit.sql` | `webhook_events`, `jobs`, `audit_log` |
| `0006_auth.sql` | `users`, `sessions` |

### `projects`

```text
id TEXT PK                 -- prj_<ULID>
slug TEXT UNIQUE NOT NULL  -- [a-z0-9][a-z0-9-]{0,39}
name TEXT NOT NULL
description TEXT
color TEXT NOT NULL        -- project-1..project-8
default_from TEXT
environment TEXT
state TEXT NOT NULL        -- active | archived | orphaned
archived_at TEXT
created_at TEXT NOT NULL
updated_at TEXT NOT NULL
last_activity_at TEXT
```

### `project_ingest_rules` (proyección)

```text
id TEXT PK
project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE
priority INTEGER NOT NULL
match_type TEXT NOT NULL   -- tag | recipient
pattern TEXT NOT NULL
created_at TEXT NOT NULL
UNIQUE(project_id, priority, match_type, pattern)
```

### `mailpit_messages`

```text
mailpit_id TEXT PK
message_id TEXT
project_id TEXT REFERENCES projects(id) ON DELETE SET NULL
assignment TEXT NOT NULL          -- project | unassigned | orphan | ambiguous
assignment_reason TEXT NOT NULL   -- tag | rule_tag | rule_recipient | none | unknown_project | ambiguous | tag_missing
previous_project_id TEXT
unmatched_project_tag TEXT
subject TEXT NOT NULL
from_json TEXT NOT NULL
to_json TEXT NOT NULL
cc_json TEXT
bcc_json TEXT
reply_to_json TEXT
snippet TEXT NOT NULL
search_text TEXT NOT NULL
created_at TEXT NOT NULL
size INTEGER NOT NULL
tags_json TEXT NOT NULL
run_tag TEXT
read INTEGER NOT NULL DEFAULT 0
read_changed_at TEXT
tags_changed_at TEXT
has_attachments INTEGER NOT NULL DEFAULT 0
attachment_count INTEGER NOT NULL DEFAULT 0
first_seen_at TEXT NOT NULL
last_seen_at TEXT NOT NULL
last_synced_at TEXT NOT NULL
missing_since TEXT
pruned_at TEXT
pruned_reason TEXT
purged_at TEXT
```

Índices: `(project_id, created_at DESC, mailpit_id)`, `(project_id, read)`, `(created_at DESC)`, `(pruned_at)`, `(message_id)`, `(assignment, created_at DESC)`.

### `sync_state`

```text
id TEXT PK CHECK (id = 'default')
cursor_created_at TEXT
last_poll_at TEXT
last_full_reconcile_at TEXT
last_error TEXT
updated_at TEXT NOT NULL
```

### `webhook_events`

```text
id TEXT PK                 -- whe_<ULID>
mailpit_id TEXT NOT NULL
received_at TEXT NOT NULL
payload_json TEXT NOT NULL
payload_hash TEXT NOT NULL
status TEXT NOT NULL       -- pending | indexed | failed | ignored
attempts INTEGER NOT NULL DEFAULT 0
last_error TEXT
processed_at TEXT
UNIQUE(mailpit_id, payload_hash)
```

### `jobs`

```text
id TEXT PK                 -- job_<ULID>
kind TEXT NOT NULL         -- poll | full-reconcile | header-scan | webhook-retry | retention
payload_json TEXT NOT NULL
status TEXT NOT NULL       -- pending | running | done | failed | dead
run_after TEXT NOT NULL
attempts INTEGER NOT NULL DEFAULT 0
max_attempts INTEGER NOT NULL DEFAULT 5
lease_owner TEXT
lease_expires_at TEXT
last_error TEXT
created_at TEXT NOT NULL
updated_at TEXT NOT NULL
```

### `audit_log`

```text
id TEXT PK                 -- aud_<ULID>
actor TEXT NOT NULL        -- user:<id> | system
action TEXT NOT NULL
target_type TEXT NOT NULL
target_id TEXT
project_id TEXT
request_id TEXT
ip TEXT
metadata_json TEXT
created_at TEXT NOT NULL
```

### `users` / `sessions`

```text
users:
  id, username UNIQUE, password_hash, created_at, updated_at, last_login_at

sessions:
  id, user_id, token_hash UNIQUE, created_at, last_seen_at,
  expires_at, revoked_at, ip, user_agent
```

Reglas: forward-only, checksum, backup `VACUUM INTO` antes de migrar si hay datos. Test desde `0001_init.sql` con una fila en `settings`, aplicando 0002–0006.

## 6. `project.yaml`

```yaml
schema_version: 1
slug: mi-proyecto
name: Mi Proyecto
description: Correo transaccional de la agencia
color: project-3
default_from: no-reply@mi-proyecto.local
archived: false
tags:
  project: wb.project.mi-proyecto
  environment: wb.env.dev
ingest:
  rules:
    - priority: 10
      match: tag
      pattern: mi-proyecto
    - priority: 20
      match: recipient
      pattern: dev+mi-proyecto@example.test
```

Validación:

- `slug` `[a-z0-9][a-z0-9-]{0,39}`, inmutable; reservados `unassigned`, `new`, `projects`, `inbox`, `settings`, `api`.
- `color` `project-1..project-8`.
- `name` 1–80; `description` ≤500; `default_from` email; `environment` `wb.env.<slug>`.
- `tags.project` debe ser `wb.project.<slug>`.
- Reglas máximo 50; prioridad única 0–1000; `match` `tag|recipient`; pattern 1–200.
- `match: header` se rechaza en S3 con mensaje “header rules llegan en S4”.
- Escritura atómica temp + `fsync` + rename; lock por slug; parser YAML seguro con `maxAliasCount` y `uniqueKeys`.
- Si falta `project.yaml`, el proyecto pasa a `orphaned`; no se borra ni se recrea solo.

## 7. Contratos de servicios

```ts
interface ProjectService {
  list(options?: { includeArchived?: boolean }): Promise<ProjectSummary[]>;
  get(slug: string): Promise<Project>;
  create(input: CreateProjectInput, ctx: AuditContext): Promise<Project>;
  update(slug: string, input: UpdateProjectInput, ctx: AuditContext): Promise<Project>;
  archive(slug: string, ctx: AuditContext): Promise<Project>;
  unarchive(slug: string, ctx: AuditContext): Promise<Project>;
  purgeMessages(slug: string, confirmation: string, ctx: AuditContext): Promise<PurgeResult>;
  repairTags(slug: string, messageIds: string[], ctx: AuditContext): Promise<RepairResult>;
  syncFromWorkspace(): Promise<WorkspaceSyncReport>;
  getIngestRules(): Promise<ProjectIngestRule[]>;
}

interface InboxService {
  list(query: InboxQuery): Promise<InboxPage>;
  getMessage(mailpitId: string): Promise<MessageDetail>;
  getHeaders(mailpitId: string): Promise<Headers>;
  getPreviewHtml(mailpitId: string): Promise<string>;
  getPreviewText(mailpitId: string): Promise<string>;
  getRaw(mailpitId: string): Promise<RawMessage>;
  getAttachment(mailpitId: string, partId: string): Promise<Attachment>;
  setRead(input: { ids: string[]; read: boolean }, ctx: AuditContext): Promise<ReadResult>;
  indexSummary(summary: MailpitMessageSummary, source: 'poll' | 'webhook' | 'reconcile'): Promise<IndexResult>;
  syncNow(options?: { full?: boolean }): Promise<SyncResult>;
  status(): Promise<InboxStatus>;
  markPreviewOpened(mailpitId: string): Promise<void>;
}

interface WebhookService {
  authenticate(headers: IncomingHttpHeaders): boolean;
  ingest(payload: unknown, meta: { label?: string; ip?: string }): Promise<{ accepted: boolean; eventId?: string }>;
}

interface AuditService {
  record(event: AuditEvent): void;
  list(query: { limit: number; before?: string }): AuditPage;
}

interface AuthService {
  needsBootstrap(): Promise<boolean>;
  bootstrap(input: BootstrapInput, ctx: AuthContext): Promise<Session>;
  login(input: LoginInput, ctx: AuthContext): Promise<Session>;
  logout(sessionId: string, all?: boolean): Promise<void>;
  resolve(token: string): Promise<SessionUser | null>;
  changePassword(input: ChangePasswordInput, session: SessionUser): Promise<void>;
}
```

Barreras: `projects` no conoce `inbox`; `inbox` usa la API pública de `projects`; `webhooks` usa la API pública de `inbox`; `audit` no conoce dominios; `identity` no conoce proyectos/inbox.

## 8. API

Envelope de error existente. Códigos nuevos:

`AUTH_REQUIRED` 401, `AUTH_INVALID` 401, `AUTH_RATE_LIMITED` 429, `CSRF_INVALID` 403, `PROJECT_NOT_FOUND` 404, `PROJECT_INVALID` 422, `PROJECT_SLUG_CONFLICT` 409, `PROJECT_SLUG_IMMUTABLE` 409, `PROJECT_ARCHIVED` 409, `CONFIRMATION_MISMATCH` 400, `INGEST_UNAUTHORIZED` 401, `INGEST_INVALID` 400, `MESSAGE_PURGED` 410, `SEARCH_INVALID` 400, `SYNC_IN_PROGRESS` 409.

Rutas:

```text
GET    /healthz
GET    /readyz

GET    /api/v1/auth/status              público
POST   /api/v1/auth/bootstrap
POST   /api/v1/auth/login
POST   /api/v1/auth/logout              CSRF; ?all=true
GET    /api/v1/auth/session
POST   /api/v1/auth/password

GET    /api/v1/projects                 ?includeArchived=true
POST   /api/v1/projects
GET    /api/v1/projects/:slug
PATCH  /api/v1/projects/:slug
POST   /api/v1/projects/:slug/archive
POST   /api/v1/projects/:slug/unarchive
POST   /api/v1/projects/:slug/purge
POST   /api/v1/projects/:slug/repair-tags

GET    /api/v1/inbox                    ?project=&q=&filter=&sort=&page=&pageSize=
GET    /api/v1/inbox/status
POST   /api/v1/inbox/sync               { full?: boolean }
GET    /api/v1/messages/:id
GET    /api/v1/messages/:id/headers
GET    /api/v1/messages/:id/preview
GET    /api/v1/messages/:id/preview.txt
GET    /api/v1/messages/:id/raw
GET    /api/v1/messages/:id/attachments/:partId
PUT    /api/v1/messages/read            { ids, read }

POST   /api/v1/ingest/mailpit           Basic auth; sin sesión/CSRF
GET    /api/v1/system/status
GET    /api/v1/audit                    límite 100
```

Reglas:

- `project` acepta slug o `unassigned`; `Unassigned` es virtual.
- `filter`: `all | unread | attachments`; `sort`: `newest | oldest`.
- `pageSize` 50 por defecto, 100 máximo; `q` máximo 200 caracteres.
- `PUT /messages/read` máximo 100 IDs.
- Purga: `{ confirmation: "PURGE <slug>" }`; si falta, `DESTRUCTIVE_CONFIRMATION_REQUIRED`; si no coincide, `CONFIRMATION_MISMATCH`.
- `GET /messages/:id` devuelve 200 con `prunedAt`/`purgedAt`; preview/headers/raw/attachments devuelven 410.
- Preview BFF: `text/html`, `no-store`, `nosniff`, CSP `default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`.
- Adjuntos: `Content-Disposition: attachment; filename*=UTF-8''…`, 25 MiB, nunca inline para `text/html`.
- “Abrir Mailpit”: `GET /system/status` devuelve `mailpitUiUrl?`; si no, disabled con la acción `--profile inspector`.

## 9. Sync, webhook y reconciliación

### Polling

- Cada 10 s (`WORKBENCH_SYNC_INTERVAL_MS`, 2–60 s).
- `searchMessages({ query: 'after:<cursor RFC3339 UTC>', start, limit: 100, tz: 'UTC' })`.
- Cursor = `created_at` máximo − 5 min de solape.
- Paginar hasta `start >= messages_count`; upsert por `mailpit_id`.
- Si no hay mensajes, no avanzar; el solape absorbe duplicados.

### Reconciliación completa

- Al arrancar si `last_full_reconcile_at` es nulo o >1 h; luego cada 60 min.
- `GET /messages?start&limit=100` hasta `total`; upsert de todos.
- Poda en dos fases: `missing_since` primero; `pruned_at` en la segunda pasada o tras 24 h. `404` de detalle marca `pruned_at` inmediato.
- No podar si la pasada fue parcial o falló.
- No tocar filas con `purged_at`.

### Webhook

- `POST /api/v1/ingest/mailpit`, Basic auth dedicada, `Mailpit-Label` opcional.
- Valida `MessageSummary`; inserta `webhook_events`; llama `indexSummary`; responde 202.
- Si falla el índice, el evento queda `pending` y el worker reintenta.
- No actualiza `read` en un upsert de webhook si la fila ya existe; el polling es autoritativo para read.
- En el bundle: `MP_WEBHOOK_URL` con credenciales y `MP_WEBHOOK_LIMIT=1` por defecto; el burst 50 se resuelve por polling.

### Asignación

1. Un único `wb.project.<slug>` válido → proyecto.
2. Varios distintos → `ambiguous` → Unassigned + alerta.
3. Tag desconocido → `unknown_project` → Unassigned + `unmatched_project_tag`.
4. Sin tag → reglas por prioridad (`tag`, `recipient`).
5. Nada → Unassigned.

El tag explícito nunca es sobrescrito por una regla.

### Read/unread y preview

- Abrir/seleccionar un mensaje que renderiza preview marca leído.
- El BFF actualiza `read=1` local y `read_changed_at`; toast con Undo (5 s) → `PUT /messages/read` con `read=false`.
- El polling actualiza `read` solo si `read_changed_at <= poll_started_at`.
- En `read_only`, el preview marca leído y el Undo está bloqueado; aviso previo.

### UI

- Poll de bandeja cada 2 s visible/enfocado; se pausa con `document.visibilityState`.
- Sin SSE/WebSocket en S3.

## 10. Auth local

- `WORKBENCH_AUTH=local` por defecto; `disabled` solo con `WORKBENCH_ALLOW_INSECURE_AUTH=1` para tests/smoke.
- Bootstrap: `WORKBENCH_ADMIN_PASSWORD_HASH` o token de un solo uso impreso, hash en `settings`, expiración 24 h.
- Argon2id con `@node-rs/argon2`; mínimo 12 caracteres; sin reglas de composición.
- Cookie `wb_session` HttpOnly, `SameSite=Lax`, `Path=/`, `Secure` solo con HTTPS; TTL 7 días deslizante; token aleatorio 32 bytes; SHA-256 en DB; rotación al login; logout global.
- CSRF: cookie `wb_csrf` legible + header `X-CSRF-Token` en no-GET; validación de `Origin`; exentos login/bootstrap/webhook.
- Rate limit login 5/min por IP+username; 429 con `Retry-After`.
- UI: `/login`, `/setup`, `AuthProvider`, `RequireAuth`, logout en sidebar/settings.
- Logs: redactar cookies, authorization, CSRF, password, hashes, bootstrap token, webhook password; nunca asuntos, snippets ni cuerpos.

## 11. UI y mapa de controles

Breakpoints:

| Ancho | Comportamiento |
|---|---|
| ≥1440 | Sidebar + lista + preview + inspector fijo |
| 1024–1439 | Sidebar + lista + preview; inspector overlay |
| 900–1023 | Sidebar + lista/detalle en dos vistas |
| <900 | Sidebar drawer; lista/detalle |
| <640 | Una columna; acciones en barra inferior |

Mapa:

| Control | S3 | Slice |
|---|---|---|
| Project switcher | Proyectos activos + Unassigned; cambia URL | S3 |
| Sidebar Inbox | Bandeja real | S3 |
| Plantillas/Fixtures/Escenarios/Runs | Páginas planned | S4/S5 |
| Chaos | Planned + estado real en footer | S7 |
| Release | Planned + acción disabled | S8 |
| Settings | Conexión, capacidades, webhook, sync, auth | S3 |
| Breadcrumb | Desde URL | S3 |
| Mailpit chip | connected/offline/read_only | S3 |
| `⌘K` | Enfoca búsqueda; palette S4 | S4 |
| Tema | Dark/light existente | S3 |
| Título Inbox + contadores | Reales | S3 |
| Abrir Mailpit | Link condicional; si no, disabled con razón | S3 |
| Enviar prueba | Disabled “S4” | S4 |
| Búsqueda | Local subject/from/to/snippet/tags | S3 |
| Todos/No leídos/Con adjuntos | Reales | S3 |
| Con checks | Disabled “S6” | S6 |
| Ordenar | Recientes/Antiguos | S3 |
| Lista/select all/refresh | Reales | S3 |
| Preview Vista previa/Headers | Reales | S3 |
| Preview Checks | Placeholder S6 | S6 |
| Abrir en Mailpit/Descargar .eml | Reales/condicional | S3 |
| Ancho desktop/móvil | Real | S3 |
| Zoom | Diferido S4 | S4 |
| Inspector remitente/To/fecha/tags | Real, sin avatar de persona | S3 |
| Inspector Checks | Disponibilidad; spam off + Configurar | S6 |
| Inspector Adjuntos | Real | S3 |
| Marcar no leído | Real | S3 |
| Release | Disabled “S8 / relay off” | S8 |
| Detalle breadcrumb/header | Real; deep link | S3 |
| Detalle Checks/Adjuntos | Checks S6; Adjuntos S3 | S3/S6 |
| Metadatos Message-ID/tamaño/creado/proyecto/run | Real | S3 |
| Empty inbox | SMTP/X-Tags copiables; Enviar prueba S4 | S3 |
| Offline | Banner + reintentar; lista cacheada stale | S3 |
| Proyectos/crear | Lista + diálogo; escribe YAML | S3 |
| Overview de proyecto | No; settings mínimo | S3 |
| Onboarding | Empty state de primer proyecto | S3 |

## 12. Etapas

### S3.0 — Seguridad y fundaciones

| Etapa | Tiempo | Archivos | Gate |
|---|---:|---|---|
| E0. Decisiones y docs | 0,25 d | ROADMAP, ADR-0007/0008, architecture, domain, DESIGN, plan | `pnpm lint:md`, `format:check` |
| E1. Contratos, migración y config | 0,75 d | contracts auth/error, `0006_auth.sql`, config, errors, logging | typecheck, contracts tests |
| E2. Auth servicio/rutas/UI | 0,75 d | `identity/**`, `web/auth/**`, tests | login/logout, CSRF, rate limit |
| E3. Router y shell | 0,25 d | `main/App/routes`, `AppShell`, `Sidebar`, `Topbar` | deep links, 320 px, keyboard |

Gate S3.0: `pnpm check`, auth E2E, migración 0006 con backup, boundaries, contract 12/12.

### S3.1 — Proyectos, ingesta e inbox

| Etapa | Tiempo | Archivos | Gate |
|---|---:|---|---|
| E4. Proyectos y YAML | 1,0 d | `projects/**`, 0002/0003, contracts | YAML, slug inmutable, archivar, traversal |
| E5. Índice, asignación y sync | 1,5 d | `inbox/**`, 0004, jobs | tags/precedencia, sync fake, pruned |
| E6. Webhook y API | 1,0 d | `webhooks/**`, `inbox/routes`, 0005, system | 202, auth, idempotencia, envelope |
| E7. UI L1-1/L1-2 + proyectos/settings | 2,0 d | `web/components/**`, tokens, globals | E2E visual, teclado, 320 px, contraste |
| E8. Integración, E2E y CI | 1,0 d | `test/integration/**`, `e2e/s3-*`, scripts, CI, compose | SMTP/API real, burst 50, webhook latency |
| E9. Cierre documental y demo | 0,25 d | docs, README, ROADMAP, DESIGN, AGENTS | `pnpm check`, demo |

## 13. Mapa criterio → prueba

| Criterio | Verificación |
|---|---|
| Mensaje con `X-Tags` <2 s con webhook | Smoke del bundle mide `/api/v1/inbox` |
| Mensaje <15 s con polling | `smtp-index.test.ts` sin webhook |
| Ráfaga 50 sin duplicados | `webhook-burst.test.ts`: 10 webhooks + 40 por polling |
| Crear proyecto desde UI escribe YAML | E2E `s3-projects` + leer archivo |
| Índice idempotente | PK `mailpit_id` + repetir webhook/poll |
| Tag ausente → Unassigned | `ingest.test.ts` + integración |
| Podado → `pruned_at` | `prune.test.ts`: detalle 200, preview 410 |
| Archivar no borra | Comparar `GET /messages` de Mailpit |
| Purga tipada | API 400 + E2E `PurgeDialog`; auditoría |
| Renombrar tag se repara | `tag-repair.test.ts` + banner |
| Auth completa | `auth.test.ts`, `auth-routes.test.ts`, `s3-auth` |
| Búsqueda/filtros/paginación | `inbox.test.ts`, `web/inbox.test.ts` |
| Preview marca leído + Undo | `read-preview.test.ts` |
| Adjuntos/límites | `attachments.test.ts` |
| Preview sandbox/CSP | `preview.test.ts` + E2E |
| 320 px/teclado/reduced motion/contraste | `s3-responsive`, `contrast.test.ts` |
| Migración/backup | `migrations-s3.test.ts` desde 0001 |
| Contract tests | `pnpm test:contract:local` 12/12 |
| Límites de módulos | `pnpm lint:boundaries` + fixture |
| Documentación | `pnpm lint:md` |

## 14. Comandos

```bash
pnpm install --frozen-lockfile
pnpm lint && pnpm lint:md && pnpm format:check && pnpm lint:boundaries \
  && pnpm openapi:check && pnpm typecheck && pnpm test && pnpm build

pnpm test:contract:local
pnpm test:integration:local

docker compose config --quiet
docker compose --profile inspector config --quiet
MPW_HTTP_HOST_PORT=18080 MPW_SMTP_HOST_PORT=11025 MPW_INSPECTOR_HOST_PORT=18025 \
  bash scripts/smoke-bundle.sh
PW_BASE_URL=http://127.0.0.1:18080 pnpm test:e2e
```

Oráculo: Mailpit `v1.34.1` real, SMTP real y compose. Los tests de integración usan `8125/1125`; no el Mailpit compartido.

## 15. Riesgos

| Riesgo | Mitigación |
|---|---|
| Auth + inbox en un solo slice | S3.0/S3.1 con gates |
| `@node-rs/argon2` en `pnpm deploy`/Docker | Verificar en E1; si falla, bloquear y decidir |
| Webhook sin reintentos y 1 req/s | Polling con solape; burst 50 |
| `/view` marca leído y `read_only` no permite Undo | Documentar; aviso en UI |
| Búsqueda local no reproduce Mailpit | Documentar subset; Mailpit solo sync |
| `LIKE` sobre 10k | Medir; S9 FTS5 si >100 ms |
| `project.yaml` y DB divergen | YAML fuente; DB proyección; sync; `orphaned` |
| Reglas pisan tags | Tag explícito gana; ambigüedad → Unassigned |
| Poda falsa por scan parcial | `missing_since` en dos fases; 404 inmediato |
| Preview remoto filtra privacidad | CSP `img-src data:`; aviso |
| Adjuntos grandes | 25 MiB; attachment; nunca ejecutar |
| Auth bootstrap/E2E | Token one-shot + hash env para CI |
| Credenciales webhook en URL | Redacción; loopback |
| 320 px y tres paneles | Breakpoints medidos; dos vistas |
| Worktree actual | Resolver `.opencode/opencode.jsonc`; no tocar docs de diseño |

## 16. Demo de cinco minutos

1. Arrancar; completar setup de auth y entrar.
2. Crear “Mi Proyecto”; mostrar `project.yaml` y el snippet `X-Tags`.
3. Enviar un `.eml` con tag; verlo en <2 s con webhook.
4. Abrir mensaje; preview sandbox, headers, adjunto, metadatos; marcar no leído y deshacer.
5. Recargar el deep link `/projects/mi-proyecto/inbox/<id>`.
6. Enviar 50 mensajes; 50 indexados sin duplicados.
7. Renombrar el tag en Mailpit; Unassigned + banner; reparar.
8. Archivar; los mensajes siguen. Purgar con `PURGE mi-proyecto`; auditoría y estado purgado.
9. Simular poda; `pruned_at` sin romper la bandeja.
10. Logout/login, CSRF/rate limit y 320 px/reduced motion.

## 17. Definition of done

- Todos los criterios de aceptación marcados.
- Tests unitarios, de contrato, integración y E2E aplicables en verde.
- `pnpm check` y `pnpm test:contract:local` en verde.
- Migración y backup probados.
- Documentación actualizada: ROADMAP, DESIGN, architecture, domain, mailpit-contract, ADR-0007/0008, README, AGENTS y este plan.
- Demo reproducible.
- Sin hallazgos P0/P1 abiertos.
- S3.0 y S3.1 marcados `done` solo si sus gates pasan.
