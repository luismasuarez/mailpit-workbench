# i18n — plan del slice 7 (resto de Ajustes)

Estado: plan de ejecución. Depende de los slices 1–6.
Fecha: 2026-12-13.
Objetivo: traducir las secciones de Ajustes que siguen en español (Mailpit, Entrega, Chaos y Acerca
de) y las piezas compartidas que usan, sin cambiar la lectura de configuración ni el contrato de
Chaos.

Se ejecuta en dos partes.

---

## 7a. Mailpit, Entrega y Acerca de

Superficies:

- `src/features/settings/sections/MailpitSection.tsx`
- `src/features/settings/sections/DeliverySection.tsx`
- `src/features/settings/sections/AboutSection.tsx`
- `src/features/settings/components/CopyValue.tsx`
- Tests: `src/features/settings/SectionsMailpit.test.tsx`.

Incluye:

- `MailpitSection`: título/descripción, `Actualizar`/`Actualizando…`, `Abrir Mailpit`,
  `Documentación`, aviso stale con edad, reintento, aviso de actualización disponible, error de
  carga, carga, títulos `Conexión`/`Runtime`/`Capacidades`, etiquetas de `DefinitionList`, estados
  `Conectado`/`Sin conexión`/`Conectando…`, estados de capacidad, razones de capacidad y conteos.
- `capabilityRows(webui, unknownReason, t)` y `statusFor(kind, t)`; `count` con
  `toLocaleString(locale)`.
- `DeliverySection`: título/descripción, callout de error, carga, `Relay no configurado`, valores
  `Sí`/`No` y `—`, etiquetas, sección `Qué no se publica`, lista y enlace a docs.
- `AboutSection`: título/descripción, versiones, títulos de sección, botones Documentación/GitHub/
  OpenAPI, `title` de los enlaces, nota de nueva pestaña, `Licencias` y sus elementos, enlace
  `Ver estado de runtime`.
- `CopyValue`: `Copiar {label}`, `{label} copiado`, `Copiado`; el `label` que llega ya está
  traducido.
- `describeMailpitError(..., t)` en todos los call sites de estas secciones.

Claves: `settings.mailpit.*`, `settings.delivery.*`, `settings.about.*`, `common.copyNamed`,
`common.copiedNamed`, `common.copied`.

Fuera de 7a: Chaos (7b).

---

## 7b. Chaos

Superficies:

- `src/features/settings/sections/ChaosSection.tsx`
- `src/features/chaos/lib/chaos.ts`
- `src/features/chaos/components/ChaosBanner.tsx`
- Tests: `ChaosSection.test.tsx`, `chaos.test.ts`, `ChaosBanner.test.tsx`.

Incluye:

- `ChaosSection`: título/descripción, skeleton, callouts de deshabilitado y desconocido, nota de la
  API, aviso de cambio remoto, etiquetas `Código de error`/`Probabilidad`, ayuda `4xx/5xx`,
  semántica del slider, efecto, errores de validación, error de guardado, `Guardar cambios`/
  `Guardando…`, `Desactivar todo`, estado dirty y toasts.
- `chaos.ts` con `t` opcional y fallback español exacto (patrón de `schema` del slice 5):
  `validateChaosDraft(draft, t?)`, `triggerEffect(draft, t?)`, `formatChaosEffect(p, code, t?)` y
  `chaosSummary(triggers, t?)`.
- `ChaosBanner`: resumen, `Desactivar todo`/`Desactivando…`, error y toasts; `describeMailpitError(..., t)`.
- Los labels técnicos `Sender`/`Recipient`/`Auth` y `Chaos` no se traducen.

Claves: `settings.chaos.*`, `chaos.lib.*`, `chaos.banner.*`.

---

## Criterios de aceptación

- En `en`, Mailpit, Entrega, Acerca de, Chaos y el banner global están en inglés.
- En `es`, el copy actual no cambia.
- La lectura de `/info`, `/webui` y `/chaos` no cambia; los payloads de escritura de Chaos siguen
  intactos.
- `formatChaosEffect` y `validateChaosDraft` mantienen su comportamiento y sus tests actuales.
- Sin dependencias nuevas ni cambios en otras superficies.

---

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Helpers puros de Chaos usados por banner y sección | `t` opcional con fallback español; pasar `t` desde la UI |
| Tests actuales afirman copy español | Mantener el copy y el wrapper de tests en `es` |
| Conteos y orden dependientes de locale | Pasar `locale` a `toLocaleString` |
| Frases con `<code>`/`<span>` mono | Componer en JSX con claves parciales |
| Duplicar etiquetas de `DefinitionList` | Un único mapa de claves por sección |

---

## Resultado de 7a

Estado: implementado y verificado (2026-12-13).

Superficies traducidas:

- `MailpitSection`: `useI18n` con `t` y `locale`; `capabilityRows(webui, unknownReason, t)` y
  `statusFor(kind, t)`; `count(value, locale)` con `toLocaleString(locale)`. Los labels técnicos
  `Relay`, `SpamAssassin`, `Rspamd`, `Chaos` se mantienen; `Duplicados ignorados` y
  `Ocultar eliminar todo` se traducen. Los estados de conexión reutilizan
  `settings.connection.*`; el aviso stale usa `settings.mailpit.stale` con `{age}` y
  `formatDuration(ageSeconds)`; `describeMailpitError(infoQuery.error, undefined, t)`.
- `DeliverySection`: `useI18n`; títulos, callout de error, carga, `Relay no configurado`, etiquetas
  de `DefinitionList`, `Sí`/`No` y la sección `Qué no se publica` con su enlace.
