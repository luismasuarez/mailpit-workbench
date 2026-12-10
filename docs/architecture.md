# Arquitectura — Mailpit Workbench

## 1. Principios

1. **Mailpit es el motor; el workbench es el plano de control.** Mailpit captura, renderiza y
   ejecuta checks; el workbench organiza, orquesta y persiste evidencia.
2. **API-only.** Nada de leer o escribir SQLite de Mailpit en el camino crítico. La base interna
   de Mailpit no es un contrato.
3. **Sin fork.** Se usan HTTP API, SMTP, webhook opcional y, si se configura, CLI local. Nunca se
   parchea Mailpit.
4. **Archivos para definiciones, base para corridas.** Plantillas, fixtures, escenarios y
   proyectos viven en un workspace versionable; la base guarda índice, runs, assertions y
   auditoría.
5. **Módulos con barrera.** Un módulo no importa internals de otro; solo su API pública. La
   orquestación vive en `runs` o en la raíz de composición.
6. **Contratos primero.** Cliente de Mailpit generado desde su OpenAPI pinneado; contratos
   propios en un paquete único; validación en bordes.
7. **Jobs durables e idempotencia.** Las corridas sobreviven a reinicios; un reintento no debe
   duplicar envíos.
8. **Local-first y un solo operador.** Loopback, auth local, sin telemetría. Multi-usuario no se
   simula con tags.
9. **Evidencia, no afirmaciones.** El estado máximo de un release es `accepted`, nunca
   `delivered` si no se verificó.
10. **Tecnología aburrida y YAGNI.** Primero un monolito modular; separar worker solo cuando
    haya una razón medida.

### 1.1 Stack aceptado (ADR-0001)

| Pieza | Elección |
|---|---|
| Runtime | Node.js 24 LTS + pnpm |
| Lenguaje | TypeScript 5.9; upgrade a 7 en S9 cuando el tooling lo soporte |
| Web/BFF | Fastify |
| Cliente Mailpit | `openapi-typescript` + `openapi-fetch`; spec vendorizado |
| SMTP crudo | `smtp-connection`; no se usa `nodemailer.sendMail({ raw })` |
| Persistencia | SQLite + `better-sqlite3`, WAL, un writer (ADR-0002) |
| Jobs | Tabla `jobs` + worker loop con lease; sin broker |
| UI | React + Vite + Tailwind/shadcn desde S1 |
| Plantillas | Se decide en S4/ADR-0005; Handlebars es solo del spike |
| Testing | Vitest + `tsc --noEmit`; Playwright desde S1 |

Layout de producto: workspace pnpm con `apps/workbench`, `packages/contracts` y
`packages/mailpit-client`. El spike de `spikes/` es una app única y descartable; no crea ese
layout.

## 2. Componentes

```text
┌──────────────┐        ┌──────────────────────────────────────────┐
│  Navegador   │───────▶│  Workbench Web/API (BFF + orquestador)   │
└──────────────┘        │  auth · proyectos · bandeja · plantillas │
                        │  fixtures · escenarios · runs · checks   │
                        │  chaos · release · auditoría             │
                        └───────┬───────────────────────┬──────────┘
                                │                       │
                     ┌──────────▼─────────┐   ┌─────────▼──────────┐
                     │ Workbench DB        │   │ Job runner durable  │
                     │ índice + runs       │   │ runs, sync, checks  │
                     └──────────┬─────────┘   └─────────┬──────────┘
                                │                       │
                     ┌──────────▼───────────────────────▼──────────┐
                     │ Mailpit adapter                              │
                     │ HTTP API · SMTP · CLI opcional · capabilities│
                     └──────────────────┬───────────────────────────┘
                                        │
                     ┌──────────────────▼───────────────────────────┐
                     │ Mailpit v1.34.1                              │
                     │ SMTP 1025 · API/UI 8025 · SQLite /data       │
                     └──────────────────────────────────────────────┘
```

