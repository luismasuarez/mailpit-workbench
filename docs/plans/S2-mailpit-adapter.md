# S2 — Mailpit adapter and capability probe: plan de ejecución

- **Slice:** S2
- **Estado:** done; ejecutado y verificado el 2026-12-10
- **Depende de:** S1 cerrado (ADR-0001, ADR-0002, ADR-0006)
- **Timebox:** 3,5 días
- **Stack:** Node 24 + pnpm 12 + TypeScript 5.9 + Fastify 5 + `openapi-typescript` 7.13.0 + `openapi-fetch` 0.17.0 + `smtp-connection` 4.0.2
- **Última revisión:** 2026-12-10

## 1. Objetivo

Dejar una única puerta HTTP/SMTP a Mailpit v1.34.1, con errores y capacidades normalizados, hash del OpenAPI verificado y contract tests reproducibles, sin añadir endpoints de negocio ni tocar la base SQLite de Mailpit.

## 2. Decisiones que se cierran

| ID | Decisión | Registro |
|---|---|---|
| D-011 | Solo `v1.34.1` + hash exacto es `full`; `v1.x` desconocida, drift o OpenAPI no verificable es `read_only`; major desconocido es `read_only` + `/readyz` 503 | `ROADMAP.md` §9.2 `accepted`; `docs/mailpit-contract.md` §1 |
| S2-D1 | OpenAPI vendorizado desde la instancia viva, nunca desde `spikes/` | `packages/mailpit-client/openapi/` |
| S2-D2 | `CapabilityReport` vive en `@mpw/contracts`; el cliente lo consume | `packages/contracts/src/capabilities.ts` |
| S2-D3 | Contrato contra instancia Compose dedicada, no Testcontainers | `compose.yml` perfil `contract`; `docs/architecture.md` §11 |
| S2-D4 | `read_only` bloquea todo no-GET y SMTP send | `MailpitClient.assertWritable` |
| S2-D5 | `delete`/`setReadStatus` exigen IDs o búsqueda; no existe “todo” | `MailpitClient` |
| S2-D6 | Reintentos solo en GET; SMTP nunca reintenta | `src/http.ts`, `src/smtp-client.ts` |
| S2-D7 | Códigos nuevos: `MAILPIT_UNAUTHORIZED`, `MAILPIT_REQUEST_INVALID`, `MAILPIT_RATE_LIMITED`, `MAILPIT_UPSTREAM_ERROR`, `MAILPIT_SMTP_REJECTED` | `@mpw/contracts` |
| S2-D8 | `pnpm test:contract` falla rápido si no hay instancia o versión incorrecta; `pnpm test:contract:local` levanta y limpia | scripts + CI |
| S2-D9 | El código generado se regenera y se compara; no se edita | `scripts/check-openapi.sh` |
| S2-D10 | Sin migraciones ni tablas nuevas; capabilities se leen en vivo | S3 persiste `mailpit_instances` |

### 2.1 Política D-011

| Versión viva | Hash OpenAPI | Modo | `compatible` | `/readyz` | Escrituras | Error |
|---|---|---|---|---|---|---|
| `v1.34.1` | match | `full` | true | 200 | permitidas | — |
| `v1.34.1` | drift | `read_only` | true | 200 | bloqueadas | `MAILPIT_VERSION_UNSUPPORTED` |
| `v1.34.1` | no disponible | `read_only` | true | 200 | bloqueadas | `MAILPIT_VERSION_UNSUPPORTED` |
| `v1.x` distinta | cualquiera | `read_only` | true | 200 | bloqueadas | `MAILPIT_VERSION_UNSUPPORTED` |
| major ≠ 1 o ilegible | cualquiera | `read_only` | false | 503 | bloqueadas | `MAILPIT_VERSION_UNSUPPORTED` |
| no responde | — | — | false | 503 | bloqueadas | `MAILPIT_UNREACHABLE` |
| `/api/v1/webui` falla | — | — | false | 503 | bloqueadas | `MAILPIT_UPSTREAM_ERROR` |

