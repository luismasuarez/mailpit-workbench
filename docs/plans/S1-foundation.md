# S1 — Foundation: plan de ejecución

- **Slice:** S1
- **Estado:** done; ejecutado y verificado el 2026-12-10
- **Depende de:** S0 cerrado (ADR-0001, ADR-0002)
- **Timebox:** 3 días
- **Stack:** Node 24 + pnpm 12 + Fastify 5 + SQLite + React/Vite/Tailwind
- **Última revisión:** 2026-12-10

## 1. Objetivo

Dejar un repositorio que arranca con un comando, sirve un shell vacío y demuestra que las reglas
del proyecto se aplican solas: límites de módulos, envelope de errores, migraciones, health,
logging sin cuerpos y bundle de dos servicios.

## 2. Decisiones que se cierran antes de codificar

Son gates de S1 en `ROADMAP.md` §9.2. No cambian arquitectura; solo se registran como aceptadas
con la evidencia que ya existe en los documentos normativos.

| ID | Decisión | Registro |
|---|---|---|
| D-005 | Workspace file-first | ADR-0004 pasa a `accepted` |
| D-006 | Tags `wb.*` | `docs/domain-model.md` §tags; marcar `accepted` |
| D-008 | Single-operator | `docs/architecture.md` §9; marcar `accepted` |
| D-009 | Retención borrador | `docs/architecture.md` §6; marcar `accepted`, configurable |

Además, una corrección de detalle sobre lo aprobado en ADR-0006:

- El desarrollo con recarga en caliente corre en el host con `pnpm dev`; compose ejecuta la
  imagen construida. Se elimina `compose.override.yml` del alcance de S1: montar el monorepo
  dentro del contenedor para HMR añade capas de `node_modules` sin mejorar la DX real. El
  archivo de referencia para el usuario sigue siendo `compose.yml`.
- Como el bundle no publica `8025`, el desarrollo contra el Mailpit del compose usa el perfil
  `inspector`: `docker compose --profile inspector up -d mailpit inspector` y
  `MAILPIT_API=http://127.0.0.1:8025`. Adjuntarse al Mailpit de dotfiles sigue soportado.

La auth local (architecture §9) no entra en S1: se implementa junto con la primera superficie
protegida en S3. Se añade explícitamente a los deliverables de S3 para que no quede como deuda
implícita.

### 2.1 Decisiones de ejecución acordadas en Fase A

| Tema | Decisión |
|---|---|
| Verificación local | `MPW_HTTP_HOST_PORT=18080`, `MPW_SMTP_HOST_PORT=11025`, `MPW_INSPECTOR_HOST_PORT=18025`; `8025` se comprueba por ausencia de mapeo en compose, no con `curl` al host |
| Workspace y base | `./workspace:/workspace` en bind y `workbench-data:/workspace/.workbench` en volumen; base en `/workspace/.workbench/workbench.db` |
| Desarrollo | `pnpm dev` en host contra `mailpit` + `inspector` del compose, o contra el Mailpit de dotfiles |
| Contratos | `packages/contracts` compila a `dist`; `dev`, `build`, `typecheck` y `test` lo construyen antes; `tsconfig.server.json` y `tsconfig.web.json` separados |
| Compose | Mailpit con healthcheck y `depends_on: service_healthy`; workbench con healthcheck `/healthz`; `/readyz` para readiness real |
| Migraciones | El runner posee `schema_migrations`; `0001_init.sql` crea solo `settings`; `VACUUM INTO` antes de migraciones pendientes con datos |
| Router | Sin router en S1: `routes.tsx` es un registro de secciones y la navegación usa estado/hash; router real en S3 |
| Auth e Inbox | Auth local en S3; Inbox es un empty state de shell etiquetado S3; sin endpoint de bandeja en S1 |
| Tokens | Acento CTA `oklch(0.57 0.17 288)`, hover `oklch(0.52 0.17 288)`; muted claro `rgb(90 115 108)`; test de contraste |
| Disco | `docker builder prune` antes de 4.5 para liberar build cache; no se tocan volúmenes |
| CI | `.github/workflows/ci.yml` con jobs `quality` y `bundle`; se ejecutará cuando exista remoto |

## 3. Árbol de archivos

