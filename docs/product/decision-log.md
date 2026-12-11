# Registro de decisiones — paridad con Mailpit

Estado: baseline técnico S0–S7b implementado (2026-12-10). Las decisiones de producto D1–D20 y las
superficies S8+ siguen pendientes de aprobación.
Fecha: 2026-12-10.
Propósito: resolver las contradicciones entre el análisis funcional, el mapeo de componentes y la
revisión de arquitectura, y dejar una sola lista de decisiones accionables.

---

## 0. Precedencia documental

| Documento | Autoridad sobre |
|---|---|
| [`parity-analysis.md`](./parity-analysis.md) | Alcance funcional, endpoints, límites de Mailpit y secuencia de producto |
| [`component-mapping.md`](./component-mapping.md) | Representación visual, patrones, componentes, estados y movimiento |
| [`frontend-architecture-review.md`](./frontend-architecture-review.md) | Estructura técnica, capa de datos, routing, testing y migración |
| Este registro | Resolución de conflictos. Ante discrepancia, prevalece este documento |

El baseline técnico se ejecutó con autorización explícita. Las superficies de producto siguen sin
autorización: las decisiones de este registro se aplican primero a la documentación y después a un
plan de ejecución por slices.

---

## 1. Decisiones de producto y UI

| ID | Decisión | Sustituye a | Razón |
|---|---|---|---|
| **D1** | La tab Checks siempre está visible. Cada sub-check sin datos muestra `SKIP` con razón. La sub-tab Spam sí se oculta si no hay SpamAssassin ni Rspamd. | `parity-analysis` 6.2 (“la tab no aparece”) | Ocultar la tab contradice “un check no disponible se explica, no se oculta” y elimina la vía de descubrimiento |
| **D2** | El switcher interno de Checks usa `Tabs` con piel segmentada, no `ToggleGroup`. | `parity-analysis` 6.2 y 8.1 | `Tabs` comunica `tablist`/`tabpanel`; el resultado visual segmentado se conserva |
| **D3** | El score HTML es una barra apilada con desglose textual, nunca donut ni gauge. | `parity-analysis` 6.2 (donut como alternativa) | Densidad, legibilidad en panel estrecho y coherencia con “sin gráficos decorativos” |
| **D4** | Chaos no tiene switch maestro. Hay tres triggers y una única acción global “Desactivar todo” que pone las probabilidades a 0 %. | `parity-analysis` F8 y 6.6 | La API no tiene switch global; un “on” sin semántica sería un botón muerto |
| **D5** | Las imágenes remotas se cargan por mensaje, con acción explícita. No existe preferencia global. | `parity-analysis` F13 y 6.1 | La CSP y la privacidad se deciden por mensaje; una preferencia global relajaría todas las vistas |
| **D6** | Las preferencias locales se aplican al cambiar, sin botón Guardar y sin toast por control. Solo una nota “Se guarda en este navegador” al entrar en la sección. | `parity-analysis` F13 | El estado del control ya es confirmación; el toast repetido es ruido |
| **D7** | Se elimina la preferencia “sugerencias de búsqueda”: la ayuda de sintaxis está siempre disponible en el popover del input. | `parity-analysis` F13 | Era un ajuste sin superficie propia ni efecto claro |
| **D8** | Entrega es una tabla de configuración efectiva + “qué no se publica” + enlace a documentación. No se muestra un snippet YAML inventado. | `parity-analysis` 6.1 | `/webui` no publica auth, STARTTLS, subject prefix ni auto-relay; inventar el YAML sería deshonesto |
| **D9** | Crear mensaje es un sheet de 720 px, por secciones, con footer fijo y sin preview en vivo. Copy: “Crear mensaje”, subtítulo “no pasa por SMTP ni por chaos”. | `parity-analysis` F1 (sin cambios de fondo) | El preview real existe después de crear; duplicar el renderizador y la CSP no aporta |
| **D10** | Reenviar es un diálogo de 520 px con destinatarios, relay efectivo y bloque “Qué cambia”. Estado máximo “Aceptado”. Reintento manual, nunca automático ni hold-to-confirm. | `parity-analysis` F2 | La consecuencia debe ser el contenido principal; el reenvío no es idempotente |
| **D11** | El tag de proyecto es gestionado: se muestra con candado y solo se cambia con el diálogo de reasignación. Renombrar proyectos desde Ajustes › Tags está prohibido. | `parity-analysis` F7 | Renombrar un tag de proyecto mueve mensajes en masa y evita el flujo por mensaje |
| **D12** | La selección múltiple es un modo temporal. Checkboxes solo dentro del modo; la barra declara el alcance “esta página”. Las acciones por query viven en el menú “Acciones”. | `parity-analysis` F12 | Evita una columna permanente y un “seleccionar todos los resultados” peligroso |
| **D13** | La búsqueda sigue siendo un input único; la ayuda de sintaxis vive dentro del input, no en una segunda fila de filtros. | `parity-analysis` F12 | La toolbar no crece; el input es la superficie natural |
| **D14** | Adjuntos: lista con filas de 56 px (excepción documentada), miniatura de 40 px y preview en sheet de 640 px. | `parity-analysis` F10 (filas de 40 px) | Una lista de archivos no es una tabla de datos; 40 px no deja aire para la miniatura |
| **D15** | Fuente: `Renderizado · HTML fuente · Texto · Raw`. Texto usa `/view/{id}.txt`. `List-Unsubscribe` vive en el inspector y solo muestra badge si hay error. | `parity-analysis` F11 | Fidelidad del render y del texto; el badge permanente sería ruido |
| **D16** | Se añade el estado `INFO` para 3xx de link check. Timeout es `WARNING` con razón. `SKIP` es neutro. | `parity-analysis` F4 (sin etiqueta) | No se puede usar PASS/FAIL para una redirección; el color no basta |
| **D17** | El inspector deja de usar `Avatar` con iniciales; pasa a un tile de remitente (icono o monograma cuadrado). | `DESIGN.md` prohíbe avatares de personas | Coherencia con el contrato visual |
| **D18** | `UNASSIGNED` usa icono `Inbox` y color neutro. El triángulo ámbar se reserva para un `wb.project.*` desconocido. | `InboxList.tsx` actual | Un estado normal no debe parecer una advertencia |
| **D19** | Ajustes tiene 8 secciones: Apariencia, Bandeja, Mailpit, Entrega, Checks, Tags, Chaos, Acerca de. Cada bloque declara procedencia: `Local`, `Mailpit · solo lectura` o `Mailpit · en vivo`. | `parity-analysis` 6.1 (sin cambios de fondo) | El usuario debe saber si puede guardar antes de tocar un control |
| **D20** | Cada capacidad ausente muestra razón + enlace a la sección de Ajustes que la explica. Nunca PASS ni botón muerto. | Invariante ya existente | Consistencia con el resto del producto |

