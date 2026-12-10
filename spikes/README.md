# Spike S0 — TypeScript

Walking skeleton descartable para validar el stack TypeScript antes de aceptar
[ADR-0001](../docs/decisions/ADR-0001-stack.md). No es producto: no hay React, no hay
auth, no hay UI definitiva y no se importa desde `apps/` ni `packages/`.

## Qué prueba

| Gate | Probe | Evidencia |
|---|---|---|
| G1 | `info`, `list`, `contract` | Mailpit v1.34.1, OpenAPI 3.1.0, hash pinneado, `messages_count` |
| G2 | `send_raw`, `poll` | `.eml` crudo, dot-stuffing, `Message-ID`, tags, cuerpo decodificado |
| G3 | `crash` | `kill -9` entre SMTP 250 y commit; reanudación sin reenviar; exactly-once 3/3 |
| G4 | `chaos` | `451` observado y restaurado en un Mailpit aislado |
| G5 | `persist` | SQLite WAL, 10k mensajes, backup/restore, lease vencido |
| G6 | `render`, `serve` | Render determinista, escape, `/view` 200, iframe sandbox, CSP |
| G7 | `tests` | `tsc --noEmit` y Vitest en verde |

## Prerrequisitos

- Node 24.15 o superior y pnpm 12.
- Docker con Compose.
- Mailpit v1.34.1 accesible en `http://127.0.0.1:8025` y `127.0.0.1:1025`.
- Puertos `1125` y `8125` libres para la instancia aislada.
- `curl`, `jq`, `sha256sum` y `/usr/bin/time`.

## Comandos

```bash
# Todo: versión, hash, Mailpit aislado, typecheck, tests, 10 probes y tabla.
bash spikes/run.sh

# Un probe aislado, para depurar.
cd spikes/ts
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm probe info
pnpm probe send_raw
pnpm probe poll
pnpm probe chaos
pnpm probe persist
pnpm probe crash
```

El harness deja la evidencia en `spikes/results/2026-12-10/ts.json` y elimina el
Mailpit aislado en el `trap` de salida. El Mailpit compartido nunca se reinicia ni se
modifica; el probe `contract` solo lo lee.

## Entorno

| Elemento | Valor |
|---|---|
| Mailpit compartido | `127.0.0.1:1025` / `http://127.0.0.1:8025`, v1.34.1, solo lectura |
| Mailpit aislado | `127.0.0.1:1125` / `http://127.0.0.1:8125`, v1.34.1, `MP_ENABLE_CHAOS=true` |
| Imagen | `axllent/mailpit:v1.34.1@sha256:1c0beb8d...` |
| Base aislada | `tmpfs` en `/tmp/mailpit.db`; se destruye con `docker compose down -v` |
| Resultado | `spikes/results/2026-12-10/ts.json` |
| Runtime | Node 24.15.0, pnpm 12.15.0, TypeScript 5.9.3 |

## Resultado del 2026-12-10

```text
pass=11 fail=0 skip=1 error=0
install_s=0.064 cold_start_ms=640 rss_kb=114316 loc=1183
```

| Probe | Estado | Evidencia |
|---|---|---|
| `info` | pass | `v1.34.1`, OpenAPI `3.1.0`, API `v1` |
| `list` | pass | `messages_count=7`, `count` extra tolerado, sin solapamiento |
| `send_raw` | pass | `250`, `Message-ID` y tags `wb.project.spike`/`wb.spike.probe` |
| `poll` | pass | encontrado por `message-id:` en 6 ms; cuerpo QP decodificado; `after:` con `tz=UTC` |
| `chaos` | pass | `451 Chaos sender error`; before/after restaurados |
| `render` | pass | HTML/texto deterministas, `<script>` escapado, `/view` 200 |
| `persist` | pass | 10k insert en 30.67 ms; página 0.39 ms; backup/restore 10k; lease OK |
| `crash` | pass | 3/3 exactly-once; `resent=false`; `count=1` por corrida |
| `serve` | pass | página y `/healthz` 200; CSP `frame-src`; iframe `sandbox=""` |
| `contract` | pass | hash pinneado; relay/spam/chaos off; `/chaos` 400 compartido, 200 aislado |
| `tests` | pass | `tsc --noEmit` + 3 tests |
| `webhook` | skip | no habilitado; polling es el gate. Ver limitaciones |

`install_s` es una instalación con store de pnpm caliente. La primera instalación
tardó 0.382 s con el store ya poblado y descargó 63 paquetes; una instalación desde cero
incluye la descarga y la compilación de `esbuild`. El umbral de C8 (120 s) se cumple con
margen.
`rss_kb` es el RSS del proceso que sirve la página, no el del harness.

## Decisión

El spike de TS pasa los siete gates. ADR-0001 acepta TypeScript end-to-end con
Node 24, Fastify, `openapi-typescript` + `openapi-fetch`, `smtp-connection`,
`better-sqlite3` y Vitest. El plan B (Go) no se ejecutó porque no hizo falta; el
protocolo de rescate queda documentado abajo.

## Protocolo de rescate (no ejecutado)

Si un gate de TS falla:

1. Documentar el gate y el fallo exacto en este README.
2. Crear un spike mínimo de Go **solo para ese gate**, con el mismo fixture y oráculo.
   Timebox: 4 horas.
3. Si Go pasa el gate y TS no, el ADR cambia a Go completo; los demás gates de Go
   quedan pendientes para S1 y se registran como deuda.
4. Si Go tampoco pasa, S0 queda `blocked`; no se acepta un stack con un gate en rojo.

## Limitaciones conocidas

- **Webhook:** el probe queda en `skip`. Mailpit exige `MP_WEBHOOK_URL` al arrancar y,
  en Linux, `host.docker.internal:host-gateway`. Se probará en S3, donde la ingesta es
  una feature real; el gate de S0 es polling.
- **Playwright:** no se usa. El sandbox y el CSP se verifican sobre el HTML y las
  cabeceras, no con un navegador. La prueba de iframe real es S1.
- **React:** no se monta el shell. La página es HTML mínimo; los tokens y el layout
  son S1.
- **Motor de plantillas:** Handlebars es solo para el spike. La decisión final es
  S4/ADR-0005.
- **Integridad de MIME:** se compara semánticamente. Mailpit antepone `Received` y
  `Return-Path`; un hash byte a byte fallaría por diseño.

## Demo de cinco minutos

1. `bash spikes/run.sh` y mostrar la tabla `pass=11`.
2. Abrir `spikes/results/2026-12-10/ts.json` y señalar `crash.exactly_once=true`.
3. `docker compose -f spikes/compose.mailpit.yml up -d`; abrir `http://127.0.0.1:8125`
   y ver los mensajes `wb.project.spike`.
4. `cd spikes/ts && pnpm probe chaos`; mostrar el `451` y la restauración.
5. `pnpm probe serve` y abrir `http://127.0.0.1:9101/` para ver el iframe sandbox.
6. `docker compose -f spikes/compose.mailpit.yml down -v`.