```text
.
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── tsconfig.base.json
├── vitest.config.ts
├── eslint.config.js
├── .prettierrc.json
├── .prettierignore
├── .dependency-cruiser.cjs
├── .nvmrc
├── .dockerignore
├── Dockerfile
├── compose.yml
├── scripts/smoke-bundle.sh
├── .github/workflows/ci.yml
├── workspace/.gitkeep
├── apps/workbench/
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.server.json
│   ├── tsconfig.web.json
│   ├── vite.config.ts
│   ├── playwright.config.ts
│   ├── index.html
│   ├── migrations/0001_init.sql
│   ├── src/server/
│   │   ├── main.ts
│   │   ├── app.ts
│   │   ├── banner.ts
│   │   ├── config.ts
│   │   ├── errors.ts
│   │   ├── logging.ts
│   │   ├── dev-vite.ts
│   │   ├── static.ts
│   │   ├── db/index.ts
│   │   ├── db/migrate.ts
│   │   ├── health/routes.ts
│   │   └── health/readiness.ts
│   ├── src/web/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── routes.tsx
│   │   ├── vite-env.d.ts
│   │   ├── lib/cn.ts
│   │   ├── lib/theme.ts
│   │   ├── lib/readiness.ts
│   │   ├── shell/AppShell.tsx
│   │   ├── shell/Sidebar.tsx
│   │   ├── shell/Topbar.tsx
│   │   ├── shell/PageField.tsx
│   │   ├── pages/EmptySection.tsx
│   │   ├── components/ui/button.tsx
│   │   ├── components/ui/status-badge.tsx
│   │   ├── styles/tokens.css
│   │   └── styles/globals.css
│   ├── test/
│   │   ├── health.test.ts
│   │   ├── errors.test.ts
│   │   ├── routes.test.ts
│   │   ├── migrations.test.ts
│   │   ├── config.test.ts
│   │   ├── banner.test.ts
│   │   ├── logging.test.ts
│   │   ├── boundaries.test.ts
│   │   ├── helpers/temp-db.ts
│   │   ├── web/theme.test.ts
│   │   ├── web/contrast.test.ts
│   │   └── fixtures/boundaries/{clean,violation}/*.ts
│   └── e2e/shell.spec.ts
└── packages/contracts/
    ├── package.json
    ├── tsconfig.json
    ├── src/{index,error-envelope,health}.ts
    └── test/{error-envelope,health}.test.ts
```

No se crea `packages/mailpit-client` en S1; nace en S2. `spikes/` queda fuera de lint,
typecheck, test y dependency-cruiser; no se importa desde `apps/` ni `packages/`.

## 4. Etapas

### 4.1 Toolchain y reglas (0,5 d)

- `package.json` raíz privado con `packageManager: pnpm@12.15.0` y scripts: `dev`, `build`,
  `start`, `typecheck`, `lint`, `lint:md`, `format:check`, `lint:boundaries`, `test`,
  `test:e2e`, `check`.
- `pnpm-workspace.yaml` con `apps/*` y `packages/*`; `allowBuilds` para `better-sqlite3` y
  `esbuild`; lockfile versionado.
- `tsconfig.base.json` estricto (`strict`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `verbatimModuleSyntax`); `tsconfig.server.json` con `nodenext` y
  `tsconfig.web.json` con `bundler`.
- ESLint flat con `typescript-eslint`, `react-hooks` y `jsx-a11y`; ESLint 9.39.5 para respetar el
  peer de `jsx-a11y`; Prettier aparte con `format:check` sobre código y configuración.
  `.prettierignore` excluye `spikes/**`, `docs/**`, el markdown normativo, `pnpm-lock.yaml`,
  `dist/**` y `node_modules/**`; `lint:md` cubre la documentación con `markdownlint-cli2`.
- Vitest raíz con proyectos `contracts`, `server` y `web` (jsdom); excluye `spikes/**`,
  `e2e/**` y `dist/**`.
- `.nvmrc` con `24`.
- Apertura documental: `ROADMAP.md` (S1 `in_progress`, D-005/006/008/009 `accepted`),
  `docs/decisions/ADR-0004-workspace-format.md` (`accepted`), `docs/decisions/README.md`,
  `docs/domain-model.md` §9 y `docs/architecture.md` §6/§9.

