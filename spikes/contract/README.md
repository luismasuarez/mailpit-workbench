# OpenAPI contract — Mailpit v1.34.1

El spec vendorizado se obtuvo de la instancia local:

```bash
curl -fsS http://127.0.0.1:8025/api/v1/openapi.json -o mailpit-v1.34.1.json
sha256sum mailpit-v1.34.1.json | cut -d' ' -f1 > mailpit-v1.34.1.sha256
```

Valores observados el 2026-12-10:

- `openapi`: `3.1.0`
- `info.version`: `v1`
- `info.title`: `Mailpit API`
- SHA-256: `2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309`
- 20 paths y 35 schemas.

El cliente TypeScript se genera desde este archivo:

```bash
cd spikes/ts
pnpm openapi
```

El archivo `spikes/ts/src/generated/mailpit.ts` se genera y no se edita a mano.

## Política de drift

El probe `contract` compara el hash del OpenAPI vivo con `mailpit-v1.34.1.sha256`.
Si difieren, devuelve `error` con `MAILPIT_CONTRACT_DRIFT`; no se culpa al candidato.
En S2 el spec se moverá a `packages/mailpit-client/openapi/` y el arranque emitirá un
warning cuando el hash cambie.

## Observaciones del spike

- `MessagesSummary` documenta `messages_count`; la respuesta viva añade `count`, que no
  está en el schema. El workbench usa `messages_count`.
- `GET /api/v1/message/{id}` marca el mensaje como leído. El contrato y los probes usan
  `/headers` y `/raw` para inspeccionar sin mutar el estado.
- Mailpit antepone `Return-Path` y `Received` al mensaje crudo. La comparación de un
  `.eml` es semántica (headers y cuerpo decodificado), no byte a byte.
- `X-Tags` se conserva en el crudo y se aplica como tag de Mailpit.
- `after:` con `tz=UTC` funciona con fechas `yyyy/mm/dd`.
