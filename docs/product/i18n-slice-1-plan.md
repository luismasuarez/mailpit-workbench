# i18n — plan del slice 1 (fundación + shell + preferencias)

Estado: implementado y verificado (2026-12-11).
Fecha: 2026-12-11.
Objetivo: introducir inglés y español sin romper la arquitectura existente, sin dependencias nuevas y sin reescribir la suite de tests actual.

> Este slice es la base. No es un release en inglés: las superficies que no se tocan permanecen en
> español hasta su slice. El release público bilingüe llega cuando todas las superficies estén
> migradas.

---

## 1. Encaje en la arquitectura actual

La i18n se divide igual que las preferencias, que es el patrón más cercano del proyecto:

| Responsabilidad | Preferencias hoy | i18n propuesto |
|---|---|---|
| Lógica pura | `src/lib/prefs.ts` | `src/lib/i18n/locale.ts`, `translate.ts` |
| Catálogos | — | `src/lib/i18n/messages/en.ts`, `es.ts` |
| Provider React | `src/app/preferences.tsx` | `src/app/i18n.tsx` |
| Contexto y hook | `src/app/preferences-context.ts` | `src/app/i18n-context.ts` |
| Composición | `src/app/providers.tsx` | `src/app/providers.tsx` (un provider más) |

No se crea un directorio `src/i18n/` nuevo. Se reutiliza la separación `lib` (puro) / `app`
(estado y providers) que ya usan tema, densidad y movimiento. Esto cumple el principio de la
revisión de arquitectura: lo compartido vive en `lib`, y el estado transversal en `app`.

```
src/
  lib/i18n/
    locale.ts                 # Locale, LocalePreference, resolveLocale, isLocalePreference
    translate.ts              # MessageKey, MessageParams, Translate, interpolate, createTranslator
    messages/en.ts            # catálogo fuente; define MessageKey
    messages/es.ts            # traducción tipada contra MessageKey
    locale.test.ts
    translate.test.ts
    messages.test.ts
  app/
    i18n.tsx                  # I18nProvider (consume Preferences)
    i18n-context.ts           # I18nContext + useI18n
    i18n.test.tsx
    providers.tsx             # Preferences -> I18n -> Tooltip
    preferences.tsx           # sin cambios de responsabilidad
    preferences-context.ts    # sin cambios de responsabilidad
```

`src/lib/i18n/locale.ts` no importa React ni `prefs`. `src/lib/prefs.ts` importa solo los tipos de
locale, sin ciclo:
`lib/i18n/locale` ← `lib/prefs` ← `app/preferences` ← `app/i18n`.

---

## 2. Modelo de datos

### 2.1 Locale

```ts
// src/lib/i18n/locale.ts
export const LOCALES = ['en', 'es'] as const
export type Locale = (typeof LOCALES)[number]
export type LocalePreference = 'system' | Locale

export function isLocale(value: unknown): value is Locale
export function isLocalePreference(value: unknown): value is LocalePreference
export function resolveLocale(
  preference: LocalePreference,
  languages?: readonly string[],
): Locale
```

Reglas de `resolveLocale`:

1. `en` o `es` explícito gana siempre.
2. `system` recorre `navigator.languages` en orden y elige la primera base `en` o `es`.
3. Si no hay coincidencia (por ejemplo `fr-FR`), cae en `en`.
4. Si `navigator` no existe o no hay idiomas, cae en `en`.

### 2.2 Catálogos

- `en.ts` es la fuente: objeto plano de claves con puntos, `as const`, y exporta
  `export type MessageKey = keyof typeof en`.
- `es.ts` se declara `Record<MessageKey, string>`: si falta una clave, falla TypeScript.
- Valores sin HTML. Las frases con `<code>`, enlaces o énfasis se componen en JSX.
- Marcas y términos técnicos no se traducen: `Mailpit`, `SMTP`, `Checks`, `Tags`, `Chaos`, `HTML`,
  `WebSocket`, IDs, headers, tags.
- Las claves están en inglés (artefacto de código); los valores en el idioma correspondiente.

### 2.3 Traducción

```ts
export type MessageParams = Record<string, string | number>
export type Translate = (key: MessageKey, params?: MessageParams) => string

export function interpolate(template: string, params?: MessageParams): string
export function createTranslator(locale: Locale): Translate
```

