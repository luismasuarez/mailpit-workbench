# ADR-0007 — Índice de inbox, ingesta y búsqueda local

- **Status:** accepted
- **Date:** 2026-12-10
- **Supersedes:** —
- **Superseded by:** —

## Contexto

S3 es el primer slice con mensajes indexados. Mailpit ofrece búsqueda por `tag:`,
`is:unread`, `has:attachment`, `from:`, `subject:` y otras; también pagina por offset y
marca leído al abrir `/message/{id}` o `/view/{id}.html`. El workbench necesita algo
distinto de un visor: una bandeja por proyecto, `Unassigned`, estado podado, conteos
estables y una paginación que no dependa del orden interno de Mailpit.

Tres problemas concretos:

1. Componer `tag:wb.project.<slug>` con filtros del usuario obliga a parsear y escapar la
   sintaxis de Mailpit, y no expresa bien `Unassigned` (mensajes sin tag de proyecto).
2. El summary del webhook no trae headers, así que las reglas por header exigirían un
   `GET /headers` por mensaje no asignado.
3. Un mensaje puede ser podado por Mailpit; la vista no debe romperse ni perder metadatos
   ya indexados.

## Decisión

**El índice local de SQLite es la fuente de la bandeja.** Mailpit sigue siendo la fuente
del contenido y del estado de lectura, pero no es el motor de búsqueda de la UI en S3.

- `mailpit_messages` guarda resumen, tags, remitente, destinatarios, snippet, tamaño,
  `read`, adjuntos, `first_seen_at`, `last_seen_at`, `pruned_at` y `purged_at`.
- La búsqueda de S3 es local sobre `subject`, `from`, `to`, `cc`, `bcc`, `snippet` y tags.
  No se expone la sintaxis Mailpit en S3; no hay búsqueda de cuerpo completo.
- Los filtros `unread` y `has_attachment` se resuelven contra columnas locales.
- La paginación es offset/límite con orden `created_at DESC, mailpit_id`.
- Mailpit se usa para el sync:
  - polling incremental con `after:<RFC3339 UTC>`, solape de 5 minutos y dedupe;
  - reconciliación completa paginada cada hora y al arrancar;
  - webhook opcional que solo acelera la indexación.
- Idempotencia por `mailpit_id` como clave primaria. Un reintento no duplica.
- Poda en dos fases: `missing_since` en la primera pasada; `pruned_at` en la segunda o
  ante un `404` de detalle. Un mensaje podado conserva metadatos y no rompe la vista.
- `Unassigned` es virtual, no una fila de `projects`; un tag desconocido no crea proyecto.

### Ingesta

Precedencia definitiva:

1. Un único tag `wb.project.<slug>` válido gana.
2. Varios tags de proyecto distintos → `ambiguous` → Unassigned + alerta.
3. Tag de proyecto inexistente → `unknown_project` → Unassigned + `unmatched_project_tag`.
4. Sin tag de proyecto → reglas de ingesta por prioridad (`tag`, `recipient`).
5. Nada coincide → `Unassigned`.

Las reglas **no** sobrescriben un tag explícito. `project.yaml` es la fuente de verdad de
las reglas; SQLite mantiene una proyección reconstruible. Las reglas por `header` se
difieren a S4 porque el summary de Mailpit no incluye headers y exigirían un fetch por
mensaje no asignado.

### Webhook

- `POST /api/v1/ingest/mailpit` con Basic auth dedicada y `Mailpit-Label` opcional.
- Responde 202; valida el `MessageSummary`, inserta `webhook_events` y llama al índice.
- No actualiza `read` en un upsert si la fila ya existe; el polling es autoritativo.
- Sin reintentos por parte de Mailpit: el polling es la red de seguridad.
- En el bundle se habilita con `MP_WEBHOOK_URL`; el límite de 1 req/s es aceptable porque
  el webhook es un acelerador, no la única vía.

## Alternativas consideradas

| Alternativa | Por qué se rechaza |
|---|---|
| Solo búsqueda de Mailpit | `Unassigned`, paginación estable y estado podado quedan frágiles; hay que parsear sintaxis ajena |
| Híbrido Mailpit + índice local | Más potencia, pero dos fuentes de orden y filtros; complejidad prematura para S3 |
| Solo SQLite, sin Mailpit search | El sync incremental necesitaría escanear todo cada vez; se usa `after:` para el poll |
| Reglas en DB como fuente | Rompe el workspace file-first y la revisión en PR |
| Regla gana sobre tag | Sorprende al usuario y contradice el contrato de tags |
| Header rules en S3 | Un `GET /headers` por mensaje no asignado; se pospone a S4 |

## Consecuencias

- La bandeja funciona con Mailpit caído para metadatos ya indexados; el preview falla con
  una acción concreta.
- Un mensaje puede tardar hasta el intervalo de polling si el webhook se pierde.
- El índice puede divergir temporalmente de Mailpit; la reconciliación lo corrige.
- La búsqueda de S3 es un subconjunto: no hay `from:`/`subject:` ni cuerpo completo.
  Si S4/S6 necesita la sintaxis Mailpit, se añade un traductor explícito.
- `LIKE` es suficiente para el objetivo de S3; S9 mide y migra a FTS5 si hace falta.
- El webhook no es una frontera de seguridad; Basic auth y loopback son la protección.
- `read` se actualiza con write-through y una guarda temporal para no pisar un cambio
  reciente con una respuesta de polling vieja.

## Validación

- Test de integración con SMTP real y API real: `X-Tags` → índice → búsqueda → detalle.
- Ráfaga de 50 mensajes con webhook que descarta avisos: 50 filas, 50 `mailpit_id`.
- Reintento de webhook y poll: sin duplicados.
- Tag ausente, tag desconocido y tag ambiguo: Unassigned con razón.
- Borrar un mensaje en Mailpit y reconciliar: `pruned_at`, detalle 200, preview 410.
- Reiniciar el workbench: el cursor y la reconciliación no duplican ni pierden mensajes.
- `pnpm test:contract:local` sigue en 12/12.

## Referencias

- [Plan de S3](../plans/S3-projects-tags-inbox.md).
- [ADR-0004](ADR-0004-workspace-format.md).
- [ADR-0006](ADR-0006-distribution-bundle.md).
- [Contrato con Mailpit](../mailpit-contract.md).
- [Modelo de dominio](../domain-model.md).
