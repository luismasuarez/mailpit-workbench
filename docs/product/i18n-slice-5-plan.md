# i18n — plan del slice 5 (composer)

Estado: implementado y verificado (2026-12-13). Depende de los slices 1–4.
Fecha: 2026-12-13.
Objetivo: traducir “Crear mensaje” completo, incluida la validación del formulario, sin cambiar el contrato de `POST /send` ni la lógica de adjuntos.

---

## 1. Alcance

- `src/features/composer/CreateMessageSheet.tsx`
- `src/features/composer/components/RecipientField.tsx`
- `src/features/composer/components/TagField.tsx`
- `src/features/composer/components/HeadersField.tsx`
- `src/features/composer/components/AttachmentsField.tsx`
- `src/features/composer/schema.ts`
- Tests: `schema.test.ts`, `CreateMessageSheet.test.tsx`.
- `src/lib/tags.ts` ya acepta locale; el composer debe pasarlo.
- `src/api/errors.ts` ya acepta `t`; el sheet debe pasarlo.

Fuera de alcance:

- `useCreateMessage` y `api/egress.ts` (sin copy de UI).
- `MessagePreview`, checks, tags/taxonomía, adjuntos post-envío y Ajustes.
- Contenido del mensaje, nombres de archivo, tags y headers del usuario.

---

## 2. Validación localizada

`src/features/composer/schema.ts` mantiene las constantes españolas actuales como fallback y añade un `t?: Translate` opcional:

- `createEmailSchema(t?)`; `emailSchema` sigue siendo la versión española.
- `createAttachmentSchema(t?)`.
- `restrictedHeaderMessage(key, t?)`.
- `duplicateHeaderMessage(key, t?)`.
- `validateHeaderRows(rows, t?)`.
- `createMessageSchema(projectTags, t?)`.

Claves nuevas:

- `composer.error.emailRequired`, `emailInvalid`
- `composer.error.projectTag`, `projectUnknown`
- `composer.error.headerKeyRequired`, `headerKeyInvalid`, `headerValueRequired`
- `composer.error.headerDuplicate` (`{key}`)
- `composer.error.restrictedRecipients` (`{key}`), `restrictedSubject` (`{key}`),
  `restrictedTags`, `restrictedDate`, `restrictedContentType`, `restrictedMimeVersion`
- `composer.error.contentIdRequired`
- `composer.error.recipientsRequired`, `contentRequired`, `tagsMax` (`{max}`)

Los tests actuales siguen usando las constantes españolas. Se añade un caso inglés.

---

## 3. Campos

- `RecipientField`: `useI18n` para el error local de email y `Quitar {email}`.
- `TagField`: `useI18n` para error de tag de proyecto, máximo de tags, placeholder, `Sugerencias` y `Quitar {tag}`.
- `HeadersField`: `useI18n`; `validateHeaderRows(value, t)`, labels `Clave`/`Valor`/`Acciones`,
  descripción, `Añadir header`, vacío, hint y `Quitar header {key}`.
- `AttachmentsField`:
  - `useI18n` y `plural`.
  - `readError` pasa a booleano para que el texto se traduzca al cambiar de locale.
  - `Archivos`, descripción, `Leyendo…`, `Añadir archivos`, aria de input/lista, `Quitar {name}`,
    `Total: {size}`, contador plural (`composer.attachments.count`), inline/ContentID,
    hints de `cid:`, vacío y error de lectura.
  - `CONTENT_ID_REQUIRED` se sustituye por la clave al renderizar.

---

## 4. CreateMessageSheet

- `useI18n` para `t` y `locale`.
- `projectTagsFromCounts(..., locale)` y orden de sugerencias con locale.
- `createMessageSchema(projectTags, t)`.
- `describeMailpitError(error, undefined, t)`.
- Copy completo:
  - título, subtítulo, leyendas y descripciones de Destinatarios/Contenido/Metadatos/Headers/Adjuntos;
  - From/To/Cc/Bcc/Reply-To: labels técnicas se mantienen; placeholders, hints y aria sí se traducen;
  - tabs Texto/HTML y aria de formato; placeholders de cuerpo;
  - Subject/`Opcional`;
  - Proyecto/`Sin proyecto`/`Otros tags`/hint de máximo;
  - error de creación, `Adjuntos: {size}`, contador de tags, Cancelar/Crear mensaje,
    Creando…/Leyendo adjuntos…;
  - toast `Mensaje creado` + acción `Ver mensaje`.
- No se traducen términos técnicos: `From`, `To`, `Cc`, `Bcc`, `Reply-To`, `Subject`, `HTML`,
  `Headers`, `Inline`, `ContentID`, `SMTP`, `chaos`, `wb.project.*`, `cid:`.

---

## 5. Tests

- `schema.test.ts`: un caso con `createTranslator('en')` para email, destinatarios, contenido,
  tags máximos, header restringido/duplicado y ContentID.
- `CreateMessageSheet.test.tsx`:
  - los tests actuales siguen en español;
  - nuevo caso en `locale: 'en'` para título, secciones, validación vacía, proyecto, tags y header.