El webhook, si se activa, entra por `POST /api/v1/ingest/mailpit` y solo encola; no hace trabajo
lento en el handler.

## 3. Módulos y límites

| Módulo | Responsabilidad | Superficie pública | Puede depender de |
|---|---|---|---|
| `mailpit` | Adaptador HTTP/SMTP, errores, probe de capacidades, hash del OpenAPI | `MailpitClient`, `CapabilityReport` | `config`, HTTP/SMTP |
| `projects` | Registro de proyectos, slug, reglas de ingesta, color | `ProjectService` | workspace, DB |
| `inbox` | Índice de mensajes, sync, búsqueda, read/unread | `InboxService` | `mailpit`, `projects` |
| `templates` | Plantillas, versiones, variables, render | `TemplateService` | workspace, DB, `renderer` port |
| `fixtures` | Fixtures `.eml` y fixtures basados en plantilla | `FixtureService` | workspace, `templates` |
| `scenarios` | Definición de escenarios y pasos | `ScenarioService` | workspace, IDs de fixtures/templates |
| `runs` | Máquina de estados, lease, orquestación, reporte | `RunService` | APIs públicas de los módulos anteriores |
| `assertions` | DSL, evaluadores, resultados | `AssertionService` | `inbox`, `checks` |
| `checks` | Snapshots de HTML/link/spam | `CheckService` | `mailpit`, DB |
| `chaos` | Perfiles, apply/restore, auditoría | `ChaosService` | `mailpit`, DB |
| `release` | Release, allowlist, auditoría | `ReleaseService` | `mailpit`, `checks` |
| `webhooks` | Ingesta, idempotencia, cola | `WebhookService` | `inbox` |
| `identity` | Auth local, sesiones, CSRF | `AuthService` | DB |
| `audit` | Append-only de acciones | `AuditService` | DB |
| `system` | Health, métricas, settings | endpoints operativos | `config`, DB, `mailpit` |

Regla: `runs` puede importar la API pública de `templates`, `fixtures`, `checks`, `chaos` y
`release`; ninguno de esos importa `runs`. `inbox` no conoce `templates`. `projects` no conoce
`runs`. La raíz de composición es la única que conoce varios módulos.

## 4. Contratos

### 4.1 Contrato externo Mailpit

- `packages/mailpit-client/openapi/mailpit-v1.34.1.json` vendorizado, con hash
  `2bfd973f...`; el cliente se genera y no se edita a mano.
- La versión operativa sale de `GET /api/v1/info` → `Version`. El hash se calcula sobre los
  bytes crudos de `/api/v1/openapi.json`.
- Solo `v1.34.1` + hash exacto es `full`. Una `v1.x` distinta, un drift del hash o un OpenAPI
  no verificable dejan el adaptador en `read_only`; las escrituras se bloquean con
  `MAILPIT_VERSION_UNSUPPORTED`.
- Un major distinto o una versión ilegible dejan el adaptador en `read_only` y `/readyz` en
  503; el proceso sigue vivo para diagnóstico.
- La matriz completa y las excepciones de lectura viven en `docs/mailpit-contract.md` §1.

### 4.2 Contrato interno

- `packages/contracts` con esquemas de request/response y de archivos del workspace (`project`,
  `template`, `fixture`, `scenario`, `run-report`). Una sola definición; frontend y backend
  derivan tipos.
- Envelope de error estable:
  `{ "error": { "code", "message", "requestId", "details?" } }`.
