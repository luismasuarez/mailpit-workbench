# Contrato con Mailpit — v1.34.1

Este documento fija qué se usa de Mailpit, qué se considera contrato y qué no. El target es
**Mailpit v1.34.1**, OpenAPI 3.1.0 con `info.version = v1`.

## 1. Política de versión

Target: **`v1.34.1`** con SHA-256 de OpenAPI
`2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309`.

- El OpenAPI se vendoriza en `packages/mailpit-client/openapi/mailpit-v1.34.1.json` con hash.
- El cliente se genera; no se edita a mano. `pnpm openapi:check` regenera y compara.
- La versión operativa sale de `GET /api/v1/info` → `Version`; `info.version` del OpenAPI es
  `v1` y no se usa para decidir compatibilidad.
- El hash se calcula sobre los bytes crudos de `/api/v1/openapi.json`.

| Versión viva | Hash OpenAPI | Modo | `/readyz` | Escrituras | Error |
|---|---|---|---|---|---|
| `v1.34.1` | match | `full` | 200 | permitidas | — |
| `v1.34.1` | drift | `read_only` | 200 | bloqueadas | `MAILPIT_VERSION_UNSUPPORTED` |
| `v1.34.1` | no disponible | `read_only` | 200 | bloqueadas | `MAILPIT_VERSION_UNSUPPORTED` |
| `v1.x` distinta | cualquiera | `read_only` | 200 | bloqueadas | `MAILPIT_VERSION_UNSUPPORTED` |
| major ≠ 1 o ilegible | cualquiera | `read_only` | 503 | bloqueadas | `MAILPIT_VERSION_UNSUPPORTED` |
| no responde | — | — | 503 | bloqueadas | `MAILPIT_UNREACHABLE` |
| `/api/v1/webui` falla | — | — | 503 | bloqueadas | `MAILPIT_UPSTREAM_ERROR` |

`read_only` bloquea **todo método no-GET** del adaptador y `MailpitSmtpClient.sendRaw`.
`getMessage` y `getViewHtml`/`getViewText` se permiten porque son GET, aunque Mailpit marque el
mensaje como leído. La excepción de lectura se documenta en el cliente y en la UI: en S3 abrir el
preview marca leído y ofrece Undo; en `read_only` el Undo queda bloqueado y se avisa.

- La caché del probe es de 5 s para éxitos; los fallos son inmediatos.
- Un major desconocido no tumba el proceso: el workbench arranca, reporta 503 y queda en solo
  lectura para permitir diagnóstico.
- No se lee ni se escribe la base SQLite de Mailpit. El esquema interno no es contrato.

## 2. Capacidades observadas

Consultado el 2026-12-09 contra la instancia local `v1.34.1`:

```json
{
  "MessageRelay": { "Enabled": false },
  "SpamAssassin": false,
  "Rspamd": false,
  "ChaosEnabled": false,
  "DuplicatesIgnored": false
}
```

`GET /api/v1/chaos` responde `400 Chaos is not enabled`.

Consecuencias para el workbench:

- Release: **no disponible** hasta configurar `MP_SMTP_RELAY_*`.
- Spam check: **no disponible** hasta configurar SpamAssassin o Rspamd.
- Chaos: **no disponible** hasta arrancar Mailpit con `MP_ENABLE_CHAOS=true`.

La UI debe mostrar el estado y la acción concreta, sin fallar el arranque.

### 2.1 Observaciones del spike S0 (2026-12-10)

El spike de S0 verificó contra esta instancia:

- OpenAPI 3.1.0, `info.version = v1`, SHA-256
  `2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309`.
- `MessagesSummary` documenta `messages_count`; la respuesta viva añade `count`, que no está
  en el schema. El workbench usa `messages_count`; `count` no es contrato.
- `GET /api/v1/message/{id}` marca el mensaje como leído. Para inspeccionar sin mutar estado
  se usan `/headers` y `/raw`.
- El crudo almacenado antepone `Return-Path` y `Received`; la comparación de un `.eml` es
  semántica (headers y cuerpo decodificado), no byte a byte.