---

## 2. Decisiones técnicas

| ID | Decisión | Estado | Coste | Nota |
|---|---|---|---|---|
| **A1** | Router mínimo (`react-router-dom`) con estado de bandeja en URL: `?tag`, `?q`, `?page`, `?pageSize`, `?id`; `/ajustes/:section` | Adoptar ahora | 0,5–1 día | Sin `nuqs`; `useSearchParams` cubre el caso |
| **A2** | TanStack Query + módulos `src/api/*` + fábrica de keys + puente WebSocket | Adoptar ahora | 1,5–2 días | Resuelve dos `listMessages` duplicados, polling en paralelo y contadores por deltas |
| **A3** | Tipos generados desde el OpenAPI fijado a v1.34.1. Solo tipos, sin cliente generado | Adoptar ahora | 0,5 día | Evita drift en checks, chaos, send y release |
| **A4** | Fuente única de instancia y capacidades (`/info` + `/webui`) mediante hooks, sin Context adicional | Adoptar ahora | 0,5 día | `useCapabilities()` deriva relay, spam, chaos, flags y versión |
| **A5** | Modelo de errores 404 / 413 / 503 / red y `ErrorState` compartido | Adoptar ahora | 0,5–1 día | Copy específico por situación; no borrar datos previos ante un refetch fallido |
| **A6** | Features por dominio y división de `useInbox` | Adoptar ahora, move-as-you-touch | 0,5–1 día | Sin renombrado masivo |
| **A7** | RHF + Zod + `FormField` solo para el composer. Release, Chaos y Ajustes usan estado controlado y validadores puros | Adoptar ahora, alcance reducido | 0,5–1 día | Divergencia deliberada: el composer tiene arrays dinámicos y errores accesibles; los demás tienen 1–3 campos y un framework añadiría acoplamiento sin resolver un problema |
| **A8** | Vitest + RTL + jsdom y gate de tests | Adoptar ahora | 0,5 día de setup | Protege URL, mark-read, capacidades y composer |
| **A9** | Bootstrap de tema antes del paint y fuentes self-hosted | Adoptar ahora | 0,25 día | Elimina FOUC y dependencia de Google Fonts |
| **A10** | `strict: true` explícito en app y node | Adoptar ahora | 0,1 día | Ya está activo por herencia; se hace explícito |
| **A11** | Lazy chunks para Checks, Composer y Ajustes | Adoptar después | 0,5 día | El bundle inicial no debe cargar `highlight.js` ni checks |
| **A12** | Paginación de servidor completa | Adoptar después | 1–2 días | Primero la guarda “Viendo los últimos 500 de N” |
| **A13** | Command palette, constructor de filtros, i18n, framer-motion, recharts, DDD/SDK/DI, `nuqs` | Rechazar | — | No resuelven un problema actual; añaden capas o duplican superficie |

