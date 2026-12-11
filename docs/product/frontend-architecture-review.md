# Revisión de arquitectura frontend: `mi-proyecto/apps/console` como referencia para Mailpit Workbench

- **Estado:** revisión aplicada parcialmente. S0–S7b implementados en el workbench; S8–S11 pendientes.
  `mi-proyecto/apps/console` no se modificó.
- **Fecha:** 2026-12-10.
- **Alcance:** arquitectura de `mi-proyecto/apps/console` y paquetes del monorepo que consume; arquitectura actual del workbench y expansión descrita en `docs/product/parity-analysis.md`.
- **Método:** lectura de `package.json`, configuraciones de build, rutas, providers, hooks de datos, capa API, formularios, tests y documentación. Se ejecutó `pnpm typecheck` en el workbench (exit 0). En `apps/console` no fue posible ejecutar typecheck porque su `node_modules` local no contiene `typescript`; no se instalaron dependencias.
- **Convención de rutas:** las rutas de `mi-proyecto` son relativas a `apps/console/src/` salvo que se indique otro paquete. Las del workbench son relativas a la raíz del repositorio.

---

## 0. Resumen ejecutivo

- **El console real es más simple que su documentación.** Usa TanStack Query + SDK + tipos generados + features por dominio + tests; la plantilla DDD de `features/feature.template` no se usa en ninguna feature.
- **Con la expansión planificada, el workbench puede convertirse en dos god objects.** `InboxPage.tsx` (526 líneas) y `useInbox.ts` (273 líneas) ya concentran lista, búsqueda, paginación, detalle, mark-read, atajos y selección.
- **El problema más caro no es la UI nueva, sino el estado.** Hay dos requests de lista al cargar, polling de 4 s en paralelo con WebSocket y contadores de no leídos ajustados con deltas manuales.
- **La expansión exige cinco cimientos:** router mínimo con URL state, Query + módulos API, tipos generados desde OpenAPI, fuente única de capacidades y tests.
- **No conviene copiar del console:** auth/guards, SDK/DI, plantilla DDD, `nuqs`, `framer-motion` ni `recharts`. Conviene copiar sus patrones: features, Query, error boundary, RHF + Zod + `FormField`, tests y accesibilidad.
- **Decisión propuesta:** adoptar ahora A1–A10 (router, Query, tipos, capacidades, errores, features, RHF, tests, tema/fuentes y `strict` explícito), dejar lazy loading y paginación de servidor para después, y rechazar las capas que no resuelven un problema actual.

---

## 1. Inventario de `mi-proyecto/apps/console`

### 1.1 Contexto y build

| Dimensión | Implementación | Evidencia |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo; la consola consume `@mi-proyecto/sdk`, `@mi-proyecto/sdk-react`, `@mi-proyecto/contracts` y `@mi-proyecto/time` | `mi-proyecto/package.json`, `apps/console/package.json` |
| Stack | Vite 8 + React 19 + TypeScript 5.9 + Tailwind v4 + shadcn/Radix | `apps/console/package.json`, `vite.config.ts` |
| Build | `tsc -b && vite build`; tests y specs quedan fuera del `tsconfig.app.json` y los ejecuta Vitest | `package.json`, `tsconfig.app.json`, `vitest.config.ts` |
| Rendimiento de build | React Compiler activado vía Babel (`@rolldown/plugin-babel` + `babel-plugin-react-compiler`) | `vite.config.ts`, `package.json` |
| Alias | `@/*` apunta a `src/*`, pero `@/components`, `@/lib`, `@/hooks` y `@/ui` se reescriben a `src/core/*` en TS, Vite y Vitest | `tsconfig.app.json`, `vite.config.ts`, `vitest.config.ts` |
| Deploy | Docker multi-stage; build de paquetes en orden contracts → sdk → sdk-react → time → console; Nginx con fallback SPA | `Dockerfile`, `nginx.conf` |

El alias tiene una historia útil: el comentario de `vite.config.ts` documenta que el hoisting del monorepo produjo un mismatch de React y un “invalid hook call”. La solución (`dedupe` + aliases explícitos) es correcta para ese repo, pero es complejidad accidental que el workbench no necesita.

### 1.2 Entry point y providers

`main.tsx` compone, en este orden:

1. `QueryClientProvider` con `retry: 1`, `refetchOnWindowFocus: false`, `staleTime: 30_000`, `gcTime: 5 * 60_000`; mutaciones con `retry: 0`.
2. `ThemeProvider` de `next-themes` (`attribute="class"`, `defaultTheme="system"`).
3. `SolarProvider` para iconos.
4. `SdkProvider` con una instancia única de `PortalSdk`.
5. `AuthProvider` y `TimeZoneProvider`.
6. `TooltipProvider`, `NuqsAdapter` y `RouterProvider`.
7. `Toaster` de Sonner dentro de `AuthProvider`.

Evidencia: `main.tsx`. El patrón es relevante: **el estado de servidor vive en Query; el estado global real se limita a auth, zona horaria y tema**. No hay store global.

### 1.3 Routing

- `router.tsx` usa `createBrowserRouter` y declara rutas con guards: `ProtectedRoute`, `PublicOnlyRoute`, `AdminRoute`, `DevRoute`, `RequireWorkspaceRoute`, `RequireNoWorkspaceRoute`, `HomeRedirect` (`core/guards/auth-guards.tsx`).
- Cada página se carga con `React.lazy` desde `lazy-pages.ts` y se envuelve en `Suspense` con `RouteFallback`.
- Las rutas internas declaran `handle.breadcrumbs`; `App.tsx` los resuelve con `useMatches()` y un breadcrumb dinámico (`core/hooks/use-dynamic-breadcrumb.ts`). Es una solución declarativa y centralizada.
- `errorElement: <RouteErrorBoundary />` en las rutas principales; el boundary muestra el error solo en DEV y ofrece recarga (`core/components/shared/route-error-boundary.tsx`).
- `route-preload.ts` precarga las páginas más probables después del login para reducir la latencia del primer clic.
- La shell (`App.tsx`) mantiene sidebar, breadcrumb, toggle de tema y transición de página con `framer-motion` y `useReducedMotion`.

Observación: el routing está diseñado para una app multiusuario con roles y workspace. Esa complejidad no aplica al workbench, pero sí sus patrones de **rutas lazy, error boundary por ruta y breadcrumb derivado de la ruta**.

### 1.4 Estado de servidor y datos

- TanStack Query es la única capa de servidor. Cada feature expone hooks que encapsulan `useQuery`/`useMutation`; por ejemplo `features/apps/hooks/use-apps.ts`, `features/devices/hooks/use-devices.ts`, `features/notices/hooks/use-notices.ts`, `features/licenses/hooks.ts`.
- Los hooks devuelven el objeto completo de Query (`query`) o piezas (`listQuery`, `createMutation`). Las páginas deciden los estados.
- Invalidación por mutación: `queryClient.invalidateQueries({ queryKey: [...] })` dentro de `onSuccess`, con toast en `onError` (`use-apps.ts`, `use-notices.ts`).
- Las query keys son literales dispersos (`["apps", workspaceId]`, `["notices", applicationId]`, `["ota", "releases", appId]`, etc.). No hay una fábrica central. El inventario muestra 40+ variantes; algunas incluyen todos los filtros y otras no.
- Estado de URL con `nuqs`: paginación, búsqueda, filtros y tab. Ejemplos: `features/devices/hooks/use-devices.ts` (`page`, `limit`, `status`, `virtual`, `search`, `sortBy`, `sortOrder`), `features/notices/pages/notices-page.tsx`, `features/licenses/licenses-layout.tsx` (`?tab=`).
- Polling selectivo: dashboard cada 30 s (`use-dashboard-summary.ts`, `use-pending-actions.ts`) y licencias cada 15 s (`features/licenses/hooks.ts`). No es un patrón global.
- `useDevices` es un buen ejemplo de la división: la URL manda en filtros/orden; Query manda en el fetch; el componente solo pinta.

**Lo ejemplar:** el estado de servidor no se copia a `useState`; la URL es la fuente de verdad de filtros y paginación; las mutaciones invalidan de forma explícita.

**Lo mejorable:** las query keys ad hoc y la invalidación repetida en cada hook generan drift. El workbench puede adoptar el patrón con una fábrica pequeña y tipada.

### 1.5 Capa API y tipos

- `core/lib/sdk.ts` construye un singleton `PortalSdk` con `baseUrl`, `apiPrefix: "/api/v1"`, storage y `authStorageKey`.
- `packages/sdk` contiene un cliente HTTP propio (`FetchHttpClient`, `SdkError`, retry, auth provider) y módulos por dominio (`modules/applications`, `modules/devices`, etc.).
- `packages/sdk-react` solo aporta `SdkProvider` y `useSdk`; no contiene lógica de datos.
- `packages/contracts/src/generated/api-types.ts` se genera con `openapi-typescript` desde el OpenAPI de la API. Los módulos del SDK mapean los schemas generados a aliases de dominio: por ejemplo `packages/sdk/src/modules/applications/types.ts` hace `export type ApplicationDto = components["schemas"]["ApplicationDto"]`.
- `SdkError` normaliza `{ statusCode, message }` y expone `statusCode`, `code` y `response` (`packages/sdk/src/http/errors.ts`).
- El script `pnpm check:contracts` regenera el OpenAPI y falla si hay drift; es una barrera de CI real (`mi-proyecto/package.json`).

**Lección:** los tipos generados se usan como contrato, no como cliente generado. El SDK sigue siendo una capa fina y legible. Esa separación es la que conviene replicar en el workbench: **tipos generados + módulos fetch pequeños**, no un cliente OpenAPI completo.

### 1.6 Errores y estados de UI

