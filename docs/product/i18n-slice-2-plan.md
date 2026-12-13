# i18n — plan del slice 2 (bandeja)

Estado: implementado y verificado (2026-12-11). Depende del slice 1.
Fecha: 2026-12-11.
Objetivo: traducir la bandeja completa, localizar fechas relativas/listas y añadir plurales reales sin cambiar la arquitectura de `lib/i18n` + `app/i18n*`.

---

## 1. Alcance

Superficies:

- `src/features/mailbox/MailboxPage.tsx`
- `src/features/mailbox/components/InboxList.tsx`
- `src/features/mailbox/components/InboxToolbar.tsx`
- `src/features/mailbox/hooks/useMailbox.ts` (solo error y orden de tags)
- `src/components/ErrorState.tsx` (labels por defecto)
- `src/components/ConfirmDialog.tsx` (chrome del diálogo)
- `src/api/errors.ts` (traducción opcional para la bandeja)
- `src/lib/format.ts` (locale en fechas y relativos)
- `src/lib/tags.ts` (locale en el orden de tags de proyecto)
- `src/components/app-sidebar.tsx` (pasar locale al orden de tags)
- `src/components/MessageHeader.tsx` y `src/components/MessageInspector.tsx` (solo pasar locale a `formatFullDate`; su copy sigue en slice 3)

Fuera de alcance:

- Copy del mensaje, preview, headers, fuente, adjuntos, checks, composer, tags/taxonomía y resto de Ajustes.
- Traducción de `describeMailpitError` en call sites fuera de la bandeja; conservan el fallback español actual.
- `RouteErrorBoundary`.
- Unidades de `formatSize`/`formatDuration` (son neutras: B, KB, MB, s, min, h, d).
- Cambios de comportamiento de fecha/hora: se mantiene `hour12: true` para no alterar la UI actual.

---

## 2. Fundación i18n: plurales

Añadir al contexto:

```ts
export interface I18nContextValue {
  locale: Locale
  t: Translate
  plural: TranslatePlural
}
```

- `PluralKey` explícito para las cadenas de bandeja.
- `createPluralizer(locale, t)` en `src/lib/i18n/translate.ts`:
  - `new Intl.PluralRules(locale)`.
  - `category === 'one' ? 'one' : 'other'`.
  - `t(`${key}.${suffix}`, { ...params, count })`.
- Catálogo: cada `PluralKey` tiene `.one` y `.other`.
- Tests: 0/1/2 en `en` y `es`, paridad de claves y placeholders.
- `useI18n()` expone `plural`; los consumidores actuales que solo usan `t`/`locale` no cambian.

Plurales necesarios:

- `mailbox.messages`
- `mailbox.unread`
- `mailbox.attachments`
- `mailbox.markedRead`
- `mailbox.deleted`
- `mailbox.deleteMessages`

---

## 3. Formatos localizados

`src/lib/format.ts`:

- `formatListDate(value, locale, timeZone = getBrowserTimeZone())`
- `formatFullDate(value, locale, timeZone = getBrowserTimeZone())`
- `formatRelative(value, locale)`

Cambios:

- Caches por `${locale}:${timeZone}` para `Intl.DateTimeFormat`.
- Cache por locale para `Intl.RelativeTimeFormat`.
- `dayKeyFormat` y `yearFormat` siguen siendo independientes de locale (solo comparan claves/año).
- Mantener `hour12: true`.
- Actualizar call sites:
  - `InboxList` → `formatListDate(..., locale, preferences.timeZone)`.
  - `MailboxPage` → `formatRelative(lastReceived, locale)`.
  - `MessageHeader` / `MessageInspector` → `formatFullDate(..., locale, preferences.timeZone)`.
- Tests:
  - `formatFullDate` en `en` contiene “January”; en `es` contiene “enero”.
  - `formatListDate` en `en` contiene “Nov”; en `es` contiene “nov”.
  - `formatRelative` en `en` contiene “days”/“ago”; en `es` contiene “hace”.
  - Usar `vi.setSystemTime` para evitar dependencia del reloj.

---

## 4. Copy de la bandeja

