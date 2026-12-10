# Mailpit Workbench

Plano de control local para convertir un Mailpit existente en un banco de pruebas
reproducible por proyecto: plantillas versionadas, fixtures, escenarios, assertions, caos y
evidencia de cada corrida.

> **Estado:** S0 cerrado. Stack aceptado: TypeScript end-to-end + SQLite (ADR-0001/0002).
> El código de producto empieza en S1; `spikes/` es un walking skeleton descartable.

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

## Distribución

La unidad de distribución es un único `compose.yml` con Mailpit y el workbench (ADR-0006):

```bash
docker compose up
```

- Un comando, una URL (`http://127.0.0.1:8080`) y SMTP en `127.0.0.1:1025`.
- Solo loopback; sin cuentas, sin TLS y sin telemetría.
- Mailpit no se publica: preview y adjuntos pasan por el workbench. La UI de Mailpit queda
  detrás del perfil `inspector`.
- También se puede adjuntar a un Mailpit externo, como el de `dotfiles`.

Disponible a partir de S1. El spike de S0 ya mide el bundle en
[`spikes/README.md`](spikes/README.md).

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

- **Fase actual:** S0 cerrado; S1 listo para empezar.
- **Stack:** TypeScript end-to-end con Node 24, Fastify, `better-sqlite3` y SQLite WAL.
- **Siguiente entrega:** S1 — foundation, bundle compose de dos servicios, shell vacío, health,
  migraciones y banner de arranque.
- **Spike:** [`spikes/README.md`](spikes/README.md) y
  [`spikes/results/2026-12-10/ts.json`](spikes/results/2026-12-10/ts.json).

## Relación con dotfiles

El Mailpit de desarrollo vive en `dotfiles/docker/mailpit`. El workbench se conecta a él por
`127.0.0.1:1025` (SMTP) y `http://127.0.0.1:8025` (API/UI). Las capacidades opcionales
(chaos, webhook, relay, spam) se documentan en [`docs/mailpit-contract.md`](docs/mailpit-contract.md)
y se habilitan en `dotfiles` cuando el slice correspondiente lo requiera.

## Licencia

Pendiente de decisión. Se registrará como ADR antes de publicar el repositorio.
