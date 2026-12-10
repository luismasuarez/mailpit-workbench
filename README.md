# Mailpit Workbench

Plano de control local para convertir un Mailpit existente en un banco de pruebas
reproducible por proyecto: plantillas versionadas, fixtures, escenarios, assertions, caos y
evidencia de cada corrida.

> **Estado:** S2 cerrado. Stack: TypeScript end-to-end + SQLite (ADR-0001/0002); shell, health,
> migraciones, bundle de dos servicios (ADR-0006) y adaptador de Mailpit con probe de
> capacidades y contract tests (D-011). S3 está planificado en
> [docs/plans/S3-projects-tags-inbox.md](docs/plans/S3-projects-tags-inbox.md) y dividido en
> S3.0 (auth, router y shell) y S3.1 (proyectos, ingesta e inbox); implementación no iniciada.
> `spikes/` es un walking skeleton descartable.

## Qué es

Mailpit Workbench se adjunta a Mailpit; no lo forkear, no lo reinicia y no escribe en su base
SQLite. Mailpit sigue siendo el destino SMTP y el almacén de mensajes. El workbench organiza,
autora, ejecuta y verifica:

- Proyectos separados con tags nativos de Mailpit.
- Template Lab con versiones, variables, preview y checks.
- Fixtures y escenarios reproducibles.
- Assertions con evidencia persistida.
- Perfiles de caos con snapshot y restauración.
- Release controlado con allowlist y auditoría.

## Qué no es

- Un fork o reemplazo de la UI de Mailpit.
- Un servidor de correo o un cliente de correo completo.
- Un sistema multi-buzón o multi-tenant real.
- Una plataforma de email marketing o de campañas.
- Un backup permanente de todo el correo de pruebas.
- Un runner de tests genérico.

## Requisitos

- Node 24 y pnpm 12.
- Docker con Compose v2.
- `curl` y `jq` para el smoke del bundle.
- Playwright Chromium para `pnpm test:e2e` (`pnpm exec playwright install chromium`).

## Distribución

La unidad de distribución es un único `compose.yml` con Mailpit y el workbench (ADR-0006):

```bash
docker compose up --build
```

- Un comando, una URL (`http://127.0.0.1:8080`) y SMTP en `127.0.0.1:1025`.
- Solo loopback; sin cuentas, sin TLS y sin telemetría.
- Mailpit no se publica: preview y adjuntos pasan por el workbench. La UI de Mailpit queda
  detrás del perfil `inspector`.
- También se puede adjuntar a un Mailpit externo, como el de `dotfiles`.

Si `8080`, `1025` o `8025` están ocupados, usa los overrides:

```bash
MPW_HTTP_HOST_PORT=18080 MPW_SMTP_HOST_PORT=11025 docker compose up --build
MPW_INSPECTOR_HOST_PORT=18025 docker compose --profile inspector up -d inspector
```

Desarrollo en el host, con recarga en caliente:

```bash
pnpm install --frozen-lockfile

# Puertos por defecto
docker compose --profile inspector up -d mailpit inspector
MAILPIT_API=http://127.0.0.1:8025 pnpm dev

# Si 8080 o 8025 están ocupados
MPW_SMTP_HOST_PORT=11025 MPW_INSPECTOR_HOST_PORT=18025 \
  docker compose --profile inspector up -d mailpit inspector
PORT=18080 MPW_PUBLIC_SMTP_PORT=11025 \
  MAILPIT_API=http://127.0.0.1:18025 \
  MAILPIT_SMTP_HOST=127.0.0.1 MAILPIT_SMTP_PORT=11025 pnpm dev
```

## Adaptador de Mailpit

`packages/mailpit-client` es la única puerta HTTP/SMTP al motor. Usa el OpenAPI vendorizado
`openapi/mailpit-v1.34.1.json`, `openapi-typescript` + `openapi-fetch` para HTTP y
`smtp-connection` para MIME crudo. El código generado no se edita:
`pnpm openapi:check` lo regenera y compara.

Variables principales:

| Variable | Default | Uso |
|---|---|---|
| `MAILPIT_API` | `http://127.0.0.1:8025` | API HTTP de Mailpit |
| `MAILPIT_API_USER` / `MAILPIT_API_PASSWORD` | — | Basic auth opcional, siempre en par |
| `MAILPIT_SMTP_HOST` | `127.0.0.1` | Host SMTP del adaptador |
| `MAILPIT_SMTP_PORT` | `1025` | Puerto SMTP del adaptador; en compose es `mailpit:1025` |
| `MAILPIT_SMTP_USER` / `MAILPIT_SMTP_PASSWORD` | — | Auth SMTP opcional, siempre en par |
| `MAILPIT_SMTP_SECURE` / `MAILPIT_SMTP_REQUIRE_TLS` | `false` | TLS implícito o STARTTLS; mutuamente excluyentes |
| `MAILPIT_HTTP_TIMEOUT_MS` | `5000` | Timeout por intento HTTP |
| `MAILPIT_HTTP_MAX_RETRIES` | `2` | Reintentos solo en GET |