- `X-Tags` se conserva en el crudo y se aplica como tag; `tag:` y `message-id:` funcionan.
- `after:` con `tz=UTC` funciona con fechas `yyyy/mm/dd`.
- El chaos solo se probó en la instancia aislada `127.0.0.1:1125/8125` con
  `MP_ENABLE_CHAOS=true`; el Mailpit compartido sigue con chaos off y `/api/v1/chaos` 400.

## 3. Superficie HTTP usada

| Endpoint | Uso en el workbench | Notas |
|---|---|---|
| `GET /api/v1/info` | Versión, base, mensajes, runtime | `Version` es la fuente para el probe |
| `GET /api/v1/webui` | Capacidades: relay, spam, chaos, duplicates | Booleanos operativos |
| `GET /api/v1/messages` | Bandeja paginada | `start` 0, `limit` 50 por defecto |
| `GET /api/v1/search` | Búsqueda y filtro de proyecto | `query`, `start`, `limit`, `tz` |
| `GET /api/v1/message/{id}` | Detalle y headers | **Marca el mensaje como leído** |
| `GET /api/v1/message/{id}/headers` | Headers crudos | Para assertions |
| `GET /api/v1/message/{id}/raw` | MIME crudo | Descarga/evidencia |
| `GET /api/v1/message/{id}/part/{partID}` | Adjunto o parte | Descarga controlada |
| `GET /api/v1/message/{id}/part/{partID}/thumb` | Thumbnail | Solo si existe |
| `GET /api/v1/message/{id}/html-check` | Compatibilidad HTML | Snapshot |
| `GET /api/v1/message/{id}/link-check` | Enlaces e imágenes | `follow=true` opcional |
| `GET /api/v1/message/{id}/sa-check` | SpamAssassin | Requiere servicio |
| `GET /api/v1/message/{id}/rspamd-check` | Rspamd | Requiere servicio |
| `GET /api/v1/message/{id}/release` | Release | Requiere relay |
| `GET /api/v1/messages` (`PUT`) | Marcar leído/no leído | Acepta IDs o search; sin ambos afecta todo |
| `GET /api/v1/messages` (`DELETE`) | Borrar mensajes | Sin IDs borra todo: prohibido sin confirmación |
| `GET /api/v1/search` (`DELETE`) | Purga por búsqueda | Acción destructiva |
| `GET /api/v1/tags` | Tags actuales | Lista global |
| `PUT /api/v1/tags` | Reemplazar tags de IDs | Máximo 100 tags por mensaje |
| `PUT/DELETE /api/v1/tags/{tag}` | Renombrar/borrar tag | No borra mensajes |
| `GET/PUT /api/v1/chaos` | Perfiles de fallo SMTP | Requiere `MP_ENABLE_CHAOS` |
| `POST /api/v1/send` | Enviar preview/fixture de plantilla | JSON, no MIME crudo |
| `GET /view/{id}.html?embed=1` | Preview real | Iframe sandbox |
| `GET /view/{id}.txt` | Vista texto | Alternativa accesible |
| `GET /view/latest.html` | Último mensaje | Smoke tests |

Fuera de OpenAPI:

- `GET /api/events` (WebSocket) existe en `server/server.go`, pero no es contrato estable; solo
  se usa como acelerador opcional de UI.
- `/livez`, `/readyz` y `/metrics` se usan para health/observabilidad, no para el dominio.

## 4. Envío

`POST /api/v1/send` acepta JSON con:

| Campo | Uso |
|---|---|
| `From` | Obligatorio |
| `To`, `Cc`, `Bcc` | Destinatarios |
| `ReplyTo` | Responder a |
| `Subject` | Asunto |
| `HTML`, `Text` | Cuerpo |
| `Headers` | Cabeceras extra, por ejemplo `X-Tags` |
| `Tags` | Tags de Mailpit |
| `Attachments` | Adjuntos en Base64 |

Notas:

- No acepta MIME crudo; para `.eml` se usa SMTP.
- Puede devolver 400, 413 o 503.
- No programa envíos.
- El endpoint puede tener auth separada (`MP_SEND_API_AUTH_*`) desde v1.26.0.