Gate: `pnpm install` para generar el lockfile; después `pnpm install --frozen-lockfile`,
`pnpm lint`, `pnpm lint:md`, `pnpm format:check` y `pnpm typecheck` con el esqueleto de
contratos.

### 4.2 Contratos (0,5 d)

`packages/contracts`:

- `tsconfig.json` con `outDir: dist`, `declaration` y `composite`; `package.json` con `exports`
  a `dist` y `files: ["dist"]`. `dev`, `build`, `typecheck` y `test` construyen contratos antes
  de arrancar el workbench.
- `ErrorCode` con los códigos de `docs/architecture.md` §4.2 más `NOT_FOUND` e
  `INTERNAL_ERROR`, y el tipo `ErrorEnvelope`
  (`{ error: { code, message, requestId, details? } }`).
- `HealthStatus` y `ReadinessReport` con `status`, `checkedAt`, `db { ok, error? }` y
  `mailpit { ok, url, version?, error?, action? }`.
- Guardas `isErrorEnvelope` y tests de forma; el paquete no importa Fastify ni React.
- Actualizar `docs/architecture.md` §4.2 y `docs/domain-model.md` §8 con los dos códigos nuevos.

Gate: `pnpm --filter @mpw/contracts build` y `pnpm --filter @mpw/contracts test`.

### 4.3 Servidor (0,75 d)

- `config.ts`: validación con Zod de `HOST`, `PORT`, `MAILPIT_API`, `WORKBENCH_WORKSPACE`,
  `WORKBENCH_DB`, `MIGRATIONS_DIR`, `WEB_DIST_DIR`, `WORKBENCH_LOG_LEVEL`,
  `MPW_PUBLIC_HTTP_PORT` y `MPW_PUBLIC_SMTP_PORT`; falla al arrancar con mensaje legible. En
  contenedor `HOST=0.0.0.0`; el loopback lo impone el mapeo de compose.
- `logging.ts`: Pino con redacción de `authorization`, `cookie`, `set-cookie`, `password` y
  `token`; sin cuerpos.
- `errors.ts`: envelope estable, `requestId` desde `x-request-id` o UUID, handler 404/500 y
  logging sin stack en producción; `NOT_FOUND` para rutas `/api/*` desconocidas.
- `db/index.ts`: `better-sqlite3` con WAL, `foreign_keys=ON`, `busy_timeout`; crea el directorio
  de la base si falta.
- `db/migrate.ts`: forward-only, tabla `schema_migrations` creada por el runner, transacción por
  archivo y checksum; reaplicar no hace nada. Antes de migraciones pendientes con datos,
  `VACUUM INTO`; la base inicial vacía queda exenta y documentada.
- `migrations/0001_init.sql`: solo `settings` vacía; no crea `schema_migrations`.
- `health/routes.ts`: `GET /healthz` (proceso) y `GET /readyz` (DB + Mailpit, timeout 1 s); 503
  con `action` concreta cuando falla. El probe consulta `/readyz` de Mailpit para alcanzabilidad
  y `/api/v1/info` para versión; cachea solo éxitos 5 s, los fallos son inmediatos.
- `banner.ts`: función pura que imprime URL HTTP, SMTP, versión de Mailpit y estado de chaos;
  `main.ts` escucha primero y, en paralelo, espera readiness hasta 30 s para imprimir el banner;
  si no llega, imprime la acción concreta sin bloquear el servidor. El estado de chaos se lee de
  `/api/v1/webui` (`ChaosEnabled`), best effort.
- `app.ts` expone `buildApp(deps)` para tests sin abrir puerto; `main.ts` cablea, escucha y
  cierra ordenadamente en `SIGTERM`/`SIGINT`.
- `dev-vite.ts` monta Vite en middleware mode con `@fastify/middie` (un solo puerto);
  `static.ts` sirve `dist/web` con `@fastify/static` y fallback SPA, excluyendo `/api`,
  `/healthz` y `/readyz`.
- Tests: `config`, `banner`, `errors`, `logging`, `migrations`, `health` y `routes`; el test de
  rutas demuestra que no hay endpoints de negocio.