- `core/components/error-state.tsx`: card con título, mensaje y “Reintentar”.
- `core/components/widget-state.tsx`: `WidgetError` con `role="alert"` y `WidgetEmpty`.
- `core/components/shared/route-error-boundary.tsx`: error de ruta con detalle solo en DEV.
- Toasts por mutación en los hooks; `core/lib/toast.ts` ofrece `runWithToast` para `toast.promise`.
- Cada feature repite un `getErrorMessage(error, fallback)` que distingue `SdkError` de `Error` (`use-apps.ts`, `use-notices.ts`, `features/ota/pages/ota-page.tsx`, `features/licenses/hooks.ts`). Es duplicación pequeña pero real.
- Estados de carga: skeletons por componente (`apps-grid-skeleton.tsx`, `devices-table-skeleton.tsx`, `profile-form.tsx`), `aria-busy` en tablas (`devices-table.tsx`), `opacity-60` durante refetch.
- Estados vacíos: componentes por feature (`apps-empty-state.tsx`, `notices-empty-state.tsx`, `ota/components/empty-state.tsx`) y variantes “sin datos” vs “sin coincidencias” (`devices-table.tsx`).

**Lo ejemplar:** separar error de carga, error con datos previos y vacío; usar `aria-busy`; no bloquear la pantalla durante un refetch.

### 1.7 Formularios

- React Hook Form + Zod + `@hookform/resolvers`.
- `core/components/ui/form-field.tsx` es un wrapper de `Controller` que genera `inputId`, `errorId`, `Label`, mensaje de error y `aria-describedby`. Es compacto y reutilizable.
- Los schemas viven por feature: `features/apps/schemas/application.schema.ts`, `features/dev/schemas/profile.schema.ts`, `features/workspaces/schemas/workspace.schema.ts`, `features/catalog/schemas/catalog-app.schema.ts`.
- Ejemplo completo: `features/apps/components/register-app-modal.tsx` usa `useForm`, `zodResolver`, `FormField`, `aria-invalid` y `aria-describedby`; además distingue el error de límite `APPS_LIMIT_REACHED`.
- No todos los formularios usan RHF: `features/workspaces/components/workspace-settings-form.tsx` usa `useState` + `FormEvent`. Es una inconsistencia, no un patrón a copiar.
- `features/dev/components/profile-form.tsx` añade modo edición, `useBlocker` para cambios sin guardar y confirmación de descarte. Es el ejemplo más completo de formulario con estado sucio.

**Lección:** RHF + Zod + `FormField` es una base probada para formularios con validación, errores accesibles y campos controlados. No hace falta un form builder ni un schema registry global.

### 1.8 Organización por features

Estructura real:

```text
src/
  core/
    components/      # shell, estados, ui/ (shadcn)
    context/         # auth, timezone
    guards/          # guards de ruta
    hooks/           # hooks compartidos
    lib/             # sdk, fechas, permisos, utils
    types/           # tipos de auth
  features/
    <feature>/
      components/
      hooks/
      pages/
      schemas/
      lib/
      __tests__/
```

Evidencia: `features/apps`, `features/devices`, `features/notices`, `features/ota`, `features/licenses`, `features/admin`, `features/dev`, `features/catalog`.

Hay una plantilla DDD en `features/feature.template/` (`application/use-cases`, `domain/entities`, `domain/repositories`, `infrastructure/repositories`, `presentation/...`) y un `features/README.md` que la presenta como estándar. **La plantilla no se usa en ninguna feature real**: la búsqueda de `application/container`, `use-cases` y `feature.template` solo devuelve archivos de la propia plantilla. Es documentación aspiracional, no arquitectura vigente. Es el contraejemplo perfecto para el principio YAGNI del workbench.

### 1.9 UI y estilos

- shadcn con estilo `radix-nova`, Tailwind v4, `components.json` con aliases a `core/components/ui`.
- Tokens en `src/index.css` con `@theme inline` y variables CSS; modo claro/oscuro vía `next-themes`.
- 35+ primitivas en `core/components/ui`: dialog, sheet, table, tabs, select, tooltip, sidebar, chart, calendar, etc.
- `framer-motion` para transiciones de página; `recharts` para gráficas; `sonner` para toasts; `@solar-icons/react` para iconos.
- Inconsistencias: `components.json` declara `iconLibrary: "hugeicons"` pero el código usa Solar; `index.html` declara `lang="en"` aunque la UI está en español.

**Lección:** el workbench ya tiene un sistema visual propio y más disciplinado (`DESIGN.md`, `src/styles/tokens.css`). No debe importar el kit completo ni las dependencias visuales del console; solo los patrones de composición y accesibilidad.

### 1.10 Tests

- Vitest + jsdom + Testing Library (`@testing-library/react`, `jest-dom`, `user-event`).
- 129 archivos `*.spec.ts(x)`; la mayoría por feature (`features/flags` 19, `features/ota` 16, `features/licenses` 13, `features/notices` 12, `features/devices` 12).
- `vitest.config.ts`: `globals: true`, `environment: "jsdom"`, `setupFiles: ["./src/test-setup.ts"]`, cobertura v8 que excluye `core/components/ui/**`, `main.tsx`, `App.tsx` y specs.
- `test-utils.tsx`: `renderWithProviders` con un `QueryClient` nuevo por test (`retry: false`, `gcTime: 0`), `MemoryRouter` y `NuqsAdapter`.
- Los tests de hooks mockean `@mi-proyecto/sdk-react` y a veces `nuqs` (`features/devices/hooks/__tests__/use-devices.spec.tsx`, `features/notices/hooks/__tests__/use-notices.spec.tsx`). Funciona, pero acopla el test a la implementación del hook y al mock del adaptador.
- Hay tests de comportamiento accesible: `devices-table.spec.tsx` verifica `aria-sort` y `aria-busy`; `auth-guards.spec.tsx` cubre redirects.

**Lección:** el volumen de tests no es el objetivo; sí lo es cubrir las rutas críticas de datos, permisos y estados. En el workbench las rutas críticas son otras (scope de borrado, mark-read, capabilities, composer), pero la infraestructura es la misma.

### 1.11 Tooling, lint y formato

- ESLint 9 flat config con `typescript-eslint`, `react-hooks` y `react-refresh` (`eslint.config.js`).
- Regla custom `no-restricted-syntax` para prohibir `setHours`, `toLocaleDateString`, `Intl.DateTimeFormat` sin `timeZone` y `toISOString().slice()`; se complementa con `scripts/check-time-usage.mjs` en el script `lint`.
- No hay Prettier, Biome ni `.editorconfig`; el formato depende del editor. Es una deuda menor, no un modelo.
- `tsconfig.app.json` excluye tests del build; `vitest` los incluye. Es una separación correcta: el bundle no arrastra testing library.
- No fue posible ejecutar `pnpm typecheck` por falta de `typescript` en el `node_modules` local. No se instaló nada.

### 1.12 i18n, accesibilidad y performance

- **i18n:** no hay librería. Todo el copy está hardcodeado en español, salvo textos de sistema. Es coherente con una sola locale, pero el `lang="en"` de `index.html` es un defecto de accesibilidad.
- **Accesibilidad:** hay un patrón maduro: `aria-sort` en cabeceras ordenables, `aria-busy` en tablas, `role="status"` en progresos, `aria-live` en formularios, foco inicial en “Cancelar” en `ConfirmDialog` (`core/components/confirm-dialog.tsx`), labels y errores asociados vía `FormField`. No hay auditoría automatizada (axe) ni tests de teclado sistemáticos.
- **Performance:** rutas lazy, `route-preload.ts`, `React.lazy` + `Suspense`, `LazyMotion` con `domMax`, React Compiler. No hay `manualChunks`; el code splitting es por ruta.

### 1.13 Documentación

- `mi-proyecto/AGENTS.md`: comandos, estructura de paquetes, workflow TDD, reglas de fechas y principios SOLID/DRY.
- `apps/console/README.md`: plantilla de Vite sin adaptar; no describe la consola real.
- `apps/console/src/features/README.md`: plantilla DDD no usada.
- `DESIGN.md` en la raíz: contrato visual del producto.
- `apps/console/.impeccable/surfaces/*.md`: briefs de superficie para dos páginas; útil como evidencia de intención de diseño, no como arquitectura.

**Diagnóstico:** la documentación arquitectónica del console está desalineada con el código. El código real es más simple y más sano que la plantilla DDD. El workbench debe documentar lo que hace, no lo que le gustaría hacer.

---

## 2. Comparación explícita con el workbench

### 2.1 Tabla por dimensión