## 5. Tags y proyectos

Mailpit permite tags de 1 a 100 caracteres con `a-z A-Z 0-9 - . space _ @`.

Auto-tagging:

- Cabecera `X-Tags: Tag 1, Tag 2`.
- Plus addressing: `<name>+<tag>@<domain>` o `<name>+<tag1>+<tag2>@`.
- Reglas `--tag` / `--tags-config`.
- `--tags-username` para el usuario autenticado.

Convención del workbench:

```text
wb.project.<slug>
wb.run.<ulid>
wb.env.<slug>
```

Prioridad de asignación:

1. `project_ingest_rules` (fallback).
2. `wb.project.*` en `X-Tags` o plus addressing.
3. `Unassigned`.

Los tags no son una frontera de seguridad. Un mensaje puede tener varios tags; el workbench
resuelve el proyecto por prioridad y audita ambigüedades.

## 6. Búsqueda

Filtros usados:

- `from:`, `to:`, `cc:`, `bcc:`, `reply-to:`, `addressed:`
- `subject:`
- `message-id:`
- `tag:`
- `is:read`, `is:unread`, `is:tagged`
- `has:attachment`, `has:inline`
- `larger:`, `smaller:`
- `before:`, `after:`
- negación con `!` o `-`

La búsqueda no distingue mayúsculas, pero no ignora acentos. `before:` es exclusivo y `after:`
inclusivo. Para fechas usar `yyyy/mm/dd`; para el poll incremental usar RFC3339 UTC
(`after:2026-12-10T04:45:00Z`), no `yyyy/mm/dd HH:MM:SS` (probado: devuelve 0).

S3 usa esta búsqueda solo para sync (`after:`) y reconciliación. La bandeja y sus filtros se
resuelven en el índice local; no se expone la sintaxis `from:`/`tag:` al usuario en S3. La
búsqueda de cuerpo completo y la sintaxis Mailpit quedan para S4/S6 si se necesitan.

## 7. Detalle y preview

- `GET /api/v1/message/{id}` **marca leído**; abrir el detalle tiene ese efecto real. La UI debe
  ofrecer deshacer.
- `GET /view/{id}.html?embed=1` también **marca leído**. Devuelve un documento HTML completo con
  imágenes inline reescritas y enlaces `target="_blank"`; se muestra en iframe sandbox. El BFF
  actualiza el índice local y ofrece Undo.
- El preview se sirve con CSP `default-src 'none'; img-src data:; style-src 'unsafe-inline';
  font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`; las imágenes
  remotas quedan bloqueadas por defecto.
- El HTML de correo es contenido no confiable: sin scripts, sin same-origin, sin fetch
  server-side de URLs arbitrarias.
- `GET /view/latest.html?query=...` es útil para smoke tests, no para la bandeja.

## 8. Checks

| Check | Endpoint | Requisito | Uso |
|---|---|---|---|
| HTML | `/html-check` | Ninguno | Compatibilidad con clientes |
| Links | `/link-check?follow=` | Ninguno | Enlaces, imágenes y hojas de estilo |
| SpamAssassin | `/sa-check` | Servicio externo | Score de spam |
| Rspamd | `/rspamd-check` | Servicio externo | Score de spam |

Los checks se guardan como snapshot inmutable por mensaje y corrida. Si el check no está
disponible, la assertion es `skip` con razón, no `pass`.

## 9. Chaos

- Requiere `MP_ENABLE_CHAOS=true` o `MP_CHAOS_TRIGGERS` al arrancar.
- Triggers: `Sender`, `Recipient`, `Authentication`.
- Código 400–599; probabilidad 0–100.
- La configuración es global y se resetea al reiniciar Mailpit.
- El workbench aplica un perfil con lease, guarda snapshot before/after, restaura en `finally` y
  audita.
- Nunca se usa chaos sin un escenario y assertions que detecten el fallo.

## 10. Release

- `POST /api/v1/message/{id}/release` con `{ "To": ["..."] }`.
- Requiere `MP_SMTP_RELAY_*` configurado.
- Devuelve aceptación del relay, no confirmación de entrega.
- El workbench exige `MessageRelay.Enabled`, allowlist, confirmación y readiness de checks.
- Estado máximo: `accepted`; nunca `delivered`.

