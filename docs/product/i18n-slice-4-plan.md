# i18n — plan del slice 4 (checks)

Estado: implementado y verificado (2026-12-13). Depende de los slices 1–3.
Fecha: 2026-12-13.
Objetivo: traducir HTML check, link check y spam check, y localizar porcentajes/score, sin tocar la lógica de negocio de Mailpit.

---

## 1. Alcance

- `src/features/mailbox/components/ChecksTab.tsx`
- `src/features/mailbox/components/checks/CheckState.tsx`
- `src/features/mailbox/components/checks/HtmlCheckPanel.tsx`
- `src/features/mailbox/components/checks/LinkCheckPanel.tsx`
- `src/features/mailbox/components/checks/SpamCheckPanel.tsx`
- `src/features/mailbox/lib/checks.ts`
- Tests: `ChecksTab.test.tsx`, `checks.test.ts`.
- `src/api/errors.ts` no cambia: ya acepta `t`; los paneles pasan su `t`.

Fuera de alcance:

- `MessagePreview` (ya traduce el tab y el fallback de carga).
- `api/checks.ts` (sin copy de UI).
- `MessageInspector`, composer, tags, resto de Ajustes.
- Contenido que devuelve Mailpit (warnings, reglas, estados, descripciones) y nombres técnicos.

---

## 2. Fundación de checks

### 2.1 Formatos localizados

`src/features/mailbox/lib/checks.ts`:

- `formatPercent(value, locale = 'es')`:
  - `Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })`.
  - Español conserva `50,0 %`; inglés `50.0%`.
- `formatSpamValue(value, locale = 'es')` y `formatSpamScore(value, locale = 'es')`:
  - Caches por locale; `signDisplay: 'exceptZero'` se mantiene.
- `platformOptions(platforms, locale = 'es')`:
  - `desktop-webmail` → `Webmail de escritorio` / `Desktop webmail`.
  - `mobile-webmail` → `Webmail móvil` / `Mobile webmail`.
  - El resto de nombres de plataforma no se traducen.
- `linkVerdict(link, t?)`:
  - Si `link.Status` está vacío, usa claves `checks.links.reason.*`; sin `t`, mantiene el fallback español actual.
  - Etiquetas PASS/INFO/FAIL/WARNING no se traducen.

### 2.2 Plurales nuevos

Añadir a `PluralKey`, catálogos y `messages.test`:

- `checks.html.computed` (`one`/`other`)
- `checks.html.tests`
- `checks.html.nodes`
- `checks.links.count`
- `checks.links.errors`

---

## 3. Superficies

### 3.1 ChecksTab

- `aria-label` “Message sub-checks”.
- Sub-tabs: `HTML` (igual), `Enlaces`/`Links`, `Spam` (igual).

### 3.2 CheckState

- `No aplica` / `Not applicable`; `SKIP` no se traduce.
- `CheckRunning` sigue recibiendo label/description ya traducidos.

### 3.3 HTML check

- `supportBadge`: Soportado/Parcial/No soportado/Desconocido.
- `ScoreBar` y `ScoreLegend`: labels + porcentajes localizados.
- `PlatformSwitches`: Plataformas, descripción del recálculo y aria de cada switch.
- `ResultRow`: `Nota {n}`, plataforma localizada, notas.
- `WarningRow`: cabeceras (`Plataforma`, `Cliente`, `Soporte`, `Nota`), caption, “soportado”,
  “Sin resultados para las plataformas activas.”, caniemail y “abre en una nueva pestaña”.
- `HtmlCheckReport`: compatibilidad, score, recálculo, estados sin plataformas/calculado/total,
  Warnings, vacío y error de refresco.
- `HtmlCheckPanel`: carga, SKIP sin HTML, calculando, error y retry.
- `describeMailpitError` recibe `t` en todos los errores.

### 3.4 Link check

- `LinkRow`: abrir/copiar URL, títulos y aria.
- `LinkCheckPanel`: follow redirects, comprobar/comprobar de nuevo, estados inicial/cargando/
  refrescando/error/SKIP, resumen (`N enlaces`, `sin errores`/`N errores`), tabla y caption.
