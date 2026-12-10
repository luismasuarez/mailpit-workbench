# Mailpit Workbench — Roadmap

> **Status:** S2 done · **Last updated:** 2026-12-10 · **Mailpit target:** v1.34.1
>
> Este documento es normativo. Un slice no se implementa hasta que esté en `ready` y el
> usuario lo apruebe. El stack se eligió en S0 (ADR-0001).

## 0. Thesis and value proposition

**Mailpit Workbench es el plano de control local que convierte un único Mailpit etiquetado en
un banco de pruebas reproducible por proyecto: plantillas versionadas, fixtures, escenarios,
assertions, caos y evidencia de cada corrida, sin forkear Mailpit ni cambiar el camino de envío
de las aplicaciones.**

Propuesta de valor:

- **Organizar sin duplicar el servidor.** Un Mailpit compartido sigue siendo el destino SMTP de
  todos los proyectos; el workbench los separa con tags y reglas de ingesta.
- **Reproducir en vez de mirar a mano.** Un fixture se envía, se espera, se verifica y se reporta
  con el mismo resultado en cada corrida.
- **Verificar con evidencia.** HTML check, link check, spam check y assertions quedan persistidos
  con el mensaje y la versión de plantilla que los produjo.
- **Romper a propósito.** Los perfiles de caos se aplican dentro de una corrida con lease,
  snapshot y restauración.
- **Liberar con guardrails.** El release se habilita solo si el relay está configurado, el
  destinatario está permitido y las verificaciones previas pasan.
- **No forkear.** Si una capacidad falta, se implementa en el workbench o se propone upstream.

## 1. Scope and non-goals

### Dentro

- Un Mailpit existente, local y compartido, con proyectos separados por tags.
- Bandeja por proyecto, búsqueda, detalle, preview y checks.
- Template Lab con versiones, variables, preview, envío de prueba y diff.
- Fixtures `.eml` y fixtures basados en plantilla.
- Escenarios con pasos, esperas, correlación y reporte.
- Assertions declarativas y evidencia persistida.
- Chaos SMTP con snapshot/restore y auditoría.
- Release controlado y comparación de corridas.
- Un solo operador, loopback por defecto.

### Fuera

- Fork, parche o reemplazo de Mailpit.
- Multi-buzón real o multi-tenant.
- Campañas, marketing, contactos y automatizaciones.
- Cliente de correo genérico o gestión de bandejas personales.
- Screenshots de email: Mailpit v1.34.1 no expone API para eso.
- Backup permanente de todo el correo.
- Multi-usuario y RBAC en v1.
- Deliverability, inbox placement o reputación de dominio.

## 2. Product principles

1. **Mailpit es el motor; el workbench es el plano de control.** Mailpit captura, renderiza y
   ejecuta checks; el workbench organiza, orquesta y persiste evidencia.
2. **API-only.** Nada de leer o escribir SQLite de Mailpit en el camino crítico. La base interna
   de Mailpit no es un contrato.
3. **Sin fork.** Se usan HTTP API, SMTP, webhook opcional y, si se configura, CLI local.
4. **Archivos para definiciones, base para corridas.** Plantillas, fixtures, escenarios y
   proyectos viven en un workspace versionable; la base guarda índice, runs, assertions y
   auditoría.
5. **Módulos con barrera.** Un módulo no importa internals de otro; solo su API pública. La
   orquestación vive en `runs` o en la raíz de composición.
6. **Contratos primero.** Cliente de Mailpit generado desde su OpenAPI pinneado; contratos
   propios en un paquete único; validación en bordes.
7. **Jobs durables e idempotencia.** Las corridas sobreviven a reinicios; un reintento no debe
   duplicar envíos.
8. **Local-first y un solo operador.** Loopback, auth local, sin telemetría. Multi-usuario no se
   simula con tags.
9. **Evidencia, no afirmaciones.** El estado máximo de un release es `accepted`, nunca
   `delivered` si no se verificó.
10. **Tecnología aburrida y YAGNI.** Primero un monolito modular; separar worker solo cuando
    haya una razón medida.

## 3. Capability map: Mailpit vs workbench

La tabla completa, con endpoints y límites, vive en
[`docs/mailpit-contract.md`](docs/mailpit-contract.md). Resumen:

| Capacidad | Mailpit v1.34.1 | Workbench |
|---|---|---|
| Captura SMTP | Puerto 1025; auth opcional; un buzón | Adjuntarse; no gestionar el servidor |
| Listar y buscar | `GET /api/v1/messages`, `/api/v1/search` | Bandeja por proyecto, filtros guardados |
| Detalle y render | `/api/v1/message/{id}`, `/view/{id}.html?embed=1` | Inspector, preview sandbox, headers, adjuntos |
| Enviar | `POST /api/v1/send` con HTML/texto/headers/tags/adjuntos | Template Lab y fixtures de plantilla |
| Tags | `GET/PUT /api/v1/tags`, `X-Tags`, plus addressing | `wb.project.*`, `wb.run.*`, reconciliación |
| Checks | HTML, link, SpamAssassin, Rspamd | Snapshots y assertions |
| Chaos | `GET/PUT /api/v1/chaos`, `MP_ENABLE_CHAOS` | Perfiles con lease, snapshot y restore |
| Release | `POST /api/v1/message/{id}/release`, relay config | Release con allowlist y auditoría |
| Webhook | `MP_WEBHOOK_URL`, sin reintentos | Ingesta opcional; polling por defecto |
| Proyectos | No existe | Entidad propia mapeada a tags |
| Plantillas | No existe | Template Lab versionado |
| Fixtures/escenarios | No existe | Workspace file-first + runner |
| Assertions | No existe | DSL + evidencia |
| Multi-buzón | No; un buzón por instancia | No se finge; tags no son seguridad |