- `AboutSection`: `useI18n`; títulos, descripción, `title` de los enlaces, nota de nueva pestaña
  (`ExternalLinkNote`), `Licencias` con sus tres elementos y `Ver estado de runtime`. Los labels
  `Documentación`, `GitHub` y `OpenAPI` de los botones usan claves; en `en` se muestra
  `Documentation`, mientras que `GitHub` y `OpenAPI` se mantienen como nombres propios.
- `CopyValue`: `useI18n`; `common.copyNamed`, `common.copiedNamed` y `common.copied`. El `label`
  recibido se usa tal cual (ya viene traducido por `DefinitionList`).

Claves añadidas: `settings.mailpit.*` (título de sección reutilizado de `settings.section.mailpit`),
`settings.delivery.*`, `settings.about.*`, `common.copyNamed`, `common.copiedNamed`,
`common.copied` y `common.newTab`. `common.newTab` no figuraba en la lista inicial: la nota
`(abre en una nueva pestaña)` se repite en las tres secciones y se centralizó para no duplicarla.
Sin plurales nuevos: no se tocaron `PluralKey` ni `translate.test.ts`; `messages.test.ts` sigue
validando la paridad de catálogos y placeholders.

Tests: `SectionsMailpit.test.tsx` conserva el bloque español intacto (el helper `renderSettings`
ahora fija `locale` y por defecto usa `es`) y añade un bloque inglés para Mailpit, Entrega
(incluido el callout de relay y los valores con `CopyValue`) y Acerca de.

Verificación: `pnpm test` (355 tests, 52 archivos en verde) y `pnpm check` (lint con warnings
preexistentes, typecheck y build correctos).

Pendiente para 7b: Chaos sigue en español (`ChaosSection`, `chaos.ts`, `ChaosBanner`); no se tocó
ninguna de sus superficies ni sus tests.

---

## Resultado de 7b

Estado: implementado y verificado (2026-12-13).

Superficies traducidas:

- `chaos.ts`: `validateChaosDraft(draft, t?)`, `formatChaosEffect(probability, errorCode, t?)`,
  `triggerEffect(draft, t?)` y `chaosSummary(triggers, t?)` aceptan `t` opcional con fallback
  español exacto. `CHAOS_TRIGGERS` cambió `description`/`note` por `descriptionKey`/`noteKey`
  (`MessageKey`), de modo que el texto vive solo en el catálogo. Los labels técnicos
  `Sender`/`Recipient`/`Authentication` y la abreviatura `Auth` se mantienen.
- `ChaosSection`: `useI18n` en la sección, skeleton, callouts y editor. Traducidos título de
  sección (descripción), skeleton y su aria, callouts de deshabilitado y desconocido con sus
  badges, nota de la API, aviso de cambio remoto y `Recargar`, etiquetas
  `Código de error`/`Probabilidad`, ayuda `4xx/5xx`, `aria-label`/`aria-valuetext` del slider,
  efecto por trigger (con `t`), errores de validación (con `t`), error de guardado y su
  `describeMailpitError(..., undefined, t)`, `Guardar cambios`/`Guardando…`, `Desactivar todo`,
  estado dirty/clean y toasts. El título `Chaos` y los nombres de trigger no se traducen.
- `ChaosBanner`: `useI18n`; resumen (`chaosSummary(triggers, t)`), `Desactivar todo`/
  `Desactivando…`, toasts de éxito/error y `describeMailpitError(error, undefined, t)`.

Claves añadidas:

- `settings.chaos.*` (descripción, estados, callouts, formulario, toasts).
- `chaos.lib.*` (descripciones de triggers, errores de validación, efectos y resumen).
- `chaos.banner.*` (acción y toasts).

Sin plurales nuevos: no se tocaron `PluralKey`, `messages.test.ts` ni `translate.test.ts`. El
test de paridad de catálogos y placeholders de `messages.test.ts` sigue cubriendo las claves
nuevas.

Tests:

- `chaos.test.ts`: bloque `chaos copy in English` con `formatChaosEffect`, `triggerEffect`,
  `validateChaosDraft` y `chaosSummary` pasando `createTranslator('en')`.
- `ChaosSection.test.tsx`: `renderChaos` acepta `locale` (por defecto `es`); bloque
  `ChaosSection in English` con estados deshabilitado/desconocido, labels, slider, efecto,
  validación, guardado y `Desactivar todo`. Los tests existentes siguen en español sin cambios.
- `ChaosBanner.test.tsx`: `renderBanner` acepta `locale`; bloque `ChaosBanner in English` con
  resumen y acción. Los tests existentes siguen en español sin cambios.

Verificación: `pnpm test` (361 tests, 52 archivos en verde) y `pnpm check` (lint con warnings
preexistentes, typecheck y build correctos).

Desviaciones del plan:

- `CHAOS_TRIGGERS` sustituye por completo `description`/`note` por `descriptionKey`/`noteKey`
  en vez de mantener ambos: ningún otro consumidor usaba el texto y así no se duplica copy.
- Se añadieron claves granulares para el texto partido del callout de deshabilitado
  (`disabledBefore`/`disabledOr`/`disabledAfter`) y para el estado dirty/clean, no enumeradas
  una a una en el plan, para conservar el copy exacto y el marcado `<code>`.
- Los tests ingleses cubren también el guardado y la desactivación completa, no solo los labels,
  para verificar el flujo de payload sin cambios.

Riesgos/pendientes:

- Los errores de validación se guardan como texto resuelto con `t` en el momento de la
  interacción; si se cambia de idioma con un error visible, no se recalcula hasta la siguiente
  interacción. Mismo criterio que en los slices 5 y 6.
- No se tocaron queries, payloads, estados de capacidad ni el sondeo de 30 s del banner.