La versión operativa sale de `GET /api/v1/info` → `Version`. El hash se calcula sobre los bytes crudos de `/api/v1/openapi.json`. `read_only` bloquea todo no-GET y `MailpitSmtpClient.sendRaw`; `getMessage` se permite porque es GET, aunque marque leído.

## 3. Árbol de archivos

`+` crear · `~` modificar

```text
+ packages/mailpit-client/package.json
+ packages/mailpit-client/tsconfig.json
+ packages/mailpit-client/openapi/mailpit-v1.34.1.json
+ packages/mailpit-client/openapi/mailpit-v1.34.1.sha256
+ packages/mailpit-client/src/index.ts
+ packages/mailpit-client/src/constants.ts
+ packages/mailpit-client/src/http.ts
+ packages/mailpit-client/src/errors.ts
+ packages/mailpit-client/src/version.ts
+ packages/mailpit-client/src/capabilities.ts
+ packages/mailpit-client/src/client.ts
+ packages/mailpit-client/src/smtp-client.ts
+ packages/mailpit-client/src/types.ts
+ packages/mailpit-client/src/generated/mailpit.ts
+ packages/mailpit-client/src/types/smtp-connection.d.ts
+ packages/mailpit-client/test/helpers/fake-fetch.ts
+ packages/mailpit-client/test/helpers/fake-smtp.ts
+ packages/mailpit-client/test/http.test.ts
+ packages/mailpit-client/test/errors.test.ts
+ packages/mailpit-client/test/version.test.ts
+ packages/mailpit-client/test/capabilities.test.ts
+ packages/mailpit-client/test/client.test.ts
+ packages/mailpit-client/test/smtp-client.test.ts
+ packages/mailpit-client/test/openapi.test.ts
+ packages/mailpit-client/test/preflight.test.ts
+ packages/mailpit-client/test/contract/preflight.ts
+ packages/mailpit-client/test/contract/mailpit.contract.test.ts
+ packages/mailpit-client/test/fixtures/raw-tagged.eml
+ packages/mailpit-client/test/fixtures/raw-html-attachment.eml
+ packages/contracts/src/capabilities.ts
+ packages/contracts/test/capabilities.test.ts
+ scripts/vendor-openapi.sh
+ scripts/check-openapi.sh
+ scripts/contract-test-local.sh
+ apps/workbench/test/fixtures/boundaries/violation/mailpit-client-deep.ts
+ apps/workbench/test/web/readiness.test.ts
+ docs/plans/S2-mailpit-adapter.md

~ package.json
~ pnpm-lock.yaml
~ apps/workbench/package.json
~ apps/workbench/src/server/config.ts
~ apps/workbench/src/server/health/readiness.ts
~ apps/workbench/src/server/banner.ts
~ apps/workbench/src/server/main.ts
~ apps/workbench/src/server/errors.ts
~ apps/workbench/src/server/logging.ts
~ apps/workbench/src/web/lib/readiness.ts
~ apps/workbench/src/web/App.tsx
~ apps/workbench/src/web/shell/Topbar.tsx
~ apps/workbench/test/config.test.ts
~ apps/workbench/test/health.test.ts
~ apps/workbench/test/banner.test.ts
~ apps/workbench/test/logging.test.ts
~ apps/workbench/test/errors.test.ts
~ apps/workbench/test/boundaries.test.ts
~ packages/contracts/src/index.ts
~ packages/contracts/src/error-envelope.ts
~ packages/contracts/src/health.ts
~ packages/contracts/test/health.test.ts
~ vitest.config.ts
~ .dependency-cruiser.cjs
~ eslint.config.js
~ .prettierignore
~ compose.yml
~ Dockerfile
~ .github/workflows/ci.yml
~ scripts/smoke-bundle.sh
~ ROADMAP.md
~ docs/mailpit-contract.md
~ docs/architecture.md
~ docs/domain-model.md
~ README.md
~ AGENTS.md
```

