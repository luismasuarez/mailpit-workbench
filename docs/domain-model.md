# Modelo de dominio — Mailpit Workbench

## 1. Entidades

| Entidad | Responsabilidad | Persistencia |
|---|---|---|
| `MailpitInstance` | Instancia Mailpit conocida: URL, SMTP, auth, versión, capabilities | DB |
| `Project` | Agrupación lógica de trabajo; slug inmutable | Workspace + DB |
| `ProjectIngestRule` | Fallback de asignación por tag/recipient/header | Workspace |
| `MailpitMessage` | Índice de un mensaje de Mailpit | DB |
| `Template` | Identidad de una plantilla | Workspace |
| `TemplateVersion` | Snapshot inmutable de asunto, HTML, texto y variables | Workspace + DB |
| `Fixture` | Mensaje `.eml` o plantilla + datos | Workspace |
| `Scenario` | Secuencia declarativa de pasos | Workspace |
| `Run` | Ejecución de un escenario | DB |
| `RunStep` | Paso de una corrida con input/output/error | DB |
| `RunEvent` | Evento append-only de la timeline | DB |
| `Assertion` | Resultado de una verificación | DB |
| `MessageCheck` | Snapshot de HTML/link/spam | DB |
| `ChaosProfile` | Perfil de fallos SMTP | Workspace |
| `ChaosSnapshot` | Estado before/after de chaos por corrida | DB |
| `Release` | Intento de release y su auditoría | DB |
| `WebhookEvent` | Payload recibido de Mailpit | DB |
| `Job` | Trabajo durable (index, run, check) | DB |
| `AuditLog` | Acciones sensibles append-only | DB |
| `User` / `Session` | Auth local | DB |
| `Settings` | Configuración no secreta | DB |

## 2. IDs

- Formato: prefijo + ULID/UUIDv7.
- Prefijos: `prj_`, `tpl_`, `fx_`, `scn_`, `run_`, `ast_`, `rel_`.
- Los IDs de Mailpit (`mailpit_id`, `message_id`) son strings opacos; no se asume orden ni
  formato.
- `Message-ID` de correo se conserva tal cual para correlación; no se reescribe salvo que el
  escenario lo pida.

## 3. Invariantes

1. Un `Project` tiene `slug` único e inmutable.
2. El tag de proyecto es `wb.project.<slug>`; el tag de corrida es `wb.run.<ulid>`.
3. Un `MailpitMessage` se indexa una sola vez por `mailpit_id`.
4. Un mensaje sin proyecto conocido va a `Unassigned`; no se auto-crea un proyecto.
5. Un `Fixture` y un `Scenario` pertenecen a un proyecto.
6. Una `TemplateVersion` es inmutable; editar crea una versión nueva.
7. Una `Run` toma un lease exclusivo; no hay dos corridas de escritura simultáneas.
8. Un `RunStep` pertenece a una `Run` y tiene ordinal único.
9. Un `Assertion` tiene estado `pass`, `fail`, `skip` o `error`; `skip` no cuenta como `pass`.
10. Un `Release` es `requested`, `accepted` o `failed`; nunca `delivered`.
11. La poda de Mailpit no borra la evidencia de una corrida; el mensaje se marca `pruned_at`.
12. El workspace es la fuente de verdad de las definiciones; la DB lo es de runs y auditoría.

## 4. Convención de tags

| Tag | Formato | Ejemplo |
|---|---|---|
| Proyecto | `wb.project.<slug>` | `wb.project.mi-proyecto` |
| Corrida | `wb.run.<ulid>` | `wb.run.01J8Z9...` |
| Entorno | `wb.env.<slug>` | `wb.env.dev` |
| Preview | `wb.preview` | `wb.preview` |

Reglas:

- `slug`: `[a-z0-9][a-z0-9-]{0,39}`.
- El prefijo `wb.` evita colisiones con tags del usuario.
- Mailpit limita los tags a `a-z A-Z 0-9 - . space _ @`, entre 1 y 100 caracteres.
- No se usa `:` en tags.
- Un mensaje puede tener varios tags; el proyecto se resuelve por prioridad:
  regla de ingesta > `wb.project.*` > `Unassigned`.
- Renombrar un tag desde la UI de Mailpit se detecta en la reconciliación; el workbench avisa y
  ofrece reparar el mapeo.
- Borrar un proyecto es **archivar**; no borra mensajes. Purgar mensajes es una acción separada.

## 5. Workspace

```text
<workspace>/
  projects/
    <slug>/
      project.yaml
      templates/<slug>/{template.yaml,body.html,body.txt,data.sample.json}
      fixtures/<slug>/{fixture.yaml,message.eml}
      scenarios/<slug>/scenario.yaml
      assets/
  .workbench/
    workbench.db
    artifacts/<run_id>/
```

### 5.1 `project.yaml`

