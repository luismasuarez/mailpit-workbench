# AGENTS.md — Mailpit Workbench

Reglas para agentes que trabajen en este repositorio. Si una instrucción del turno contradice
este archivo, gana la instrucción explícita del usuario, pero la divergencia debe registrarse.

## Estado del proyecto

- Este repositorio está en **S2 cerrado**; S3 está planificado y dividido en S3.0 (auth, router
  y shell) y S3.1 (proyectos, ingesta e inbox). Implementación no iniciada.
- El plan de S3 vive en `docs/plans/S3-projects-tags-inbox.md`; las decisiones de índice/ingesta
  y auth están en ADR-0007 y ADR-0008.
- El stack está en `docs/decisions/ADR-0001-stack.md` (TypeScript end-to-end) y la persistencia
  en `ADR-0002-persistence.md` (SQLite). `spikes/` es un walking skeleton descartable.
- S1 creó el workspace pnpm (`apps/workbench`, `packages/contracts`), el bundle compose y el
  shell. S2 añadió `packages/mailpit-client` con OpenAPI vendorizado, cliente HTTP/SMTP,
  `CapabilityReport` y contract tests. No se importa nada desde `spikes/`.
- La documentación es el producto de esta fase. Un cambio de decisión se refleja en el ADR o en
  `ROADMAP.md`, no solo en el código.

## Fronteras con Mailpit

- **No forkear Mailpit.** No se copia su UI, no se parchea su código y no se reemplaza su
  servidor.
- **API-only.** No leer ni escribir la base SQLite de Mailpit en el camino crítico. El esquema
  interno no es un contrato.
- Se permite SMTP crudo para fixtures `.eml`, la API HTTP v1 y, si se configura, el CLI local
  de Mailpit para import/export.
- Cualquier capacidad que falte se implementa en el workbench o se propone upstream.
- El target es **Mailpit v1.34.1** con el hash de OpenAPI `2bfd973f...`. Una `v1.x`
  desconocida, un drift del hash o un OpenAPI no verificable dejan el adaptador en `read_only`;
  un major distinto deja `/readyz` en 503. En `read_only` se bloquean **todas** las operaciones
  no-GET y el envío SMTP con `MAILPIT_VERSION_UNSUPPORTED`.

## Arquitectura

- **Mailpit es el motor; el workbench es el plano de control.**
- **Definiciones en archivos, runs en la base.** Proyectos, plantillas, fixtures y escenarios
  viven en el workspace versionable; la base guarda índice, runs, assertions y auditoría.
- **Módulos con barrera.** Un módulo solo importa la API pública de otro. La orquestación vive
  en `runs` o en la raíz de composición.
- **Contratos primero.** El cliente de Mailpit se genera desde su OpenAPI pinneado. Los
  contratos internos viven en un único paquete; frontend y backend derivan tipos.
- **Monolito modular primero.** No separar worker, broker ni servicios hasta que exista una
  razón medida.
- **Idempotencia.** Un reintento no debe duplicar un envío ni un mensaje indexado.
- **YAGNI.** No abstraer para un futuro hipotético; el roadmap ya tiene slices para eso.

## Dominio

- Un proyecto tiene `slug` inmutable y tag `wb.project.<slug>`.
- Una corrida tiene tag `wb.run.<ulid>` y un lease exclusivo.
- Los tags **no son una frontera de seguridad**. v1 es local y single-operator.
- Un mensaje desconocido va a `Unassigned`; no se auto-crean proyectos.
- Archivar un proyecto no borra mensajes. Purgar es una acción separada, con confirmación
  tipada.
- Una versión de plantilla es inmutable.
- `skip` no cuenta como `pass`; un error de infraestructura no se disfraza de `fail`.
- Un release es `requested`, `accepted` o `failed`; nunca `delivered`.
- La poda de Mailpit es global; la evidencia de una corrida se persiste en el workbench.

## Seguridad

- HTML de correo en iframe sandbox, sin `allow-scripts` ni `allow-same-origin`.
- Sin fetch server-side de URLs arbitrarias; el link check lo hace Mailpit con sus protecciones.
- Adjuntos solo como descarga, con límite de tamaño; nunca ejecutar.
- Fixtures resueltos dentro del workspace; rechazar `..` y symlinks externos.
- Variables de plantilla escapadas por defecto; raw solo explícito y marcado.
- Acciones destructivas con confirmación tipada y auditoría.
- Release deshabilitado por defecto, con allowlist y sin auto-retry.
- Secretos de Mailpit cifrados server-side; nunca en el navegador.
- Logs sin cuerpos de correo, tokens ni contraseñas.
- Loopback por defecto. Exponer en LAN exige TLS y auth, y no es el modo v1.

## Testing

- Unitarios para máquinas de estado, parsers, evaluadores y render determinista.
- Contract tests contra un Mailpit v1.34.1 real, no contra mocks. La instancia dedicada se
  levanta con `docker compose -p mpw-contract --profile contract up -d --wait mailpit-contract`
  y se ejecuta con `pnpm test:contract`; el comando falla si falta la instancia o no coincide
  la versión/hash.
- Integración con SMTP crudo, tags, búsqueda, checks, webhook, chaos y release.
- E2E del flujo proyecto → mensaje → plantilla → escenario → assertion.
- Golden fixtures `.eml` y snapshots de checks.
- Un slice no está terminado si sus tests aplicables no pasan.

## Documentación

- `ROADMAP.md` es la fuente de verdad del orden y los gates.
- `DESIGN.md` es normativo para la UI.
- `docs/architecture.md`, `docs/domain-model.md` y `docs/mailpit-contract.md` son normativos
  para el diseño técnico.
- Una decisión nueva se registra como ADR en `docs/decisions/`; una decisión reemplazada se
  marca como `superseded` y se enlaza.
- El OpenAPI vendorizado y los tipos generados no se editan a mano: se regeneran con
  `pnpm openapi:vendor` / `pnpm --filter @mpw/mailpit-client openapi:generate` y se validan con
  `pnpm openapi:check`.
- Un cambio de comportamiento actualiza la documentación en el mismo slice.

## Flujo de trabajo

1. Un slice a la vez; solo uno `in_progress`.
2. Antes de implementar, el slice debe estar `ready` y aprobado.
3. El plan nombra archivos exactos, criterios de aceptación y verificación.
4. No commit, no push y no migraciones destructivas sin pedido explícito.
5. Al cerrar: typecheck, lint, tests y documentación en verde.
6. Commits convencionales en inglés cuando se pidan.

## Idioma

- Prosa, documentación y UI: español neutro.
- Código, identificadores, nombres de archivos, comandos y commits: inglés.