## 4. Superficie pública de `packages/mailpit-client`

Constantes:

- `MAILPIT_TARGET_VERSION = 'v1.34.1'`
- `MAILPIT_OPENAPI_SHA256 = '2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309'`

`MailpitClient` (HTTP):

| Grupo | Métodos |
|---|---|
| Instancia | `getInfo()`, `getWebUi()`, `getOpenApiDocument()`, `probeCapabilities()`, `assertWritable(operation)` |
| Mensajes | `listMessages({ start?, limit? })`, `searchMessages({ query, start?, limit?, tz? })` |
| Detalle | `getMessage(id)` (marca leído), `getHeaders(id)`, `getRaw(id)`, `getViewHtml(id, { embed? })`, `getViewText(id)`, `getPart(id, partId)` |
| Estado | `setReadStatus({ ids?, search?, read })` |
| Borrado | `deleteMessages(ids)`, `deleteBySearch(query)`; nunca “todas” |
| Tags | `getTags()`, `setTags(ids, tags)`, `renameTag(from, to)`, `deleteTag(tag)` |
| Checks | `htmlCheck(id)`, `linkCheck(id, { follow? })`, `spamAssassinCheck(id)`, `rspamdCheck(id)` |
| Acciones | `release(id, to)`, `getChaos()`, `setChaos(triggers)` |

`MailpitSmtpClient`:

- `sendRaw({ from, to, raw, size? }): Promise<SmtpSendResult>`
- `SmtpSendResult = { accepted, rejected, response }`
- Opciones: `host`, `port`, `secure`, `requireTls`, `ignoreTls`, `auth?`, `timeoutMs`, `beforeSend?`, `createConnection?` (solo test seam).
- `beforeSend` lo cablea la composición a `httpClient.assertWritable('smtp.sendRaw')`.

Tipos y errores:

- Alias estables sobre `components['schemas']` generados: `MailpitInfo`, `MailpitWebUi`, `MailpitMessage`, `MailpitMessagesSummary`, `MailpitHeaders`, `MailpitPart`, `MailpitHtmlCheck`, `MailpitLinkCheck`, `MailpitSpamAssassinCheck`, `MailpitRspamdCheck`, `MailpitChaos`.
- `MailpitError extends Error`: `code: ErrorCode`, `operation`, `status?`, `details?`, `toLogObject()` con solo `{ code, operation, status?, reason?, smtpCode? }`.
- `MailpitSmtpError extends MailpitError`: `smtpCode?`, `command?`.
- `isMailpitError(error)`.

Reglas:

- `deleteMessages([])` y `deleteBySearch('')` lanzan `MAILPIT_REQUEST_INVALID` sin tocar la red.
- `setReadStatus` exige `ids` no vacío o `search` no vacío.
- `setTags` exige IDs, máximo 100 tags, 1–100 caracteres y el charset de Mailpit.
- `listMessages`/`searchMessages` limitan `limit` a 1–100 y `start >= 0`.
- `getPart` limita a 25 MiB por defecto y `getRaw` a 25 MiB; si se supera, `LIMIT_EXCEEDED`.
- `linkCheck` usa `follow=false` por defecto.
- `getViewHtml` usa `embed=1` por defecto.
- `release`, `setChaos`, `spamAssassinCheck` y `rspamdCheck` pre-chequean la capability.

## 5. `CapabilityReport`, `/readyz` y banner

Contrato en `@mpw/contracts`:

```ts
type MailpitOperationMode = 'full' | 'read_only';
type MailpitCompatibilityReason =
  | 'version_mismatch'
  | 'major_mismatch'
  | 'invalid_version'
  | 'contract_drift'
  | 'openapi_unavailable';

interface CapabilityReport {
  version: string;
  mode: MailpitOperationMode;
  compatible: boolean;
  reason?: MailpitCompatibilityReason;
  openapi: {
    expectedHash: string;
    actualHash?: string;
    status: 'match' | 'drift' | 'unavailable';
  };
  capabilities: {
    relay: boolean;
    spamAssassin: boolean;
    rspamd: boolean;
    chaos: boolean;
    duplicatesIgnored: boolean;
  };
  checkedAt: string;
}
```

`ReadinessReport` mantiene todos los campos actuales y añade, de forma aditiva, `mailpit.capability: CapabilityReport`. La caché de éxito es 5 s; los fallos son inmediatos. Un major desconocido da `mailpit.ok: false` y 503; `read_only` por minor/drift da 200 con acción.

Banner:

```text
  Mailpit: conectado · v1.34.1 · modo completo
  Capacidades: relay off · spam off · chaos on
```

El shell usa el mismo reporte: footer con modo/capacidades y topbar con tono `warning` si es `read_only`.

## 6. Etapas

| Etapa | Tiempo | Archivos principales | Gate |
|---|---:|---|---|
| E0. Política y apertura | 0,25 d | plan, `ROADMAP.md`, `docs/mailpit-contract.md` §1, `docs/architecture.md` §4.1 | `pnpm lint:md`, `pnpm format:check` |
| E1. Paquete, OpenAPI y contratos | 0,75 d | `packages/mailpit-client/*`, `packages/contracts/src/{capabilities,error-envelope,health,index}.ts`, scripts, `package.json`, `vitest.config.ts` | `pnpm openapi:check`, contracts tests, typecheck |
| E2. Cliente HTTP | 1,0 d | `src/{http,errors,client}.ts`, tests y helpers | unit tests, typecheck, lint |
| E3. Capabilities y SMTP | 0,75 d | `src/{version,capabilities,smtp-client}.ts`, tests y fixtures | matriz de versión, caché, hash, SMTP fakes |
| E4. Integración S1 | 0,5 d | config, readiness, banner, main, errors, logging, web, compose, Dockerfile, smoke | `pnpm check`, compose config, smoke |
| E5. Contract tests y CI | 0,75 d | contract tests, preflight, perfil `contract`, scripts, CI | `pnpm test:contract` real |
| E6. Cierre documental | 0,25 d | ROADMAP, contract, architecture, domain, README, AGENTS, plan | `pnpm check`, lint:md, demo |

## 7. Mapa de aceptación

| Criterio de S2 | Verificación |
|---|---|
| OpenAPI vendorizado y hash correcto | `openapi.test.ts`, `pnpm openapi:check`, `sha256sum` |
| Tipos generados sin edición manual | `scripts/check-openapi.sh` |
| Superficie HTTP completa | `client.test.ts` + contract test |
| `sendRaw` con MIME crudo y `X-Tags` | `smtp-client.test.ts` + contract test |
| SMTP no reintenta | `smtp-client.test.ts`; contract test con un solo mensaje |
| Errores HTTP/red/SMTP normalizados | `errors.test.ts`, `apps/workbench/test/errors.test.ts` |
| Timeouts y reintentos solo GET | `http.test.ts` |
| `CapabilityReport` correcto | `capabilities.test.ts` |
| `read_only` bloquea escrituras | `client.test.ts` |
| `/readyz` 200/503 y contrato aditivo | `health.test.ts`, smoke |
| Banner con versión/modo/capacidades | `banner.test.ts`, smoke |
| Logs sin cuerpos/tokens/passwords | `logging.test.ts`, `toLogObject` |
| Sin SQLite ni imports de `spikes/` | `pnpm lint:boundaries` + fixture |
| Contract tests contra v1.34.1 real | `pnpm test:contract` |
| Fallo claro sin instancia/versión incorrecta | `preflight.test.ts` |
| Documentación del slice | `pnpm lint:md` |