- Códigos concretos: `MAILPIT_UNREACHABLE`, `MAILPIT_VERSION_UNSUPPORTED`,
  `MAILPIT_CHAOS_DISABLED`, `MAILPIT_RELAY_DISABLED`, `MAILPIT_SPAM_DISABLED`,
  `MAILPIT_UNAUTHORIZED`, `MAILPIT_REQUEST_INVALID`, `MAILPIT_RATE_LIMITED`,
  `MAILPIT_UPSTREAM_ERROR`, `MAILPIT_SMTP_REJECTED`, `RUN_LEASE_BUSY`, `FIXTURE_INVALID`,
  `TEMPLATE_RENDER_FAILED`, `MESSAGE_NOT_FOUND`, `MESSAGE_PRUNED`, `MESSAGE_PURGED`,
  `ASSERTION_FAILED`, `LIMIT_EXCEEDED`, `DESTRUCTIVE_CONFIRMATION_REQUIRED`,
  `CONFIRMATION_MISMATCH`, `SEARCH_INVALID`, `PROJECT_NOT_FOUND`, `PROJECT_INVALID`,
  `PROJECT_SLUG_CONFLICT`, `PROJECT_SLUG_IMMUTABLE`, `PROJECT_ARCHIVED`, `AUTH_REQUIRED`,
  `AUTH_INVALID`, `AUTH_RATE_LIMITED`, `CSRF_INVALID`, `INGEST_UNAUTHORIZED`,
  `INGEST_INVALID`, `SYNC_IN_PROGRESS`, `NOT_FOUND`, `INTERNAL_ERROR`.
- IDs: prefijos `prj_`, `tpl_`, `fx_`, `scn_`, `run_`, `ast_`, `rel_` + ULID/UUIDv7. Los IDs de
  Mailpit se guardan como strings opacos; nunca se asume que sean ordenables.
- Eventos internos: `MessageIndexed`, `RunStarted`, `StepCompleted`, `AssertionEvaluated`,
  `RunFinished`. En v1 pueden ser in-process + tabla `run_events`; no hace falta un broker.

## 5. Flujo de datos

1. La app envía a `127.0.0.1:1025` con `X-Tags: wb.project.<slug>, wb.run.<run_id>` o a una
   dirección plus `inbox+wb.project.<slug>@example.test`.
2. Mailpit almacena y aplica los tags nativos.
3. El workbench se entera por webhook (si existe) o por polling. Deduplica por `mailpit_id`,
   resuelve proyecto con el tag explícito (las reglas son fallback) y hace upsert en
   `mailpit_messages`. El índice local es la fuente de la bandeja; Mailpit search solo se usa
   para el sync (`after:` y reconciliación).
4. La UI lee la API del workbench. El detalle y el preview pasan por el BFF, que habla con
   Mailpit server-side. El preview marca leído porque Mailpit `/view` lo hace; la UI actualiza
   el índice y ofrece Undo.
5. Una corrida crea `run`, toma lease, renderiza/envía fixtures, espera y matchea mensajes por tag
   de corrida, ejecuta checks y assertions, persiste el reporte.
6. Al terminar, restaura chaos, libera lease y escribe auditoría.

## 6. Persistencia

### 6.1 Workspace file-first

```text
workspace/
  projects/
    mi-proyecto/
      project.yaml
      templates/
        welcome/
          template.yaml
          body.html
          body.txt
          data.sample.json
      fixtures/
        invoice-paid/
          fixture.yaml
          message.eml
      scenarios/
        checkout/
          scenario.yaml
      assets/
        logo.png
  .workbench/
    workbench.db
    artifacts/
```

- `project.yaml`, `template.yaml`, `fixture.yaml` y `scenario.yaml` son la fuente de verdad de las
  definiciones.
- Son diffables, revisables en PR y versionables en el repo de la app o en un repo de pruebas.
- La base indexa el workspace y guarda runs; si se pierde la base, las definiciones se
  reconstruyen.
- `project.yaml` incluye `ingest.rules` (tag y recipient en S3; header en S4). SQLite mantiene
  una proyección `project_ingest_rules` reconstruible; el archivo es la fuente de verdad.
- El workspace se monta como volumen; no se mete en la imagen.

### 6.2 Base del workbench

