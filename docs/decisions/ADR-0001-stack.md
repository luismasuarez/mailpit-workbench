# ADR-0001 — Selección de stack

- **Status:** accepted
- **Date:** 2026-12-10
- **Supersedes:** —
- **Superseded by:** —

## Contexto

Mailpit Workbench necesita runtime, framework web, persistencia, jobs durables, motor de
plantillas, testing y empaquetado local. La decisión es cara de revertir y no podía salir de
familiaridad: las capacidades que más pesan —cliente OpenAPI 3.1, MIME crudo, jobs con lease,
SQLite, render determinista y una UI densa— favorecen a candidatos distintos.

El repositorio no tenía stack ni código de producto. S0 se cerró con una matriz de cuatro
candidatos y un spike reproducible contra Mailpit v1.34.1. El spike vive en
[`spikes/`](../../spikes/README.md) y es descartable.

## Decisión

**TypeScript end-to-end**, con este stack validado:

| Pieza | Elección | Versión validada |
|---|---|---|
| Runtime | Node.js LTS + pnpm | Node 24.15.0, pnpm 12.15.0 |
| Lenguaje | TypeScript | 5.9.3 |
| Web/BFF | Fastify | 5.12.8 |
| Cliente Mailpit | `openapi-typescript` + `openapi-fetch` | 7.13.0 / 0.17.0 |
| SMTP crudo | `smtp-connection` | 4.0.2 |
| Persistencia | `better-sqlite3` + SQLite WAL | 13.2.0 / SQLite 3.51.3 |
| Jobs | Tabla `jobs` + worker loop con lease | implementación propia |
| Plantillas | Handlebars (solo spike) | 4.7.10 |
| Testing | Vitest + Vite + `tsc --noEmit` | 5.1.2 / 8.4.2 / 5.9.3 |
| Ejecución | `tsx` | 4.23.15 |

La UI de producto será React + Vite + Tailwind/shadcn en S1, sobre el mismo runtime. El
spike no monta React: sirve una página HTML mínima con el iframe de preview.

## Divergencia de proceso

La regla original pedía comparar al menos tres candidatos con un spike reproducible y no
elegir por preferencia. Se cumplió la comparación —cuatro candidatos con matriz ponderada—
pero, a pedido explícito del operador el 2026-12-10, el spike completo se ejecutó solo en
TypeScript para reducir complejidad y timebox a un día.

La matriz inicial dejó TypeScript 87 y Go 86. El bundle local de dos servicios subió C8 de
3 a 4 y el total de TypeScript a 89; la diferencia con Go sigue dentro del umbral de ruido
(≤5). La preferencia del operador desempató y el spike de TypeScript se usó como gate de
falsificación. Go, Python y Rust quedan documentados como alternativas. Si TypeScript hubiera
fallado un gate, el protocolo de rescate habría ejecutado Go solo para ese gate; no se
activó.

## Criterios y pesos

Pesos congelados antes del spike. La UI bajó de 15 a 10 y el empaquetado subió de 5 a 10:
la UI es React en los cuatro candidatos y el backend cambia la integración, no el techo
visual; en un compañero local, el arranque, la RAM y la instalación sí diferencian.

| # | Criterio | Peso | Gate | Qué mide |
|---|---|---:|---|---|
| C1 | Cliente OpenAPI 3.1 | 15 | G1 | Generar desde el spec pinneado y validar respuestas |
| C2 | SMTP/MIME crudo y chaos | 15 | G2, G4 | Enviar `.eml` sin reescribir; aplicar/restaurar `451` |
| C3 | Jobs durables e idempotencia | 15 | G3 | Lease, crash, reanudación, exactly-once |
| C4 | Persistencia SQLite | 10 | G5 | Migración, WAL, 10k, backup/restore |
| C5 | UI/shell y preview | 10 | G6 | Página, iframe sandbox, CSP, assets |
| C6 | Plantillas deterministas | 10 | — | Render HTML/texto, escape, hash estable |
| C7 | Testing | 10 | G7 | Unit + contract + integración en un comando |
| C8 | Empaquetado y huella local | 10 | — | Install, cold start, RSS, tamaño, LOC |
| C9 | Mantenimiento | 5 | — | Dependencias, upgrade, ecosistema |
| | **Total** | **100** | | |

Puntaje: 1 = no cumple; 2 = cumple con trabajo significativo; 3 = adecuado; 4 = bueno;
5 = excelente.

## Candidatos

| ID | Candidato | Stack representante | Puntaje | Resultado |
|---|---|---|---:|---|
| A | TypeScript end-to-end | Node + Fastify + better-sqlite3 + smtp-connection + Handlebars | 89 | **Aceptado; spike y bundle** |
| B | Go + React | Go 1.26 + chi + modernc.org/sqlite + net/smtp | 86 | Rechazado; rescate documentado |
| C | Python + React | Python 3.14 + FastAPI + sqlite3 + Jinja2 | 75 | Rechazado |
| D | Rust + React | Rust 1.100 + Axum + SQLx + Minijinja | 71 | Rechazado; solo papel |

C8 (Empaquetado local) pasó de 3 a 4 con el bundle medido: un comando, dos servicios y
`cold_start_ms=1509`; Docker es requisito duro y el primer build tarda ~2m30s en esta red.
El total de TypeScript es 89 y la decisión no cambia.

## Spike y resultados

El spike probó los siete gates contra Mailpit v1.34.1. Resultado:
`pass=11 fail=0 skip=1 error=0`. La única omisión es el webhook, que queda para S3; el gate
de S0 es polling.