## 8. Comandos de verificación

```bash
pnpm install --frozen-lockfile
pnpm openapi:check
pnpm lint && pnpm lint:md && pnpm format:check && pnpm lint:boundaries \
  && pnpm typecheck && pnpm test && pnpm build

pnpm test:contract:local

docker compose -p mpw-contract --profile contract up -d --wait mailpit-contract
MAILPIT_CONTRACT_API=http://127.0.0.1:8125 \
MAILPIT_CONTRACT_SMTP_PORT=1125 pnpm test:contract
docker compose -p mpw-contract --profile contract down -v

docker compose config --quiet
MPW_HTTP_HOST_PORT=18080 MPW_SMTP_HOST_PORT=11025 MPW_INSPECTOR_HOST_PORT=18025 \
  bash scripts/smoke-bundle.sh
curl -s http://127.0.0.1:18080/readyz | jq .
```

**Oráculo:** Mailpit v1.34.1 vivo (versión, webui, códigos reales, SMTP 250/451, búsqueda por tag) y el OpenAPI pinneado con hash `2bfd...`. Los contract tests se ejecutan contra esa instancia, no contra mocks.

## 9. Riesgos

- Drift del hash con `v1.34.1`: `read_only`; se avisa en banner y `/readyz`.
- Major desconocido: 503 deliberado; el proceso sigue vivo.
- `openapi-fetch` y `text/plain`: `parseAs` por operación.
- `smtp-connection` 4.0.2: wrapper antiguo; se pinnea y se prueba con auth/451 fakes.
- Contract tests contra la instancia equivocada: preflight exige versión/hash/chaos.
- `pnpm deploy` con paquete nuevo: verificar la imagen.
- Disco: 2,3 GB; imagen de Mailpit ya presente, build incremental.
- `pnpm test` ejecutando contrato por accidente: proyectos Vitest explícitos.

## 10. Demo

1. `pnpm test:contract:local` en verde contra `v1.34.1`.
2. `/readyz` del bundle con `mode: full`, relay/spam off, chaos on y hash match.
3. Enviar el `.eml` de fixture por SMTP crudo y buscarlo por tag.
4. Detener Mailpit: 503 con acción; arrancarlo: 200.
5. Matriz unitaria de versión: `v1.x` y major desconocido → `read_only`; delete/release → `MAILPIT_VERSION_UNSUPPORTED`.
6. `pnpm openapi:check`, `pnpm lint:boundaries` y log sin cuerpos ni credenciales.

## 11. Cierre

Ejecutado el 2026-12-10:

- `pnpm openapi:check` en verde; hash vendorizado y tipos generados actuales.
- `pnpm lint`, `pnpm lint:md`, `pnpm format:check`, `pnpm lint:boundaries`, `pnpm typecheck`,
  `pnpm test` (22 archivos, 112 tests) y `pnpm build` en verde.
- `pnpm test:contract` y `pnpm test:contract:local` en verde contra Mailpit `v1.34.1` real
  (12/12): info, webui, probe, list/search, headers/raw, views, part, read/unread, tags, checks,
  spam/relay deshabilitados, chaos y SMTP crudo con `X-Tags`.
- `bash scripts/smoke-bundle.sh` con overrides `18080/11025/18025` en verde: `/readyz` 200 con
  `mode=full`, hash `match`, relay/spam off y chaos on; banner con capacidades; 503 sin Mailpit
  y recuperación; inspector bajo demanda.
- La instancia compartida de dotfiles conserva relay/spam/chaos off; el bundle usa chaos on.
- Una `v1.x` desconocida y un major desconocido quedan en `read_only`; delete, tags, release y
  chaos se bloquean con `MAILPIT_VERSION_UNSUPPORTED`.
- No se añadieron endpoints de negocio ni se tocó SQLite de Mailpit; `docs/design/` quedó
  intacto.
