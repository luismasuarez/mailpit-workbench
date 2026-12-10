# S1 — Foundation: plan de ejecución

- **Slice:** S1
- **Estado:** propuesto; requiere aprobación antes de tocar código
- **Depende de:** S0 cerrado (ADR-0001, ADR-0002)
- **Timebox:** 3 días
- **Stack:** Node 24 + pnpm + Fastify + SQLite + React/Vite/Tailwind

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

La auth local (architecture §9) no entra en S1: se implementa junto con la primera superficie
protegida en S3.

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
├── .dependency-cruiser.cjs
├── .nvmrc
├── .dockerignore
├── Dockerfile
├── compose.yml
├── scripts/smoke-bundle.sh
├── .github/workflows/ci.yml
├── apps/workbench/
│   ├── package.json
│   ├── tsconfig.json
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
│   │   └── health/routes.ts
│   │   └── health/readiness.ts
│   ├── src/web/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── routes.tsx
│   │   ├── vite-env.d.ts
│   │   ├── lib/cn.ts
│   │   ├── lib/theme.ts
│   │   ├── shell/AppShell.tsx
│   │   ├── shell/Sidebar.tsx
│   │   ├── shell/Topbar.tsx
│   │   ├── shell/PageField.tsx
│   │   ├── pages/EmptySection.tsx
│   │   ├── components/ui/button.tsx
│   │   └── styles/tokens.css
│   │   └── styles/globals.css
│   ├── test/{health,errors,routes,migrations,config,banner,boundaries}.test.ts
│   ├── test/fixtures/boundaries/{clean,violation}/*.ts
│   └── e2e/shell.spec.ts
└── packages/contracts/
    ├── package.json
    ├── tsconfig.json
    ├── src/{index,error-envelope,health}.ts
    └── test/error-envelope.test.ts
```

No se crea `packages/mailpit-client` en S1; nace en S2.

## 4. Etapas

### 4.1 Toolchain y reglas (0,5 d)

- `package.json` raíz privado con `packageManager` y scripts: `dev`, `build`, `start`,
  `typecheck`, `lint`, `lint:boundaries`, `test`, `test:e2e`, `check`.
- `pnpm-workspace.yaml` con `apps/*` y `packages/*`; lockfile versionado.
- `tsconfig.base.json` estricto (`strict`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `verbatimModuleSyntax`), `moduleResolution: bundler` para web y
  `nodenext` para servidor mediante dos tsconfig.
- ESLint flat con `typescript-eslint`, `react-hooks` y `jsx-a11y`; Prettier aparte.
- Vitest raíz con proyectos; tests de web con `@vitest-environment jsdom`.
- `.nvmrc` con `24`.

### 4.2 Contratos (0,5 d)

`packages/contracts`:

- `ErrorCode` con los códigos de `docs/architecture.md` §4.2 más `NOT_FOUND` e
  `INTERNAL_ERROR`, y el tipo `ErrorEnvelope`.
- `HealthStatus` y `ReadinessReport` (`db`, `mailpit`, `version`, `checkedAt`).
- Guardas `isErrorEnvelope` y tests de forma; el paquete no importa Fastify ni React.

### 4.3 Servidor (0,75 d)

- `config.ts`: validación con Zod de `HOST`, `PORT`, `MAILPIT_API`, `WORKBENCH_DB`,
  `WORKBENCH_LOG_LEVEL`, `MPW_PUBLIC_HTTP_PORT`, `MPW_PUBLIC_SMTP_PORT`; falla al arrancar con
  mensaje legible.
- `logging.ts`: Pino con redacción de `authorization`, `cookie`, `set-cookie`, `password` y
  `token`; sin cuerpos.
- `errors.ts`: envelope estable, `requestId` desde `x-request-id` o UUID, handler 404/500 y
  logging sin stack en producción.
- `db/index.ts`: `better-sqlite3` con WAL, `foreign_keys=ON`, `busy_timeout`.
- `db/migrate.ts`: forward-only, tabla `schema_migrations`, transacción por archivo; reaplicar
  no hace nada.
- `migrations/0001_init.sql`: solo `schema_migrations` y `settings` vacía.
- `health/routes.ts`: `GET /healthz` (proceso) y `GET /readyz` (DB + Mailpit, timeout 1 s,
  caché 5 s); 503 con detalle cuando falla.
- `banner.ts`: función pura que imprime URL HTTP, SMTP, versión de Mailpit y estado de chaos.
- `app.ts` expone `buildApp(deps)` para tests sin abrir puerto; `main.ts` cablea y escucha.
- `dev-vite.ts` monta Vite en middleware mode (un solo puerto); `static.ts` sirve `dist/web`
  con fallback SPA, excluyendo `/api`, `/healthz` y `/readyz`.

### 4.4 Shell web (1 d)

- Tokens de `DESIGN.md` §4 en `tokens.css`, con `data-theme` dark/light y default por
  `prefers-color-scheme`; fuentes locales `@fontsource-variable/outfit` y
  `@fontsource-variable/jetbrains-mono`.
- Tres islas (topbar 56 px, sidebar 240/56 px, main `glass-surface`), `PageField` con rejilla y
  blobs, sin glass anidado ni `backdrop-filter` obligatorio.
- Sidebar con secciones y estado: Inbox habilitada (empty state real); Templates, Fixtures,
  Scenarios, Runs, Chaos y Release visibles como `planned` con la etiqueta del slice que las
  entrega. Nada de botones muertos.
- Topbar con breadcrumb, estado de Mailpit (`conectado`/`sin conexión`), toggle de tema y skip
  link. La command palette se pospone a S3.
- `EmptySection` explica el siguiente paso; el pie muestra versión de Mailpit y conexión
  (capacidades completas llegan con el probe de S2).
- Responsive de `DESIGN.md` §10: `≥1200`, `900–1199`, `<900` drawer y `<640`; 320 px sin scroll
  horizontal; `prefers-reduced-motion` desactiva transiciones.

### 4.5 Bundle y Docker (0,5 d)

- `Dockerfile` multi-stage: `deps` con pnpm, `build` con Vite + tsc, `runtime`
  `node:24-bookworm-slim` no-root con `pnpm deploy` y migrations copiadas.
- `compose.yml` (ADR-0006): `mailpit` con `v1.34.1`, `MP_ENABLE_CHAOS=1`, volumen y solo
  `127.0.0.1:1025`; `workbench` con build, `/readyz`, puerto `127.0.0.1:8080`, volumen de datos
  y `depends_on: service_started`.
- Perfil `inspector`: sidecar `alpine/socat` que publica `127.0.0.1:8025` hacia
  `mailpit:8025`. No se duplica la instancia ni se comparte su SQLite.
- `scripts/smoke-bundle.sh`: levanta, espera `/readyz`, comprueba puertos publicados, banner,
  `chaos` vía API interna y que `8025` no responde sin el perfil.

### 4.6 Límites y CI (0,5 d)

- `.dependency-cruiser.cjs` con reglas: `web` no importa `server`; `server` no importa `web`;
  solo se entra a `packages/contracts` por su entrypoint; sin ciclos.
- `test/boundaries.test.ts` ejecuta dependency-cruiser sobre fixtures `clean` y `violation`;
  el fixture sucio debe fallar. Es la prueba de que el lint no es decorativo.
- CI en dos jobs: `quality` (lint, boundaries, typecheck, test, build) y `bundle`
  (`compose config`, `up --build`, `smoke-bundle`, e2e, `down -v`).

### 4.7 E2E y cierre (0,25 d)

- `e2e/shell.spec.ts`: carga, navegación por teclado, toggle de tema persistente, 320 px sin
  scroll horizontal y `reducedMotion` con transición 0 s.
- README: quickstart real (`docker compose up` y `pnpm dev` + `docker compose up -d mailpit`).
- ROADMAP: S1 `done` solo si todo lo anterior pasa; ADR-0004 aceptado; changelog.
- Demo de cinco minutos al final.

## 5. Mapa de aceptación

| Criterio de S1 | Verificación |
|---|---|
| Un comando levanta todo | `scripts/smoke-bundle.sh` y job `bundle` |
| Solo 8080/1025 en loopback | `docker compose ps` + `ss -ltn` sin 8025 |
| `--profile inspector` publica 8025 | `docker compose --profile inspector up -d inspector` |
| Chaos activo | `docker compose exec workbench node -e 'fetch(...webui)'` |
| Banner con URL y SMTP | `docker compose logs workbench \| grep -E 'http\|SMTP'` |
| `/healthz` y `/readyz` | tests con Mailpit falso + curl en smoke |
| Violación de límites falla CI | `test/boundaries.test.ts` + `pnpm lint:boundaries` |
| Sin endpoints de negocio | `test/routes.test.ts` con el árbol de rutas esperado |
| Shell según DESIGN y reduced motion | `e2e/shell.spec.ts` |

## 6. Comandos de verificación

```bash
pnpm install --frozen-lockfile
pnpm lint && pnpm lint:boundaries && pnpm typecheck && pnpm test
pnpm build
docker compose config --quiet
docker compose --profile inspector config --quiet
bash scripts/smoke-bundle.sh
PW_BASE_URL=http://127.0.0.1:8080 pnpm test:e2e
docker compose down -v
```

## 7. Riesgos y cortes

- **Playwright en CI:** si el job tarda más de 8 minutos, se ejecuta solo el smoke de shell y
  la matriz de navegadores queda para S9.
- **`better-sqlite3` en Docker:** si no hay prebuild para Node 24, `build` instala
  `python3/make/g++` solo en la etapa de build; el runtime queda slim.
- **Vite en middleware:** si Fastify y Vite chocan, el plan B es dos puertos con proxy; se
  acepta solo si el smoke sigue usando una URL.
- **Shell demasiado ambicioso:** el corte es command palette y capacidades en el pie; el
  layout de tres islas y los tokens no se negocian.

## 8. Demo

1. `docker compose up --build` y mostrar el banner con URL y SMTP.
2. Abrir `http://127.0.0.1:8080`: shell, tema, navegación por teclado, 320 px.
3. `curl /healthz` y `/readyz`; apagar Mailpit y ver el 503 con acción.
4. `docker compose --profile inspector up -d` y abrir la UI de Mailpit en 8025.
5. Mostrar un fixture de límites fallando `pnpm lint:boundaries`.
6. `docker compose down`.