### 4.1 MailboxPage

- Título `Inbox`.
- Scope: todos, sin proyecto, tag y búsqueda (`{scope} · search: “{query}”`).
- Acciones: crear mensaje, acciones, marcar todo leído, eliminar N mensajes, actualizar.
- Meta de lista con plurales: `N mensajes · M sin leer · último …`.
- Toasts:
  - marcado como leído + descripción de Mailpit v1.34.1;
  - marcados como leídos (plural);
  - mensaje eliminado / N mensajes eliminados (plural).
- Fallback del composer: `Loading composer`.
- Confirmación:
  - título/label de eliminar mensaje o N mensajes;
  - `confirmPhrase` traducido (`delete`/`eliminar`);
  - cuerpo con `{subject}` o cuerpo de borrado masivo;
  - línea de conteo con plurales.
- Pasar `t` a `describeMailpitError` en detalle, fuente y errores de mutación.

### 4.2 InboxList

- Header “Mensajes”, `aria-label` de sección y listbox.
- Guard de ventana: “Showing the X most recent of Y messages”.
- Alerta de lista obsoleta + reintentar.
- Estado de error: título + `ErrorState` (retry por defecto traducido).
- Vacíos:
  - sin resultados;
  - sin proyecto;
  - tag concreto (`{tag}`);
  - bandeja vacía.
  - Las frases con dirección SMTP y `X-Tags` se componen en JSX con claves parciales; no se introduce un parser de rich text.
- Fila:
  - `sin leer` visually hidden;
  - `N attachments` con plural;
  - `(no subject)`;
  - `No preview.`;
  - `No project`.
- Footer:
  - rango `X–Y of Z`;
  - selector “N per page”;
  - anterior/siguiente.
- `formatListDate` con locale.

### 4.3 InboxToolbar

- Placeholder y `aria-label`: `Search in {scope}…`.
- `title` con la sintaxis de Mailpit.
- Limpiar búsqueda.

### 4.4 Tags de proyecto

- `projectTagsFromCounts(counts, locale = 'es')`.
- `useMailbox` y `app-sidebar` pasan la locale activa.
- `Composer`/`Taxonomy` siguen con el default español hasta sus slices.

### 4.5 Errores y diálogos compartidos

- `ErrorState`: `retryLabel`/`backLabel` por defecto desde `common.retry`/`common.back`; los labels explícitos siguen ganando.
- `ConfirmDialog`: descripción sr-only, “Type {phrase} to confirm”, “Cancel”, “Processing…”.
- `api/errors.ts`: tercer parámetro opcional `t?: Translate`. Si se pasa, usa claves `errors.mailpit.*`; si no, conserva el texto español actual. Solo la bandeja pasa `t` en este slice.

---

## 5. Tests

- `src/lib/i18n/translate.test.ts`: plurales 0/1/2 en `en`/`es`.
- `src/lib/i18n/messages.test.ts`: claves `.one`/`.other` y placeholders.
- `src/lib/format.test.ts`: fechas y relativos `en`/`es`.
- `src/api/errors.test.ts`: fallback español intacto + salida `en` con `createTranslator('en')`.
- `src/features/mailbox/MailboxPage.test.tsx`:
  - los tests existentes siguen en español;
  - nuevo test en `locale: 'en'`: título, acciones, toolbar, estado vacío y confirmación de borrado;
  - comprobar que el plural cambia (`1 message` / `2 messages`).
- `src/features/mailbox/components/InboxList.test.tsx` (nuevo):
  - vacío con búsqueda y sin proyecto en `en`;
  - fila con adjunto y fecha;
  - paginación y `aria-label`.
- Tests existentes de `MessageHeader`/`MessageInspector` siguen verdes; wrapper default `es`.

---

## 6. Criterios de aceptación

- `pnpm test` y `pnpm check` verdes.
- En `en`, la bandeja completa (header, toolbar, lista, vacíos, paginación, confirmación, toasts) está en inglés.
- En `es`, el copy actual no cambia.
- Fechas de lista y relativos cambian con la locale; `formatFullDate` también en el mensaje.
- Plurales correctos para 0/1/2 en en/es.
- Sin dependencias nuevas.
- Sin tocar copy de superficies fuera del alcance.