| Dimensión | `mi-proyecto/apps/console` | Mailpit Workbench | Lectura |
|---|---|---|---|
| Stack base | Vite + React 19 + TS + Tailwind v4 + shadcn/Radix | Igual, con versiones más nuevas (TS 7, Vite 8) | Alineados; no hay que converger versiones |
| Tipado | `strict: true` explícito en `tsconfig.app.json` y `tsconfig.node.json` | No declara `strict`, aunque TS 7.0.2 lo aplica por defecto (verificado) | Declararlo explícitamente para que no dependa de la versión del compilador |
| Routing | React Router 7, guards, lazy routes, error boundary | Sin router; `?id` con `history.replaceState` | El workbench necesita router mínimo para Ajustes |
| Estado servidor | TanStack Query + SDK | `useState` + efectos + `refreshToken` | El workbench necesita una capa de query |
| Estado global | Auth, timezone, tema | Tema, tag activo, info/WS en `App.tsx` | El workbench debe separar prefs y capacidades |
| URL state | `nuqs` para filtros, paginación y tabs | Solo `?id`; tag/búsqueda/página en memoria | Migrar filtros y paginación a URL |
| Capa API | SDK por dominio sobre `FetchHttpClient` | Un archivo `lib/mailpit.ts` con fetch directo | Dividir por dominio; no crear SDK |
| Tipos | Generados desde OpenAPI y mapeados a DTOs | Escritos a mano (246 líneas) | Generar tipos desde el OpenAPI de Mailpit |
| Errores | `SdkError`, `ErrorState`, `WidgetError`, toasts | `MailpitError` + strings por componente | Unificar modelo y copy |
| Formularios | RHF + Zod + `FormField` | Sin librería; plan de composer grande | Adoptar RHF + Zod para formularios reales |
| Features | `features/<dominio>/{pages,components,hooks,schemas,lib}` | `features/inbox` solo tiene hook + toolbar; el resto en `src/components` y `src/pages` | Reorganizar por dominio antes de crecer |
| UI kit | 35+ primitivas, Solar, framer-motion, recharts | 23 primitivas, lucide, CSS propio | Mantener el kit del workbench; no importar el del console |
| Tests | Vitest + RTL, 129 specs | Cero tests, sin runner | Añadir Vitest + RTL |
| Lint | ESLint + regla de fechas | oxlint | Mantener oxlint; no migrar a ESLint |
| i18n | Español hardcodeado, `lang="en"` | Español hardcodeado, `lang="es"` | Mantener una sola locale |
| Performance | Lazy routes + preload + React Compiler | Un chunk JS minificado de ~595 KB; sin lazy | Lazy para Ajustes/Checks/Composer y SourcePanel |
| Documentación | AGENTS + plantilla DDD no usada | README + DESIGN + parity analysis | El workbench documenta mejor su estado real |

### 2.2 Qué hacemos igual

- **Stack y contrato visual:** ambos usan React 19, Vite, TypeScript, Tailwind v4, shadcn/Radix, `sonner` y tokens CSS. El console declara `strict`; el workbench no lo declara, aunque TS 7.0.2 aplica strict por defecto. El workbench ya tiene `DESIGN.md` y `src/styles/tokens.css` como fuente de verdad, igual que el console.
- **Organización por features, al menos en intención:** `features/inbox` existe y el README describe la estructura; el problema es que la UI de inbox vive fuera.
- **Estado de servidor encapsulado en hooks:** `useInbox` es el único consumidor de la API de mensajes; no hay fetch disperso en componentes.
- **Optimismo controlado:** `markRead` actualiza la lista y revierte si la API falla (`useInbox.ts`). Es el mismo instinto que las mutaciones de Query, pero implementado a mano.
- **Accesibilidad básica:** `role="listbox"`, `aria-selected`, `aria-live`, `visually-hidden`, atajos de teclado y `prefers-reduced-motion` ya están presentes (`InboxList.tsx`, `InboxPage.tsx`, `src/styles/base.css`).
- **Sin backend propio:** el workbench es un cliente directo con proxy de Vite; el console sí tiene API, pero su frontend también es un cliente puro.

### 2.3 Qué hacemos distinto

- **Routing:** el console tiene rutas reales, guards, breadcrumbs y error boundary; el workbench no tiene router. Ajustes no puede ser una ruta sin resolver esto.
- **Datos:** el console usa Query + SDK + contratos generados; el workbench usa `useEffect` + `fetch` + tipos a mano. La diferencia se nota en duplicación de requests y en la ausencia de invalidación tras eventos WS.
- **Estado global:** el console separa auth, timezone y tema en providers; el workbench concentra tema, tag, info y WS en `App.tsx` (`App.tsx`, 119 líneas) y la lógica de inbox en un hook de 273 líneas.
- **Formularios:** el console tiene RHF + Zod + `FormField`; el workbench no tiene formularios todavía. El composer planificado será el primer caso grande.
- **Tests:** el console tiene 129 specs y una cultura de tests por feature; el workbench no tiene runner ni tests.
- **Tooling:** el console usa ESLint + regla de fechas; el workbench usa oxlint. No hay que converger: oxlint es más rápido y ya está integrado.
- **Performance:** el console carga rutas bajo demanda; el workbench sirve un único chunk con `highlight.js` dentro.

### 2.4 Qué nos falta

1. **Router y URL state** para Ajustes, filtros, búsqueda, paginación y selección.
2. **Capa de query/caché** con invalidación tras WebSocket, deduplicación y estados de carga/error.
3. **Fuente única de instancia/capacidades** (`/info` + `/webui`) para no mostrar botones muertos en Checks, Release, Chaos y “Eliminar todo”.
4. **Tipos generados desde OpenAPI** para los 20 endpoints y los schemas nuevos (checks, chaos, send, release, tags).
5. **Modelo de errores** que distinga 404 (mensaje podado), 413 (tamaño), 503 (saturación) y red.
6. **Formularios** para composer, release y chaos, con validación y accesibilidad.
7. **Tests** de las rutas críticas: scope de borrado, mark-read, capabilities, URL, composer.
8. **Lazy loading** para Ajustes, Checks, Composer y el panel de fuente.
9. **Preferencias locales** centralizadas (tema, densidad, página, timezone, mark-read, imágenes remotas).
10. **Documentación de la arquitectura real** del workbench, sin plantillas DDD que nadie usa.
11. **Tipado estricto explícito** (`strict: true`) en `tsconfig.app.json` y `tsconfig.node.json`; hoy no está declarado, aunque TS 7.0.2 lo aplica por defecto.

---

## 3. Recomendaciones

Criterio de clasificación: “Adoptar ahora” significa que la expansión planificada se apoya en ello y postergarlo encarece el resto; “Adoptar después” significa que resuelve un problema real pero no bloquea el primer corte; “Rechazar” significa que añade complejidad sin resolver un problema actual.

### 3.1 Adoptar ahora

| ID | Recomendación | Impacto | Coste aprox. | Riesgo | Archivos afectados |
|---|---|---|---|---|---|
| A1 | Router mínimo (`react-router-dom`) y estado de inbox en URL | Ajustes con URL propia, deep links, back/forward; elimina `replaceState` manual | 0.5–1 día | Medio-bajo: romper `?id` si no se migra con cuidado | `src/main.tsx`, `src/App.tsx`, `src/pages/InboxPage.tsx`, `src/features/inbox/useInbox.ts`, `src/app/AppShell.tsx`, `src/components/app-sidebar.tsx`, nuevo `src/app/router.tsx` |
| A2 | TanStack Query + módulos `src/api/*` + fábrica de query keys + puente WS | Elimina el ciclo manual de fetch, deduplica los dos `listMessages`, invalida tras eventos, estandariza carga/error | 1.5–2 días | Medio: keys/invalidaciones mal definidas producen doble fetch o datos obsoletos | `src/features/inbox/useInbox.ts`, `src/App.tsx`, `src/lib/mailpit.ts`, `src/lib/mailpitEvents.ts`, `src/main.tsx`, nuevos `src/api/*` |
| A3 | Tipos generados desde el OpenAPI de Mailpit (solo tipos) | 20 endpoints y 35 schemas tipados; evita drift en checks, chaos, send, release, tags | 0.5 día | Bajo-medio: el spec puede tener huecos o cambiar entre versiones | `package.json`, nuevo `src/api/mailpit-openapi.json`, nuevo `src/api/types.gen.ts`, `src/api/*` |
| A4 | Fuente única de instancia/capacidades (`/info` + `/webui`) | Gate correcto de relay, checks, chaos y “Eliminar todo”; un solo `/webui`; sin botones muertos | 0.5 día | Bajo: capacidades cacheadas quedan obsoletas si no se refrescan | `src/App.tsx`, `src/app/AppShell.tsx`, `src/components/app-sidebar.tsx`, nuevos `src/features/instance/*`, `src/features/settings/*` |
| A5 | Modelo de errores + estados compartidos | Copy correcto para 404/413/503/red; menos strings duplicados; estados “error con datos previos” | 0.5–1 día | Bajo: generalizar de más y perder contexto por operación | `src/api/errors.ts`, nuevo `src/components/ErrorState.tsx`, `src/components/InboxList.tsx`, `src/components/MessagePreview.tsx`, `src/features/settings/*` |
| A6 | Reorganización por features y división de `useInbox` | Ajustes/Checks/Composer no se acumulan en `src/components`; responsabilidades testeables | 0.5–1 día | Medio-bajo: churn de imports; hacerlo “move-as-you-touch” | `src/pages/InboxPage.tsx`, `src/components/InboxList.tsx`, `src/components/MessagePreview.tsx`, `src/components/MessageHeader.tsx`, `src/components/MessageInspector.tsx`, `src/features/inbox/*`, nuevos `src/features/mailbox`, `src/features/message` |
| A7 | RHF + Zod + `FormField` para composer, release y chaos | Validación inline, errores accesibles, campos dinámicos (destinatarios, tags, headers, adjuntos) | 1 día | Medio: usar RHF también para toggles simples sería sobrecoste | `package.json`, nuevo `src/components/ui/form-field.tsx`, nuevos `src/features/composer/*`, `src/features/settings/sections/ChaosSection.tsx`, `src/features/message/components/ReleaseDialog.tsx` |
| A8 | Vitest + RTL + jsdom y gate de tests | Protege migración de URL, mark-read, capabilities, composer; base para el resto | 0.5 día de setup + tests continuos | Bajo-medio: tests acoplados a implementación | `package.json`, `tsconfig.app.json`, nuevo `vitest.config.ts`, nuevo `src/test/setup.ts`, nuevo `src/test/render.tsx`, tests por feature |
| A9 | Bootstrap de tema antes del paint + fuentes self-hosted | Elimina FOUC; las fuentes cargan sin red externa y el workbench deja de depender de Google Fonts | 0.25 día | Bajo: peso de fuentes; elegir subsets latin | `index.html`, `src/main.tsx`, `src/index.css`, `src/styles/tokens.css`, `package.json` |
| A10 | Declarar `strict: true` en TypeScript (app y node) | Hace explícito y portable el modo estricto; evita que un cambio de versión lo desactive | 0.1 día | Bajo: no debería introducir errores nuevos con TS 7 | `tsconfig.app.json`, `tsconfig.node.json` |