Gate: `pnpm typecheck`, `pnpm test`, `pnpm dev` contra el Mailpit de dotfiles; `curl /healthz`,
`/readyz` y un 404 de `/api/nope` con envelope.

### 4.4 Shell web (1 d)

- Tokens de `DESIGN.md` §4 en `tokens.css`, con `data-theme` dark/light y default por
  `prefers-color-scheme`; fuentes locales `@fontsource-variable/outfit` y
  `@fontsource-variable/jetbrains-mono`.
- Tokens corregidos: acento CTA `oklch(0.57 0.17 288)`, hover `oklch(0.52 0.17 288)`; muted
  claro `rgb(90 115 108)`. `test/web/contrast.test.ts` verifica 4.5:1 para texto normal y 3:1
  para foco.
- Tres islas (topbar 56 px, sidebar 240/56 px, main `glass-surface`), `PageField` con rejilla y
  blobs, sin glass anidado ni `backdrop-filter` obligatorio.
- Sin router en S1: `routes.tsx` es un registro de secciones; la navegación usa estado/hash y el
  router real llega en S3.
- Sidebar con secciones y estado: Inbox como empty state de shell etiquetado S3; Templates,
  Fixtures, Scenarios, Runs, Chaos y Release visibles como `planned` con la etiqueta del slice
  que las entrega. Nada de botones muertos.
- Topbar con breadcrumb, estado de Mailpit (`conectado`/`sin conexión`), toggle de tema y skip
  link. La command palette se pospone a S3.
- `EmptySection` explica el siguiente paso; el pie muestra versión de Mailpit y conexión
  (capacidades completas llegan con el probe de S2).
- Responsive de `DESIGN.md` §10: `≥1200`, `900–1199`, `<900` drawer y `<640`; 320 px sin scroll
  horizontal; `prefers-reduced-motion` desactiva transiciones con duración 0 s.

Gate: `pnpm build`, `pnpm test`; revisión manual de 320 px, foco, teclado y contraste.

### 4.5 Bundle y Docker (0,5 d)

- `Dockerfile` multi-stage: `deps` con pnpm y `allowBuilds`, `build` con Vite + tsc, `runtime`
  `node:24-bookworm-slim` no-root con `pnpm deploy`, migrations y `dist/web` copiados. Crear
  `/workspace/.workbench` con owner `node`.
- `compose.yml` (ADR-0006): `mailpit` con
  `axllent/mailpit:v1.34.1@sha256:1c0beb8db617aa61841cfcbb166529a6c246f606059038e3b0bf08d609fbfb3d`,
  `MP_ENABLE_CHAOS=1`, healthcheck con `wget -q -O /dev/null http://127.0.0.1:8025/readyz`,
  volumen y solo `127.0.0.1:${MPW_SMTP_HOST_PORT:-1025}:1025`.
- `workbench` con build, `HOST=0.0.0.0`, `/healthz` como healthcheck, puerto
  `127.0.0.1:${MPW_HTTP_HOST_PORT:-8080}:8080`, `./workspace:/workspace`, volumen
  `workbench-data:/workspace/.workbench` y `depends_on: condition: service_healthy`.
- Variables de banner: `MPW_PUBLIC_HTTP_PORT=${MPW_HTTP_HOST_PORT:-8080}` y
  `MPW_PUBLIC_SMTP_PORT=${MPW_SMTP_HOST_PORT:-1025}`.
- Perfil `inspector`: sidecar
  `alpine/socat:1.8.1.3@sha256:0e7fa20211dba39c1759e602901c4b0121a17ab626cdce7f2c001ad73a5f6771`
  que publica `127.0.0.1:${MPW_INSPECTOR_HOST_PORT:-8025}:8025` hacia `mailpit:8025`. No se
  duplica la instancia ni se comparte su SQLite.
- `scripts/smoke-bundle.sh`: levanta, espera `/readyz`, comprueba los mapeos de puertos en
  loopback, banner, `chaos` vía `/api/v1/webui`, ausencia de mapeo `8025` sin perfil, inspector
  con perfil y 503 con acción al detener Mailpit. Por defecto no borra volúmenes.
- En esta máquina se ejecuta con `MPW_HTTP_HOST_PORT=18080`, `MPW_SMTP_HOST_PORT=11025` y
  `MPW_INSPECTOR_HOST_PORT=18025`.