- Interpolación `{name}`. Si falta un parámetro, se deja el placeholder visible; el test de catálogos
  y los tests de superficie cubren los casos reales.
- Fallback de runtime: `catálogo[locale][key] ?? en[key] ?? key`.
- **Sin plurales en este slice.** El primer plural real aparece en la bandeja; se añadirá entonces
  con `Intl.PluralRules` sin cambiar la firma de `t` ni los call sites. No se implementa
  especulativamente.
- **Sin formatters de fecha/número en este slice.** El shell y las preferencias no muestran fechas.
  `format.ts` conserva sus `'es'` hasta el slice de bandeja, donde se pasará la locale activa.

---

## 3. Preferencias

Se añade `locale` a `Preferences`:

```ts
export interface Preferences {
  locale: LocalePreference
  theme: ThemePreference
  density: DensityPreference
  reduceMotion: ReducedMotionPreference
  pageSize: PageSize
  timeZone: string
  markReadOnOpen: boolean
}
```

- `DEFAULT_PREFERENCES.locale = 'system'`.
- `parsePreferences` valida con `isLocalePreference`; un valor inválido cae en el default.
- No se sube `PREFS_VERSION`: un `wb.prefs` antiguo sin `locale` se interpreta como `system`.
- `savePreferences` ya persiste el objeto completo; no hay cambio de formato.

`index.html`:

- `<html lang="en">` como fallback.
- El bootstrap previo al paint resuelve la locale con la misma regla que `resolveLocale` y asigna
  `document.documentElement.lang`. Si hay una preferencia guardada, se aplica antes de montar React.
- La duplicación es solo la resolución inicial (6–10 líneas). La fuente de verdad sigue siendo
  `src/lib/i18n/locale.ts`; el provider sincroniza `lang` después.
- El `meta description` pasa a inglés; el título `Mailpit Workbench` no se traduce.

---

## 4. Provider y contexto

`src/app/i18n.tsx`:

- Consume `usePreferences()`.
- Resuelve `locale` con `resolveLocale(preferences.locale)`.
- Escucha `window` `languagechange` solo cuando la preferencia es `system`, para recalcular.
- Sincroniza `document.documentElement.lang`.
- Crea `t` con `useMemo(() => createTranslator(locale), [locale])`.
- Expone `{ locale, t }` por `I18nContext`.
- Solo exporta el componente `I18nProvider` (fast refresh).

`src/app/i18n-context.ts`:

- `createContext<I18nContextValue | null>(null)`.
- `useI18n()` lanza `useI18n must be used within an I18nProvider.` si falta, igual que
  `usePreferences`.

`src/app/providers.tsx`:

```tsx
<QueryClientProvider>
  <PreferencesProvider>
    <I18nProvider>
      <TooltipProvider>{children}</TooltipProvider>
    </I18nProvider>
  </PreferencesProvider>
</QueryClientProvider>
```

`I18nProvider` debe estar dentro de `PreferencesProvider`; el orden no es negociable.

---

## 5. Superficies del slice 1

### 5.1 Shell

- `src/app/AppShell.tsx`: `aria-label` del botón de tema.
- `src/components/app-sidebar.tsx`: “Bandejas”, “Todos”, tooltips, “Sin proyecto”, “Ajustes”,
  estados `live/polling/offline`, título y `aria-label` de SMTP, “Abrir Mailpit”.
- `src/app/ShellLayout.tsx`: breadcrumbs “Ajustes”, “Todos los mensajes”, “Sin proyecto” y label de
  sección.
- `src/app/SettingsPageFallback.tsx`: `aria-label` de carga.

### 5.2 Ajustes (chrome)

- `src/features/settings/sections.ts`: `label` pasa a `labelKey: MessageKey`; `settingsSectionLabel`
  se sustituye por `settingsSectionKey`.
- `src/features/settings/SettingsPage.tsx`: título, meta, `aria-label` de navegación, labels del
  nav y placeholder.
- `src/features/settings/components/SettingsSection.tsx`: “Se guarda en este navegador”.
- `src/features/settings/components/ProvenanceChip.tsx`: `Local`, `Mailpit · solo lectura`,
  `Mailpit · en vivo`.
- `src/features/settings/sections/AppearanceSection.tsx`: todos los textos + nuevo control de
  idioma.
- `src/features/settings/sections/MailboxSection.tsx`: todos los textos.

### 5.3 Control de idioma

En Apariencia, antes de Tema:

```
Idioma / Language
Sistema · English · Español
Sigue el idioma del navegador.
```

- `ToggleGroup` `type="single"`, `size="sm"`, igual que Tema y Densidad.
- Valores `system`, `en`, `es`; se valida con `isLocalePreference(value)` antes de
  `setPreference('locale', value)`, sin cast.
- Los nombres de idioma son autónimos: `English` y `Español` no se traducen.
- El test de SettingsPage cambia a English, comprueba shell/nav/controles y vuelve a Español.

### 5.4 Fuera de alcance

- Bandeja, mensaje, checks, composer, tags, resto de secciones de Ajustes y `RouteErrorBoundary`.
- Formato de fechas/números y ordenación localizada (`format.ts`, `checks.ts`, `localeCompare('es')`).
- Plurales y texto enriquecido.
- Traducción de mensajes de error que devuelve Mailpit.
- Traducción de contenido de correo, headers, tags, IDs.

En English, las secciones de Ajustes no tocadas siguen en español durante este slice. Es una
migración incremental, no un release; se documenta en el plan y se corrige en el slice 7.

---

## 6. Tests

### 6.1 Nuevos

- `src/lib/i18n/locale.test.ts`
  - `system` + `es-AR` → `es`; `system` + `en-US` → `en`.
  - `system` + `fr-FR` → `en`; `system` + `['fr-FR', 'es-ES']` → `es`.
  - explícito `en`/`es` gana; lista vacía → `en`.
  - `isLocale` / `isLocalePreference`.
- `src/lib/i18n/translate.test.ts`
  - `en` y `es` devuelven el texto esperado.
  - interpolación de `{address}` y `{version}`.
  - parámetro ausente conserva `{name}`.
  - fallback a `en`/clave si falta una traducción en runtime.
- `src/lib/i18n/messages.test.ts`
  - mismas claves en `en` y `es` (además del chequeo de tipos).
  - mismos placeholders por clave.
  - ningún valor vacío.
- `src/app/i18n.test.tsx`
  - render de un probe con `PreferencesProvider` + `I18nProvider`.
  - locale `es`/`en` y `document.documentElement.lang`.
  - cambio de preferencia en caliente.
- `src/components/app-sidebar.test.tsx` (smoke)
  - `SidebarProvider` + wrapper con locale `en`.
  - “Mailboxes”, “All”, “No project”, “Settings”, “Open Mailpit”.
- `src/features/settings/SettingsPage.test.tsx`
  - test nuevo de cambio `en` ↔ `es`; los tests existentes siguen en español.
  - el test existente de las ocho secciones no cambia de aserciones.

### 6.2 Compatibilidad con la suite existente

`src/test/render.tsx` añade `I18nProvider` dentro de `PreferencesProvider`, `TooltipProvider` para
reflejar `AppProviders` y un default explícito `locale: 'es'`:

```ts
createTestWrapper({ locale = 'es', preferences, ... })
// guarda { ...DEFAULT_PREFERENCES, locale, ...preferences }
```

Motivo: los tests actuales afirman copy en español. Cambiar el default a `en` obligaría a
reescribir aserciones sin aportar cobertura. Los tests nuevos piden `locale: 'en'` explícitamente.
`prefs.test.ts` sigue probando los defaults reales (`system`), porque no usa el wrapper.

Riesgo: algún test renderiza un componente traducido sin wrapper. En este slice los componentes
afectados (`SettingsSection`, `ProvenanceChip`, `SettingsPage`, `AppSidebar`) solo se testean con
wrapper. `AttachmentsPanel` y otros no se tocan.

---

## 7. Documentación

- `docs/product/decision-log.md`: E1 ya registra la activación de i18n.
- `docs/product/frontend-architecture-review.md`: C4 ya queda marcado como superado.
- `DESIGN.md`: añadir en la sección de copy que el texto vive en catálogos `en`/`es`, que el español
  es neutro y que marcas/términos técnicos no se traducen. Mantener el resto del contrato visual.
- `README.md`: añadir `src/lib/i18n/` y `src/app/i18n*` a la estructura; documentar el control de
  idioma y el estado de migración.
- Este plan: enlazarlo desde `upstream-contribution.md`.

---

## 8. Orden de ejecución

Cada paso debe dejar `pnpm test` verde antes del siguiente:

1. `lib/i18n/locale.ts` + tests.
2. `lib/i18n/messages/en.ts`, `es.ts`, `translate.ts` + tests.
3. `app/i18n-context.ts`, `app/i18n.tsx` + test; conectar en `app/providers.tsx`.
4. `lib/prefs.ts` (`locale`) + tests; bootstrap de `index.html`.
5. `test/render.tsx` con `I18nProvider` y default `es`; verificar que los 229 tests siguen verdes.
6. `sections.ts`, `SettingsPage`, `ShellLayout`, `AppShell`, `SettingsPageFallback`, `SettingsSection`,
   `ProvenanceChip`, `app-sidebar`.
7. `AppearanceSection` (incluido idioma) y `MailboxSection`.
8. Test de cambio de idioma, smoke de sidebar, documentación y `pnpm check`.

No hay commits ni push en este plan; al cerrar se deja el diff y el resumen.

---

## 9. Criterios de aceptación

- `pnpm test` verde, incluidos los tests nuevos.
- `pnpm check` verde (lint, typecheck, build).
- Cambiar a English en Ajustes › Apariencia actualiza shell, sidebar, navegación de Ajustes,
  Apariencia y Bandeja; el resto de secciones sigue en español y está documentado.
- La preferencia persiste tras recargar; `document.documentElement.lang` es `en` o `es`.
- El español actual no cambia en ninguna superficie tocada.
- `es.ts` no puede quedarse sin una clave de `en.ts` (TypeScript) y los placeholders coinciden
  (test).
- No se añade ninguna dependencia.
- No se traducen marcas, términos técnicos, contenido de correo, headers, tags ni IDs.

---

## 10. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Churn de tests por el cambio de idioma | Default `es` en `createTestWrapper`; tests nuevos explícitos en `en` |
| Componentes traducidos sin provider en tests | Solo se tocan superficies testeadas con wrapper; `useI18n` falla con mensaje claro |
| Desincronización del `lang` inicial | Bootstrap en `index.html` + efecto del provider; misma regla en un solo módulo probado |
| Catálogos incompletos o placeholders distintos | `Record<MessageKey, string>` + test de paridad |
| Mezcla de idiomas durante la migración | Se documenta; no hay release público hasta completar los slices |
| Sobreingeniería (plurales, rich text, librería) | Se posponen hasta que exista un caso real; sin dependencias |
| Cambio de API de `settingsSectionLabel` | Solo dos call sites (`SettingsPage`, `ShellLayout`) + tests de las ocho secciones |

---

## 11. Estimación

- Fundación `lib/i18n` + provider + tests: 0,5 día.
- Preferencias, bootstrap, test wrapper y compatibilidad: 0,25 día.
- Shell + Ajustes chrome + Apariencia/Bandeja: 0,75–1 día.
- Tests de idioma, documentación y `pnpm check`: 0,25–0,5 día.

Total: **1,75–2,25 días** de trabajo enfocado. El resto de superficies (bandeja, mensaje, checks,
composer, tags, secciones de Ajustes) va en slices posteriores, reutilizando esta base sin cambios
de API.

---

## 12. Resultado de la implementación (2026-12-11)

- Fundación, shell, chrome de Ajustes, Apariencia y Bandeja implementados; el resto de superficies
  sigue en español por diseño.
- `pnpm test`: **275 tests / 46 archivos, verdes**.
- `pnpm check`: **verde**; lint solo conserva los warnings preexistentes y el build mantiene el aviso
  de chunk >500 kB.
- Ajustes sobre el plan durante la revisión:
  - La resolución de locale cae también en `navigator.language` cuando `navigator.languages` está
    vacío, tanto en `src/lib/i18n/locale.ts` como en el bootstrap de `index.html`.
  - `createTestWrapper` acepta `LocalePreference` y solo resiembra si el test pasa `locale` o
    `preferences`; así no pisa cambios de preferencias en un rerender.
  - Se añadieron claves `shell.breadcrumb.*` para desacoplar los breadcrumbs de las claves del
    sidebar, como preveía el plan.
  - Se eliminó un warning nuevo de `set-state-in-effect` usando un contador de refresco para
    `languagechange`.
  - `interpolate` trata un parámetro `undefined` como ausente y conserva el placeholder.
- Pendiente para los siguientes slices: bandeja, mensaje, checks, composer, tags, resto de Ajustes,
  `RouteErrorBoundary`, formatos localizados y plurales.