#### A1. Router mínimo y URL state

**Problema real:** Ajustes tiene 8 secciones y necesita URL, back/forward y deep links. Hoy `useInbox` lee `?id` al montar y lo actualiza con `window.history.replaceState` (`useInbox.ts`), pero no hay navegación: atrás no cierra el mensaje y no existe una ruta para Ajustes.

**Cambio propuesto:**

```text
/                       → MailboxPage
/?tag=&q=&page=&pageSize=&id=  → estado de bandeja en URL
/ajustes                → redirect a /ajustes/apariencia
/ajustes/:section       → SettingsPage (sección validada)
*                       → redirect a /
```

- `AppShell` pasa a ser layout con `<Outlet />`.
- Filtros y búsqueda usan `replace` para no llenar el historial; seleccionar mensaje y cambiar de sección usan `push`.
- `useSearchParams` de React Router es suficiente; no hace falta `nuqs`.
- `RouteErrorBoundary` en la ruta raíz.
- Ajustes se carga con `React.lazy` cuando exista.

**Aceptación:** `/?id=<id>` abre el mensaje; atrás vuelve a la lista; `/ajustes/apariencia` funciona en frío; una sección inválida redirige; no queda ninguna llamada a `window.history.replaceState` para estado de UI.

#### A2. TanStack Query, módulos API y WS

**Problema real, con evidencia:**

- `useInbox` lanza `listMessages(LOAD_LIMIT)` en el efecto principal y otra vez en el efecto de “baseline” para el badge y `lastReceived` (`useInbox.ts`). En la bandeja sin filtro son dos requests idénticos.
- `useInbox` mantiene `cancelled`, `refreshToken`, `loading`, `error`, `detailLoading`, `detailError` a mano.
- `InboxPage` hace polling cada 4 s (`InboxPage.tsx`) mientras `App.tsx` también reacciona al WS y refresca `/info` con un debounce de 400 ms. Hay dos mecanismos de refresco compitiendo.
- `markRead` ajusta contadores con deltas (`unread`, `globalUnread`); un evento WS de `update` o un refetch pueden desincronizarlos. Es un bug latente, no hipotético.

**Cambio propuesto:**

- Un `QueryClient` con `retry: 1`, `refetchOnWindowFocus: false`, `staleTime: 5_000`, `gcTime: 5 * 60_000`; mutaciones `retry: 0`.
- `src/api/http.ts`: `request<T>(path, init)` con `AbortSignal`, `MailpitError` y lectura de error; sin retries propios.
- `src/api/messages.ts`, `instance.ts`, `tags.ts`, `checks.ts`, `egress.ts`: funciones finas, sin clases.
- `src/api/keys.ts`: fábrica tipada de keys; una sola fuente para invalidar.
- `src/app/realtime.tsx`: suscribe `subscribeMailpitEvents`, parchea `info` con `stats` e invalida `messages` con `new/update/delete/prune/truncate`; al reconectar invalida todo.
- Polling solo como fallback cuando el socket está cerrado (15 s), no en paralelo con WS.
- `markRead` como mutación optimista: cancela queries, snapshot, parchea `Read` de forma idempotente, revierte en error e invalida `info` al terminar.
- Guarda de paginación: si `total > 500`, mostrar “Viendo los últimos 500 de N” y no fingir que la ventana es todo el buzón.

**Aceptación:** una sola request `/messages` al cargar la bandeja sin filtro; una sola `/info`; un evento WS refresca la lista en menos de 500 ms; reconectar invalida; mark-read revierte al fallar; el detalle nunca muestra un mensaje que no corresponde a `?id`.

#### A3. Tipos generados desde OpenAPI

**Problema real:** `src/lib/mailpit.ts` (246 líneas) declara a mano `MailpitMessageSummary`, `MailpitMessageDetail`, `MailpitInfo`, `MailpitWebUiConfig`, checks, etc. La expansión añade checks, chaos, send, release y tags; el propio parity analysis identifica el riesgo de drift. El servidor local expone un OpenAPI de 85 KB con 20 paths y 35 schemas (verificado en `/api/v1/openapi.json`), incluidos `ChaosTriggers`, `HTMLCheckResponse`, `SendRequest` y `ReleaseRequest`.

**Cambio propuesto:**

- Guardar el spec fijado a la versión de Mailpit usada (v1.34.1) en `src/api/mailpit-openapi.json`.
- Script `pnpm gen:api`: `openapi-typescript src/api/mailpit-openapi.json -o src/api/types.gen.ts`.
- Alias de dominio en `src/api/types.ts`: `export type MessageSummary = components["schemas"]["MessageSummary"]`, etc.
- No generar cliente: las funciones fetch siguen siendo explícitas para controlar URL, `tz`, CSP y errores.

**Aceptación:** `pnpm gen:api` es determinista; todos los endpoints actuales y nuevos usan tipos generados; no hay `any` en `src/api`; el build sigue verde.

#### A4. Fuente única de instancia/capacidades

**Problema real:** el parity analysis exige que Ajustes, Checks, Release, Chaos y “Eliminar todo” sepan qué está disponible. Si cada pantalla consulta `/webui`, aparecen incoherencias y requests duplicados. Hoy `App.tsx` solo consulta `/info`; `/webui` no se usa.

**Cambio propuesto:**

- `src/features/instance/queries.ts` con `useInfo()` (`staleTime: 30_000`) y `useWebUi()` (`staleTime: 5 * 60_000`).
- `useCapabilities()` deriva un objeto estable: `relayEnabled`, `spamAssassin`, `rspamd`, `chaosEnabled`, `duplicatesIgnored`, `hideDeleteAllButton`, `version`, `latestVersion`.
- **No crear un React Context**: el cache de Query es la fuente única; un hook compartido evita el provider extra. Si más adelante hace falta un estado derivado con WS, se añade un hook, no un store.
- La shell consume `useInfo()` para estado/versión; Ajustes › Mailpit/Entrega y los gates de Checks/Release/Chaos consumen `useCapabilities()`.
- Cada control declara su origen: `Local`, `Mailpit · solo lectura`, `Mailpit · en vivo` (regla del parity analysis).

**Aceptación:** una sola request `/webui` por sesión/TTL; con `MessageRelay.Enabled = false`, Release aparece deshabilitado con razón y enlace a Ajustes › Entrega; con `ChaosEnabled = false`, Chaos no permite guardar; con `HideDeleteAllButton = true`, “Eliminar todo” no se ofrece; ninguna pantalla consulta `/webui` por su cuenta.

#### A5. Modelo de errores y estados

**Problema real:** `useInbox` tiene un `errorMessage` local; las páginas futuras repetirían el patrón. `MailpitError` ya tiene `status`, pero no se usa para distinguir 404/413/503. El plan incluye operaciones donde esos códigos son normales (mensaje podado, adjunto demasiado grande, Mailpit saturado).

**Cambio propuesto:**

- `src/api/errors.ts` con `describeMailpitError(error, context)`:

| Situación | Copy propuesto |
|---|---|
| 404 en mensaje | “El mensaje ya no existe. Puede haber sido eliminado o podado.” |
| 404 en release/check | “El mensaje ya no está disponible; actualiza la bandeja.” |
| 413 en send/adjunto | “El mensaje supera el tamaño máximo de Mailpit.” |
| 503 | “Mailpit está ocupado. Reintenta en unos segundos.” |
| 400/422 | Mensaje del servidor, sin prefijo genérico |
| Red / fetch fallido | “No se pudo conectar con Mailpit en `<URL>`.” |

- `ErrorState` compartido con `title`, `message`, `onRetry`; adaptar el de `mi-proyecto/apps/console/src/core/components/error-state.tsx` al contrato visual del workbench.
- Distinguir tres estados: carga inicial (skeleton), refetch con datos (banner sutil + `aria-busy`), error sin datos (`ErrorState`).
- En `ConfirmDialog`, asociar el contenido visible al diálogo con `aria-describedby`; hoy el `AlertDialogDescription` es genérico y el detalle real queda fuera.
- Toasts solo para mutaciones; los errores de lectura se quedan en la superficie.

**Aceptación:** los cuatro códigos tienen copy propio y test; un error de red no borra la lista existente; el detalle 404 limpia la selección y ofrece volver.

#### A6. Features y división de `useInbox`

**Problema real:** `src/pages/InboxPage.tsx` tiene 526 líneas y `useInbox.ts` 273. La expansión añadiría checks, tags, adjuntos, composer y release a los mismos archivos o a `src/components`, que ya tiene 31 archivos (23 de ellos primitivas `ui/`). El console demuestra que `features/<dominio>/{pages,components,hooks,schemas,lib}` escala mejor que una carpeta global.

**Cambio propuesto:** mover “a medida que se toca”, no en un big bang:

```text
features/mailbox/   lista, toolbar, scope, paginación, bulk actions
features/message/   preview, header, inspector, source, adjuntos
features/checks/    html, links, spam
features/composer/  crear mensaje
features/settings/  página y secciones
features/instance/  info, webui, capabilities
features/taxonomy/  tags, reasignación
```

- `useInbox` se divide por responsabilidad: `useMailbox` (lista + URL), `useMessageDetail` (detalle + headers), `useMessageActions` (mark read, delete, bulk). No crear una capa de “use cases”.
- `src/components/ui/*` sigue siendo el kit compartido; `src/lib/*` sigue siendo utilidades puras.
- No copiar `features/feature.template` ni los barrels obligatorios.