| Tabla | Propósito |
|---|---|
| `mailpit_instances` | Instancia(s) Mailpit: URL, SMTP, auth ref, versión, capabilities, last_seen |
| `projects` | `id`, `slug` único, nombre, descripción, color, estado, `mailpit_instance_id` |
| `project_ingest_rules` | Proyección de `project.yaml`: reglas de fallback por tag/recipient, con prioridad |
| `mailpit_messages` | Índice: `mailpit_id` único, proyecto, run, subject, from/to, created, size, tags, read, attachments, `assignment`, `assignment_reason`, `read_changed_at`, `first_seen_at`, `last_seen_at`, `missing_since`, `pruned_at`, `purged_at`, hashes |
| `templates` / `template_versions` | Plantilla y versiones inmutables; subject, html, text, formato, variables, autor, notas |
| `fixtures` | Metadatos del fixture; ruta relativa, tipo, plantilla/version, data, tags |
| `scenarios` | Definición versionada; `definition_json`, `schema_version` |
| `runs` | `id`, proyecto, escenario, modo, estado, contexto (git sha, branch, env), timestamps, summary |
| `run_steps` | Paso, ordinal, tipo, estado, input/output JSON, error, timestamps |
| `run_events` | Timeline append-only para UI/SSE y debugging |
| `assertions` | Tipo, target, operador, esperado, actual, estado, severidad, evidencia |
| `message_checks` | Snapshot inmutable de HTML/link/spam por mensaje y run |
| `chaos_profiles` / `chaos_snapshots` | Perfil y before/after por corrida |
| `releases` | Mensaje, destinatarios, estado `requested \| accepted \| failed`, respuesta, auditoría |
| `webhook_events` | Payload recibido, idempotencia (`mailpit_id` + hash), procesado, error |
| `jobs` | Cola durable: kind (`poll`, `full-reconcile`, `header-scan`, `webhook-retry`, `retention`), payload, estado, `run_after`, attempts, lease, last_error |
| `sync_state` | Cursor de polling, última reconciliación completa y último error |
| `audit_log` | Append-only de mutaciones y acciones sensibles |
| `users` / `sessions` | Auth local: Argon2id, token de sesión hasheado, expiración/revocación |
| `settings` | Configuración no secreta; incluye hash del token de bootstrap |

Índices mínimos: `mailpit_messages(project_id, created_at desc, mailpit_id)`,
`mailpit_messages(project_id, read)`, `mailpit_messages(run_id)`,
`mailpit_messages(mailpit_id) unique`, `mailpit_messages(pruned_at)`,
`assertions(run_id, status)`, `jobs(status, run_after)`,
`webhook_events(mailpit_id, payload_hash) unique`.

Motor: SQLite con `better-sqlite3` y WAL; un solo writer, migraciones forward-only y backup
por `VACUUM INTO` (ADR-0002). Los jobs usan `UPDATE ... RETURNING` para reclamar leases.

Retención aceptada en S1 (D-009): runs y assertions 90 días; `webhook_events` 7 días;
`audit_log` 180 días; artefactos opcionales; workspace indefinido. Todo configurable.

## 7. API vs SQLite

| Criterio | HTTP API | SQLite directo |
|---|---|---|
| Estabilidad | Contrato OpenAPI versionado | Esquema interno; cambia con migraciones de Mailpit |
| Auth | Basic auth, CORS, allowed hosts | Sin auth; acceso al archivo |
| Escrituras | Soportadas y validadas | Riesgo de corrupción/locks; no es contrato |
| Joins/analítica | Limitada; hay que paginar | Rápida, pero acopla al esquema |
| Concurrencia | WAL de Mailpit | WAL + locks; peor con dos procesos |
| Portabilidad | Funciona con Docker, remoto, rqlite | Solo con acceso al archivo |
| No-fork | Sí | Rompe la frontera |

**Decisión:** API-only para el camino crítico. Si en el futuro se necesita exportación masiva, se
añade un adaptador **read-only** de snapshot SQLite, con feature flag, versión validada y nunca
para escrituras. No se usa para tags, proyectos ni runs.

## 8. Polling y webhook

**Polling por defecto:**

