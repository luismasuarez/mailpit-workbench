# i18n — plan del slice 3 (mensaje)

Estado: implementado y verificado (2026-12-11). Depende de los slices 1 y 2.
Fecha: 2026-12-11.
Objetivo: traducir la superficie de mensaje completa sin cambiar la arquitectura de `lib/i18n` + `app/i18n*` y sin tocar checks, composer ni tags.

Se ejecuta en dos partes para reducir riesgo y revisar por separado.

---

## 3a. Shell del mensaje

Superficies:

- `src/components/MessageHeader.tsx`
- `src/components/MessagePreview.tsx`
- `src/components/HeadersPanel.tsx`
- `src/components/SourcePanel.tsx`
- `src/components/UnsubscribeSection.tsx`
- `src/lib/releaseCopy.ts` (solo las claves de razón de relay; el diálogo va en 3b)

Incluye:

- Header: volver, `(sin asunto)`, `Sin proyecto`, `Suscripción`, error de suscripción,
  marcar leído/no leído, más acciones, `.eml`, abrir en Mailpit, reenviar, inspector y eliminar.
- Preview: vacío, error, tabs (`Vista previa`, `Headers`, `Checks`, `Adjuntos`), selector de fuente,
  dispositivos, refresco, imágenes remotas, nota de sandbox, título del iframe y fallback de Checks.
- Headers: carga, filtro, columnas, copiar y vacío.
- Source: copiar/copiado, descargar por defecto y sin contenido.
- Unsubscribe: label `Suscripción`.
- `RELAY_DISABLED_REASON` pasa a clave (`message.release.disabledReason`); el test de
  `MessageHeader` usa `createTranslator('es')` o el literal español.
- Tests: `MessageHeader` en inglés; `MessagePreview` en inglés (sin abrir Checks);
  `HeadersPanel`, `SourcePanel` y `UnsubscribeSection` con tests nuevos.

Fuera de 3a:

- `AttachmentsPanel`, `MessageInspector` y `ReleaseDialog` (3b).
- Copy de `ChecksTab`, `TagEditor` y composer.

---

## 3b. Adjuntos, inspector y release

Superficies:

- `src/components/AttachmentsPanel.tsx`
- `src/components/MessageInspector.tsx`
- `src/features/message/components/ReleaseDialog.tsx`
- `src/features/message/lib/recipients.ts`
- `src/features/message/lib/releaseChanges.ts`
- `src/lib/releaseCopy.ts` (nota de no-undo)
- `src/components/ConfirmDialog` no cambia; ya está traducido.

Incluye:

- Adjuntos: fallback `Adjunto`, vacío, preview no soportado, integridad/checksums, copiar,
  descargar, acciones por fila y menú.
- Inspector: labels (`Para`, `Fecha`, `Tamaño`, `Adjuntos`), `Sin archivos adjuntos.`,
  `Descargar`, fallback de adjunto y plural de imágenes inline.
- Release:
  - `RELAY_DISABLED_REASON` y `RELEASE_NO_UNDO_NOTE` pasan a claves.
  - `describeReleaseChanges(config, t)` usa claves para los detalles.
  - `validateReleaseRecipients` devuelve códigos (`required`/`invalid`), no strings; el diálogo
    traduce. Se actualizan los tests que importan las constantes.
  - `describeMailpitError(error, 'release', t)`.
  - Título, descripción, relay, destinatarios, resumen plural, “Qué cambia”, nota de auto-relay,
    error, cancelar, reenviar/reenviando y toast de aceptado.
- Plurales nuevos: `message.inlineImages`, `message.release.validRecipients`.
- Tests: `AttachmentsPanel` con wrapper y caso inglés; `ReleaseDialog` actualizado y caso inglés;
  test de `MessageInspector` si no requiere demasiada preparación; tests de `releaseChanges`/
  `recipients` si se tocan sus firmas.

---

## Criterios de aceptación

- `pnpm test` y `pnpm check` verdes al cerrar 3a y al cerrar 3b.
- En `en`, header, preview, tabs, headers, fuente, unsubscribe, adjuntos, inspector y release
  están en inglés.
- En `es`, el copy actual no cambia.
- `MessagePreview` sigue usando `AttachmentsPanel`; en 3a el tab de adjuntos puede seguir en español
  hasta 3b, pero el resto del preview debe estar traducido.
- Sin dependencias nuevas y sin tocar checks/composer/tags.
- `describeMailpitError` sigue con fallback español fuera de los call sites que pasan `t`.

---

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Catálogo grande y claves huérfanas | Tests de paridad y revisión de uso |
| Tests de `AttachmentsPanel` sin provider | Añadir `createTestWrapper` en 3b |
| `ReleaseDialog`/tests acoplados a constantes string | Cambiar a claves/códigos y actualizar tests |
| Mezcla con Checks/TagEditor todavía en español | Documentado; no se testean esas superficies en inglés |
| `MessageHeader` y `MessagePreview` comparten fallback de asunto | Usar una clave común `message.noSubject` |

---

## Resultado de la implementación (2026-12-11)

Implementado en dos partes y verificado.

- `pnpm test`: **319 tests / 52 archivos, verdes**.
- `pnpm check`: **verde**; solo warnings preexistentes y aviso de chunk >500 kB.
- 3a: header, preview, tabs, fuente, headers, unsubscribe y chrome de imágenes remotas/sandbox.
- 3b: adjuntos, inspector, release, errores de destinatarios y cambios de release.
- Plurales nuevos: `message.inlineImages` y `message.release.validRecipients`.
- `RELAY_DISABLED_REASON_KEY` y `RELEASE_NO_UNDO_NOTE_KEY` sustituyen a los literales españoles.
- `validateReleaseRecipients` devuelve códigos; `ReleaseDialog` traduce.
- `describeReleaseChanges(config, t)` traduce detalles y conserva labels técnicos.
- Ajustes de revisión: “Release to SMTP…” en el menú, título de release más claro, detalle de `Bcc`
  con terminología `release`, y tests de plural de destinatarios/imágenes inline.
- Siguen en español: `ChecksTab`, `TagEditor`, composer, tags y `RouteErrorBoundary`.