**Aceptación:** no se añaden componentes de inbox a `src/components`; cada feature tiene sus tests; las importaciones entre features solo ocurren en páginas de composición, no en hooks internos.

#### A7. Formularios

**Problema real:** el composer tendrá destinatarios dinámicos, tags, headers restringidos, adjuntos base64 y límites (100 tags, 413); release necesita destinatarios y resumen; chaos necesita códigos 400–599 y probabilidad 0–100. Sin RHF, el estado y la validación se dispersan.

**Cambio propuesto:**

- `react-hook-form`, `zod`, `@hookform/resolvers`.
- `src/components/ui/form-field.tsx` adaptado del console: `Label`, `aria-invalid`, `aria-describedby`, error y descripción.
- Un schema por feature: `features/composer/schema.ts`, `features/message/schema.ts` (release), `features/settings/sections/chaos-schema.ts`.
- RHF solo donde hay formulario real. Ajustes de toggles/selects persisten al cambiar, sin RHF y sin botón “Guardar” global.
- Validación de composer: al menos un destinatario, From obligatorio, HTML o texto, tags ≤ 100, headers restringidos bloqueados con explicación.
- Chaos: código entero 400–599 y probabilidad 0–100; el “switch maestro” es una acción que pone los tres a 0, no un campo del API.

**Aceptación:** errores inline accesibles; no se envía con campos inválidos; 413 y 503 tienen copy propio; el formulario no pierde datos al cambiar de pestaña; los toggles de Ajustes no usan RHF.

#### A8. Tests

**Problema real:** hoy no hay runner ni tests. La migración a router/Query/capabilities toca exactamente la lógica que más se rompe en silencio.

**Cambio propuesto:**

- Vitest 4 + jsdom + `@testing-library/react` + `jest-dom`; `test-setup.ts` con `matchMedia`, `ResizeObserver`, `scrollIntoView` (mismo enfoque que el console).
- `test/render.tsx` con `QueryClient` nuevo por test y `MemoryRouter`; `retry: false`, `gcTime: 0`.
- Excluir specs de `tsconfig.app.json` (como hace el console) y incluirlos en `vitest.config.ts`; así el build no depende de testing library.
- Prioridad de tests:
  1. Puros: `src/lib/tags.ts`, `src/lib/format.ts`, `src/api/keys.ts`, `src/api/errors.ts`.
  2. Hook: `useMailbox` (scope, paginación, clamp), `useMessageActions` (optimista + rollback), `useCapabilities` (gates).
  3. Componente: composer (validación), settings (navegación), confirmación de borrado (scope).
- Mockear el límite `src/api/*` con `vi.mock`, no `fetch` interno ni Query. MSW queda para “después”, cuando haya flujos que crucen varios endpoints.
- `pnpm check` sigue siendo lint + typecheck + build; añadir `pnpm test` como gate separado (o incluirlo en `check` cuando la suite sea estable).

**Aceptación:** `pnpm test` verde; los tests fallan si se rompe el scope de borrado, el rollback de mark-read o un gate de capability; no hay snapshots de implementación.

#### A9. Tema y fuentes

**Problema real:** `index.html` carga Outfit y JetBrains Mono desde Google Fonts; el workbench se presenta como herramienta local y el README promete un entorno local. Además, el tema se aplica en un `useEffect` (`App.tsx`) después del primer paint, lo que puede producir un flash si el tema guardado es claro y el CSS base es oscuro.

**Cambio propuesto:**

- `@fontsource-variable/outfit` y `@fontsource-variable/jetbrains-mono`; importar en `src/index.css`; eliminar los `<link>` externos y los `preconnect`.
- Script inline mínimo en `index.html` que lea `wb.theme` y aplique `data-theme` antes de cargar React; `App.tsx`/`PreferencesProvider` mantienen la sincronización.
- Mantener `lang="es"` (ya correcto) y los tokens actuales.

**Aceptación:** la app carga fuentes sin red externa; no hay flash de tema al recargar con tema claro; el build no incluye requests a Google Fonts.

### 3.2 Adoptar después

| ID | Recomendación | Impacto | Coste | Riesgo | Archivos |
|---|---|---|---|---|---|
| B1 | Lazy loading de Ajustes, Checks, Composer y `SourcePanel` | Saca `highlight.js` y las superficies nuevas del chunk inicial | 0.5–1 día | Suspense con flicker si el fallback no está cuidado | `src/app/router.tsx`, `src/components/MessagePreview.tsx`, `src/components/SourcePanel.tsx`, `src/features/checks/*` |
| B2 | Paginación de servidor cuando `total > 500` | Corrección en buzones grandes; la guarda de 500 deja de ser un techo silencioso | 1 día | Cambia keys/URL y el clamp local | `src/api/messages.ts`, `src/features/mailbox/hooks/useMailbox.ts`, `src/components/InboxList.tsx` |
| B3 | MSW o contract tests de integración | Valida payloads reales de checks/send/release sin mockear módulos | 1 día | Mantenimiento de handlers | `src/test/*`, tests de flujos |
| B4 | React Compiler | Menos memo manual si el profiling muestra rerenders caros | 0.5 día | Añade pipeline Babel y tiempo de build | `vite.config.ts`, `package.json` |
| B5 | Auditoría a11y automatizada (axe) | Detecta regresiones en Ajustes/Checks | 0.5 día | Falsos positivos y ruido | tests de componentes |
| B6 | Sincronización de preferencias entre pestañas y migración versionada | Coherencia si el usuario abre dos pestañas | 0.25 día | Complejidad de `storage` events | `src/app/preferences.tsx`, `src/lib/prefs.ts` |

B1 puede adelantarse a “ahora” para `SourcePanel` si el bundle inicial sigue por encima del objetivo después de A2/A3. B2 no debe hacerse antes de tener la guarda visible: primero se dice la verdad al usuario, después se implementa la página de servidor.

### 3.3 Rechazar con razón

En las recomendaciones rechazadas, `Archivos` queda en `—` porque la decisión es no tocar el workbench; el coste de adopción sería el que se indica en la columna `Coste`.

| ID | Rechazo | Razón | Impacto de no adoptarlo | Coste | Archivos | Riesgo aceptado | Revisar si… |
|---|---|---|---|---|---|---|---|
| C1 | Plantilla DDD (`application/domain/infrastructure/presentation`, containers, repositories) | El propio console no la usa: solo existe en `features/feature.template`; añade 4 capas y un container para un solo backend y un solo cliente | Se mantiene el código directo y testeable | 0 | — | Duplicar lógica si algún día hay más de un backend | Aparece un segundo consumidor o una lógica de dominio reutilizable de verdad |
| C2 | Store global (Redux, Zustand, Jotai) | Query cubre estado de servidor; URL cubre navegación; `useState` cubre UI local; no hay estado compartido complejo | Menos sincronización manual | 0 | — | Re-renders localizados en componentes grandes | Un estado cruza 5+ superficies y no es servidor ni URL |
| C3 | SDK/paquete con clases, DI y publicación | Un solo consumidor; los módulos `src/api/*` resuelven lo mismo sin build, versión ni release | Menos infraestructura | 0 | — | Repetir algún helper entre módulos | Se comparte la capa con otra app o un CLI |
| C4 | Framework i18n | Una sola locale; el copy ya está en español neutro; centralizarlo en un catálogo añade churn y claves | Menos indirección | 0 | — | Copy duplicado en algunos componentes | Hay una segunda locale real o traducción externa |
| C5 | `nuqs` | `useSearchParams` de React Router cubre 4–5 parámetros; `nuqs` añade adapter y parsers | Menos dependencias | 0 | — | Parseo manual de page/pageSize | El estado de URL crece a productos de filtros complejos |
| C6 | `framer-motion` | El workbench ya tiene animaciones CSS y `prefers-reduced-motion`; no hay transiciones de página que lo justifiquen | Menos peso | 0 | — | Menos variedad de motion | Se necesita layout animation o gesture complejo |
| C7 | Librería de gráficas (`recharts` u otra) | El parity analysis pide barras y tablas, no gráficas; una librería añade peso y otra gramática visual | Menos bundle | 0 | — | Implementar barras apiladas a mano | Aparece una gráfica interactiva con requisitos reales |
| C8 | Cliente API generado desde OpenAPI | Los tipos generados bastan; un cliente generado oculta URL, `tz`, CSP, errores y el proxy | Menos magia | 0 | — | Escribir funciones fetch explícitas | El contrato cambia tanto que mantener funciones es inviable |
| C9 | Wrapper genérico `<QueryState>` o `useApi` | Cada superficie tiene estados distintos (lista con datos previos, detalle 404, check efímero); un wrapper los aplana | Menos abstracción | 0 | — | Algún boilerplate repetido | Se repite exactamente el mismo estado en 5+ pantallas |
| C10 | Storybook / Playwright / matriz E2E en este corte | No hay librería de componentes compartida ni flujos multiusuario; el coste de mantenimiento supera el valor | Menos infraestructura | 0 | — | Menos cobertura visual | El kit se comparte o los flujos de release/chaos se vuelven críticos |
| C11 | Service worker o cola de escritura offline | El workbench es local; si Mailpit no está, no hay backend que reciba la escritura; una cola promete algo que no se puede cumplir | Menos complejidad | 0 | — | El usuario ve errores claros al escribir sin conexión | Se soporta un modo demo con backend propio |
| C12 | Migración a Prettier/Biome | Hoy no hay formatter y el código es consistente; añadir otro tool genera un diff masivo | Se evita churn | 0 | — | Formato dependiente del editor | El equipo crece o aparecen diferencias sistemáticas |

> Actualización 2026-12-11: la segunda locale real ya existe (inglés para distribución
> upstream/comunitaria). **C4 queda superado** y se activa i18n según **E1** del
> [`decision-log.md`](./decision-log.md). Ver el plan en
> [`upstream-contribution.md`](./upstream-contribution.md) §4.1.

