# Compatibilidad con Mailpit

Estado: pin actualizado a **v1.35.1**; el contrato no cambia respecto de v1.34.1; suite en verde.
Fecha: 2026-12-13.
Alcance: qué superficie de la API de Mailpit consume el workbench, qué está verificado por tests y qué
requiere un E2E contra un binario real de v1.35.1.

## 1. Versión fijada

| Dato | Valor |
|---|---|
| Versión | **v1.35.1** |
| Publicada upstream | 2026-12-13 |
| Origen | `https://raw.githubusercontent.com/axllent/mailpit/v1.35.1/server/ui/api/v1/openapi.json` |
| Archivo local | `src/api/mailpit-openapi.json` (85 366 bytes, JSON 2 espacios) |
| sha256 del pin | `2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309` |
| Generador | `openapi-typescript` 6.7.6 (`pnpm gen:api`) |
| Salida | `src/api/types.gen.ts`, sha256 `0a25bec988617d4defcdfe5f1fbae27afe70bdc8157677e2f93f5bc5a0920add` |

El spec upstream declara `info.version: "v1"` en todas las releases, así que la versión fijada no se
puede deducir del archivo: la trazabilidad vive en este documento y en la línea del pin del `README.md`.

## 2. Salto v1.34.1 → v1.35.1

Comparación normalizada del JSON (paths, operaciones, schemas, propiedades, `required` y descripciones):

| Superficie del contrato | v1.34.1 | v1.35.1 |
|---|---|---|
| sha256 del spec | `2bfd973f…d10309` | `2bfd973f…d10309` |
| Endpoints (`paths`) | 20 | 20 |
| Schemas | 35 | 35 |
| Schemas/endpoints nuevos o retirados | — | ninguno |

**Conclusión: sin cambios de contrato.** El archivo es byte a byte idéntico al del tag v1.34.1, y
`pnpm gen:api` regenera `src/api/types.gen.ts` sin una sola línea de diferencia. No hay campos ni
endpoints nuevos que reflejar en la UI.

Las releases del rango sí cambian comportamiento en tiempo de ejecución (no en el contrato):

| Cambio upstream | Release | Efecto en una superficie del workbench |
|---|---|---|
| El link check solo inspecciona enlaces `http` y `https` | v1.35.1 | Los enlaces `mailto:`/`tel:` dejan de aparecer en el panel de enlaces; no es un error de UI |
| Se rechazan búsquedas con términos que Mailpit no puede interpretar (400 `text/plain`) | v1.35.1 | La lista entra en estado de error y muestra el texto del servidor tal cual, sin traducir y sin accionable |
| Se rechazan envíos de formularios desde el HTML renderizado de un correo | v1.35.0 | El preview ya usa `sandbox="allow-popups"`, sin `allow-forms`; no hay regresión esperada |
| Markdown export en la pestaña HTML Check | v1.35.0 | Solo Web UI de Mailpit; no toca la API v1 |
| Endurecimiento SMTP/TLS y límites de tamaño | v1.35.1 | Fuera del alcance de la API consumida; puede alterar flujos SMTP manuales, no el workbench |

## 3. Endpoints usados por el workbench

Todos existen en el pin v1.35.1.