Gate: `docker compose config --quiet`, `docker compose --profile inspector config --quiet` y
`bash scripts/smoke-bundle.sh` con los overrides locales.

### 4.6 Límites y CI (0,5 d)

- `.dependency-cruiser.cjs` con reglas: `web` no importa `server`; `server` no importa `web`;
  solo se entra a `packages/contracts` por su entrypoint; sin ciclos; `apps/` y `packages/` no
  importan `spikes/`.
- Excluir `apps/workbench/test/fixtures/**` del scan normal para que el fixture de violación no
  rompa `pnpm lint:boundaries`.
- `test/boundaries.test.ts` ejecuta dependency-cruiser sobre fixtures `clean` y `violation` con
  alcance propio; el fixture sucio debe fallar. Es la prueba de que el lint no es decorativo.
- CI en dos jobs: `quality` (lint, lint:md, format:check, boundaries, typecheck, test, build) y
  `bundle` (`compose config`, `up --build`, `smoke-bundle`, Playwright Chromium, `down -v`).
  Sin remoto todavía, el workflow queda listo para el primer push.

Gate: `pnpm lint:boundaries`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y
`pnpm build`.

### 4.7 E2E y cierre (0,25 d)

- `e2e/shell.spec.ts`: carga, navegación por teclado, toggle de tema persistente, 320 px sin
  scroll horizontal y `reducedMotion` con transición 0 s.
- README: quickstart real con overrides de puerto; `docker compose up` para el bundle y
  `docker compose --profile inspector up -d mailpit inspector` + `pnpm dev` para desarrollo.
- ROADMAP: S1 `done` solo si todo lo anterior pasa; ADR-0003 y ADR-0004 aceptados; auth local
  añadida a los deliverables de S3; changelog.
- Actualizar `AGENTS.md`, `DESIGN.md`, `docs/architecture.md`, `docs/domain-model.md`,
  `docs/product.md` y `docs/plans/S1-foundation.md`; el plan pasa a `done` con evidencia.
- Demo de cinco minutos al final.

## 5. Mapa de aceptación

| Criterio de S1 | Verificación |
|---|---|
| Un comando levanta todo | `scripts/smoke-bundle.sh` y job `bundle` |
| Solo los puertos configurados en loopback; `8025` ausente | `docker compose config`/`ps`; en CI, `ss -ltn` sin `8025` |
| `--profile inspector` publica `8025` | `docker compose --profile inspector up -d inspector` + `curl`; `MPW_INSPECTOR_HOST_PORT=18025` en local |
| Chaos activo | `docker compose exec workbench node -e 'fetch(.../api/v1/webui)'` |
| Banner con URL y SMTP | `test/banner.test.ts` + `docker compose logs workbench \| grep -E 'http\|SMTP'` |
| `/healthz` y `/readyz` | `test/health.test.ts` con Mailpit falso; 503 sin Mailpit; smoke con `curl` |
| Migraciones y backup | `test/migrations.test.ts`: `schema_migrations`, reaplicar no-op, `VACUUM INTO` |
| Violación de límites falla CI | `test/boundaries.test.ts` + `pnpm lint:boundaries` |
| Sin endpoints de negocio | `test/routes.test.ts` con el árbol de rutas esperado y 404 JSON en `/api/*` |
| Shell según DESIGN y reduced motion | `e2e/shell.spec.ts` + `test/web/contrast.test.ts` |
| Desarrollo contra el compose | `docker compose --profile inspector up -d mailpit inspector` + `pnpm dev` |

## 6. Comandos de verificación

```bash
pnpm install --frozen-lockfile
pnpm lint && pnpm lint:md && pnpm format:check && pnpm lint:boundaries && pnpm typecheck && pnpm test
pnpm build
docker compose config --quiet
docker compose --profile inspector config --quiet
MPW_HTTP_HOST_PORT=18080 MPW_SMTP_HOST_PORT=11025 MPW_INSPECTOR_HOST_PORT=18025 \
  bash scripts/smoke-bundle.sh
PW_BASE_URL=http://127.0.0.1:18080 pnpm test:e2e
docker compose down -v
```

Desarrollo:

```bash
# Puertos por defecto
docker compose --profile inspector up -d mailpit inspector
MAILPIT_API=http://127.0.0.1:8025 pnpm dev

# Con overrides locales
MPW_SMTP_HOST_PORT=11025 MPW_INSPECTOR_HOST_PORT=18025 \
  docker compose --profile inspector up -d mailpit inspector
PORT=18080 MPW_PUBLIC_SMTP_PORT=11025 MAILPIT_API=http://127.0.0.1:18025 pnpm dev
```

## 7. Riesgos y cortes

- **Puertos ocupados:** `8080`, `1025` y `8025` pueden estar en uso. La verificación usa
  `MPW_HTTP_HOST_PORT=18080`, `MPW_SMTP_HOST_PORT=11025` y `MPW_INSPECTOR_HOST_PORT=18025`; el
  criterio de `8025` se comprueba por mapeos de compose, no contra el host.
- **Disco:** quedan 3,4 GB libres. Antes de 4.5 se ejecuta `docker builder prune` (sin tocar
  volúmenes); si el build aún no cabe, se liberan imágenes no usadas con autorización.
- **pnpm 12:** `allowBuilds` debe permitir `better-sqlite3` y `esbuild`; sin eso, la instalación
  puede quedar sin binarios nativos.
- **`pnpm deploy`:** validar que incluye `dist` de contratos y el binario nativo; si falla, el
  fallback es copiar `dist` y `node_modules` de producción a la imagen runtime.
- **`better-sqlite3` en Docker:** si no hay prebuild para Node 24, `build` instala
  `python3/make/g++` solo en la etapa de build; el runtime queda slim.
- **Vite en middleware:** si Fastify y Vite chocan, el plan B es dos puertos con proxy; se
  acepta solo si el smoke sigue usando una URL.
- **Playwright en CI:** si el job tarda más de 8 minutos, se ejecuta solo el smoke de shell y
  la matriz de navegadores queda para S9.
- **Contraste:** los tokens corregidos deben pasar `test/web/contrast.test.ts`; si un valor
  cambia, el test bloquea el cierre.
- **CI sin remoto:** el workflow se añade en S1, pero no se ejecuta hasta el primer push; los
  gates locales son la fuente de verdad.
- **Shell demasiado ambicioso:** el corte es command palette y capacidades en el pie; el
  layout de tres islas y los tokens no se negocian.

## 8. Demo

1. `MPW_HTTP_HOST_PORT=18080 MPW_SMTP_HOST_PORT=11025 docker compose up --build` y mostrar el
   banner con URL y SMTP.
2. Abrir `http://127.0.0.1:18080`: shell, tema, navegación por teclado, 320 px.
3. `curl /healthz` y `/readyz`; apagar Mailpit y ver el 503 con acción.
4. `MPW_INSPECTOR_HOST_PORT=18025 docker compose --profile inspector up -d inspector` y abrir
   la UI de Mailpit en 18025; comprobar que 8025 no está publicado por el bundle.
5. Mostrar un fixture de límites fallando `pnpm lint:boundaries`.
6. `PORT=18080 MPW_PUBLIC_SMTP_PORT=11025 MAILPIT_API=http://127.0.0.1:18025 pnpm dev`
   contra `mailpit` + `inspector` y mostrar el shell con recarga en caliente.
7. `docker compose down`.

## 9. Cierre

- `pnpm lint`, `pnpm lint:md`, `pnpm format:check`, `pnpm lint:boundaries`, `pnpm typecheck`,
  `pnpm test` y `pnpm build` en verde.
- `MPW_HTTP_HOST_PORT=18080 MPW_SMTP_HOST_PORT=11025 MPW_INSPECTOR_HOST_PORT=18025 bash scripts/smoke-bundle.sh`
  en verde: `/readyz`, banner, chaos, 503 sin Mailpit e inspector bajo demanda.
- `PW_BASE_URL=http://127.0.0.1:18080 pnpm test:e2e` en verde: carga, teclado, tema persistente,
  320 px sin scroll horizontal y `prefers-reduced-motion`.
- `docker compose config --quiet` y `docker compose --profile inspector config --quiet` en verde.
- Documentación actualizada en el mismo slice; S1 pasa a `done`.