---

## 4. Arquitectura objetivo del workbench (sin backend)

### 4.1 Principios

1. **El estado de servidor vive en Query; el de navegación en la URL; el local transversal en un único `PreferencesProvider`; el de UI efímero en el componente.** No hay un store adicional.
2. **Una sola fuente de capacidades.** `/info` y `/webui` se consultan una vez y se comparten por cache; ninguna pantalla adivina si relay, spam o chaos están disponibles.
3. **Cada capa nueva debe eliminar una duplicación demostrada.** No se añaden capas “por si acaso”.
4. **Los features poseen su UI, sus queries y sus schemas.** Lo compartido es `components/ui`, `lib` y `api`.
5. **Las acciones con consecuencia se confirman y no se reintentan solas.** Send y release son mutaciones con `retry: 0`.

### 4.2 Estructura propuesta

```text
src/
  app/
    AppShell.tsx          # layout, header, Outlet
    AppSidebar.tsx        # navegación, tags, estado de conexión
    router.tsx            # /, /ajustes/:section, error boundary
    providers.tsx         # QueryClient, Preferences, Tooltip, Toaster
    realtime.tsx          # puente WS -> Query
  api/
    http.ts               # request, MailpitError, AbortSignal
    errors.ts             # describeMailpitError
    keys.ts               # fábrica tipada de query keys
    types.gen.ts          # generado por openapi-typescript
    types.ts              # aliases de dominio
    messages.ts           # list/search/detail/headers/read/delete
    urls.ts               # preview/raw/attachment/thumb/UI links
    instance.ts           # info/webui
    tags.ts               # tags y reasignación
    checks.ts             # html/link/sa/rspamd
    egress.ts             # send/release
  features/
    mailbox/
      MailboxPage.tsx
      components/InboxList.tsx
      components/InboxToolbar.tsx
      hooks/useMailbox.ts
      hooks/useMessageActions.ts
      lib/scope.ts
    message/
      schema.ts            # release
      components/MessagePreview.tsx
      components/MessageHeader.tsx
      components/Inspector.tsx
      components/HeadersPanel.tsx
      components/SourcePanel.tsx
      hooks/useMessageDetail.ts
    checks/
      ChecksTab.tsx
      hooks/useHtmlCheck.ts
      hooks/useLinkCheck.ts
      hooks/useSpamCheck.ts
      components/*
    composer/
      CreateMessageSheet.tsx
      schema.ts
      hooks/useCreateMessage.ts
      components/*
    settings/
      SettingsPage.tsx
      sections/AppearanceSection.tsx
      sections/MailboxSection.tsx
      sections/MailpitSection.tsx
      sections/DeliverySection.tsx
      sections/ChecksSection.tsx
      sections/TagsSection.tsx
      sections/ChaosSection.tsx
      sections/chaos-schema.ts
      sections/AboutSection.tsx
      navigation.ts
    instance/
      queries.ts          # useInfo, useWebUi
      capabilities.ts     # useCapabilities
    taxonomy/
      hooks/useTags.ts
      components/TagEditor.tsx
      components/ReassignProjectDialog.tsx
  components/
    ui/                   # primitivas shadcn (incl. form-field.tsx)
    ConfirmDialog.tsx
    ErrorState.tsx
  lib/
    format.ts
    tags.ts
    prefs.ts
    utils.ts
  styles/
    tokens.css
    base.css
    highlight.css
```

No hay `application/`, `domain/`, `infrastructure/`, `container.ts` ni repositorios. Tampoco hay un paquete `src/sdk`.

### 4.3 Reglas de dependencia

```text
app        -> features, api, lib, components/ui
features   -> api, lib, components/ui
api        -> lib (errores/utilidades), tipos generados
components/ui -> lib
```

- Un feature no importa `app`.
- La composición entre features ocurre en páginas de composición (`SettingsPage`, `MailboxPage`), no en hooks internos.
- Si dos features se importan mutuamente, el límite está mal: mover lo compartido a `lib` o `api`.
- No se exige un `index.ts` por feature hasta que haya un consumidor externo; los barrels preventivos son YAGNI.

### 4.4 Routing

| Ruta | Contenido | Estado |
|---|---|---|
| `/` | Bandeja maestro-detalle | `?tag`, `?q`, `?page`, `?pageSize`, `?id` |
| `/ajustes` | Redirect a `/ajustes/apariencia` | — |
| `/ajustes/:section` | Ajustes con subnavegación | Sección validada contra `navigation.ts` |
| `*` | Redirect a `/` | — |

Reglas:

- `AppShell` es el layout; `MailboxPage` y `SettingsPage` son hijos.
- `RouteErrorBoundary` en la ruta raíz.
- Ajustes se carga con `React.lazy`; el resto del shell no.
- Filtros/búsqueda: `replace`; selección de mensaje y sección: `push`.
- En móvil, la subnavegación de Ajustes pasa a tabs horizontales con `<nav aria-label="Secciones de ajustes">` y enlaces reales; no se simulan tabs ARIA sobre navegación.

### 4.5 Capa de datos, fetch y caché

El proxy de Vite (`/api`, `/view` y WebSocket) sigue siendo la única puerta a Mailpit; `src/api/http.ts` usa rutas relativas y no hay backend intermedio.

**QueryClient:**

```ts
new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5_000,
      gcTime: 5 * 60_000,
    },
    mutations: { retry: 0 },
  },
})
```

**Matriz de cache:**

| Query key | Endpoint | `staleTime` | Invalidación / refresco |
|---|---|---|---|
| `instance.info` | `/api/v1/info` | 30 s | Evento WS `stats` parchea; mutaciones de mensajes/tags invalidan |
| `instance.webui` | `/api/v1/webui` | 5 min | Entrada a Ajustes, botón “Actualizar”; sin WS |
| `messages.list(scope)` | `/api/v1/messages` o `/api/v1/search` | 5 s | WS `new/update/delete/prune/truncate`; mutaciones de mensajes |
| `messages.detail(id)` | `/api/v1/message/{id}` | 30 s | WS `update`; delete lo elimina |
| `messages.headers(id)` | `/api/v1/message/{id}/headers` | 5 min | Delete lo elimina |
| `messages.raw(id)` | `/api/v1/message/{id}/raw` | 5 min | Bajo demanda; delete lo elimina |
| `messages.text(id)` | `/view/{id}.txt` | 5 min | Bajo demanda |
| `tags.list` | `/api/v1/tags` | 30 s | Mutaciones de tags; rename/delete |
| `chaos` | `/api/v1/chaos` | 0 | Entrada a Ajustes y guardado; sin WS |
| `checks.html(id)` | `/api/v1/message/{id}/html-check` | 0 | Al entrar en la sub-tab HTML; “Recalcular” fuerza un snapshot; plataformas en cliente; `retry: 0` |
| `checks.links(id, follow)` | `/api/v1/message/{id}/link-check` | Infinita en sesión | Solo al pulsar; cambiar `follow` invalida el resultado; `retry: 0` |
| `checks.spam(id, kind)` | `/api/v1/message/{id}/sa-check` o `/rspamd-check` | Infinita en sesión | Al entrar en la sub-tab Spam si hay servicio; selector SA/Rspamd; `retry: 0` |
| `egress.send` | `POST /api/v1/send` | — | Mutación; invalida `messages` e `instance.info` |
| `egress.release` | `POST /api/v1/message/{id}/release` | — | Mutación; no invalida; solo toast “Aceptado” |

**Reglas de fetch:**

- `messages.list(scope)` normaliza tag, query y timezone en `scope`; cambiar cualquiera invalida la lista y vuelve a la página 1.
- `request<T>` acepta `AbortSignal`; `queryFn` lo pasa a `fetch`. Query cancela al cambiar de key o desmontar; desaparecen los flags `cancelled` manuales.
- `searchMessages` recibe `tz` desde preferencias; hoy está fijo en `'UTC'` (`src/lib/mailpit.ts`). `formatDate`/`formatDateTime` deben recibir `timeZone` (cacheando el `Intl.DateTimeFormat` por zona) para que la visualización coincida con la búsqueda.
- No hay retry para `send`, `release`, `chaos` ni checks: son caros o no idempotentes.
- La guarda de 500 se implementa en la lista: si `total > 500`, banner “Viendo los últimos 500 de N” y un enlace a la paginación de servidor cuando exista.

**WS:**

- `src/app/realtime.tsx` se monta una vez en la shell.
- `stats` → `setQueryData(keys.info, patch)`.
- `new/update/delete/prune/truncate` → invalidación con debounce de 250 ms para no inundar.
- `onOpen` tras reconexión → `invalidateQueries()` completo; Mailpit no reenvía eventos perdidos.
- Si el socket está cerrado, polling de 15 s como fallback; si está abierto, no hay polling de lista.

**Contadores:**

- No usar deltas manuales. `markRead` parchea `Read` de forma idempotente y, al terminar, invalida `info`; los totales se recalculan desde la fuente.
- `stats` del WS actualiza `info`; no se suman ni restan contadores a mano.

### 4.6 Contexto único de capacidades

**Decisión:** no crear un `CapabilitiesProvider`. El cache de Query es la fuente única y `useCapabilities()` es el único punto de lectura. Un Context añadiría un provider y un estado duplicado sin resolver nada. Es distinto de `PreferencesProvider`: las preferencias son estado local compartido que no vive en ningún servidor; las capacidades ya viven en Query.