---

## 7. Riesgos

| Riesgo | Mitigación |
|---|---|
| Churn por firmas de `format*` | Solo 4 call sites; TypeScript obliga a actualizarlos |
| Tests de fecha frágiles | `vi.setSystemTime` y aserciones por subcadena de mes/relativo |
| Mezcla de idiomas en errores de otras superficies | `describeMailpitError` conserva fallback; solo bandeja pasa `t` |
| `ErrorState`/`ConfirmDialog` compartidos | Todos los usos están bajo `I18nProvider`; tests con wrapper |
| Plurales en `en`/`es` | `Intl.PluralRules`; test 0/1/2 y paridad de catálogo |
| Rich text en vacíos | Claves parciales + JSX; sin parser |

---

## 8. Resultado de la implementación (2026-12-11)

Implementado y verificado.

- `pnpm test`: **293 tests / 47 archivos, verdes**.
- `pnpm check`: **verde**; lint solo conserva los warnings preexistentes (fast refresh de `ui/*`,
  `CreateMessageSheet`) y el build mantiene el aviso de chunk >500 kB.
- Revisión posterior: el test inglés de borrado usa el flujo masivo (`Actions` → `Delete 2
  messages`) para no depender del copy todavía español de `MessageHeader`; se añadió una aserción
  de composición del vacío de bandeja; `pageSize` del test usa un valor real (50) y se corrigió la
  gramática de `common.confirmDescription`.
- Fundación:
  - `TranslatePlural`/`PluralKey` y `createPluralizer(locale, t)` con `Intl.PluralRules`.
  - `I18nContextValue.plural`; el provider lo memoiza junto a `t`.
  - Seis plurales de bandeja con `.one`/`.other` y test de paridad de catálogo.
- Formatos:
  - `formatListDate`, `formatFullDate` y `formatRelative` reciben `locale`.
  - Caches de `Intl.DateTimeFormat` por `${locale}:${timeZone}`; `Intl.RelativeTimeFormat` por locale.
  - `dayKeyFormat`/`yearFormat` siguen sin locale y `hour12: true` no cambia.
  - Tests con `vi.setSystemTime` en `en`/`es`, incluido un caso same-day.
- Superficies: bandeja completa (header, toolbar, lista, vacíos, filas, footer, confirmación y
  toasts) traducida; `projectTagsFromCounts` acepta locale y la recibe de `useMailbox` y
  `app-sidebar`; `ErrorState` y `ConfirmDialog` usan claves comunes con labels explícitos ganando;
  `describeMailpitError` acepta `t` y solo la bandeja lo pasa.

Ajustes sobre el plan durante la implementación:

- Se añadió `mailbox.delete.confirm` para conservar el label español exacto del botón de borrado
  individual (`Eliminar`, distinto del título `Eliminar mensaje`).
- El meta de lista se compone con `mailbox.messages`, `mailbox.unread` y
  `mailbox.meta.lastReceived`; en inglés el sufijo es `last received {relative}`, porque
  `Intl.RelativeTimeFormat` ya incluye `ago`.
- El plural de `Eliminar N mensajes` muestra `0` cuando el conteo es cero; el control sigue
  deshabilitado. Antes el copy omitía el número en ese caso límite (y dejaba un espacio doble).
- `ErrorState` traduce sus labels por defecto en todos sus usos; `MessagePreview` no pasa labels
  explícitos, así que sus botones de reintentar/volver cambian con la locale. `RouteErrorBoundary`
  conserva los suyos porque los pasa explícitos y su copy sigue pendiente del slice 3.
- `formatRelative` en español conserva el estilo `short` (`hace 3 d`), igual que antes del slice.

Pendiente para los siguientes slices: copy de mensaje/preview/headers/adjuntos/checks/composer/
tags/resto de Ajustes, `RouteErrorBoundary`, `formatSize`/`formatDuration` (unidades neutras),
traducción del contenido del correo y rich text en vacíos (sigue resuelto con JSX).

