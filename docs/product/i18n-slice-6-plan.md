# i18n — plan del slice 6 (tags y taxonomía)

Estado: 6a y 6b implementados y verificados. Depende de los slices 1–5.
Fecha: 2026-12-13.
Objetivo: traducir el editor de tags del mensaje, la reasignación de proyecto y la administración global de tags, sin cambiar el modelo de tags de Mailpit.

Se ejecuta en dos partes.

---

## 6a. Tags del mensaje y proyecto

Superficies:

- `src/features/taxonomy/components/TagEditor.tsx`
- `src/features/taxonomy/components/ReassignProjectDialog.tsx`
- `src/features/taxonomy/lib/project.ts` (solo el error de slug)
- Tests: `TagEditor.test.tsx`, `ReassignProjectDialog.test.tsx`.

Incluye:

- `TagEditor`: contador, Sin proyecto/Asignar, tag desconocido/Reparar, cambiar proyecto,
  sin otros tags, quitar tag, añadir tag, placeholder, hint, máximo, sugerencias, toast y Undo.
- Orden de catálogo/sugerencias con la locale; `describeMailpitError(..., t)`.
- `ReassignProjectDialog`: títulos, descripción, radio de modo, opciones existente/crear/sin proyecto,
  select, slug y errores, límite de tags, diff, footer, toasts y errores.
- `PROJECT_SLUG_ERROR` y `PROJECT_TAG_EDITOR_ERROR` se mantienen como fallback español; la UI usa
  claves `t`.
- Tests ingleses para editor y diálogo; los actuales siguen en español.

Claves: `tags.editor.*`, `tags.reassign.*`, `tags.error.projectSlug`.

Fuera de 6a: `TagsSection`, `RenameTagDialog`, `DeleteTagDialog` (6b).

---

## 6b. Administración global de tags

Superficies:

- `src/features/settings/sections/TagsSection.tsx`
- `src/features/settings/components/RenameTagDialog.tsx`
- `src/features/settings/components/DeleteTagDialog.tsx`
- Tests: `TagsSection.test.tsx`.

Incluye:

- `TagsSection`: título/descripción, skeleton, cabeceras, tipo proyecto/Otro, acciones, caption,
  errores, stale, vacío, búsqueda, contador con plurales, sin coincidencias y limpiar.
- Orden/filtro/`toLocaleString` con la locale; `describeMailpitError(..., t)`.
- `RenameTagDialog`: título, descripción, tag actual, conteo, nuevo nombre, validaciones, hint,
  toast y botones.
- `DeleteTagDialog`: título, descripción, conteo, aviso de proyecto, confirmación tipada, mismatch,
  error, toast y botones.
- Plurales nuevos: `tags.count`, `tags.messages`.
- Tests ingleses para sección y diálogos; los actuales siguen en español.

---

## Criterios de aceptación

- En `en`, editor, reasignación y administración global están en inglés.
- En `es`, el copy actual no cambia.
- `PUT /api/v1/tags` y `PUT /api/v1/messages` no cambian: los tests de payload siguen intactos.
- Tags de proyecto siguen bloqueados para rename y editados solo desde el diálogo de proyecto.
- Sin dependencias nuevas ni cambios en checks/composer/mensaje/Ajustes no relacionados.

---

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Constantes españolas usadas por tests | Mantenerlas como fallback; UI usa `t` |
| Plurales de mensajes/tags | `plural('tags.messages'/'tags.count')` |
| Orden/filtro dependiente de locale | Pasar `locale` a sort/lowercase/toLocaleString |
| Diálogos con muchos estados | Tests actuales + casos ingleses focalizados |
| Tags de proyecto editables por error | No cambiar la lógica de bloqueo |

---

## Resultado de la implementación de 6a (2026-12-13)

Implementado y verificado. 6b sigue pendiente.

- `pnpm test`: **346 tests / 52 archivos, verdes**.
- `pnpm check`: **verde**; solo warnings preexistentes de `oxlint` y aviso de chunk >500 kB.
- `TagEditor`:
  - `useI18n()` para `t` y `locale`; `projectTagsFromCounts(..., locale)` y sugerencias
    ordenadas con `locale`.
  - Traducidos contador, Sin proyecto/Asignar y su aria, tag desconocido/Reparar, cambiar
    proyecto y su aria, sin otros tags, quitar tag, añadir tag, placeholder, hint, máximo,
    sugerencias, toast `Tags actualizados` y `Deshacer`.
  - `describeMailpitError(cause, undefined, t)`.
  - `PROJECT_TAG_EDITOR_ERROR` se mantiene exportado como fallback español; la UI usa
    `tags.editor.projectTagError`.
- `ReassignProjectDialog`:
  - `useI18n()`.
  - Traducidos títulos, descripción, aria del radio, opciones existente/crear/sin proyecto y
    sus descripciones, select/placeholder, slug/label/placeholder, error de slug, duplicado,
    límite de tags, diff (`Cambio`, `sin tag de proyecto`), footer, toasts (movido/sin
    proyecto/Undo/deshecho) y errores.
  - `describeMailpitError(cause, undefined, t)` en aplicar y deshacer.
  - `PROJECT_SLUG_ERROR` se mantiene exportado en `lib/project.ts` como fallback español; la
    UI usa `tags.error.projectSlug`.
  - Sin cambios en `applyProjectTag`, modos, payload ni bloqueo de tags de proyecto.