```ts
// features/instance/capabilities.ts
export function useCapabilities() {
  const info = useQuery({ queryKey: keys.info, queryFn: getInfo, staleTime: 30_000 })
  const webui = useQuery({ queryKey: keys.webui, queryFn: getWebUiConfig, staleTime: 5 * 60_000 })

  return {
    info: info.data,
    relayEnabled: Boolean(webui.data?.MessageRelay.Enabled),
    spamAssassin: Boolean(webui.data?.SpamAssassin),
    rspamd: Boolean(webui.data?.Rspamd),
    chaosEnabled: Boolean(webui.data?.ChaosEnabled),
    duplicatesIgnored: Boolean(webui.data?.DuplicatesIgnored),
    hideDeleteAllButton: Boolean(webui.data?.HideDeleteAllButton),
    isLoading: info.isLoading || webui.isLoading,
    isError: info.isError || webui.isError,
  }
}
```

**Gates:**

| Capacidad | Consumidor | Comportamiento si falta |
|---|---|---|
| Relay | Release | Acción deshabilitada con razón y enlace a Ajustes › Entrega |
| SpamAssassin/Rspamd | Checks › Spam | Tab oculta; Ajustes › Checks explica por qué |
| Chaos | Ajustes › Chaos y banner | Formulario deshabilitado; banner no se muestra |
| `HideDeleteAllButton` | Acciones de bandeja | “Eliminar todo” no se ofrece |
| `DuplicatesIgnored` | Ajustes › Mailpit | Se explica por qué un fixture no aparece dos veces |

Cada ajuste muestra su origen: `Local`, `Mailpit · solo lectura` o `Mailpit · en vivo`. La UI nunca promete escritura donde la API no la tiene.

### 4.7 Errores y estados

| Situación | Estado de Query | UI |
|---|---|---|
| Carga inicial de lista | `isPending` sin datos | Skeleton de filas |
| Refetch con datos | `isFetching && data` | Lista atenuada + banner “Actualizando…” con `aria-busy` |
| Error sin datos | `isError && !data` | `ErrorState` con “Reintentar” |
| Error con datos previos | `isError && data` | Banner “No se pudo actualizar; mostrando la última lista” + reintento |
| Detalle 404 | `isError` 404 | Vacío “El mensaje ya no existe”; limpiar `?id` |
| Send 413 | Error de mutación | Error inline en el composer; no cerrar el sheet |
| Mailpit 503 | Error de mutación | Toast con “Reintentar” manual; no retry automático |
| WS cerrado | `live = false` | Chip “polling” en la sidebar; polling fallback |
| Offline | Fetch falla | Banner de conexión; escrituras deshabilitadas con razón |

Reglas:

- Los errores de lectura se muestran en la superficie, no solo en toast.
- Los errores de mutación se muestran en el formulario o en toast con acción.
- No usar “Algo salió mal” cuando se conoce el código y la operación.
- El detalle nunca renderiza datos de un `id` anterior; el estado se deriva de `detail.ID === selectedId`.

### 4.8 Formularios

- RHF + Zod + `FormField` para composer, release y chaos.
- Schemas por feature, no un registry global.
- Ajustes locales (tema, densidad, página, timezone, mark-read, imágenes remotas) persisten al cambiar; sin botón “Guardar” global.
- Chaos y Tags tienen CTA propio porque escriben en Mailpit.
- Composer: From obligatorio; To/Cc/Bcc/Reply-To con chips; al menos texto u HTML; tags ≤ 100; headers restringidos bloqueados con explicación; adjuntos base64 con `ContentID` opcional; copy “Se guarda directamente en Mailpit; no pasa por SMTP ni por chaos”.
- Release: destinatarios con chips, resumen de configuración efectiva y bloque “Qué cambia”; CTA primario con advertencia; resultado “Aceptado”, nunca “Entregado”.
- Confirmaciones destructivas: mantener el phrase input del workbench (`ConfirmDialog`), pero asociar el contenido visible con `aria-describedby` y devolver el foco al disparador.

### 4.9 Preferencias locales

`src/app/preferences.tsx` + `src/lib/prefs.ts`:

```ts
type Preferences = {
  theme: 'dark' | 'light'
  density: 'comfortable' | 'compact'
  reducedMotion: boolean
  pageSize: 50 | 100 | 200
  markReadOnOpen: boolean
  timezone: string          // IANA
  remoteImages: boolean
}
```

- Clave `wb.prefs.v1`; merge con defaults; guardas simples ante JSON corrupto.
- El tema se aplica antes del paint desde `index.html`.
- Sin sincronización entre pestañas en este corte (B6).
- La timezone se pasa a `/search` y a los formateadores; no se mezcla con la configuración de Mailpit.

### 4.10 Testing

| Nivel | Qué se prueba | Herramienta |
|---|---|---|
| Unidad | tags, format, scope, errors, keys, prefs | Vitest |
| Hook | `useMailbox`, `useMessageActions`, `useCapabilities` | Vitest + RTL `renderHook` + QueryClient |
| Componente | composer, settings, confirmación, gates | RTL + `user-event` |
| Integración | flujos send/release/checks con payloads reales | MSW (después) |
| E2E | no en este corte | — |

- Un `QueryClient` nuevo por test; nunca compartir cache entre tests.
- Mockear `src/api/*` con `vi.mock`, no `fetch` ni Query.
- Tests de accesibilidad por rol (`getByRole`) y de comportamiento; evitar snapshots.
- Cobertura prioritaria: scope de borrado, mark-read/rollback, capabilities, URL, validación del composer.

### 4.11 Tipos generados desde OpenAPI

- `src/api/mailpit-openapi.json` fijado a Mailpit v1.34.1.
- `pnpm gen:api` → `src/api/types.gen.ts`.
- `src/api/types.ts` exporta aliases de dominio para que la UI no dependa de nombres de schema.
- No se genera cliente; `src/api/http.ts` sigue siendo la única puerta de red.
- Si el spec cambia, el diff del archivo generado es la señal; no se edita a mano.

### 4.12 Performance y accesibilidad

- **Inicial:** inbox + shell. **Lazy:** Ajustes, Checks, Composer y `SourcePanel` (highlight.js).
- Medir con `vite build` antes/después; no imponer un número sin baseline. Objetivo: `highlight.js` y las superficies nuevas fuera del chunk inicial.
- No añadir React Compiler hasta que el profiling muestre un problema; el workbench no tiene la presión de una app multiusuario.
- A11y: `aria-busy` en listas/tablas durante refetch; `aria-sort` si se añaden tablas ordenables; `role="status"` en checks en curso; foco inicial seguro en diálogos; `aria-describedby` en errores; `prefers-reduced-motion` ya está implementado en `src/styles/base.css`, `src/styles/tokens.css` y `src/features/inbox/inbox.css`.
- El iframe del preview mantiene la CSP del proxy; las imágenes remotas se cargan solo con una acción explícita y un flag por respuesta, nunca relajando la CSP global.

### 4.13 Balance YAGNI

| Pieza nueva | Problema que resuelve | Sin ella |
|---|---|---|
| Router | Ajustes con URL, deep links, back/forward | Condicionales y `replaceState`; Ajustes sin enlace |
| Query | 15+ recursos, invalidación WS, deduplicación | Más efectos manuales y contadores divergentes |
| `api/keys.ts` | Invalidación consistente | Strings duplicados y drift |
| Módulos `api/*` | 20 endpoints y errores por dominio | Un archivo de 600+ líneas |
| Tipos generados | Contrato de 35 schemas | Tipos a mano y drift en checks/chaos/send |
| `useCapabilities` | Gates de relay/spam/chaos/delete | Botones muertos o `/webui` por pantalla |
| `PreferencesProvider` | 7 preferencias transversales | `localStorage` disperso y flash de tema |
| RHF + Zod | Composer/release/chaos | Validación ad hoc y errores sin asociar |
| Vitest | Cero tests en rutas críticas | Regresiones silenciosas en la migración |
| Lazy chunks | Bundle inicial con highlight.js | Primer paint más lento |

| Rechazado | Por qué no compensa |
|---|---|
| DDD, containers, repositories | Una sola implementación y un solo backend; el console no lo usa |
| Store global | Query + URL + `useState` cubren los tres tipos de estado |
| SDK/DI | Un solo consumidor; módulos finos bastan |
| i18n | Una sola locale; coste de claves y catálogo |
| `nuqs` | `useSearchParams` cubre 5 parámetros |
| framer-motion | CSS + reduced motion ya resuelven |
| recharts | El parity analysis pide barras y tablas |
| Cliente generado | Los tipos generados bastan; el fetch explícito controla `tz`/CSP/errores |

---

## 5. Plan de migración por slices

Cada slice debe dejar `pnpm check` verde (lint + typecheck + build), `pnpm test` verde cuando exista, y un smoke manual del flujo tocado. Los tiempos son orientativos para una persona.