Capacidad observada de la instancia local el 2026-12-09:

```json
{
  "MessageRelay": { "Enabled": false },
  "SpamAssassin": false,
  "Rspamd": false,
  "ChaosEnabled": false,
  "DuplicatesIgnored": false
}
```

El workbench debe mostrar esos estados como **no disponibles**, con la acción concreta para
habilitarlos, sin fallar el arranque.

## 4. Architecture at a glance

```text
┌──────────────┐        ┌──────────────────────────────────────────┐
│  Navegador   │───────▶│  Workbench Web/API (BFF + orquestador)   │
└──────────────┘        │  auth · proyectos · bandeja · plantillas │
                        │  fixtures · escenarios · runs · checks   │
                        │  chaos · release · auditoría             │
                        └───────┬───────────────────────┬──────────┘
                                │                       │
                     ┌──────────▼─────────┐   ┌─────────▼──────────┐
                     │ Workbench DB        │   │ Job runner durable  │
                     │ índice + runs       │   │ runs, sync, checks  │
                     └──────────┬─────────┘   └─────────┬──────────┘
                                │                       │
                     ┌──────────▼───────────────────────▼──────────┐
                     │ Mailpit adapter                              │
                     │ HTTP API · SMTP · CLI opcional · capabilities│
                     └──────────────────┬───────────────────────────┘
                                        │
                     ┌──────────────────▼───────────────────────────┐
                     │ Mailpit v1.34.1                              │
                     │ SMTP 1025 · API/UI 8025 · SQLite /data       │
                     └──────────────────────────────────────────────┘
```

Detalle de módulos, contratos y flujos en [`docs/architecture.md`](docs/architecture.md).

## 5. Domain model and invariants

Entidades principales: `MailpitInstance`, `Project`, `ProjectIngestRule`, `MailpitMessage`,
`Template`, `TemplateVersion`, `Fixture`, `Scenario`, `Run`, `RunStep`, `RunEvent`, `Assertion`,
`MessageCheck`, `ChaosProfile`, `ChaosSnapshot`, `Release`, `WebhookEvent`, `Job`, `AuditLog`,
`User/Session`, `Settings`.

Invariantes mínimos:

- Un proyecto tiene `slug` inmutable y tag `wb.project.<slug>`.
- Una corrida tiene tag `wb.run.<ulid>` y un lease exclusivo.
- Un mensaje se indexa una sola vez por `mailpit_id`; si se poda, se marca `pruned_at`.
- Un fixture pertenece a un proyecto; un escenario referencia fixtures y plantillas del mismo
  proyecto.
- Una versión de plantilla es inmutable; editar crea una versión nueva.
- Una assertion puede ser `pass`, `fail`, `skip` o `error`; `skip` no cuenta como `pass`.
- Un release puede ser `requested`, `accepted` o `failed`; nunca `delivered`.
- El workspace es la fuente de verdad de las definiciones; la base es la fuente de verdad de
  runs, assertions y auditoría.

Detalle completo en [`docs/domain-model.md`](docs/domain-model.md).

## 6. Contracts

### 6.1 Mailpit API and version policy

- Target: **Mailpit v1.34.1**, OpenAPI 3.1.0, `info.version = v1`.
- El OpenAPI se vendoriza en `packages/mailpit-client/openapi/mailpit-v1.34.1.json` con hash.
- El cliente se genera; no se edita a mano.
- En arranque se compara el hash del OpenAPI vivo con el vendorizado y se emite un warning si
  cambió.
- Solo `v1.34.1` + hash exacto es `full`. Una `v1.x` desconocida, un drift del hash o un
  OpenAPI no verificable dejan el adaptador en `read_only`; se bloquea todo método no-GET y el
  envío SMTP con `MAILPIT_VERSION_UNSUPPORTED`.
- Un major distinto deja `/readyz` en 503 y el adaptador en `read_only`; nunca asume
  compatibilidad.

### 6.2 Tag convention

| Tag | Formato | Ejemplo |
|---|---|---|
| Proyecto | `wb.project.<slug>` | `wb.project.mi-proyecto` |
| Corrida | `wb.run.<ulid>` | `wb.run.01J8Z9...` |
| Entorno | `wb.env.<slug>` | `wb.env.dev` |

Reglas:

- `slug`: `[a-z0-9][a-z0-9-]{0,39}`; inmutable.
- El prefijo `wb.` evita colisiones con tags del usuario.
- Un mensaje desconocido va a `Unassigned`; no se auto-crean proyectos.
- Renombrar/borrar un tag desde la UI de Mailpit se detecta en la reconciliación.
- La ingesta prefiere `X-Tags`; luego plus addressing; luego reglas del workbench.

### 6.3 Workspace file schemas

```text
workspace/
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

`project.yaml`, `template.yaml`, `fixture.yaml` y `scenario.yaml` son la fuente de verdad de las
definiciones. Son diffables, revisables en PR y versionables en el repo de la app o en un repo
de pruebas.

### 6.4 Workbench HTTP API and error envelope

- API propia versionada en `/api/v1`.
- Envelope de error estable:
  `{ "error": { "code", "message", "requestId", "details?" } }`.
- Códigos concretos: `MAILPIT_UNREACHABLE`, `MAILPIT_VERSION_UNSUPPORTED`,
  `MAILPIT_CHAOS_DISABLED`, `MAILPIT_RELAY_DISABLED`, `MAILPIT_SPAM_DISABLED`,
  `RUN_LEASE_BUSY`, `FIXTURE_INVALID`, `TEMPLATE_RENDER_FAILED`, `MESSAGE_NOT_FOUND`,
  `MESSAGE_PRUNED`, `ASSERTION_FAILED`, `LIMIT_EXCEEDED`,
  `DESTRUCTIVE_CONFIRMATION_REQUIRED`.
- IDs con prefijos `prj_`, `tpl_`, `fx_`, `scn_`, `run_`, `ast_`, `rel_` + ULID/UUIDv7.
- Los IDs de Mailpit se guardan como strings opacos; nunca se asume que sean ordenables.

## 7. Slices

### S0 — Stack selection (ADR)

- **Status:** done
- **Goal:** elegir lenguaje, runtime, framework web, persistencia, jobs, motor de plantillas,
  testing y empaquetado con evidencia, no por preferencia.
- **Why now:** todo slice posterior depende del runtime, la persistencia y el tooling.
- **Depends on:** —
- **Deliverables:**
  - `docs/decisions/ADR-0001-stack.md` aceptado.
  - `docs/decisions/ADR-0002-persistence.md` aceptado.
  - `spikes/README.md` con comandos y resultados reproducibles.
  - Walking skeleton descartable.
- **Out of scope:** código de producto, UI definitiva, endpoints de negocio.
- **Acceptance criteria:**
  - [x] Al menos 3 candidatos comparados con criterios ponderados.
  - [x] El spike prueba: listar mensajes, enviar SMTP crudo, recibir polling (webhook
        diferido a S3), aplicar chaos, renderizar una plantilla, persistir en la base y
        servir una página.
  - [x] La decisión, consecuencias y opciones rechazadas quedan en el ADR.
  - [x] El comando de arranque local y el de tests quedan documentados.
- **Verification:** `bash spikes/run.sh` reproducible; `pnpm typecheck` y `pnpm test` verdes;
  `npx markdownlint-cli2 "**/*.md"`; ADR revisado. CI skeleton se cablea en S1 porque S0
  todavía no tiene remoto.
- **Risks:** parálisis por análisis. Timebox: un día; mitigado con la regla de gates.
- **Open decisions:** — (D-001 y D-002 resueltas).
- **Demo:** recorrido de cinco minutos del spike.

### S1 — Foundation

- **Status:** done
- **Goal:** repo, docs normativas, CI, límites, app vacía que arranca y shell base.
- **Why now:** fija las reglas antes de que existan features que las rompan.
- **Depends on:** S0.
- **Plan:** [docs/plans/S1-foundation.md](docs/plans/S1-foundation.md).
- **Deliverables:**
  - `DESIGN.md` con tokens y shell.
  - `AGENTS.md` con reglas del proyecto.
  - `docs/architecture.md`, `docs/domain-model.md`, `docs/mailpit-contract.md`.
  - Lint de límites de módulos.
  - `compose.yml` de distribución: workbench + Mailpit v1.34.1, solo loopback.
  - Modo desarrollo en host (`pnpm dev`) contra el Mailpit del compose.
  - Perfil `inspector` que publica la UI de Mailpit solo bajo demanda.
  - Health, migraciones, envelope de errores, logging.
  - App vacía con el shell de navegación y banner de arranque (URL HTTP y SMTP).
- **Out of scope:** proyectos, inbox, plantillas y cualquier endpoint de negocio.
- **Acceptance criteria:**
  - [x] `docker compose up` levanta app + Mailpit con un solo comando.
  - [x] Solo se publican los puertos HTTP/SMTP configurados en loopback; `8025` no.
  - [x] `--profile inspector` publica `8025` solo cuando se pide.
  - [x] Mailpit arranca con `MP_ENABLE_CHAOS=1`; el workbench no falla si está deshabilitado.
  - [x] El banner imprime la URL y la dirección SMTP sin pasos manuales.
  - [x] `/healthz` responde 200 y `/readyz` reporta Mailpit.
  - [x] Una violación de límites falla CI.
  - [x] No hay endpoints de negocio.
  - [x] El shell respeta `DESIGN.md` y `prefers-reduced-motion`.
- **Verification:** `pnpm lint`, `pnpm lint:boundaries`, `pnpm typecheck`, `pnpm test`,
  `pnpm build`, `bash scripts/smoke-bundle.sh`, `pnpm test:e2e` y `docker compose config --quiet`.
- **Risks:** documentos que no se aplican; se mitiga con lint y revisión de PR.
- **Open decisions:** — (D-005, D-006, D-008 y D-009 aceptadas).
- **Demo:** shell vacío con health y Mailpit conectado.

### S2 — Mailpit adapter and capability probe

- **Status:** done
- **Goal:** una sola puerta al API/SMTP de Mailpit, con errores y capacidades normalizadas.
- **Why now:** todo depende de una integración estable y comprobable.
- **Depends on:** S1.
- **Plan:** [docs/plans/S2-mailpit-adapter.md](docs/plans/S2-mailpit-adapter.md).
- **Deliverables:**
  - `MailpitClient` con info, webui, list, search, message, headers, raw, view, attachments,
    read, delete, tags, checks, release y chaos.
  - `MailpitSmtpClient.sendRaw` para MIME crudo.
  - Mapeo de errores, timeouts y reintentos solo en GET idempotentes.
  - `CapabilityReport` con versión, modo `full`/`read_only`, hash del OpenAPI, relay, spam y
    chaos.
  - OpenAPI vendorizado y hash; `pnpm openapi:check` sin drift.
  - Política D-011: bloqueo de todo no-GET y SMTP en `read_only`.
  - `pnpm test:contract` contra una instancia dedicada con preflight de versión/hash/chaos.
- **Out of scope:** proyectos, plantillas, UI de bandeja.
- **Acceptance criteria:**
  - [x] Tests de contrato contra Mailpit v1.34.1 real.
  - [x] El probe reporta relay/spam/chaos correctamente.
  - [x] No se accede a SQLite.
  - [x] No se loguean cuerpos de correo ni credenciales.
  - [x] Una versión major desconocida bloquea acciones destructivas.
- **Verification:** `pnpm test:contract`; `curl /readyz`; matriz de capacidades contra
  `/api/v1/webui`.
- **Risks:** cambios dentro de `v1`; se mitiga con OpenAPI + hash + contract tests.
- **Open decisions:** — (D-011 aceptada).
- **Demo:** probe que muestra `v1.34.1`, relay off, spam off y el modo `full`; el bundle muestra
  chaos on.

### S3 — Projects, tags and inbox index (S3.0 + S3.1)

- **Status:** ready; implementación no iniciada. S3.0 primero; S3.1 espera su gate.
- **Goal:** multi-proyecto real sobre un solo Mailpit, sin aislamiento falso.
- **Why now:** es el esqueleto organizativo; sin proyecto, una plantilla no tiene dueño.
- **Depends on:** S2.
- **Plan:** [docs/plans/S3-projects-tags-inbox.md](docs/plans/S3-projects-tags-inbox.md).

**Split:**

- **S3.0 — Auth, router and shell (≈2 d).** Auth local, sesión, CSRF, rate limit, bootstrap,
  router de producto, shell con project switcher y rutas profundas.
- **S3.1 — Projects, ingest and inbox (≈6,5 d).** CRUD y `project.yaml`, índice local,
  polling + webhook + reconciliación, API, bandeja, detalle y pruebas.

**Deliverables:**

- S3.0:
  - Auth local single-operator con Argon2id, cookie HttpOnly, CSRF y rate limit.
  - Bootstrap por `WORKBENCH_ADMIN_PASSWORD_HASH` o token de un solo uso.
  - React Router v7 con `/projects/:slug/inbox/:messageId` y filtros en query params.
  - Shell con project switcher, Unassigned y estados offline/read-only.
- S3.1:
  - CRUD de proyecto y `project.yaml`; reglas de ingesta en el workspace.
  - Contrato `wb.project.*`; tag explícito gana; reglas son fallback.
  - Índice local idempotente por `mailpit_id`; `Unassigned` virtual.
  - Polling, reconciliación, poda en dos fases y webhook opcional con Basic auth.
  - Webhook habilitado en el bundle con polling de reconciliación.
  - Bandeja con búsqueda local, filtros, read/unread, deep links y polling de UI.
  - `Unassigned`, archivado y purga separada con `PURGE <slug>`.
  - Detalle de mensaje, headers, adjuntos y preview en iframe sandbox.
- **Out of scope:** plantillas, fixtures, escenarios, assertions, checks ejecutados y release.
- **Acceptance criteria:**
  - [ ] S3.0: login, logout y bootstrap funcionan; API sin sesión devuelve `AUTH_REQUIRED`.
  - [ ] S3.0: CSRF bloquea mutaciones sin token; login se limita a 5 intentos/minuto.
  - [ ] Un mensaje con `X-Tags` aparece en <2 s con webhook o <15 s con polling.
  - [ ] Una ráfaga de 50 mensajes termina con 50 indexados aunque el webhook descarte avisos.
  - [ ] Crear un proyecto desde la UI genera `project.yaml` sin editarlo a mano.
  - [ ] No hay duplicados; el índice es idempotente por `mailpit_id`.
  - [ ] Un tag ausente va a `Unassigned`; un tag desconocido se puede reparar.
  - [ ] Un mensaje podado se marca `pruned_at` y no rompe la vista.
  - [ ] Archivar un proyecto no borra mensajes; purgar exige confirmación tipada.
  - [ ] Renombrar un tag se detecta y se ofrece reparar.
  - [ ] Búsqueda local, filtros y paginación son estables; preview marca leído con Undo.
  - [ ] Headers, adjuntos y preview sandbox funcionan a 320 px y con teclado.
- **Verification:** `pnpm check`; `pnpm test:contract:local`; `pnpm test:integration:local`;
  smoke del bundle; Playwright; test de reconciliación tras reiniciar el workbench.
- **Risks:** webhook sin reintentos, colisión de tags, poda global, drift del índice local,
  bootstrap de auth y dependencia nativa de Argon2id.
- **Open decisions:** — (D-003, D-004 y D-006 cerradas; decisiones de implementación en el plan,
  ADR-0007 y ADR-0008).
- **Demo:** crear proyecto, enviar con `X-Tags`, ver el mensaje, abrir el preview, reparar un tag,
  archivar y purgar con confirmación tipada.

### S4 — Template Lab v1

- **Status:** planned
- **Goal:** escribir, versionar, previsualizar y probar plantillas.
- **Why now:** ya existen proyecto, envío, preview y checks; es la primera feature de autoría.
- **Depends on:** S3.1.
- **Deliverables:**
  - Plantilla y versiones inmutables.
  - Variables tipadas y datos de ejemplo.
  - Render determinista.
  - Preview por Mailpit y envío de prueba.
  - HTML check, link check y spam check cuando estén disponibles.
  - Diff entre versiones y assets del workspace.
- **Out of scope:** campañas, listas de contactos, editor visual avanzado.
- **Acceptance criteria:**
  - [ ] Render determinista: mismo input, mismo hash.
  - [ ] Editar no cambia una versión publicada.
  - [ ] El preview es el render real de Mailpit.
  - [ ] `<script>` no se ejecuta; imágenes remotas bloqueadas por defecto.
  - [ ] Variable faltante falla con mensaje claro.
  - [ ] Un mensaje de 5 MiB se maneja sin romper la UI.
  - [ ] Crear una plantilla y ver el primer preview no requiere editar YAML.
- **Verification:** golden snapshots de HTML/texto; test de iframe sandbox; comparación de checks
  contra la API de Mailpit.
- **Risks:** motor de plantillas y CSS inline; se decide con ADR-0005 en S4.
- **Open decisions:** D-007.
- **Demo:** crear plantilla, enviar preview, ver checks y diff.

### S5 — Fixtures and scenario runner

- **Status:** planned
- **Goal:** envíos reproducibles y corridas con estado durable.
- **Why now:** reutiliza el render/envío del Template Lab e introduce la máquina de estados.
- **Depends on:** S4.
- **Deliverables:**
  - Fixtures `.eml` y fixtures basados en plantilla.
  - `fixture.yaml`, `scenario.yaml` y validación de workspace.
  - Runner con lease, tag de corrida, espera y correlación.
  - Reporte con estados y evidencia.
  - Cancelar, reintentar y reanudar tras crash.
- **Out of scope:** assertions complejas, chaos y release.
- **Acceptance criteria:**
  - [ ] 3 fixtures producen exactamente 3 mensajes.
  - [ ] El mapeo fixture→mensaje es correcto.
  - [ ] Reintentar no duplica si el `Message-ID` determinista ya existe.
  - [ ] Un crash a mitad de corrida se reanuda sin reenviar todo.
  - [ ] Path traversal y symlinks externos se rechazan.
  - [ ] Timeout produce `MESSAGE_NOT_FOUND`, no un falso pass.
- **Verification:** test de integración con SMTP real; matar el worker y reanudar; comprobar
  `run_steps` y `run_events`.
- **Risks:** race SMTP→índice; se mitiga con polling, tag de corrida y `Message-ID` determinista.
- **Open decisions:** D-012.
- **Demo:** ejecutar un escenario de tres pasos y ver el reporte.

### S6 — Assertions and checks

- **Status:** planned
- **Goal:** convertir corridas en pass/fail con evidencia.
- **Why now:** sin runs no hay nada que afirmar; sin assertions no hay valor de prueba.
- **Depends on:** S5.
- **Deliverables:**
  - DSL de assertions y evaluadores.
  - Severidad y `stopOnFailure`.
  - Snapshots de HTML/link/spam por mensaje y corrida.
  - Matriz de resultados y reporte JSON/HTML.
  - Export de evidencia.
- **Out of scope:** chaos, release y comparación entre corridas.
- **Acceptance criteria:**
  - [ ] `pass`, `fail`, `skip` y `error` son distintos.
  - [ ] No hay `pass` si el mensaje no existe.
  - [ ] `skip` no cuenta como `pass`.
  - [ ] Un `error` de infraestructura no se disfraza de `fail`.
  - [ ] 413/429/timeout se manejan con estado y razón.
  - [ ] El reporte permite reproducir el fallo.
- **Verification:** golden fixtures; tests de cada operador; export y re-import del reporte.
- **Risks:** assertions frágiles; se mitiga con operadores claros y evidencia.
- **Open decisions:** D-013.
- **Demo:** corrida con una assertion que pasa y otra que falla, con evidencia.

### S7 — Chaos

- **Status:** planned
- **Goal:** probar resiliencia SMTP con restauración garantizada.
- **Why now:** solo tiene sentido cuando hay assertions que detecten el comportamiento.
- **Depends on:** S6.
- **Deliverables:**
  - Perfiles de chaos por trigger, código y probabilidad.
  - Gate de `ChaosEnabled`.
  - Lease exclusivo, banner y snapshot/restore.
  - Paso de escenario y assertion de error SMTP.
  - Auditoría before/after y recuperación tras crash.
- **Out of scope:** chaos de red, latencia o almacenamiento; Mailpit solo cubre SMTP.
- **Acceptance criteria:**
  - [ ] Deshabilitado: la acción se bloquea sin efectos.
  - [ ] `451` al 100 % se observa en la app bajo prueba.
  - [ ] El estado before/after es igual.
  - [ ] Una corrida concurrente se bloquea con `RUN_LEASE_BUSY`.
  - [ ] Tras un crash, el arranque restaura el snapshot.
- **Verification:** test de integración contra Mailpit con `MP_ENABLE_CHAOS=1`; comparar
  `GET /api/v1/chaos` antes y después.
- **Risks:** efecto global sobre otras apps; se mitiga con single-operator, lease y banner.
- **Open decisions:** D-014.
- **Demo:** activar 451, ejecutar escenario, ver el fallo y la restauración.

### S8 — Release and comparison

- **Status:** planned
- **Goal:** liberar con guardrails y comparar evidencia.
- **Why now:** es la acción con efecto externo; va al final y con auditoría.
- **Depends on:** S7.
- **Deliverables:**
  - Gate de `MessageRelay.Enabled`.
  - Allowlist de destinatarios y confirmación.
  - Release y auditoría `requested → accepted|failed`.
  - Comparación de runs, checks y versiones de plantilla.
  - Readiness con assertions y checks.
- **Out of scope:** entrega garantizada, tracking de apertura o deliverability.
- **Acceptance criteria:**
  - [ ] Relay deshabilitado: no se llama a release.
  - [ ] Destinatario bloqueado: se rechaza.
  - [ ] Release aceptado: queda auditoría y estado `accepted`.
  - [ ] Nunca se muestra `delivered`.
  - [ ] La comparación solo muestra diferencias reales.
- **Verification:** relay mock o Mailpit de pruebas; test de allowlist; auditoría y comparación.
- **Risks:** correo real; se mitiga con deshabilitado por defecto, confirmación y allowlist.
- **Open decisions:** D-010, D-015.
- **Demo:** release a un buzón permitido y comparación con la corrida baseline.

### S9 — Hardening, scale and CI

- **Status:** planned
- **Goal:** mantenibilidad y operación después de validar el producto.
- **Why now:** optimizar antes de validar es prematuro; aquí ya hay flujos reales.
- **Depends on:** S8.
- **Deliverables:**
  - Retención y archivo de runs/artefactos.
  - Backup/restore probado.
  - Métricas y health.
  - CLI `mpw run` y modo CI.
  - Matriz de compatibilidad Mailpit v1.x.
  - Load test y revisión de seguridad.
  - Runbooks de upgrade, backup y chaos.
- **Out of scope:** nuevas features de producto.
- **Acceptance criteria:**
  - [ ] 100 mensajes por corrida y 10k mensajes indexados sin degradación inaceptable.
  - [ ] Backup/restore probado en máquina limpia.
  - [ ] Upgrade minor pasa contract tests.
  - [ ] Sin hallazgos P0/P1 abiertos.
  - [ ] Runbooks ejecutables por otra persona.
- **Verification:** `pnpm test:load`, restore drill, `pnpm test:contract` contra la versión nueva.
- **Risks:** scope creep; se mitiga con backlog explícito.
- **Open decisions:** D-016.
- **Demo:** restore drill y corrida en CI.

## 8. Slice template and status legend

Cada slice se escribe así:

```markdown
### SX — Name