| Endpoint | Método | Módulo | Uso |
|---|---|---|---|
| `/api/v1/info` | GET | `src/api/instance.ts` | Versión, última versión, base de datos, contadores, tags y runtime stats |
| `/api/v1/webui` | GET | `src/api/instance.ts` | Capacidades: relay, SpamAssassin, Rspamd, Chaos, duplicados, `HideDeleteAllButton` |
| `/api/v1/messages` | GET | `src/api/messages.ts` | Ventana inicial (`start=0&limit=500`); la paginación se hace en cliente |
| `/api/v1/search` | GET | `src/api/messages.ts` | Búsqueda con `query`, `tz`, `start`, `limit` |
| `/api/v1/message/{id}` | GET | `src/api/messages.ts` | Detalle del mensaje |
| `/api/v1/message/{id}/headers` | GET | `src/api/messages.ts` | Inspector de cabeceras |
| `/api/v1/message/{id}/raw` | GET | `src/api/messages.ts` | Fuente `.eml` como texto |
| `/api/v1/message/{id}/part/{partID}` | GET | `src/api/urls.ts` | Descarga de adjuntos |
| `/api/v1/message/{id}/part/{partID}/thumb` | GET | `src/api/urls.ts` | Miniatura de adjunto |
| `/api/v1/messages` | PUT | `src/api/messages.ts` | Marcar leído por IDs; marcar todo con `Search` o buzón completo |
| `/api/v1/messages` | DELETE | `src/api/messages.ts` | Borrado por IDs; `IDs: []` = borrar todo |
| `/api/v1/search` | DELETE | `src/api/messages.ts` | Borrado masivo limitado a la búsqueda o tag activo |
| `/api/v1/tags` | GET / PUT | `src/api/tags.ts` | Listar y reemplazar la lista completa de tags |
| `/api/v1/tags/{tag}` | PUT / DELETE | `src/api/tags.ts` | Renombrar y borrar un tag |
| `/api/v1/message/{id}/html-check` | GET | `src/api/checks.ts` | Check de HTML y clientes de correo |
| `/api/v1/message/{id}/link-check` | GET | `src/api/checks.ts` | Check de enlaces con `follow=true/false` |
| `/api/v1/message/{id}/sa-check` | GET | `src/api/checks.ts` | SpamAssassin |
| `/api/v1/message/{id}/rspamd-check` | GET | `src/api/checks.ts` | Rspamd |
| `/api/v1/chaos` | GET / PUT | `src/api/chaos.ts` | Triggers de chaos (auth, sender, recipient) |
| `/api/v1/send` | POST | `src/api/egress.ts` | Crear mensaje de prueba sin pasar por SMTP |
| `/api/v1/message/{id}/release` | POST | `src/api/egress.ts` | Reenviar a SMTP real; estado máximo “aceptado” |
| `/view/{id}.html` | GET | `src/api/urls.ts` | Preview en iframe (`embed=1`, `allowremote=1` bajo acción explícita) |
| `/view/{id}.txt` | GET | `src/api/messages.ts` | Cuerpo de texto renderizado por Mailpit |
| `/api/events` (WebSocket) | WS | `src/lib/mailpitEvents.ts` | `new`, `update`, `delete`, `stats`, `prune`, `truncate`, `error` |

`/api/events` es el único canal sin documentar en el OpenAPI (`/view/...` sí está en el spec).

## 4. Matriz de compatibilidad

| Área | v1.34.1 | v1.35.1 | Verificación en este cambio | Pendiente |
|---|---|---|---|---|
| Contrato OpenAPI | idéntico | idéntico | Comparación normalizada del JSON y sha256 | — |
| Tipos generados | — | regenerados sin diff | `pnpm gen:api` produce el mismo `types.gen.ts` | — |
| Cliente HTTP y normalización | compatible | compatible | `pnpm test`: 54 archivos, 371 tests en verde | — |
| Listado y búsqueda | compatible | compatible | Tests con `fetch` mockeado sobre el contrato (`start`, `limit`, `tz`, `query`) | E2E: término inválido → 400 y copy del estado de error |
| Leído / no leído | restricción documentada | misma ruta de código | Revisión de `server/apiv1/messages.go` en ambos tags: `setReadStatus` sin cambios | E2E: confirmar persistencia de `Read:false` (ver §5) |
| Tags (GET/PUT/DELETE) | compatible | compatible | Tests de payloads y URLs | E2E: renombrar tag en caliente |
| Checks (HTML, enlaces, SA, Rspamd) | compatible | compatible | Tests de normalización y de SKIP con razón | E2E: Gmail/Outlook, enlaces solo http/https |
| Chaos (GET/PUT) | compatible | compatible | Tests de los tres triggers | E2E: efecto real en SMTP |
| Send / Release | compatible | compatible | Tests de payload y respuesta | E2E: relay real, respuesta `ok` |
| Eventos WebSocket | compatible | compatible | Tests de reconexión e invalidación | E2E: `new`/`update`/`stats` con servidor vivo |
| Preview en iframe | compatible | compatible | Tests de `previewUrl` y sandbox | E2E: imágenes remotas y formularios |
| Instancia real v1.35.1 | — | — | **No ejecutado**: no hay binario v1.35.1 en el entorno y el registro de imágenes respondió 403 | Levantar `axllent/mailpit:v1.35.1` y repetir el checklist |

Notas de verificación:

- Los tests del workbench son unitarios/de integración de React con `fetch` interceptado; no tocan un
  Mailpit real. “Compatible” aquí significa “el contrato que consume el cliente no cambió”.
- La única instancia disponible en el entorno es `dotfiles-mailpit-mailpit-1`, fijada a
  `axllent/mailpit:v1.34.1`.