- Razones de fallback de `linkVerdict` traducidas.
- Las razones que devuelve Mailpit no se traducen.
- Composición de los SKIP con `<code>localhost</code>` / `127.0.0.1` mediante claves parciales y JSX.

### 3.5 Spam check

- Servicio (label/aria/nombre), analizando, error de servicio, stale, score/umbral, SPAM/PASS,
  recalcular, acción de Rspamd, barra accesible, reglas/caption/cabeceras/vacío.
- `formatSpamValue`/`formatSpamScore` con locale.
- `describeMailpitError` recibe `t`.

---

## 4. Tests

- `checks.test.ts`: `formatPercent`, `formatSpamValue`, `platformOptions` en `en`/`es`;
  `linkVerdict` sigue igual y acepta `t` opcional.
- `ChecksTab.test.tsx`: caso inglés para HTML, links y spam; los tests actuales siguen en español.
  - HTML: tabs, score “Supported/P...”, `Platform macOS`, `Recalculate`.
  - Links: `Links`, `Check links`, estado inicial, `Follow redirects`, tabla.
  - Spam: `Spam`, `Spam score`, `threshold`, `Rules`.
- No se testean en inglés los textos que devuelve Mailpit.
- `pnpm test` y `pnpm check` verdes.

---

## 5. Criterios de aceptación

- En `en`, ChecksTab y los tres paneles están en inglés.
- En `es`, el copy actual no cambia.
- Porcentajes y scores usan el separador decimal de la locale.
- Las etiquetas técnicas (PASS/INFO/FAIL/WARNING/SKIP/SPAM/HTML/SpamAssassin/Rspamd) se mantienen.
- Sin dependencias nuevas y sin tocar la lógica de checks.

---

## 6. Riesgos

| Riesgo | Mitigación |
|---|---|
| Tests actuales muy acoplados al copy español | Mantener claves `es` exactas; wrapper default `es` |
| Formato de porcentaje distinto en inglés | Test explícito `50.0%` vs `50,0 %` |
| SKIP con `<code>` | Claves parciales + JSX; sin parser |
| `linkVerdict` usado en tests sin `t` | Parámetro opcional con fallback español |
| Muchas sub-superficies | Revisar por paneles y ejecutar tests tras cada bloque |

---

## 7. Resultado de la implementación (2026-12-13)

Implementado y verificado.

- `pnpm test`: **327 tests / 52 archivos, verdes**.
- `pnpm check`: **verde**; solo warnings preexistentes de `oxlint` y aviso de chunk >500 kB.
- `checks.ts`: `formatPercent`, `formatSpamValue` y `formatSpamScore` aceptan `locale` (cache por
  locale); `platformOptions` localiza solo `desktop-webmail`/`mobile-webmail`; `linkVerdict`
  acepta `t` opcional y mantiene el fallback español sin él.
- `ChecksTab`, `CheckState`, HTML, links y spam traducidos con `useI18n`; `describeMailpitError`
  recibe `t` en los tres paneles.
- Plurales nuevos: `checks.html.computed`, `checks.html.tests`, `checks.html.nodes`,
  `checks.links.count` y `checks.links.errors`.
- Tests: formatos `en`/`es`, plataformas, `linkVerdict` con y sin `t`; casos ingleses de HTML,
  links y spam en `ChecksTab.test.tsx`.
- El copy español se conserva; los textos que devuelve Mailpit (warnings, reglas, status) no se
  traducen.

Desviaciones del plan:

- Se añadió la clave genérica `checks.stale` (en vez de duplicar el aviso en links y spam) y se
  reutiliza `checks.recalculate` en HTML y spam, porque el copy es idéntico.
- La acción de Rspamd se parte en `checks.spam.actionBefore` + `<span>` para conservar el estilo
  monoespaciado del valor.
- La cabecera `Warnings (N)` queda literal: es el mismo término en ambos idiomas y cambiarlo en
  español rompería la regla de copy exacto.
- `linkVerdict` usa `OK` como razón inglesa de PASS (vocabulario HTTP) y mantiene el resto de
  fallbacks alineados con el texto español.