| Slice | Alcance | Criterios de aceptación | Gate |
|---|---|---|---|
| **S0. Guardrails** | `strict: true` explícito; Vitest + RTL + jsdom; `test` script; bootstrap de tema; fuentes self-hosted; `gen:api` script | `pnpm typecheck` verde; `pnpm test` corre; `pnpm check` verde; no hay requests a Google Fonts; el tema no hace flash | Build + test |
| **S1. API y tipos** | Extraer `lib/mailpit.ts` a `src/api/*`; generar `types.gen.ts`; aliases; sin cambiar comportamiento | Typecheck/build; smoke de listar, buscar, abrir, marcar leído, borrar; mismos endpoints; sin `any` | Build + smoke |
| **S2. Router y URL** | `createBrowserRouter`, `AppShell` con `Outlet`, `/?tag=&q=&page=&pageSize=&id=`, `/ajustes` placeholder | Deep link `?id`; atrás/adelante; filtros en URL; no queda `replaceState` de UI; sección inválida redirige | Build + test de URL |
| **S3. Query inbox** | QueryClient, `useMailbox`, `useMessageDetail`, `useMessageActions`, WS bridge, polling fallback, guarda 500 | Una sola request de lista; una sola `/info`; WS refresca; reconectar invalida; mark-read revierte; detalle no stale | Test de hooks + smoke de red |
| **S4. Capacidades y errores** | `useInfo`, `useWebUi`, `useCapabilities`, `ErrorState`, `describeMailpitError`, gates | Un solo `/webui`; relay/chaos/delete-all deshabilitados con razón; 404/413/503 con copy propio | Test de gates + error |
| **S5. Ajustes shell + preferencias** | `/ajustes/:section`, `navigation.ts`, `PreferencesProvider`, Apariencia y Bandeja | 8 secciones navegables; prefs persisten; sin botón Guardar global; móvil con tabs; origen `Local` visible | Test de settings + smoke |
| **S6. Ajustes instancia** | Mailpit, Entrega, Acerca de; solo lectura; estados offline/stale | Chips de origen; sin controles de escritura falsos; datos de `/info` y `/webui`; enlace a docs | Smoke + test de estados |
| **S7. Mensaje y checks** | Adjuntos enriquecidos, raw, texto, unsubscribe; tab Checks lazy; HTML/links/spam | Los checks no se ejecutan al abrir el mensaje; HTML y Spam se piden al entrar en su sub-tab; enlaces solo con acción explícita; SKIP con razón; 413/404; sin auto-run de enlaces | Test de checks + smoke |
| **S8. Composer** | RHF + Zod + `FormField`; sheet; adjuntos; tags; headers | Validación inline; 413/503; tag de proyecto preseleccionado; mensaje nuevo aparece y se selecciona; copy “no pasa por SMTP” | Test de composer + smoke |
| **S9. Tags** | Editor por mensaje, reasignación, Ajustes › Tags | `PUT` envía lista completa; undo; proyecto desconocido con reparación; rename invalida filtro | Test de mutaciones + smoke |
| **S10. Release y chaos** | Diálogo de release; formularios de chaos; banner | Release solo con relay; “Aceptado”; sin retry; chaos guarda y actualiza banner; gates correctos | Test de gates + smoke |
| **S11. Hardening** | Tests de regresión, lazy chunks, a11y, docs | Rutas críticas cubiertas; bundle inicial sin highlight.js/checks; `aria` revisado; README/DESIGN actualizados | Build + test + revisión manual |

**Orden y dependencias:**

- S0–S4 son cimientos; no añaden producto visible salvo mejoras de robustez.
- S5–S10 siguen el parity analysis: leer y explicar antes de escribir; release/chaos al final porque tienen efectos fuera del workbench.
- La reorganización por features (A6) se hace “move-as-you-touch” dentro de S1–S10; no hay un slice de renombrado masivo.
- B1 (lazy) se puede adelantar a S7/S8 si el bundle crece antes de S11.

**Definición de terminado por slice:**

1. `pnpm lint`, `pnpm typecheck` y `pnpm build` verdes.
2. Tests nuevos o actualizados para la lógica del slice.
3. Smoke manual del flujo, incluido el estado de error.
4. Documentación actualizada si cambia una regla de producto o una ruta.
5. Sin archivos nuevos en `src/components` que pertenezcan a un feature.

---

## 6. Non-goals y riesgos

### 6.1 Non-goals explícitos

- **Backend propio, base de datos o persistencia remota.** El workbench sigue siendo un cliente de Mailpit.
- **Autenticación, multiusuario, workspaces o permisos.** No hay backend que los sostenga.
- **SSR/Next.js.** La app es una SPA local; el router debe funcionar con fallback estático.
- **Internacionalización.** Una sola locale, español neutro; no se añade i18n hasta que exista una segunda locale real. Actualización 2026-12-11: la segunda locale real existe; se activa según E1 del `decision-log.md`.
- **DDD, containers, repositories o SDK publicado.** Un solo consumidor y un solo backend.
- **Store global.** Query + URL + estado local.
- **Editor de correo enriquecido.** El composer es texto/HTML plano, no un editor WYSIWYG.
- **Librería de gráficas.** Barras y tablas CSS.
- **Command palette.** Fuera del alcance de paridad; se evalúa como producto, no como arquitectura.
- **Cola de escritura offline.** Si Mailpit no está, no hay destino; se informa el error.
- **Reintento automático de send/release.** No son idempotentes.
- **E2E/Playwright y Storybook en este corte.** Se añaden si el kit se comparte o los flujos se vuelven críticos.
- **Sincronización de preferencias entre pestañas.** Se evalúa después (B6).
- **CRUD de proyectos.** Los proyectos siguen siendo tags `wb.project.*`.
- **Configuración de relay, spam, auth o TLS desde la UI.** Mailpit no expone escritura.

### 6.2 Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Regresiones al migrar a Query | Media | Alto | Slices S3, tests de hooks, comparación de red antes/después, mantener el mismo copy |
| Deep links `?id` rotos por el router | Media | Alto | Test explícito de URL, redirect de compatibilidad, smoke en frío |
| Invalidaciones incompletas tras WS | Media | Alto | Matriz de keys, test de `new/update/delete`, invalidación total al reconectar |
| Contadores de no leídos divergentes | Media | Medio | Parche idempotente + invalidación de `info`; no deltas manuales |
| `/webui` consultado por varias pantallas | Media | Medio | `useCapabilities` único; revisión de PR; test de una sola request |
| Tipos generados con huecos o versión distinta | Media | Medio | Spec fijado, `gen:api` determinista, diff en CI, smoke de endpoints |
| Double submit en send/release | Media | Alto | `retry: 0`, botón deshabilitado durante `isPending`, confirmación explícita |
| Ajustes se convierte en un componente gigante | Media | Medio | Secciones por archivo, `navigation.ts`, composición en `SettingsPage` |
| Bundle inicial crece con checks/highlight | Alta | Medio | Lazy de Checks/Composer/SourcePanel, medición en cada slice |
| Tests acoplados a implementación | Media | Medio | Testear hooks/público y comportamiento; mockear `api/*`, no Query |
| Preferencias corruptas en `localStorage` | Baja | Bajo | Merge con defaults y guardas; test de JSON inválido |
| Timezone inconsistente entre búsqueda y visualización | Media | Medio | Pasar `tz` a `/search` y `timeZone` a los formatters; test con una zona no UTC |
| Buzón > 500 mensajes | Media | Medio | Guarda visible; B2 para paginación de servidor |
| Accesibilidad de formularios/checks | Media | Medio | `FormField`, roles, foco, `aria-live`; B5 con axe |
| Dependencias nuevas (router, Query, RHF, Zod, Vitest) | Baja | Medio | Versiones fijadas, una por una, con build/test en el mismo slice |
| Documentación desalineada | Media | Bajo | Actualizar README/DESIGN en el mismo PR del slice; no prometer DDD |

### 6.3 Criterios de cierre de la revisión

- La arquitectura objetivo cabe en un diagrama de 5 capas y no introduce un backend.
- Cada recomendación “ahora” tiene un slice y una aceptación verificable.
- Las capas nuevas se justifican por una duplicación o un riesgo con evidencia, no por simetría con el console.
- El workbench puede implementar Ajustes, Checks, composer, tags, release y chaos sin reescribir la bandeja dos veces.
- `pnpm check` sigue siendo el gate único de calidad; `pnpm test` se suma cuando S0 esté cerrado.

---

## Apéndice. Evidencia consultada

**Mi Proyecto:**

- `apps/console/package.json`, `vite.config.ts`, `tsconfig.app.json`, `vitest.config.ts`, `eslint.config.js`, `components.json`, `Dockerfile`, `nginx.conf`, `index.html`.
- `apps/console/src/main.tsx`, `App.tsx`, `router.tsx`, `lazy-pages.ts`.
- `apps/console/src/core/{context,guards,hooks,lib,components}`.
- `apps/console/src/features/{apps,devices,notices,ota,licenses,dev,workspaces,feature.template}`.
- `packages/{sdk,sdk-react,contracts}/src` y `packages/contracts/src/generated/api-types.ts`.
- `mi-proyecto/AGENTS.md`, `apps/console/README.md`, `apps/console/src/features/README.md`, `DESIGN.md`.

**Mailpit Workbench:**

- `package.json`, `vite.config.ts`, `tsconfig.app.json`, `index.html`, `.oxlintrc.json`.
- `src/App.tsx`, `src/app/AppShell.tsx`, `src/pages/InboxPage.tsx`, `src/features/inbox/useInbox.ts`, `src/features/inbox/InboxToolbar.tsx`.
- `src/components/{InboxList,MessagePreview,MessageHeader,MessageInspector,SourcePanel,ConfirmDialog,app-sidebar}.tsx`.
- `src/lib/{mailpit,mailpitEvents,tags,format}.ts`.
- `src/styles/{tokens,base}.css`, `src/index.css`, `src/features/inbox/inbox.css`.
- `README.md`, `DESIGN.md`, `docs/product/parity-analysis.md`.
- `dist/` (tamaño del bundle existente: ~595 KB de JS y ~135 KB de CSS, minificados y sin gzip).

**Verificaciones ejecutadas:**

- `pnpm typecheck` en el workbench: exit 0.
- `GET /api/v1/openapi.json` contra Mailpit local: 200, 85 KB, 20 paths, 35 schemas.
- Prueba mínima de `strict` con TS 7.0.2: `let x: string = null` falla sin `strict` explícito, lo que confirma que el default efectivo del compilador es estricto.
- No se ejecutaron instalaciones ni builds; solo el typecheck del workbench, una prueba mínima de TS y una consulta HTTP al OpenAPI local.
- `pnpm typecheck` en `apps/console` no fue ejecutable por falta de `typescript` en su `node_modules` local; se documenta como limitación de la revisión, no como fallo del proyecto.