---

## 3. Contradicciones resueltas entre documentos

| Contradicción | Resolución | Motivo |
|---|---|---|
| `component-mapping` dice “cero librerías nuevas”; la arquitectura añade router, Query, RHF, Zod y Vitest | “Cero librerías **visuales**”: nada de charts, data grids, token inputs ni dropzones empaquetados. Las dependencias de plataforma se rigen por la sección 2 | Separar la pila visual de la pila de aplicación evita confundir YAGNI con inmovilidad |
| `component-mapping` rechaza RHF/Zod; la arquitectura los adopta | RHF + Zod solo en el composer | Es el único formulario con arrays dinámicos y validación cruzada; el resto no lo justifica |
| `parity-analysis` usa `ToggleGroup` para Checks; el mapeo usa `Tabs` | `Tabs` con piel segmentada | Semántica correcta de tabpanel |
| `parity-analysis` oculta la tab Checks sin datos; el mapeo la mantiene visible | Siempre visible, con `SKIP` por sub-check | No ocultar un check deshabilitado |
| `parity-analysis` propone switch maestro de Chaos; el mapeo lo elimina | Sin switch maestro; solo “Desactivar todo” | La API no tiene switch global |
| `parity-analysis` propone toast por preferencia; el mapeo lo elimina | Sin toast; estado del control + nota de sección | Ruido y confirmación redundante |
| `parity-analysis` propone imágenes remotas como preferencia global; el mapeo las hace por mensaje | Por mensaje, con acción explícita | CSP y privacidad por respuesta |
| `parity-analysis` propone `CodeBlock` para relay; el mapeo lo rechaza | Tabla de configuración efectiva y enlace a docs | No hay YAML verificado que mostrar |
| `parity-analysis` dice filas de adjunto de 40 px; el mapeo pide 56 px | 56 px como excepción documentada | La miniatura necesita aire; no es una tabla de datos |
| La arquitectura dice “sin retry” en release; el mapeo muestra “Reintentar” | Reintento manual permitido; nunca automático | El usuario decide; el sistema no repite un egress no idempotente |

---

## 4. Enmiendas necesarias a `DESIGN.md`

Se aplican cuando se apruebe la siguiente fase, no ahora.