- `pnpm check` (lint + typecheck + build) no se ejecutó en este cambio: la actualización solo toca el
  spec y la documentación, y los tipos generados son idénticos, así que el riesgo de typecheck es nulo.
  CI lo cubre.

## 5. Comportamientos conocidos

1. **`Read:false` con IDs.** La UI deshabilita “marcar como no leído” porque el pin v1.34.1 arrastra
   la restricción de que la API acepta `Read:false` pero no lo persiste
   (ver `decision-log`, `parity-analysis` y la regla de producto del `README.md`). Una prueba puntual
   contra la instancia v1.34.1 del entorno (2026-12-13) **sí persistió** `Read:false` vía
   `PUT /api/v1/messages` con `IDs`. La restricción queda por tanto **no reproducida**, no refutada:
   puede depender del flujo de la Web UI original o de una observación antigua. El handler
   `setReadStatus` es idéntico en v1.34.1 y v1.35.1, así que el salto de pin no cambia el diagnóstico.
   Rehabilitar la acción es un cambio de producto y no forma parte de esta actualización.
2. **Auto-relay no publicado.** `/api/v1/webui` expone `MessageRelay` con `Enabled`, `SMTPServer`,
   `ReturnPath`, allow/block y `OverrideFrom`, pero no `--smtp-relay-all` ni
   `--smtp-relay-matching`. El workbench no puede saber si un mensaje salió solo y lo declara así en
   el diálogo de release. Verificado en el código de `server/apiv1/application.go` de v1.35.1.
3. **`/webui` publica un subconjunto.** Tampoco expone autenticación SMTP, STARTTLS, subject prefix ni
   flags de arranque. Ajustes muestra la configuración efectiva, no un editor.
4. **Release:** el máximo verificable es `accepted`; Mailpit responde `ok` en texto plano y no hay
   estado de entrega final. No se reintenta automáticamente.
5. **Eventos:** `/api/events` no está en el OpenAPI y no reproduce eventos perdidos; el cliente
   invalida la caché al reconectar.
6. **Errores de búsqueda:** Mailpit responde 400 `text/plain` con el motivo como cuerpo (por ejemplo
   un término que no puede interpretar o una zona horaria inválida). El cliente lo envuelve en
   `MailpitError` y `describeMailpitError` lo devuelve en su caso por defecto, así que la lista muestra
   el texto del servidor sin traducir. Es aceptable como diagnóstico, pero el copy no es localizable.
7. **Estado de lectura en el detalle:** `GET /api/v1/message/{id}` no devuelve `Read`; el estado vive
   en `MessageSummary` (listado y búsqueda). La UI no debe esperar ese campo en el detalle.

## 6. Checklist E2E con v1.35.1

> Estado: suite Playwright en `e2e/` y workflows `E2E` + `E2E relay` en CI. Cubre listado/búsqueda,
> tags, leído/no leído (persistencia confirmada), composer, live, release real con relay,
> release deshabilitado y Checks locales. Quedan auth, webroot, chaos y preview con imágenes
> remotas.

1. `mailpit` v1.35.1 con base temporal; `/api/v1/info` y `/api/v1/webui` con la forma esperada.
2. Listado y búsqueda con `tz`; término inválido → error visible, sin romper la navegación.
3. Marcar leído y “marcar todo leído” por tag y por búsqueda; `Read:false` confirmado por API y
   habilitado en la UI con Deshacer.
4. Tags: reemplazo completo por `PUT /tags`, renombrado y borrado.
5. Checks: HTML, enlaces con y sin `follow` (solo http/https), SA y Rspamd cuando estén habilitados.
6. Chaos: leer, activar y desactivar los tres triggers.
7. Send y release: crear fixture, reenviar a relay, verificar `accepted` y el aviso de auto-relay.
8. Eventos: `new`, `update`, `delete` y `stats` con la app abierta; reconexión tras reiniciar Mailpit.
9. Preview: iframe con `embed=1`, imágenes remotas solo tras acción explícita, formularios bloqueados.

## 7. Cómo se actualiza el pin

```bash
curl -fsSL -o src/api/mailpit-openapi.json \
  https://raw.githubusercontent.com/axllent/mailpit/<tag>/server/ui/api/v1/openapi.json
pnpm gen:api
pnpm test
git diff --stat src/api
```

Revisar el JSON normalizado contra el pin anterior (paths, schemas, `required`) antes de aceptar el
diff, y actualizar la línea del pin en `README.md` y este documento.