```yaml
schema_version: 1
slug: mi-proyecto
name: Mi Proyecto
description: Correo transaccional de la agencia
color: project-3
default_from: no-reply@mi-proyecto.local
tags:
  project: wb.project.mi-proyecto
  environment: wb.env.dev
```

### 5.2 `template.yaml`

```yaml
schema_version: 1
slug: welcome
name: Bienvenida
subject: "Bienvenido a {{product}}"
format: html
variables:
  product:
    type: string
    required: true
  userName:
    type: string
    required: true
files:
  html: body.html
  text: body.txt
sample: data.sample.json
```

### 5.3 `fixture.yaml`

```yaml
schema_version: 1
slug: invoice-paid
name: Factura pagada
kind: eml
file: message.eml
tags:
  - fixture
```

o:

```yaml
schema_version: 1
slug: welcome-real
name: Bienvenida con datos reales
kind: template
template: welcome
template_version: 3
data: data.json
```

### 5.4 `scenario.yaml`

```yaml
schema_version: 1
slug: checkout
name: Checkout completo
project: mi-proyecto
steps:
  - id: pay
    action: send
    fixture: invoice-paid
  - id: voucher
    action: wait
    tag: wb.project.mi-proyecto
    timeout_seconds: 15
  - id: check
    action: assert
    target: voucher
    assertions:
      - subject_contains: "Voucher"
      - link_status: 200
```

## 6. Máquinas de estado

### 6.1 Run

```text
queued → running → passed
                 ├→ failed
                 ├→ error
                 └→ canceled
```

- `queued`: creada, esperando lease.
- `running`: lease tomado, pasos en ejecución.
- `passed`: todos los pasos y assertions en verde.
- `failed`: una assertion falló.
- `error`: fallo de infraestructura o timeout.
- `canceled`: cancelación explícita.

### 6.2 Release

```text
requested → accepted
          └→ failed
```

`accepted` significa que Mailpit aceptó el relay, no que el destinatario lo recibió.

### 6.3 Job

```text
pending → running → done
                 ├→ failed (retry)
                 └→ dead (max attempts)
```

## 7. Retención

| Dato | Retención borrador |
|---|---|
| Runs y assertions | 90 días |
| `webhook_events` | 7 días |
| `audit_log` | 180 días |
| Artefactos | Opcional / configurable |
| Workspace | Indefinido |
| Mensajes en Mailpit | Según `MP_MAX_MESSAGES` / `MP_MAX_AGE` |

La retención se configura en `settings` y se documenta en el runbook de operación.

## 8. Errores de dominio

| Código | Cuándo |
|---|---|
| `MAILPIT_UNREACHABLE` | No se puede conectar a Mailpit |
| `MAILPIT_VERSION_UNSUPPORTED` | Versión/hash no coincide o escritura en `read_only` |
| `MAILPIT_CHAOS_DISABLED` | Se intenta chaos sin `MP_ENABLE_CHAOS` |
| `MAILPIT_RELAY_DISABLED` | Se intenta release sin relay |
| `MAILPIT_SPAM_DISABLED` | Se intenta spam check sin servicio |
| `MAILPIT_UNAUTHORIZED` | Mailpit rechaza credenciales HTTP o SMTP |
| `MAILPIT_REQUEST_INVALID` | Mailpit rechaza una petición mal formada |
| `MAILPIT_RATE_LIMITED` | Mailpit responde 429 |
| `MAILPIT_UPSTREAM_ERROR` | Mailpit responde 5xx o una respuesta inválida |
| `MAILPIT_SMTP_REJECTED` | Mailpit rechaza un mensaje SMTP con 4xx/5xx |
| `RUN_LEASE_BUSY` | Otra corrida tiene el lease |
| `FIXTURE_INVALID` | Fixture fuera del workspace o MIME inválido |
| `TEMPLATE_RENDER_FAILED` | Variable faltante o render roto |
| `MESSAGE_NOT_FOUND` | El mensaje esperado no llegó |
| `MESSAGE_PRUNED` | El mensaje fue podado por Mailpit |
| `ASSERTION_FAILED` | Una assertion no se cumple |
| `LIMIT_EXCEEDED` | Límite de tamaño, tags o páginas |
| `DESTRUCTIVE_CONFIRMATION_REQUIRED` | Purga o reset sin confirmación |
| `NOT_FOUND` | Ruta o recurso inexistente |
| `INTERNAL_ERROR` | Error no controlado del servidor |

## 9. Decisiones abiertas

- `D-005`, `D-006` y `D-009` se aceptaron en S1: workspace file-first, tags `wb.*` y retención
  configurable.
- `D-011` se aceptó en S2: target `v1.34.1` + hash; `read_only` si la versión o el hash no
  coinciden; major desconocido en `read_only` con `/readyz` 503.
- `D-012`: idempotencia de envíos.
- `D-013`: formato del DSL de assertions.