- Catálogo: bloque `tags.*` en `en`/`es` con `tags.editor.*`, `tags.reassign.*` y
  `tags.error.projectSlug`. No se añadieron plurales en 6a; `tags.count`/`tags.messages`
  quedan para 6b.
- Tests:
  - `TagEditor.test.tsx`: bloque `TagEditor (en)` con toast/Undo, tag desconocido/Reparar,
    Sin proyecto/Asignar y quitar tag. Los tests existentes siguen en español.
  - `ReassignProjectDialog.test.tsx`: bloque `ReassignProjectDialog (en)` con títulos,
    opciones, diff, footer, error/duplicado de slug, cancelar y aplicar con toast. Los tests
    existentes siguen en español.

Desviaciones del plan:

- Se añadió la clave `tags.editor.counter` con el mismo formato `{count}/{max}` en ambos
  idiomas para que el contador no quede como literal en el componente.
- Se añadieron claves granulares para el texto partido de la descripción de “crear proyecto”
  (`descriptionBefore`/`descriptionAfter`) y para el aria del grupo de radios, no enumeradas
  una a una en el plan.
- El test inglés de `ReassignProjectDialog` verifica también el botón `Cancel`, además de
  aplicar, para cubrir el footer completo.

Riesgos/pendientes para 6b:

- Los errores locales de `TagEditor` y `ReassignProjectDialog` se guardan como texto resuelto
  con `t` en el momento de la interacción; si se cambia de idioma con un error visible, no se
  recalcula hasta la siguiente interacción. Mismo criterio que en el slice 5.
- `TagsSection`, `RenameTagDialog` y `DeleteTagDialog` siguen en español; sus claves
  (`tags.admin.*` o equivalentes) y los plurales `tags.count`/`tags.messages` son el trabajo
  de 6b.
- No se tocaron `PUT /api/v1/tags` ni `PUT /api/v1/messages`; los tests de payload siguen
  intactos.

---

## Resultado de la implementación de 6b (2026-12-13)

Implementado y verificado.

- `pnpm test`: **351 tests / 52 archivos, verdes**.
- `pnpm check`: **verde**; solo warnings preexistentes de `oxlint` y aviso de chunk >500 kB.
- `TagsSection`:
  - `useI18n()` para `t`, `plural` y `locale`.
  - `sortTagRows(tags, locale)`, filtro con `toLocaleLowerCase(locale)` y conteo por fila con
    `toLocaleString(locale)`.
  - Traducidos título (reutiliza `settings.section.tags`), descripción, skeleton y su aria,
    cabeceras, `Proyecto`/`Otro`, tooltip y aria de proyecto, acciones/`Renombrar`/`Eliminar`,
    caption, error de carga, stale, vacío, búsqueda, contador, sin coincidencias y limpiar.
  - `describeMailpitError(info.error, undefined, t)` y retry con `common.retry`.
- `RenameTagDialog`:
  - `useI18n()` para `t`, `plural` y `locale`; comparación de duplicados con
    `toLocaleLowerCase(locale)`.
  - Traducidos título, descripción, `Tag actual`, conteo plural (`tags.messages`), `Nuevo
    nombre`, hint, validaciones (vacío/proyecto/duplicado), toast, error de API, `Cancelar` y
    `Renombrar`/`Renombrando…`.
- `DeleteTagDialog`:
  - `useI18n()` para `t` y `plural`.
  - Traducidos título, descripción, cuerpo con tag y conteo plural, aviso de proyecto,
    confirmación tipada (reutiliza `common.typeToConfirm*`), hint, mismatch, error de API,
    toast, `Cancelar` y `Eliminar tag`/`Eliminando…`.
- Catálogo: bloque `tags.admin.*` en `en`/`es` y plurales `tags.count` y `tags.messages`
  añadidos a `PluralKey` y al catálogo.
- Tests:
  - `TagsSection.test.tsx`: `renderTags` acepta `locale`; bloque `TagsSection (en)` con tabla,
    búsqueda/contador, rename (validación duplicada incluida), delete y confirmación tipada de
    proyecto. Los tests existentes siguen en español.
  - `translate.test.ts`: casos de `tags.count`/`tags.messages` en `en` y `es`.
  - `messages.test.ts`: los dos plurales nuevos entran en `PLURAL_KEYS`.

Desviaciones del plan:

- El contador filtrado usa una clave propia (`tags.admin.countFiltered`, `{visible} of
  {total}`) combinada con el plural `tags.count`, en lugar de componer la frase entera con dos
  plurales.
- El cuerpo de `DeleteTagDialog` se partió en `bodyBefore` + tag en mono + `bodyAfter` con
  `{messages}` para conservar el marcado del tag y el plural `tags.messages`.
- La confirmación tipada reutiliza `common.typeToConfirmBefore`/`After` y
  `common.typeToConfirm` (con `{phrase}`), ya existentes, en vez de claves nuevas.
- Se añadieron casos ingleses de borrado con confirmación tipada no enumerados uno a uno en el
  plan, para cubrir mismatch y aviso de proyecto.

Riesgos/pendientes:

- Los errores de API de los diálogos se guardan como texto resuelto con `t` en el momento del
  fallo; si se cambia de idioma con el error visible, no se recalcula hasta la siguiente
  interacción. Mismo criterio que en los slices 5 y 6a.
- `PUT /api/v1/tags` y `PUT /api/v1/messages` no cambian; los tests de payload siguen intactos.