- **Status:** planned | ready | in_progress | blocked | done | cut
- **Goal:** ...
- **Why now:** ...
- **Depends on:** ...
- **Deliverables:**
  - ...
- **Out of scope:**
  - ...
- **Acceptance criteria:**
  - [ ] ...
- **Verification:**
  - `command ...`
- **Risks:**
  - ...
- **Open decisions:** D-...
- **Demo:** ...
```

Reglas:

- Solo un slice `in_progress` a la vez.
- Un slice pasa a `done` solo si cumple el definition of done de §10.
- `cut` requiere una nota de por qué y qué lo reemplaza.

## 9. Decisions

### 9.1 Accepted

| ADR | Decisión | Fecha |
|---|---|---|
| [ADR-0001](docs/decisions/ADR-0001-stack.md) | TypeScript end-to-end: Node 24 + Fastify + better-sqlite3 + smtp-connection | 2026-12-10 |
| [ADR-0002](docs/decisions/ADR-0002-persistence.md) | SQLite embebido con WAL, single writer y backup por `VACUUM INTO` | 2026-12-10 |
| [ADR-0003](docs/decisions/ADR-0003-design-reference.md) | Geometría del shell de mi-consola console con tokens propios | 2026-12-10 |
| [ADR-0004](docs/decisions/ADR-0004-workspace-format.md) | Workspace file-first: definiciones en archivos, runs en la base | 2026-12-10 |
| [ADR-0006](docs/decisions/ADR-0006-distribution-bundle.md) | Bundle local de dos servicios: una URL, loopback y Docker como requisito | 2026-12-10 |
| [ADR-0007](docs/decisions/ADR-0007-inbox-index-and-ingest.md) | Índice local de inbox, ingesta por tag explícito y reconciliación | 2026-12-10 |
| [ADR-0008](docs/decisions/ADR-0008-local-auth.md) | Auth local single-operator con Argon2id y sesión cookie | 2026-12-10 |

### 9.2 Open decisions

| ID | Decisión | Estado | Gate | Recomendación |
|---|---|---|---|---|
| D-001 | Stack/runtime/framework | `accepted` | S0 | TypeScript end-to-end (ADR-0001) |
| D-002 | SQLite vs PostgreSQL | `accepted` | S0 | SQLite embebido (ADR-0002) |
| D-003 | Adjuntarse vs gestionar Mailpit | `accepted` | S1 | Adjuntarse; compose es dueño del ciclo de vida (ADR-0006) |
| D-004 | Polling vs webhook por defecto | `accepted` | S1 | Polling por defecto; webhook + polling en el bundle (ADR-0006) |
| D-005 | Workspace file-first vs DB-only | `accepted` | S1 | File-first |
| D-006 | Namespace/versionado de tags | `accepted` | S1 | `wb.*` |
| D-007 | Motor de plantillas y CSS inline | `open` | S4 | Evaluar en S4 |
| D-008 | Single vs multi-user | `accepted` | S1 | Single-operator |
| D-009 | Retención de cuerpos/artefactos | `accepted` | S1 | Metadatos + checks; artefactos opcionales |
| D-010 | Release real vs segundo Mailpit | `open` | S8 | Deshabilitado por defecto; allowlist |
| D-011 | Política de versión Mailpit | `accepted` | S2 | Pin v1.34.1 + hash; `read_only` si no coincide; major desconocido 503 |
| D-012 | Estrategia de idempotencia de envíos | `open` | S5 | `Message-ID` determinista + dedupe |
| D-013 | Formato del DSL de assertions | `open` | S6 | Declarativo y tipado |
| D-014 | Alcance de chaos | `open` | S7 | Solo SMTP de Mailpit |
| D-015 | Comparación entre corridas | `open` | S8 | Snapshot de checks + versión |
| D-016 | Empaquetado y distribución | `accepted` | S9 | Compose local con Mailpit + workbench (ADR-0006); S9 solo endurece |

> D-011 aceptada el 2026-12-10 con evidencia: Mailpit `v1.34.1` vivo, hash de OpenAPI
> `2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309`, contract tests
> 12/12 en verde y matriz unitaria de versión/hash/modo. S3 no deja decisiones de producto
> abiertas: D-003, D-004 y D-006 están cerradas; el diseño de índice, ingesta, búsqueda y auth
> vive en ADR-0007/0008 y en el plan de S3.

### 9.3 Superseded

Ninguna.

## 10. Quality gates and definition of done

Un slice pasa a `done` solo si:

- [ ] Todos los criterios de aceptación están marcados.
- [ ] Tests unitarios, de contrato, integración y e2e aplicables pasan.
- [ ] Documentación actualizada (`README`, `ROADMAP`, `DESIGN`, ADR y docs del módulo).
- [ ] Migración y backup probados si hay cambio de esquema.
- [ ] Demo reproducible de cinco minutos.
- [ ] Sin hallazgos P0/P1 abiertos.
- [ ] `ROADMAP.md` actualizado y siguiente slice desbloqueado.

Una feature es “shippable” solo si funciona con:

- Webhook apagado.
- Mailpit con auth on/off.
- Chaos y relay deshabilitados.
- Ancho de 320 px.
- Teclado y `prefers-reduced-motion`.

## 11. Security and privacy checklist

- [ ] HTML de correo en iframe sandbox, sin `allow-scripts` ni `allow-same-origin`.
- [ ] CSP con `frame-src` limitado a Mailpit.
- [ ] Sin fetch server-side de URLs arbitrarias; el link check lo hace Mailpit.
- [ ] Adjuntos solo como descarga, con límite de tamaño.
- [ ] Fixtures resueltos dentro del workspace; rechazar `..` y symlinks externos.
- [ ] Variables de plantilla escapadas por defecto; raw solo explícito.
- [ ] Acciones destructivas con confirmación tipada y auditoría.
- [ ] Release sin auto-retry, con allowlist y confirmación.
- [ ] Secretos de Mailpit cifrados server-side; nunca en el navegador.
- [ ] Logs sin cuerpos de correo, tokens ni contraseñas.
- [ ] Loopback por defecto; LAN solo con TLS y auth.

## 12. Operations: migrations, backup, retention

- Migraciones forward-only, con backup previo y restore probado.
- Backup del workspace y de la base del workbench; los artefactos son opcionales.
- Retención borrador: runs y assertions 90 días; `webhook_events` 7 días; `audit_log` 180 días;
  workspace indefinido. Todo configurable.
- La poda de Mailpit es global; la evidencia de una corrida no depende de que el mensaje siga
  existiendo.
- Runbooks: upgrade de Mailpit, backup/restore, incidente de chaos, release.

## 13. Testing strategy

- **Unit:** máquinas de estado, parser de tags, evaluadores, render determinista.
- **Contract:** cliente generado contra Mailpit v1.34.1 real; validar respuestas y códigos.
- **Integration:** SMTP crudo, tags, búsqueda, checks, webhook, chaos y release.
- **E2E:** proyecto → mensaje → plantilla → escenario → assertion → reporte.
- **Golden:** `.eml` estables, hashes y snapshots de checks.
- **Compatibilidad:** v1.34.1 pineada; siguiente minor validada; major bloquea acciones
  destructivas.

## 14. Backlog (not now)

- Modo “managed Mailpit” para levantar instancias desde el workbench.
- Screenshots de email con navegador headless propio.
- Multi-usuario con una instancia Mailpit por frontera de confianza.
- Exportación masiva vía snapshot SQLite read-only.
- Integración con CI como servicio hospedado.
- Comparación visual pixel-perfect.
- Plugins de terceros.

## 15. Sources and compatibility matrix

| Superficie | Versión | Uso |
|---|---|---|
| Mailpit | `v1.34.1` (2026-11-30) | Target y contrato |
| Mailpit OpenAPI | 3.1.0, `info.version = v1` | Cliente y contract tests |
| Mailpit UI | Vue 3 + Bootstrap 5 + esbuild | Solo referencia; no se reutiliza |
| mi-consola console | `dea44a0`, versión `1.4.0` | Geometría del shell |
| mi-proyecto | `9b0e581`, versión `0.1.0` | Tokens semánticos y reglas de datos |
| dotfiles Mailpit | compose local | Instancia de desarrollo |

## 16. Changelog

- **2026-12-09:** creación del roadmap inicial, docs de arquitectura, dominio, contrato de
  Mailpit, diseño y ADRs propuestos. Sin stack elegido.
- **2026-12-10:** S0 cerrado. TypeScript end-to-end aceptado (ADR-0001) y SQLite con
  `better-sqlite3` (ADR-0002). Spike reproducible en `spikes/` con 11 probes en verde y
  webhook diferido a S3. S1 desbloqueado.
- **2026-12-10:** decisión de distribución (ADR-0006): bundle local de dos servicios, una URL,
  Mailpit sin publicar y perfil `inspector`, chaos activo, polling por defecto con webhook de
  reconciliación desde S3. D-003, D-004 y D-016 aceptadas; S1 y S3 incorporan los criterios.
- **2026-12-10:** S1 cerrado. Workspace pnpm, contratos, servidor Fastify con health/migraciones,
  shell React, bundle compose, límites de módulos y CI. D-005, D-006, D-008 y D-009 aceptadas;
  ADR-0003 y ADR-0004 aceptadas. S2 desbloqueado.
- **2026-12-10:** S2 cerrado. `packages/mailpit-client` con OpenAPI vendorizado, tipos
  generados, cliente HTTP/SMTP, errores normalizados, timeouts/reintentos solo GET,
  `CapabilityReport`, `/readyz` con capacidades y modo `read_only`. D-011 aceptada: Mailpit
  `v1.34.1` con SHA-256 de OpenAPI
  `2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309` es `full`; `v1.x`
  desconocida, drift o OpenAPI no verificable es `read_only`; major desconocido es `read_only`
  con `/readyz` 503. Evidencia: contract tests 12/12 contra instancia dedicada, smoke del
  bundle con `/readyz` y banner, y matriz unitaria de versión/hash/modo. S3 desbloqueado.
- **2026-12-10:** plan de S3 escrito y decisiones cerradas. S3 se divide en S3.0 (auth local,
  router y shell) y S3.1 (proyectos, ingesta, índice y UI). Se aceptan ADR-0007 (índice local,
  tag explícito y reconciliación) y ADR-0008 (auth local single-operator). D-003, D-004 y D-006
  quedan cerradas; la implementación no ha comenzado.
