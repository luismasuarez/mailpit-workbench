# ADR-0002 — Persistencia del workbench

- **Status:** accepted
- **Date:** 2026-12-10
- **Supersedes:** —
- **Superseded by:** —

## Contexto

El workbench tiene dos tipos de datos:

1. **Definiciones** —proyectos, plantillas, fixtures y escenarios— que deben ser diffables,
   revisables en PR y portables. Su fuente de verdad es el workspace file-first de
   [ADR-0004](ADR-0004-workspace-format.md).
2. **Estado de ejecución** —runs, pasos, assertions, checks, jobs, webhooks y auditoría— que
   necesita consultas, índices, transacciones, leases y retención.

El producto es local, single-operator y loopback por defecto. La base no puede imponer un
servicio externo a quien solo quiere probar correos, y no puede leer ni escribir la SQLite
de Mailpit.

## Decisión

**SQLite embebido** en `<workspace>/.workbench/workbench.db`, con `better-sqlite3`, WAL,
migraciones forward-only y backup por `VACUUM INTO`.

| Aspecto | Decisión |
|---|---|
| Motor | SQLite embebido; el archivo vive en el workspace |
| Driver | `better-sqlite3` 13.2.0 sobre Node 24 |
| Journal | `PRAGMA journal_mode = WAL` |
| Concurrencia | Un proceso, un writer, lectores con `busy_timeout = 5000` |
| Transacciones | `BEGIN IMMEDIATE` para writes (`.immediate()`) |
| Migraciones | Forward-only, versionadas; backup antes de migrar |
| Backup | `VACUUM INTO` con la aplicación en marcha; restore probado |
| Jobs | Tabla `jobs` con lease; sin Redis ni broker |
| Idempotencia | `mailpit_id` único; búsqueda por `Message-ID` antes de reenviar |
| Secretos | Nunca en claro; cifrado server-side con `WORKBENCH_SECRET` |

La SQLite de Mailpit no se toca. El esquema interno de Mailpit no es contrato.

## Modelo de concurrencia

- Un solo proceso y **un solo writer**. Los handlers de Fastify leen con la misma conexión
  o con una conexión de lectura; no se abre un pool de escritura.
- Cada write usa una transacción `IMMEDIATE`; `busy_timeout` evita fallos transitorios.
- `jobs` guarda `status`, `run_after`, `attempts`, `lease_owner` y `lease_expires_at`.
- El claim es atómico:

  ```sql
  UPDATE jobs
     SET status = 'running', lease_owner = ?, lease_expires_at = ?
   WHERE id = (
     SELECT id FROM jobs
      WHERE status IN ('pending', 'running')
        AND lease_expires_at IS NOT NULL
        AND lease_expires_at <= ?
      ORDER BY run_after
      LIMIT 1
   )
   RETURNING id;
  ```

- Al arrancar se reclaman leases vencidos. Un crash no deja jobs huérfanos.
- Antes de reenviar un fixture, se busca su `Message-ID` en Mailpit. Si el mensaje ya
  existe, se marca el paso como hecho y no se duplica el envío.
- La retención se configura en `settings`; los runs y assertions no dependen de que Mailpit
  conserve el mensaje.

## Opciones

| Opción | Ventajas | Costes | Veredicto |
|---|---|---|---|
| SQLite embebido | Cero servicio, backup por archivo, local-first, rápido para single-operator | Un writer; no multi-host | **Aceptada** |
| PostgreSQL | Concurrencia y SQL completo | Servicio externo, instalación y backup pesados | Rechazada para v1; nueva ADR si el producto se vuelve multi-host |
| libSQL/Turso | Compatible con SQLite y réplica | Dependencia extra sin beneficio local | Rechazada |
| Solo archivos | Cero base, fácil de inspeccionar | Sin transacciones, índices ni retención | Rechazada para runs |

## Consecuencias

- El workbench se instala como un proceso local con un archivo de base.
- El backup es copiar el workspace y usar `VACUUM INTO` para la base; el restore se prueba
  en una máquina limpia.
- No hay multi-host ni escritura paralela; es coherente con single-operator.
- Los jobs se serializan; la cola es durable, no un broker.
- El archivo `workbench.db` no se versiona; el workspace sí.
- Un cambio a PostgreSQL exigiría una migración explícita y una ADR nueva.

## Validación

El spike de S0 ejecutó el probe `persist` con `better-sqlite3`:

| Prueba | Resultado |
|---|---|
| Migración y 10k mensajes | 30.67 ms |
| Página de 50 | 0.39 ms |
| Offset 9000 | 0.51 ms |
| Backup y restore | 10 000 filas restauradas; DB 1.1 MB, backup 856 KB |
| Lease vencido | reclamado correctamente |
| Crash entre SMTP 250 y commit | 3/3 exactly-once; `resent=false`; `count=1` |

El crash test abre la base desde un proceso hijo, envía el `.eml`, muere con `SIGKILL` y
reanuda desde otro proceso: reclama el lease, busca el `Message-ID` en Mailpit y no
reenvía. La evidencia está en `spikes/results/2026-12-10/ts.json`.

`node:sqlite` no se usó: `better-sqlite3` instaló y funcionó en Node 24.15. Si en el futuro
el build nativo falla, `node:sqlite` es el fallback documentado, con la salvedad de que es
release candidate.

## Referencias

- `ROADMAP.md` S0, S1, S9.
- `docs/architecture.md` §6.
- `docs/decisions/ADR-0004-workspace-format.md`.
- `spikes/README.md`.
- `spikes/results/2026-12-10/ts.json`.