- `pnpm test` y `pnpm check` verdes.

---

## 6. Criterios de aceptación

- En `en`, el composer completo está en inglés, incluidos errores de validación y adjuntos.
- En `es`, el copy actual no cambia y los tests existentes pasan.
- El payload de `POST /send` no cambia.
- Sin dependencias nuevas ni cambios en checks/tags/mensaje/Ajustes.
- Placeholders y mensajes de Zod usan `t` cuando se pasa; sin `t` conservan el español actual.

---

## 7. Riesgos

| Riesgo | Mitigación |
|---|---|
| Esquema Zod con mensajes hardcodeados | `t` opcional con fallback español y tests en ambos idiomas |
| Tests muy acoplados a labels españoles | Wrapper default `es`; nuevo test inglés separado |
| Error de lectura de adjuntos congelado en español | Estado booleano + `t` al renderizar |
| Contadores y tags | Plural `composer.attachments.count`; `MAX_MESSAGE_TAGS` compartido |
| Payload alterado por refactor | Tests de `buildSendRequest` y `CreateMessageSheet` sin cambios |

---

## 8. Resultado de la implementación (2026-12-13)

Implementado y verificado.

- `pnpm test`: **339 tests / 52 archivos, verdes**.
- `pnpm check`: **verde**; solo warnings preexistentes de `oxlint` y aviso de chunk >500 kB.
- `schema.ts`:
  - `createEmailSchema(t?)`; `emailSchema` sigue siendo `createEmailSchema()` (español) para
    `isValidEmail`.
  - `createAttachmentSchema(t?)`; el `attachmentSchema` privado se eliminó porque
    `createMessageSchema` ahora construye la versión localizada.
  - `restrictedHeaderMessage(key, t?)`, `duplicateHeaderMessage(key, t?)`,
    `validateHeaderRows(rows, t?)` y `createMessageSchema(projectTags, t?)` aceptan `t` opcional
    con fallback español exacto.
  - `buildHeadersObject` no cambia: solo filtra con el fallback español.
- Catálogo: bloque `composer.*` en `en`/`es` con todo el copy del composer, los errores de
  validación y el plural `composer.attachments.count` (`1 file` / `{count} files`).
- Campos:
  - `RecipientField` usa `t` para el email inválido y `Remove {email}`.
  - `TagField` usa `t` para tag de proyecto, máximo, placeholder, `Suggestions` y `Remove {tag}`.
  - `HeadersField` usa `t` para `validateHeaderRows`, descripción, `Key`/`Value`/`Actions`,
    `Add header`, vacío, hint y `Remove header {key}`.
  - `AttachmentsField` usa `t` y `plural`; `readError` pasó a booleano; ContentID y hints de
    `cid:` se traducen al renderizar.
- `CreateMessageSheet`:
  - `useI18n()` para `t` y `locale`; `projectTagsFromCounts(..., locale)` y sugerencias ordenadas
    con `locale`.
  - `createMessageSchema(projectTags, t)` y `describeMailpitError(error, undefined, t)`.
  - Traducidos título, subtítulo, leyendas/descripciones, placeholders/hints, tabs y aria,
    Subject/`Optional`, Proyecto/`No project`, tags, Headers, Adjuntos, alerta de error,
    contador, footer y toast.
  - Se mantienen literales `From`, `To`, `Cc`, `Bcc`, `Reply-To`, `Subject`, `HTML`, `Headers`,
    `Inline`, `ContentID`, `SMTP`, `chaos`, `wb.project.*` y `cid:`.
- Tests:
  - `schema.test.ts`: bloque `createMessageSchema (en)` con email requerido/inválido,
    destinatarios, contenido, proyecto, máximo de tags, header restringido/duplicado y
    ContentID.
  - `CreateMessageSheet.test.tsx`: `renderSheet` acepta `locale`; casos ingleses de título,
    secciones, validación vacía, proyecto, tags, `Remove {email}` y header.
  - Los tests existentes siguen en español sin cambios de expectativas.

Desviaciones del plan:

- Se añadieron claves de copy más granulares de las enumeradas (placeholders de cada
  destinatario, aria de listas e inputs, título/tamaño de la alerta de error, toast y footer)
  para no dejar literales españoles en el sheet.
- Los errores locales de `RecipientField` y `TagField` se guardan como texto resuelto con `t` en
  el momento de la interacción; solo el error de lectura de adjuntos se convirtió en booleano,
  como pedía el plan.
- El test inglés de `CreateMessageSheet` añade un caso de `Remove {email}` no listado, para
  cubrir el aria de `RecipientField`.

Riesgos/pendientes:

- `formatSize` no depende de la locale; las unidades (`B`, `KB`, `MB`) son neutrales y los tests
  actuales las fijan. Si se requiere formato decimal localizado, sería otro slice.
- Si se cambia de idioma con un error local de email/tag visible, ese texto no se recalcula
  hasta la siguiente interacción. Es aceptable para el alcance actual; convertirlo a booleano
  sería el siguiente paso si se quiere paridad total con adjuntos.
- `POST /send` no cambia: `buildSendRequest` y sus tests quedan intactos.
