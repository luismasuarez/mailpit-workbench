# i18n — plan del slice 8 (barrido final)

Estado: implementado y verificado. Depende de los slices 1–7.
Fecha: 2026-12-13.
Objetivo: cerrar la migración eliminando el copy español o inglés fijo que queda en primitivas de
UI, en el error boundary de rutas y en el fallback del transporte HTTP.

Es un único slice corto.

---

## Superficies

- `src/app/RouteErrorBoundary.tsx`
- `src/components/ui/dialog.tsx`
- `src/components/ui/sheet.tsx`
- `src/components/ui/sidebar.tsx` (trigger y cabecera móvil)
- `src/api/http.ts` (fallback de `readError`)
- Tests: nuevo `src/app/RouteErrorBoundary.test.tsx`, `src/api/http.test.ts` y
  `src/components/app-sidebar.test.tsx` si hace falta.

## Incluye

- `RouteErrorBoundary`: `useI18n`; título, mensaje de producción, `Error de ruta.`,
  `Error desconocido.`, `Recargar` y `Volver al inicio`.
- `DialogContent` y `SheetContent`: `sr-only` de cierre con `common.close`.
- `SidebarTrigger`: `sr-only` del toggle con `shell.sidebar.toggle`.
- `Sidebar` móvil: `SheetTitle`/`SheetDescription` con `shell.sidebar.mobileTitle` y
  `shell.sidebar.mobileDescription`.
- `readError` en `api/http.ts`: quitar el literal español final y dejar
  `text.trim() || response.statusText`. Si ambos están vacíos, `describeMailpitError` ya resuelve
  `copy.serverError` con la locale activa.
- `BreadcrumbEllipsis` (`More`) se deja como está: es `aria-hidden` y no se usa en la app.

## Claves

- `common.close`
- `shell.sidebar.toggle`, `shell.sidebar.mobileTitle`, `shell.sidebar.mobileDescription`
- `errorBoundary.*`

## Criterios de aceptación

- No queda copy español fijo en componentes de producción fuera de los fallbacks deliberados de
  `errors.ts`, `chaos.ts`, `schema.ts`, `project.ts`, `TagEditor` y `checks.ts` (todos con `t`
  opcional y usados desde la UI con locale).
- El diálogo, el sheet y el sidebar móvil anuncian su cierre/toggle en la locale activa.
- `MailpitError` con cuerpo y `statusText` vacíos produce un mensaje localizado vía
  `describeMailpitError`, sin texto español embebido en el transporte.
- En `es` el copy actual no cambia.
- `pnpm test` y `pnpm check` verdes.

---

## Resultado de la implementación (2026-12-13)

Implementado y verificado.

- `pnpm test`: **367 tests / 53 archivos, verdes**.
- `pnpm check`: **verde**; solo warnings preexistentes de `oxlint` (`only-export-components`,
  `incompatible-library`) y aviso de chunk >500 kB.
- `RouteErrorBoundary`:
  - `useI18n()`; `errorDetail(error, t)` recibe el traductor.
  - Traducidos título, mensaje de producción, `Error de ruta.`, `Error desconocido.`,
    `Recargar` y `Volver al inicio` con claves `errorBoundary.*`.
- Primitivas:
  - `DialogContent` y `SheetContent` usan `common.close` en el `sr-only`; `SheetContent`
    obtiene `t` con `useI18n()`.
  - `SidebarTrigger` usa `shell.sidebar.toggle`; `Sidebar` móvil usa
    `shell.sidebar.mobileTitle` y `shell.sidebar.mobileDescription`.
  - `BreadcrumbEllipsis` no se tocó.
- `api/http.ts`: `readError` devuelve `text.trim() || response.statusText`, sin literal español.
- Catálogo: `common.close`, `shell.sidebar.toggle`, `shell.sidebar.mobileTitle`,
  `shell.sidebar.mobileDescription` y bloque `errorBoundary.*` en `en`/`es`.
- Tests:
  - `RouteErrorBoundary.test.tsx` (nuevo): español e inglés con `createTestWrapper({ locale })`,
    mockeando `useRouteError`/`useNavigate` de `react-router-dom` y conservando el resto del
    módulo (para `MemoryRouter`). Cubre error desconocido, `Error` con mensaje y respuesta de
    ruta con status.
  - `http.test.ts`: caso de cuerpo y `statusText` vacíos; `MailpitError.message` queda `''` y
    `describeMailpitError(..., t)` resuelve `Mailpit returned an error.` en `en`.
  - `app-sidebar.test.tsx` no necesitó cambios: solo comprueba etiquetas de navegación.
  - Los tests existentes en español siguen intactos.

Desviaciones del plan:

- El `sr-only` del toggle se escribe `Toggle sidebar` (capitalización de frase) en `en`; el
  literal anterior era `Toggle Sidebar`. No hay tests que dependan de esa cadena.
- `errorBoundary.routeError` se mantiene como fallback defensivo, pero la rama es inalcanzable
  en la práctica: si `isRouteErrorResponse` pasa, `String(error.status)` nunca es vacío. No se
  añadió test para esa rama.
- El `sr-only` de cierre del `DialogContent`/`SheetContent` y el toggle del sidebar estaban en
  español/inglés fijo respectivamente; en `es` ahora pasan a estar en español. Es el objetivo
  del slice y no afecta a copy visible.

Riesgos/pendientes:

- El mensaje de producción del error boundary (`errorBoundary.unexpected`) no tiene test:
  `import.meta.env.DEV` es `true` en Vitest y forzarlo con `vi.stubEnv` no es fiable. La clave
  existe en ambos catálogos y `messages.test.ts` valida paridad y placeholders.
- Si algún consumidor mostraba directamente `MailpitError.message` sin pasar por
  `describeMailpitError`, un error HTTP sin cuerpo ni `statusText` ahora se muestra vacío. Los
  consumidores revisados en los slices anteriores usan `describeMailpitError`.