| Gate | Probe | Resultado |
|---|---|---|
| G1 | `info`, `list`, `contract` | OpenAPI 3.1.0, hash `2bfd973f...`, `messages_count` correcto |
| G2 | `send_raw`, `poll` | `250`, tags aplicados, cuerpo QP y línea `.` preservados |
| G3 | `crash` | 3/3 exactly-once tras `kill -9` entre SMTP 250 y commit |
| G4 | `chaos` | `451` observado y estado restaurado en Mailpit aislado |
| G5 | `persist` | 10k insert 30.67 ms, página 0.39 ms, backup/restore 10k |
| G6 | `render`, `serve` | Hash determinista, `<script>` escapado, `/view` 200, iframe sandbox |
| G7 | `tests` | `tsc --noEmit` y 3 tests en verde |
| Bundle | `docker compose -f spikes/compose.yml up --build` | Dos servicios, solo 8080/1025 loopback (medición local 18080/11025), preview y adjuntos por 8080, chaos 451, cold start 1509 ms; primer build ~2m30s |

Métricas locales: instalación con store caliente 0.078 s (primera instalación 0.382 s),
cold start 630 ms, RSS 116 376 KB, 1 379 líneas de TS no generado. El bundle añade su
propia medición de arranque en frío en `spikes/README.md`. Evidencia completa en
[`spikes/results/2026-12-10/ts.json`](../../spikes/results/2026-12-10/ts.json).

### Hallazgos que cambian la implementación

- **`nodemailer.sendMail({ raw })` no sirve para un `.eml` de nivel superior**: envuelve el
  mensaje en `message/rfc822`. El spike usa `smtp-connection.send(envelope, buffer)`, que
  envía el mensaje directo con dot-stuffing.
- **TypeScript 7.0.2 rompe `openapi-typescript` 7.13.0** (`createKeywordTypeNode`). Se fija
  TypeScript 5.9.3; la actualización a TS 7 es una tarea de S1/S9.
- **Mailpit añade `Return-Path` y `Received` al crudo**: la comparación de un `.eml` es
  semántica, no byte a byte.
- **`MessagesSummary` documenta `messages_count`, pero la respuesta viva añade `count`**:
  el workbench usa `messages_count`; `count` no es contrato.
- **`GET /api/v1/message/{id}` marca leído**: el cliente usa `/headers` y `/raw` para
  inspeccionar sin mutar estado.

## Regla de decisión y rescate

1. Los gates mandan: un `fail` elimina; un `error` invalida la corrida por entorno.
2. Si TypeScript pasa todos los gates, se acepta.
3. Si falla uno, se ejecuta un spike de Go solo para ese gate, con el mismo fixture y
   oráculo, en un timebox de cuatro horas.
4. Si Go pasa el gate y TypeScript no, el ADR cambia a Go completo; los demás gates de Go
   quedan pendientes para S1 y se registran como deuda.
5. Si Go tampoco pasa, S0 queda `blocked`; no se elige el menos malo.

El rescate no se activó.

## Alternativas consideradas

- **Go + React (86).** Binario estático, `net/smtp` con `DotWriter` y `oapi-codegen` con
  soporte 3.1. Se rechaza por un punto en la matriz y por el coste de integrar plantillas y
  UI; queda como plan B medido si TypeScript falla un gate.
- **Python + React (75).** `openapi-python-client` y Jinja2 son buenos, pero el empaquetado
  local y la mezcla de asyncio con SQLite bloqueante pesan más. No se ejecutó.
- **Rust + React (71).** `lettre` tiene `send_raw` y SQLx es sólido, pero el coste de
  desarrollo y la ausencia de un generador OpenAPI 3.1 verificado no caben en el timebox.
  Se revisaría solo si el binario único se vuelve requisito duro.
- **Elegir TypeScript sin spike.** Rechazada: la preferencia desempata, pero no sustituye la
  evidencia de MIME, crash y SQLite.

## Consecuencias

- El producto será un workspace pnpm con `apps/workbench`, `packages/contracts` y
  `packages/mailpit-client`; el spike no crea ese layout.
- El runtime Node es un requisito de instalación; el empaquetado local se decide en S9.
- `better-sqlite3` compila nativo; el install debe documentar build tools y lockfile.
- `smtp-connection` es una dependencia de bajo nivel con tipos propios; no se usa
  `nodemailer.sendMail({ raw })`.
- El motor de plantillas final y MJML se deciden en S4/ADR-0005; Handlebars es solo spike.
- El webhook queda para S3; polling es el camino por defecto.
- El CI se cablea en S1: S0 no tiene remoto ni commit al momento del spike. La verificación
  de S0 es local y reproducible con `spikes/run.sh`.
- **Distribución:** la distribución es un compose de dos servicios; Docker es requisito
  duro; el workbench se adjunta a Mailpit y no gestiona su ciclo de vida. El bundle publica
  solo 8080 (HTTP) y 1025 (SMTP) en loopback, proxea preview y adjuntos por 8080 y arranca
  con un seed; el cold start medido es 1509 ms. La imagen base de producción y el puerto
  final se deciden en S1.
- TypeScript 5.9.3 se actualiza a 7 cuando `openapi-typescript` y el tooling lo soporten.

## Validación

```bash
bash spikes/run.sh
docker compose -f spikes/compose.yml up --build
bash spikes/measure-bundle.sh
npx markdownlint-cli2 "**/*.md"
docker compose -f spikes/compose.mailpit.yml config --quiet
```

Oráculo: Mailpit v1.34.1 vivo, OpenAPI con hash `2bfd973f...`, `messages_count=1` tras los
tres ciclos de crash, comparación semántica del MIME y métricas medidas. El resultado está en
`spikes/results/2026-12-10/ts.json`.

## Referencias

- `ROADMAP.md` S0.
- `docs/architecture.md`.
- `docs/mailpit-contract.md`.
- `docs/decisions/ADR-0002-persistence.md`.
- `spikes/README.md`.
- `spikes/contract/README.md`.