1. El webhook exige que el contenedor de Mailpit alcance al workbench. Mailpit está en
   `dotfiles-mailpit`; el workbench puede estar en el host. `127.0.0.1` dentro del contenedor no
   es el host, y `host.docker.internal` requiere `extra_hosts` y que el workbench escuche en una
   interfaz alcanzable. Eso complica el setup y la seguridad.
2. El webhook de Mailpit tiene límite por defecto de 1 req/s, no reintenta y no encola. En
   ráfagas se pierden eventos.
3. El polling con `after:` + deduplicación es suficiente para una herramienta local y funciona
   sin tocar la configuración de Mailpit.

**Excepción del bundle local (ADR-0006):** Mailpit y el workbench comparten la red del compose,
así que la objeción de alcanzabilidad desaparece. S3 habilita el webhook en el bundle y mantiene
el polling como reconciliación: el límite de 1 req/s de Mailpit hace que el webhook sea solo un
acelerador. Fuera del bundle, polling por defecto.

Diseño S3:

- **Polling:** cada 10 s (configurable 2–60 s),
  `GET /api/v1/search?query=after:<RFC3339 UTC>&limit=100&tz=UTC`, con solapamiento de 5 minutos
  por skew; deduplicar por `mailpit_id`; reconciliación completa cada hora y al arrancar.
- **Poda:** dos fases (`missing_since` y `pruned_at`); un `404` de detalle marca `pruned_at` de
  inmediato. Una pasada parcial nunca marca mensajes como podados.
- **Webhook opcional:** `MP_WEBHOOK_URL` apunta a
  `http://<workbench>:<port>/api/v1/ingest/mailpit` con Basic auth dedicada. El handler valida el
  `MessageSummary`, inserta en `webhook_events`, indexa y responde 202. No actualiza `read` en un
  upsert existente; el polling es autoritativo para el estado de lectura.
- **UI:** polling de 2 s visible/enfocado; sin SSE/WebSocket en S3. La command palette completa
  llega en S4.

## 9. Auth local

Modo aceptado en S1 (D-008): single-operator. La implementación entra en S3 con la primera
superficie protegida.

- **Modo v1: un solo operador.** `WORKBENCH_AUTH=local` por defecto; bootstrap con token de un
  solo uso (hash en `settings`, 24 h) o `WORKBENCH_ADMIN_PASSWORD_HASH`; Argon2id con
  `@node-rs/argon2`.
- `WORKBENCH_AUTH=disabled` solo con `WORKBENCH_ALLOW_INSECURE_AUTH=1` para tests/smoke, con
  warning en el banner.
- Sesión en cookie `wb_session` `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` solo si hay HTTPS.
  TTL 7 días deslizante; token aleatorio de 32 bytes; en DB solo SHA-256; rotación al login;
  logout global.
- CSRF: cookie legible `wb_csrf` + header `X-CSRF-Token` en mutaciones, más validación de
  `Origin`. Exentos login/bootstrap y el webhook.
- Rate limit de login: 5 intentos/minuto por IP+username; 429 con `Retry-After`.
- Bind por defecto `127.0.0.1`. Si se expone en LAN, exigir TLS y auth; no es el modo v1.
- Credenciales de Mailpit (si `MP_UI_AUTH` está activo) se guardan cifradas server-side con
  `WORKBENCH_SECRET`; nunca llegan al navegador.
- Sin RBAC en v1. Si hay varios usuarios, los tags no aíslan mensajes; haría falta una instancia
  Mailpit por frontera de confianza.
- El webhook usa Basic auth dedicada (`WORKBENCH_WEBHOOK_USER/PASSWORD`), no la sesión del
  navegador.

## 10. Observabilidad

- Logs JSON con `ts`, `level`, `request_id`, `run_id`, `project_id`, `module`, `event`,
  `duration_ms`, `error_code`; redacción de `authorization`, `cookie`, `set-cookie`,
  `x-csrf-token`, `password`, `passwordHash`, `tokenHash`, `bootstrapToken`, `apiPassword`,
  `smtpPassword`, `webhookPassword` y cuerpos de correo. Los errores del adaptador se loguean con
  `toLogObject()`, que excluye `details`, causas y MIME crudo.