## 11. Webhook

- `MP_WEBHOOK_URL`, `MP_WEBHOOK_LIMIT`, `MP_WEBHOOK_DELAY`.
- Solo mensajes recibidos; POST con `MessageSummary` (`ID`, `MessageID`, `Read`, `From`, `To`,
  `Cc`, `Bcc`, `ReplyTo`, `Subject`, `Created`, `Tags`, `Size`, `Attachments`, `Snippet`).
- Cabecera opcional `Mailpit-Label`; sin firma, sin reintentos y con límite por defecto de
  1 req/s.
- Basic auth solo se puede pasar en la URL (`user:pass@host`); no hay cabecera configurable.
- El workbench usa polling por defecto. En S3 el webhook se habilita en el bundle con Basic auth
  dedicada, responde 202 e indexa; si se pierde, el reconciler lo cubre.
- Si el workbench está en el host y Mailpit en Docker, usar `host.docker.internal` y
  `extra_hosts` en Linux.

## 12. Auth, CORS y hosts

- `--ui-auth-file` / `MP_UI_AUTH` protegen UI y API con Basic auth.
- `MP_SEND_API_AUTH_*` permite credenciales separadas para `/send`.
- `MP_API_CORS` solo es necesario si el navegador llama directo a Mailpit; el workbench usa un
  BFF server-side.
- `MP_ALLOWED_HOSTS` mitiga DNS rebinding cuando Mailpit se expone fuera de loopback.
- v1 del workbench usa loopback; si se expone, exige TLS y auth.

## 13. Import/export

- `mailpit ingest <file|folder>` importa mensajes `.eml` por SMTP.
- `mailpit dump` exporta mensajes a `.eml`; por API o desde la base local.
- El workbench puede ofrecer descarga `.eml` por mensaje vía API; el import masivo por CLI queda
  como integración opcional posterior.

## 14. Límites y riesgos

- Un solo buzón por instancia; no hay multi-buzón.
- La poda es global (`MP_MAX_MESSAGES`, `MP_MAX_AGE`).
- La paginación es por offset, no por cursor.
- El detalle y `/view` marcan leído; el workbench lo asume y ofrece Undo.
- Los tags son globales y no jerárquicos.
- No hay API de screenshots.
- No hay import HTTP de MIME crudo.
- El webhook no reintenta.
- El release no confirma entrega.
- El esquema SQLite es interno.

## 15. Contract tests

- `pnpm test:contract` valida el adaptador contra Mailpit `v1.34.1` real.
- Instancia dedicada: `docker compose -p mpw-contract --profile contract up -d --wait mailpit-contract`,
  con `MP_ENABLE_CHAOS=1`, API `8125` y SMTP `1125`.
- `pnpm test:contract:local` levanta, ejecuta y limpia con `trap`.
- El preflight exige versión `v1.34.1`, hash `2bfd...` y chaos on. Si falla, el comando
  termina con error y un mensaje con el comando exacto; no se omite en silencio.
- La matriz relay/spam “on” se cubre con fakes unitarios; el end-to-end de release/spam
  pertenece a S8/S4.

## 16. Referencias

- Mailpit v1.34.1: <https://github.com/axllent/mailpit/releases/tag/v1.34.1>
- OpenAPI: `server/ui/api/v1/openapi.json` en el tag `v1.34.1`
- API: <https://mailpit.axllent.org/docs/api-v1/>
- Search: <https://mailpit.axllent.org/docs/usage/search-filters/>
- Tags: <https://mailpit.axllent.org/docs/usage/tagging/>
- Chaos: <https://mailpit.axllent.org/docs/integration/chaos/>
- Webhook: <https://mailpit.axllent.org/docs/integration/webhook/>
- HTTP/API auth: <https://mailpit.axllent.org/docs/configuration/http/>
- Import/export: <https://mailpit.axllent.org/docs/usage/import-export/>
- Send: <https://mailpit.axllent.org/docs/usage/sending-messages/>