`MPW_PUBLIC_SMTP_PORT` es solo el puerto que imprime el banner; no cambia el destino del
adaptador. El bundle usa `MPW_SMTP_HOST_PORT` para publicar SMTP y `MAILPIT_SMTP_PORT=1025`
dentro de la red del compose.

Política de versión (D-011): solo `v1.34.1` con el hash
`2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309` habilita escrituras. Una
`v1.x` distinta, un drift del hash o un OpenAPI no verificable dejan el workbench en
`read_only`; un major distinto responde `/readyz` 503. En `read_only` se bloquean todas las
operaciones no-GET y el envío SMTP con `MAILPIT_VERSION_UNSUPPORTED`.

### Tests de contrato

```bash
# Levanta Mailpit v1.34.1 dedicado con chaos, ejecuta y limpia
pnpm test:contract:local

# Equivalente manual
docker compose -p mpw-contract --profile contract up -d --wait mailpit-contract
MAILPIT_CONTRACT_API=http://127.0.0.1:8125 \
MAILPIT_CONTRACT_SMTP_PORT=1125 pnpm test:contract
docker compose -p mpw-contract --profile contract down -v
```

`pnpm test:contract` falla con un mensaje claro si Mailpit no está disponible, no es
`v1.34.1`, el hash no coincide o chaos está deshabilitado; nunca se omite en silencio. La
instancia dedicada usa el proyecto `mpw-contract` y los puertos `8125`/`1125` para no tocar
el bundle ni el Mailpit compartido.

El workbench escucha en `http://127.0.0.1:8080` por defecto. El bundle y el desarrollo usan una
sola URL; la UI de Mailpit solo se publica con el perfil `inspector`.

## Verificación

```bash
pnpm check
MPW_HTTP_HOST_PORT=18080 MPW_SMTP_HOST_PORT=11025 MPW_INSPECTOR_HOST_PORT=18025 \
  bash scripts/smoke-bundle.sh
PW_BASE_URL=http://127.0.0.1:18080 pnpm test:e2e
```

## Cómo leer este repositorio

| Documento | Para qué |
|---|---|
| [`ROADMAP.md`](ROADMAP.md) | Tesis, alcance, capacidad de Mailpit, slices S0–S9 y gates |
| [`DESIGN.md`](DESIGN.md) | Shell visual, tokens, layout y reglas de accesibilidad |
| [`docs/product.md`](docs/product.md) | Usuarios, flujos y propuesta de valor |
| [`docs/architecture.md`](docs/architecture.md) | Componentes, límites, contratos y persistencia |
| [`docs/domain-model.md`](docs/domain-model.md) | Entidades, invariantes, tags y workspace |
| [`docs/mailpit-contract.md`](docs/mailpit-contract.md) | API v1.34.1, capacidades y límites reales |
| [`docs/decisions/README.md`](docs/decisions/README.md) | ADRs y decisiones abiertas |
| [`docs/plans/`](docs/plans/) | Planes de ejecución por slice |
| [`spikes/README.md`](spikes/README.md) | Spike S0 reproducible y evidencia del stack |

## Principios

1. Mailpit es el motor; el workbench es el plano de control.
2. API-only: nunca se lee ni se escribe SQLite de Mailpit en el camino crítico.
3. Sin fork: si falta una capacidad, se implementa en el workbench o se propone upstream.
4. Definiciones en archivos versionables; runs y evidencia en la base del workbench.
5. Un solo operador y loopback en v1; los tags no son una frontera de seguridad.
6. Evidencia, no afirmaciones: un release aceptado no es un release entregado.

## Estado y siguiente paso

- **Fase actual:** S2 cerrado; S3 planificado y aprobado en decisiones, implementación no
  iniciada.
- **Stack:** TypeScript end-to-end con Node 24, Fastify, `better-sqlite3` y SQLite WAL.
- **S2 entregado:** `packages/mailpit-client` con OpenAPI vendorizado, cliente HTTP/SMTP,
  errores normalizados, timeouts/reintentos, `CapabilityReport`, `/readyz` con capacidades,
  modo `read_only` y contract tests contra `v1.34.1`.
- **Siguiente entrega:** S3.0 — auth local, router y shell; después S3.1 — proyectos, ingesta e
  inbox. Plan: [`docs/plans/S3-projects-tags-inbox.md`](docs/plans/S3-projects-tags-inbox.md).
- **Spike:** [`spikes/README.md`](spikes/README.md) y
  [`spikes/results/2026-12-10/ts.json`](spikes/results/2026-12-10/ts.json).

## Relación con dotfiles

El Mailpit de desarrollo vive en `dotfiles/docker/mailpit`. El workbench se conecta a él por
`127.0.0.1:1025` (SMTP) y `http://127.0.0.1:8025` (API/UI). Las capacidades opcionales
(chaos, webhook, relay, spam) se documentan en [`docs/mailpit-contract.md`](docs/mailpit-contract.md)
y se habilitan en `dotfiles` cuando el slice correspondiente lo requiera.

## Licencia

Pendiente de decisión. Se registrará como ADR antes de publicar el repositorio.