| # | Enmienda | Sección afectada |
|---|---|---|
| 1 | Ampliar el “Corte actual” con Ajustes, Checks, composer, release, tags y chaos como contrato de la siguiente fase | Overview |
| 2 | Añadir la entrada discreta “Ajustes” en el footer de la sidebar | Components / Sidebar |
| 3 | Orden de tabs del mensaje: `Vista previa · Headers · Checks · Adjuntos` | Layout / MessageDetail |
| 4 | Añadir `INFO` al vocabulario de estados y fijar `StatusBadge` de 26 px | States / Components |
| 5 | Documentar `Dialog` como primitiva no destructiva, separada de `AlertDialog` | Component layer |
| 6 | Sustituir el avatar del inspector por tile de remitente | Components / MessageDetail |
| 7 | Documentar la excepción de fila de adjunto de 56 px | Data Display |
| 8 | Documentar anchos de `Sheet`: composer 720 px, preview de adjunto 640 px | Components / Overlays |
| 9 | Separar `Callout` (`role="status"`) de `Alert` (`role="alert"`) para banners persistentes | Components / Banners |
| 10 | Corregir el indicador de `Tabs` para que no se recorte en contenedores con `overflow: hidden` | Components / Tabs |
| 11 | Fijar alturas de botón 28/32/34 y aclarar cuándo se usa cada una | Components / Buttons |
| 12 | Corregir el icono de `UNASSIGNED` a `Inbox` neutro | States |

---

## 5. Deuda de UI detectada que conviene corregir al tocar cada superficie

| Deuda | Evidencia | Corrección | Prioridad |
|---|---|---|---|
| `Avatar` con iniciales en el inspector | `MessageInspector.tsx` | Tile de remitente sin avatar | Alta, al tocar inspector |
| `AlertTriangle` para “Sin proyecto” | `InboxList.tsx` | `Inbox` neutro; triángulo solo para tag desconocido | Alta, al tocar lista |
| `Badge` de 20 px usado como estado | `badge.tsx` | `StatusBadge` de 26 px con icono + label mono | Media |
| `Alert` fuerza `role="alert"` | `alert.tsx` | `Callout` con `role="status"` para banners | Media |
| Indicador de `Tabs` a `bottom: -5px` | `tabs.tsx` | Indicador inset o padding del contenedor | Media, al añadir Checks |
| `SheetContent` limitado a 384 px | `sheet.tsx` | Override por instancia (720/640) | Alta, al añadir composer/preview |
| `Empty` con borde dashed por defecto | `empty.tsx` | `border-0` o default sin borde | Baja |
| Altura táctil de fila 64 px | `tokens.css` | Subir a 68 px o documentar la excepción | Baja |
| `Button` sin altura 34 px | `button.tsx` | Resolver en la enmienda de botones | Baja |

---

## 6. Secuencia de aprobación y ejecución

1. **Aprobar o corregir D1–D20 y A1–A13.** Este registro es la fuente de verdad.
2. **Actualizar `DESIGN.md`** con las decisiones aprobadas. Sin código.
3. **S0–S7b ya están implementados y verificados:** strict, tests, tema, tipos generados, API,
   router/URL, Query/WebSocket, errores, capacidades, ajustes y superficies de mensaje/checks.
4. **Continuar por S8–S10**, con `pnpm check` verde y tests en cada slice.
5. **Después**, abrir las superficies de producto en el orden P1–P7 del análisis de paridad.

El baseline S0–S7b está implementado y verificado. Las superficies de producto no se consideran
implementadas hasta que exista código, tests y documentación actualizada.

---

## 7. Enmiendas posteriores

| ID | Fecha | Decisión | Motivo |
|---|---|---|---|
| **E1** | 2026-12-11 | Se activa i18n (`en` + `es`) y se retira el rechazo de i18n de **A13**. La condición de **C4** de la revisión de arquitectura (“hay una segunda locale real”) ya se cumple. | El objetivo de contribución upstream/public exige una segunda locale real. Se adopta una capa propia, sin dependencia, con locale `system` por defecto, catálogos `en`/`es`, `Intl` para formato y migración por superficies. Ver [`upstream-contribution.md`](./upstream-contribution.md) §4.1. |
