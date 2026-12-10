# Decisiones de arquitectura (ADR)

Este directorio registra decisiones que cambian la arquitectura, el dominio, la seguridad o la
experiencia. Una decisión no se considera tomada hasta que el ADR está en `accepted`.

## Estados

| Estado | Significado |
|---|---|
| `proposed` | Propuesta documentada; no se implementa como decisión |
| `accepted` | Decisión vigente |
| `superseded` | Reemplazada por otro ADR; se enlaza el reemplazo |
| `rejected` | Se evaluó y se descartó; se conserva la razón |

## Formato

```markdown
# ADR-000X — Título

- **Status:** proposed | accepted | superseded | rejected
- **Date:** YYYY-MM-DD
- **Supersedes:** ADR-000Y (opcional)
- **Superseded by:** ADR-000Z (opcional)

## Contexto
## Decisión
## Alternativas consideradas
## Consecuencias
## Validación
## Referencias
```

## Índice

| ADR | Título | Estado |
|---|---|---|
| [ADR-0001](ADR-0001-stack.md) | Selección de stack | `accepted` |
| [ADR-0002](ADR-0002-persistence.md) | Persistencia del workbench | `accepted` |
| [ADR-0003](ADR-0003-design-reference.md) | Referencia de diseño | `accepted` |
| [ADR-0004](ADR-0004-workspace-format.md) | Formato del workspace | `accepted` |
| [ADR-0006](ADR-0006-distribution-bundle.md) | Distribución: bundle local de dos servicios | `accepted` |
| [ADR-0007](ADR-0007-inbox-index-and-ingest.md) | Índice de inbox, ingesta y búsqueda local | `accepted` |
| [ADR-0008](ADR-0008-local-auth.md) | Auth local single-operator | `accepted` |

## Reglas

- Un ADR aceptado no se edita para cambiar la decisión; se marca `superseded` y se crea otro.
- Las decisiones abiertas viven en `ROADMAP.md` §9.2 con un ID `D-*`.
- Un ADR debe nombrar las alternativas rechazadas y las consecuencias, no solo la opción elegida.
- Si una decisión afecta a Mailpit, se documenta como dependencia externa; no se parchea
  Mailpit desde este repo.