- `/healthz` (proceso), `/readyz` (DB + Mailpit `/livez` + versión), `/metrics` opcional en
  loopback.
- Métricas: `workbench_runs_total{status}`, `workbench_run_duration_seconds`,
  `workbench_assertions_total{status}`, `workbench_mailpit_requests_total{operation,status}`,
  `workbench_jobs_total{status}`, `workbench_webhook_events_total{result}`.
- `run_events` alimenta una timeline y un SSE propio; no se depende del WebSocket de Mailpit.

## 11. Testing

- **Unit:** máquinas de estado, parser de tags, evaluadores, render determinista.
- **Contract:** cliente generado contra Mailpit v1.34.1 real en una instancia Compose dedicada
  (`docker compose -p mpw-contract --profile contract`); validar respuestas, códigos y hash.
  `pnpm test:contract` falla si la instancia no está disponible o no es la versión esperada.
- **Integration:** SMTP crudo, tags, búsqueda, checks, webhook, chaos (si está habilitado), release
  (con relay mock). S3 añade `pnpm test:integration:local` contra la instancia dedicada
  `8125/1125` para índice, ráfaga, reconciliación, poda y read/preview.
- **E2E:** crear proyecto, enviar fixture, ver mensaje, correr escenario, ver pass/fail, preview
  en iframe. S3 añade auth, proyectos, bandeja, detalle, 320 px y teclado.
- **Golden fixtures:** `.eml` estables, hashes, snapshots de checks.
- **Compatibilidad:** matriz v1.34.1 (pineada) y siguiente minor; major bloquea acciones
  destructivas.
- **Comandos locales:** `pnpm typecheck`, `pnpm test`, `pnpm test:contract`,
  `pnpm test:integration:local` y `pnpm test:e2e`.

## 12. Seguridad

- Iframe sandbox para HTML de correo, sin `allow-scripts` ni `allow-same-origin`; CSP del
  documento de preview `default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src
  data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`; `referrerpolicy="no-referrer"`.
- Nunca fetch server-side de URLs arbitrarias; el link check lo hace Mailpit con sus protecciones
  SSRF. En S3 no se ejecutan checks.
- Adjuntos solo como descarga (`Content-Disposition: attachment`), con límite de 25 MiB; nombre
  saneado; `text/html` nunca inline; no ejecutar.
- Fixtures: resolver rutas dentro del workspace, rechazar `..` y symlinks externos; límites de
  tamaño y YAML seguro.
- Variables de plantilla: escape HTML por defecto; raw solo explícito y marcado; sin JavaScript.
- Acciones destructivas: confirmación tipada para purgar; `DELETE /api/v1/messages` nunca sin IDs
  ni search; auditoría.
- Release: sin auto-release, sin reintentos automáticos, allowlist visible, confirmación y
  auditoría.

## 13. Operación

- Migraciones forward-only, con backup previo y restore probado.
- Backup del workspace y de la base; artefactos opcionales.
- Retención: runs/assertions 90 días; `webhook_events` 7 días; `audit_log` 180 días; workspace
  indefinido.
- La poda de Mailpit es global; la evidencia de una corrida no depende de que el mensaje siga
  existiendo.
- Runbooks: upgrade de Mailpit, backup/restore, incidente de chaos, release.

## 14. Anti-patrones

- Leer SQLite de Mailpit para “ir más rápido”.
- Renderizar HTML de correo con `innerHTML` directo.
- Usar tags como frontera de seguridad.
- Auto-crear proyectos desde tags desconocidos.
- Duplicar mensajes en la base del workbench sin deduplicar por `mailpit_id`.
- Hacer release automático o reintentar un release.
- Ocultar un check deshabilitado como `pass`.
- Introducir un broker o worker separado antes de necesitarlo.
- Acoplar el workbench a la UI o al esquema de Mailpit.
