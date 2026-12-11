# Mapeo de componentes — paridad Mailpit y Instrument Glass

Estado: propuesta de diseño aplicada en S0–S11. Las desviaciones aprobadas viven en `decision-log.md`.
Fecha: 2026-12-10.
Alcance: las 13 capacidades de paridad (F1–F13) y sus flujos derivados.
Fuentes internas: `DESIGN.md`, `docs/product/parity-analysis.md`, inventario real de `src/components/ui/`, `InboxPage`, `MessagePreview`, `MessageInspector`, `MessageHeader` y `useInbox`.
Fuentes externas: los catálogos [PaceUI](https://paceui.com/components) y [Arc](https://uiarc.dev/components/), leídos en su documentación textual y en las páginas Markdown de cada patrón.

> Este documento mapea **patrones**, no copia código ni assets. Las medidas marcadas como “propuesta” son decisiones de diseño a validar en implementación. No se modifica código ni `DESIGN.md`.

## Cómo leer la matriz

- **E** = componente existente en `src/components/ui/` o composición ya presente en la app. Se incluyen `Tabs`, `Table`, `Sheet`, `AlertDialog`, `Collapsible`, `ToggleGroup`, `Select`, `Input`, `Button`, `Badge`, `Alert`, `Empty`, `Skeleton`, `ScrollArea`, `Separator`, `Tooltip`, `DropdownMenu` y `Sonner`.
- **N** = primitiva estándar de shadcn/Radix que falta y se añade como wrapper. No implica una dependencia nueva: el proyecto ya usa el paquete monolítico `radix-ui`.
- **C** = composición local de la superficie. No es una API compartida ni una abstracción preventiva; se extrae solo si se repite en tres lugares con la misma semántica.
- **Patrón** = modelo de interacción. **Inspiración** = página de la que sale el patrón, no el componente a copiar.
- **Descartado** = la alternativa real que se evaluó y por qué no es la mejor representante.

## 0. Criterios de selección

1. **El objeto manda.** Un mensaje aloja sus checks, tags, fuente y adjuntos. La instancia aloja chaos y diagnóstico. La bandeja aloja búsqueda, paginación y selección. Una capacidad no crea una pantalla si pertenece a un objeto existente.
2. **Una superficie, una intención.** Componer no es una ruta; reenviar no es un panel; reasignar no es editar texto. Cada flujo tiene una consecuencia distinta y la UI debe hacerla visible.
3. **Dato sólido, chrome de vidrio.** Tablas, formularios, código, inspector y preview viven en superficies sólidas. El glass se queda en topbar, sidebar, main y, como mucho, en el marco de un overlay sin datos. Un formulario dentro de un sheet no es glass.
4. **Estados con icono + texto + color.** PASS, FAIL, SKIP, WARNING, INFO, ERROR, RUNNING, CHAOS y los estados de objeto (QUEUED, PRUNED, UNASSIGNED). Nunca solo color. Un check no disponible se explica; no se oculta como si hubiera pasado.
5. **Densidad de instrumento.** Filas de tabla de 40 px; filas de bandeja de 68–76 px; labels mono de 10 px; títulos de 14–20 px. La densidad no se negocia por estética.
6. **Sin librería de gráficos.** Barras apiladas, barras con umbral, tablas y números tabulares. Nada de donuts, gauges, sparklines ni dashboards decorativos.
7. **Accesibilidad por construcción.** Labels reales, foco visible, teclado completo, tablas con headers, diálogos con retorno de foco y `prefers-reduced-motion` respetado.
8. **YAGNI.** Se reutiliza antes de añadir. Se añaden primitivas estándar, no frameworks de formularios, data grids, gráficos ni editores enriquecidos.

---

## 1. Matriz completa: capacidad → patrón → componentes → inspiración

### 1.1 Lectura, calidad y fidelidad

| Capacidad / flujo | Patrón de UI | Componentes concretos | Inspiración (URL) | Por qué es el mejor representante | Alternativa descartada y motivo |
|---|---|---|---|---|---|
| **F3 · HTML check** | **Panel de evidencia con barra apilada y warnings expandibles.** Score arriba, desglose textual, plataformas con switches y una lista de warnings con detalle por plataforma. | **E:** `Tabs` (sub-navegación con piel segmentada), `Badge`, `Table`, `Collapsible`, `Skeleton`, `Empty`, `Alert` · **N:** `Switch` · **C:** `StackedShareBar`, `StatusSummary`, `PlatformSwitchGrid`, `WarningRow` | [Arc Progress](https://uiarc.dev/components/progress), [Arc Accordion](https://uiarc.dev/components/accordion), [PaceUI Progress](https://paceui.com/components/motion/progress) | La barra apilada ocupa poco, funciona en el panel estrecho del mensaje y separa soportado / parcial / no soportado sin precisión decorativa. Los warnings son la unidad accionable; el detalle vive en divulgación progresiva. | Donut o gauge: no hay librería de gráficos, ocupa más y sugiere una precisión que el score no tiene. Dashboard de cards: convierte un diagnóstico en una landing. Tabla única de todos los tests: demasiado densa y sin prioridad. |
| **F4 · Link check** | **Acción explícita + resumen + tabla de 40 px.** Estado vacío con botón “Comprobar enlaces”, switch de redirecciones y tabla de URL, código, resultado y acciones. | **E:** `Table`, `Button`, `Badge`, `Empty`, `Alert`, `Skeleton` · **N:** `Switch`, `Progress` · **C:** `LinkStatusBadge`, `LinkSummary` | [Arc Sortable data table](https://uiarc.dev/components/sortable-data-table), [PaceUI Progress](https://paceui.com/components/motion/progress) | La tabla es la representación natural de una lista de URLs con código y estado. La ejecución explícita evita que abrir la tab dispare una comprobación lenta y sorpresiva. | Auto-run al abrir la tab: coste y espera sin intención. Cards por enlace: desperdician altura y rompen la lectura comparativa. Retry por fila: no existe endpoint por URL. Donut de estados: no aporta y viola la regla de no gráficos. |
| **F5 · Spam SA/Rspamd** | **Sub-tab condicional con score contra umbral y tabla de reglas.** Medidor horizontal con marca de umbral, veredicto y reglas ordenadas por contribución. | **E:** `Tabs` (sub-navegación), `Table`, `Badge`, `Alert`, `Empty` · **N:** `Progress` · **C:** `ThresholdBar`, `SpamVerdict`, `RuleTable` | [Arc Progress](https://uiarc.dev/components/progress), [Arc Sortable data table](https://uiarc.dev/components/sortable-data-table), [Arc Badge](https://uiarc.dev/components/badge) | El umbral es parte del dato, no un adorno: la barra lo muestra y la tabla explica qué reglas empujaron el score. La sub-tab Spam solo aparece si el servicio está configurado. | Gauge: semántica de umbral menos clara y más caro de leer. Tarjeta de semáforo: redundante con el veredicto. Badge de spam en la fila de la bandeja: ruido y violación del principio “el dato de calidad vive en el objeto”. |
| **F10 · Adjuntos** | **Lista enriquecida + sheet de preview + integridad bajo demanda.** Filas con miniatura de 40 px, nombre, tipo, tamaño y menú; preview en sheet de 640 px. | **E:** `Sheet`, `ScrollArea`, `Button`, `DropdownMenu`, `Empty`, `Skeleton`, `Tooltip` · **C:** `AttachmentRow`, `AttachmentThumb`, `PreviewPane`, `ChecksumList` | [Arc File dropzone](https://uiarc.dev/components/file-dropzone), [Arc Drawer](https://uiarc.dev/components/drawer), [Arc Copy button](https://uiarc.dev/components/copy-button) | La lista conserva el contexto del mensaje; el sheet evita descargar para inspeccionar. La miniatura y el estado por fila vienen del patrón de dropzone, adaptado a lectura. | Lightbox o carrusel: trata los adjuntos como una galería y oculta la lista. Modal a pantalla completa: pierde el contexto. Checksums en cada fila: ruido; pertenecen a “Integridad”. |
| **F10b · Preview de adjunto** | **Sheet lateral con pozo oscuro y visor de solo lectura.** Imagen centrada, PDF en iframe sandbox, texto en mono; checksums y descarga en el pie. | **E:** `Sheet`, `ScrollArea`, `Button`, `Empty`, `Separator` · **C:** `PreviewPane`, `ChecksumList`, `UnsupportedPreview` | [Arc Drawer](https://uiarc.dev/components/drawer), [Arc Code block](https://uiarc.dev/components/code-block) | El sheet lateral mantiene la lista visible y el foco en el adjunto. El pozo oscuro separa el contenido del chrome sin glass. | Visor inline en la fila: rompe la densidad y el scroll. Abrir en pestaña nueva: obliga a salir y pierde el contexto. Render ejecutable: riesgo de seguridad. |
| **F11 · Fuente y fidelidad** | **Selector compacto de fuente + panel de código/iframe + aviso de fidelidad.** Renderizado, HTML fuente, Texto y Raw. | **E:** `Select`, `Tabs` (tabs del mensaje), `SourcePanel`, `Button`, `Alert` · **C:** `RemoteImagesBanner`, `SourceNotice` | [Arc Code block](https://uiarc.dev/components/code-block), [Arc Tabs](https://uiarc.dev/components/tabs), [Arc Alert](https://uiarc.dev/components/alert) | Cuatro modos no caben como segmented control junto a tabs, dispositivo y refresh; el `Select` es compacto y no compite. `SourcePanel` ya resuelve copia, descarga y resaltado. | Segmented control de cuatro opciones: demasiado ancho en la cabecera. Editor enriquecido: no es un compositor. Cargar imágenes remotas por defecto: rompe el contrato de CSP y la privacidad. |
| **F11b · List-Unsubscribe** | **Sección de inspector + badge discreto solo si hay error.** Header, enlaces parseados y errores de validación. | **E:** `Badge`, `Tooltip`, `Separator` · **C:** `UnsubscribeBlock`, `ValidationWarning` | [Arc Badge](https://uiarc.dev/components/badge), [Arc Alert](https://uiarc.dev/components/alert) | Es metadato del mensaje: pertenece al inspector. El badge permanente sería ruido; solo se muestra cuando hay un problema accionable. | Badge siempre visible: ruido. Tabla completa de headers de baja: desproporcionado. Parsear y ejecutar enlaces automáticamente: riesgo. |

### 1.2 Taxonomía y egress

| Capacidad / flujo | Patrón de UI | Componentes concretos | Inspiración (URL) | Por qué es el mejor representante | Alternativa descartada y motivo |
|---|---|---|---|---|---|
| **F1 · Crear mensaje** | **Sheet de composición por secciones con footer fijo.** Destinatarios, Contenido, Metadatos y Adjuntos; sin preview en vivo. | **E:** `Sheet`, `Tabs` (Texto/HTML), `Input`, `Select`, `Button`, `Badge`, `Separator`, `ScrollArea` · **N:** `Textarea`, `Label`, `Checkbox`, `Popover` · **C:** `RecipientField`, `TagField`, `Dropzone`, `HeaderRow` | [Arc Drawer](https://uiarc.dev/components/drawer), [Arc File dropzone](https://uiarc.dev/components/file-dropzone), [Arc Tag input](https://uiarc.dev/components/tag-input), [PaceUI Chat Composer](https://paceui.com/components/agents/chat-composer) | El sheet conserva la bandeja de fondo, admite un formulario largo y mantiene el CTA visible. Las secciones replican el payload de `/send` y evitan un renderizador paralelo. | Ruta completa: pierde el contexto y convierte una tarea de segundos en una pantalla. Wizard: un fixture no es una decisión por pasos. Diálogo: no cabe. Preview en vivo: duplica el renderizador y la CSP. |
| **F2 · Reenviar (release)** | **Dialog de decisión con resumen de relay y bloque “Qué cambia”.** Destinatarios, configuración efectiva, consecuencias y CTA primario. | **E:** `Input`, `Badge`, `Alert`, `Button`, `Separator` · **N:** `Dialog`, `Label` · **C:** `RecipientField`, `RelaySummary`, `ChangeList` | [Arc Dialog](https://uiarc.dev/components/dialog), [PaceUI Approval Card](https://paceui.com/components/agents/approval-card) | La consecuencia es el contenido principal: fecha reescrita, `Bcc` eliminado, `Message-ID`, `Return-Path` y `From`. Un sí/no esconde esa información y convierte una salida real en una apuesta. | `AlertDialog` de sí/no: oculta la configuración. Sheet: demasiado peso para una decisión corta. Hold-to-confirm: teatro, no una salvaguarda real. Página completa: desproporcionada para una acción ocasional. |
| **F6a · Tags por mensaje** | **Chips editables inline + guardado inmediato con Undo.** Proyecto gestionado aparte; resto de tags con input y sugerencias. | **E:** `Badge`, `Input`, `Button`, `Tooltip` · **N:** `Popover`, `Label` · **C:** `TagChip`, `ProjectChip`, `TagSuggestionList` | [Arc Tag input](https://uiarc.dev/components/tag-input), [PaceUI Token Input](https://paceui.com/components/ui-sdk/token-input) | La edición más frecuente después de leer no merece un formulario. Los chips mantienen el contexto y el patrón de teclado de un token field. El proyecto se separa porque no es texto libre. | Editor de tags en diálogo: demasiado peso para cada cambio. Tag de proyecto editable: viola la regla de reasignación. `PUT` parcial: borraría tags existentes. |
| **F6b · Reasignar proyecto** | **Dialog con radio cards + campo dependiente + diff.** Tres caminos: mover a existente, crear implícito o dejar sin proyecto. | **E:** `Button`, `Badge`, `Alert`, `Select` · **N:** `Dialog`, `RadioGroup`, `Label`, `Input` · **C:** `ProjectOptionCard`, `DiffPreview` | [Arc Radio cards](https://uiarc.dev/components/radio-cards), [PaceUI Approval Card](https://paceui.com/components/agents/approval-card) | Cada opción necesita una descripción y un campo dependiente; las radio cards hacen visible el modelo mental. El diff en mono con `-`/`+` evita que el color sea el único portador. | Select inline: oculta consecuencias. `AlertDialog`: no es destructivo y necesita formulario. Texto libre: puede crear tags de proyecto inválidos. |
| **F7a · Tags globales** | **Tabla administrativa con búsqueda, orden y acciones por fila.** Tag, tipo, mensajes y acciones; proyecto con candado. | **E:** `Table`, `Input`, `DropdownMenu`, `AlertDialog`, `Badge`, `Button`, `Empty`, `Skeleton` · **N:** `Dialog`, `Label` · **C:** `TagTypeBadge`, `TagRowActions` | [Arc Sortable data table](https://uiarc.dev/components/sortable-data-table), [Arc Settings page](https://uiarc.dev/components/blocks/settings-page), [Arc Dialog](https://uiarc.dev/components/dialog) | La taxonomía es una lista comparable: la tabla permite escanear, ordenar por uso y actuar por fila. Los tags de proyecto muestran el candado y el camino de reasignación. | Cards por tag: baja densidad y poca comparación. Rename inline: edición accidental y guardado ambiguo. Permitir rename de proyecto: mueve mensajes sin el diálogo por mensaje. |
| **F7b · Renombrar / eliminar tag** | **Dialog corto para rename + AlertDialog con confirmación tipada para delete.** | **E:** `AlertDialog`, `Button` · **N:** `Dialog`, `Label`, `Input` | [Arc Dialog](https://uiarc.dev/components/dialog), [Arc Alert](https://uiarc.dev/components/alert) | Renombrar es un formulario de un campo; borrar es destructivo y exige consecuencia explícita. Los tags de proyecto usan confirmación tipada por el conteo afectado. | Inline edit: riesgo de cambio accidental. Solo toast con Undo: insuficiente para desasignar en masa. |
| **F8a · Chaos** | **Sección de Ajustes con tres triggers y guardado explícito.** Código, probabilidad con slider + valor exacto y línea de efecto. | **E:** `Input`, `Button`, `Badge`, `Alert`, `Separator` · **N:** `Slider`, `Label` · **C:** `ChaosTriggerRow`, `SaveBar` | [Arc Slider](https://uiarc.dev/components/slider), [Arc Alert](https://uiarc.dev/components/alert) | La probabilidad necesita proporción y lectura exacta: slider + input numérico. Los triggers son filas de formulario, no tres cards. El guardado explícito evita cambios globales accidentales. | Tres cards: marketing. Switch maestro: la API no tiene switch global y un “on” sin semántica sería un botón muerto. Auto-guardado al arrastrar: riesgo global. Temporizador: no existe y no se debe inventar. |
| **F8b · Banner de chaos** | **Banner hazard persistente bajo el topbar.** Icono de rayo, resumen de triggers y acción “Desactivar todo”. | **E:** `Button`, `Badge` · **C:** `HazardBanner` (role status), `HazardStripe` | [Arc Alert](https://uiarc.dev/components/alert), [Arc Announcement bar](https://uiarc.dev/components/announcement-bar) | Es una condición global que no debe olvidarse. Se toma la colocación del announcement bar, pero no su rotación ni su dismiss; el comportamiento es el de un alert persistente. Es la única superficie con rayas y el único aviso que permanece al navegar. | Toast: desaparece y se olvida. Announcement bar rotativo o dismissible: oculta un estado de riesgo. Rayas en cards o tablas: rompe la regla y compite con el dato. |
| **F9a · Diagnóstico Mailpit** | **Página de definiciones + capacidades + runtime.** Números tabulares, labels mono y estados; sin gráficos. | **E:** `Table`, `Badge`, `Alert`, `Button`, `Tooltip`, `Separator` · **C:** `DefinitionList`, `CapabilityRow`, `RuntimeSummary`, `ProvenanceChip` | [Arc Settings page](https://uiarc.dev/components/blocks/settings-page), [Arc Badge](https://uiarc.dev/components/badge) | El diagnóstico es una fuente de verdad, no un dashboard. Las definiciones y la matriz de capacidades explican qué se puede hacer y por qué. | Cards de métricas y sparklines: inventan una lectura de tendencia que la API no da. Controles editables: la configuración es de solo lectura. Duplicar métricas en la sidebar: repite y compite. |
| **F9b · Entrega** | **Tabla de configuración efectiva + “qué no se publica” + enlace a docs.** Valores copiables y procedencia. | **E:** `Table`/`dl`, `Alert`, `Badge`, `Button` · **C:** `ProvenanceChip`, `CopyValue` | [Arc Settings page](https://uiarc.dev/components/blocks/settings-page), [Arc Code block](https://uiarc.dev/components/code-block), [Arc Alert](https://uiarc.dev/components/alert) | La UI debe ser honesta: `/webui` publica un subconjunto y el relay se configura al arrancar. Mostrar la configuración efectiva y lo no publicado evita promesas falsas. | Editor de relay: no hay API de escritura. Snippet YAML inventado: riesgoso y no verificado. CodeBlock de toda la configuración: no hay datos para llenarlo. |

### 1.3 Bandeja y preferencias

| Capacidad / flujo | Patrón de UI | Componentes concretos | Inspiración (URL) | Por qué es el mejor representante | Alternativa descartada y motivo |
|---|---|---|---|---|---|
| **F12a · Búsqueda con sintaxis** | **Search field con clear + popover de ayuda contextual.** Un solo input; operadores insertables; error inline. | **E:** `Input`, `Button`, `Tooltip` · **N:** `Popover` · **C:** `SearchSyntaxHelp`, `SearchError` | [Arc Search field](https://uiarc.dev/components/search-field), [Arc Popover](https://uiarc.dev/components/popover) | La búsqueda sigue siendo un input; la ayuda aparece cuando se necesita y no obliga a memorizar operadores. El slot del clear se reserva y el ancho no salta. | Fila de filtros o chips: viola “la toolbar no crece”. Constructor de filtros: fuera del MVP. Ayuda siempre abierta: ruido. Command palette: no es paridad. |
| **F12b · Paginación y guarda** | **Stepper compacto en el footer + guarda de ventana.** Rango, página actual, anterior/siguiente y 50/100/200. | **E:** `Select`, `Button`, `Tooltip` · **C:** `PageStepper`, `WindowGuard` | [Arc Pagination](https://uiarc.dev/components/pagination), [PaceUI Pagination](https://paceui.com/components/motion/pagination) | La lista mide ~32 % del ancho; un stepper compacto con límites claros cabe y no finge un cursor. La guarda “Viendo los últimos 500 de N” es honesta cuando el buzón crece. | Ventana de cinco botones: demasiado ancha en el panel. Scroll infinito: viola la paginación explícita de `DESIGN.md`. Cursor falso: inexistente en la API. |
| **F12c · Selección múltiple y BulkActionBar** | **Modo temporal + barra flotante sólida.** Checkboxes solo en modo selección; conteo, acciones y cancelar. | **N:** `Checkbox` · **E:** `Button`, `Badge`, `AlertDialog`, `Tooltip` · **C:** `BulkActionBar`, `SelectableRow` | [Arc Selection toolbar](https://uiarc.dev/components/blocks/selection-toolbar), [Arc Checkbox](https://uiarc.dev/components/checkbox), [Arc Sortable data table](https://uiarc.dev/components/sortable-data-table) | No contamina la lista en reposo, hace visible el alcance y separa la selección manual de las acciones por query. La barra sólida no compite con el glass del chrome. | Columna permanente de checkboxes: ruido y selección accidental. Checkboxes solo al hover: mala discoverability y peor teclado. “Seleccionar todos los resultados” por defecto: alcance peligroso. |
| **F13 · Preferencias locales** | **Secciones de aplicación inmediata con chip “Local”.** Tema, densidad, movimiento, página, zona horaria y marcar leído. | **N:** `Switch`, `Label` · **E:** `ToggleGroup`, `Select`, `Input`, `Button`, `Badge`, `Alert` · **C:** `SettingRow`, `ProvenanceChip`, `ReducedMotionNotice` | [Arc Switch](https://uiarc.dev/components/switch), [Arc Segmented control](https://uiarc.dev/components/segmented-control), [Arc Settings page](https://uiarc.dev/components/blocks/settings-page) | Las preferencias locales no tienen backend: el estado del control es la confirmación. “Local” fija la expectativa y evita un botón Guardar decorativo. | Guardar global: no hay backend que lo justifique. Toast por cada toggle: ruido. Auto-cargar imágenes remotas: rompe CSP. Preferencia de sugerencias sin superficie clara: setting muerto. |

---

## 2. Fichas de superficies complejas

### 2.1 Ajustes

**Anatomía.**
- Page header de 20 px: “Ajustes”, meta con la versión de Mailpit y el estado de conexión.
- Sub-navegación vertical de 220 px: Apariencia, Bandeja, Mailpit, Entrega, Checks, Tags, Chaos, Acerca de. Item de 36 px, icono de 16 px, label de 13 px; activo con `accent-soft` y barra izquierda de 2 px violeta.
- Contenido máximo de 760 px. Cada sección es un bloque sólido con header propio, no una card dentro de otra.
- Chip de procedencia por sección o por bloque: `Local`, `Mailpit · solo lectura`, `Mailpit · en vivo`.
- Chaos tiene save bar propio; Tags escribe con diálogos por fila. Las locales persisten al cambiar. Mailpit y Entrega son de solo lectura. Checks mezcla disponibilidad de Mailpit (solo lectura) con plataformas por defecto (local).
- **Apariencia:** tema (claro/oscuro/sistema), densidad, movimiento reducido y muestra de tokens. **Bandeja:** filas por página, marcar leído al abrir y zona horaria; las imágenes remotas se cargan por mensaje, no por preferencia global.
- **Mailpit:** conexión, versión/latest, `Label`, base (ruta, tamaño, mensajes, no leídos, tags), runtime (uptime, memoria, aceptados, rechazados, ignorados, eliminados, tamaño aceptado) y matriz de capacidades.
- **Entrega:** relay, Return-Path, allow/block, Override From y Preserve Message IDs; bloque “qué no se publica” (auth, STARTTLS, subject prefix, auto-relay).

**Jerarquía.**
1. Título de página 20 px / 600.
2. Título de sección 16 px / 600; grupo 14 px / 600.
3. Label mono 10 px / 0.14em para grupos y campos técnicos.
4. Cuerpo 13.5 px; ayuda 12 px; valores técnicos en mono 11–12 px.
5. El estado y la procedencia son chips de 26 px, nunca texto suelto.

**Estados.**

| Estado | Tratamiento |
|---|---|
| Local | Chip neutro `Local`; el control aplica al cambiar; nota “Se guarda en este navegador”. |
| Mailpit solo lectura | Chip `Mailpit · solo lectura`; valores en definiciones; controles de escritura no se renderizan, no se muestran deshabilitados sin razón. |
| Mailpit en vivo | Chip `Mailpit · en vivo`; CTA explícito y confirmación si el cambio es global. |
| Offline | Banner sólido ámbar con `role="status"`; runtime con “Datos de hace X”; el resto sigue navegable. |
| Solo lectura | Banner persistente; acciones destructivas bloqueadas con razón y enlace. |
| Capacidad no disponible | Fila de capacidad con `SKIP` + razón + enlace a la sección que la explica; nunca PASS. |
| Guardando | CTA con spinner y `aria-busy`; campos bloqueados solo durante el envío. |
| Error | `Alert` con el mensaje real de Mailpit, request ID si existe y “Reintentar”. |
| Actualización disponible | Chip info en el header; no un modal. |

> Procedencia y modo global son ejes distintos: `Mailpit · solo lectura` describe un bloque que nunca se edita; el banner de solo lectura deshabilita acciones en toda la app con razón. No se mezclan.

**Densidad.**
- Sub-nav 220 px; contenido 760 px; gap entre secciones 32 px.
- Filas de definición 36–40 px; inputs 34 px; switches 20×36 px; labels 10 px mono.
- Sin cards flotantes, sin glass, sin iconos decorativos grandes. La densidad es la de una tabla de configuración.

**Accesibilidad.**
- `<nav aria-label="Secciones de Ajustes">` con `aria-current="page"`.
- Cada sección es un `<section aria-labelledby>`; headings en orden.
- Los chips de procedencia son texto, no solo color; los controles deshabilitados llevan `aria-describedby` con la razón.
- Foco de 2 px con offset; en contenedores con `overflow: hidden`, usar ring inset o padding para que no se corte.
- Los cambios locales no generan toast; el estado del control es la confirmación. La nota “Se guarda en este navegador” se anuncia una vez al entrar en la sección, no en cada toggle.

**Movimiento.**
- Entrada de página 240 ms, opacidad + 8 px.
- Cambio de sección 180 ms, fade + 4 px; sin slide.
- Save bar de Chaos 180 ms, slide-up + fade.
- Sin contadores animados, sin pulsos, sin gradientes en movimiento. `prefers-reduced-motion` a 0 ms.

**Responsive.**
- ≥1024 px: sub-nav vertical fija.
- <1024 px: sub-nav horizontal con scroll, sticky bajo el page header; contenido a una columna.
- <640 px: controles a ancho completo; labels arriba; chips de procedencia en una línea propia si no caben.

---

### 2.2 Tab Checks

**Anatomía.**
- Cuatro tabs del mensaje: `Vista previa · Headers · Checks · Adjuntos`.
- Dentro de Checks, un switcher con piel segmentada: `HTML · Enlaces · Spam`. En semántica es un `tablist`; en visual es un segmented control. No se usa `ToggleGroup` para paneles.
- HTML: score, barra apilada, leyenda, switches de plataforma, lista de warnings.
- Enlaces: intro, switch de redirecciones, botón de comprobación, resumen y tabla.
- Spam: selector SA/Rspamd si ambos existen; score contra umbral; veredicto; tabla de reglas.

**Jerarquía.**
1. Tabs del mensaje 13–14 px, indicador de acento de 2 px.
2. Switcher de Checks 28 px de alto; label 12 px.
3. Score 24 px / 600 tabular; unidad 12 px.
4. Título de bloque 14 px; label de tabla 10 px mono; filas 40 px.
5. Evidencia y notas 12 px; enlaces externos con icono de 12 px.

**Estados.**

| Estado | Tratamiento |
|---|---|
| `SKIP` | Sin HTML, sin enlaces o check no aplicable. Icono `MinusCircle`, texto “No aplica” + razón + acción concreta. No se oculta la tab de Checks. |
| `INFO` | Redirección 3xx. Icono `ArrowRight`, azul info #38bdf8, texto “Redirección” + código. |
| `RUNNING` | Barra indeterminada de 1,4 s + `role="status"` + conteo (“Comprobando 12 enlaces…”). |
| `PASS` | Verde #04ab62, check, texto “Sin problemas”. |
| `WARNING` | Ámbar #d29922, triángulo, texto “Revisar” + conteo. |
| `FAIL` | Rojo texto #f87171, x, texto “Falló” + conteo. |
| `ERROR` | Ámbar #d29922, triángulo, texto “No se pudo comprobar” + mensaje real + “Reintentar”. |
| `STALE` | Banner “Resultado anterior” + timestamp mono; no se presenta como actual. |

**Semántica por check.**
- **HTML:** sin propiedades no soportadas → `PASS`; con parciales o no soportadas → `WARNING`; sin parte HTML → `SKIP`. El score y el desglose mandan; no se convierte un warning de soporte en un fallo del mensaje.
- **Enlaces:** 2xx → `PASS`; 3xx → `INFO`; 4xx/5xx → `FAIL`; timeout → `WARNING`. El código HTTP se muestra siempre.
- **Spam:** bajo umbral → `PASS`; sobre umbral → `FAIL`; error del servicio → `ERROR`; servicio no configurado → la sub-tab no aparece y Ajustes › Checks lo explica. Si Rspamd está activo, su acción recomendada se muestra como texto/badge junto al veredicto. Escala del medidor: `0 … max(umbral × 2, score)`; la marca de umbral es una línea de 2 px con su valor en mono.

**Densidad.**
- Bloque de score 96 px; barra 8 px de alto; leyenda en 1–2 líneas.
- Switches de plataforma en grid de 2 columnas, fila de 36 px; si hay más de 10, `ScrollArea` con altura máxima de 200 px.
- Warnings: trigger de 40 px; contenido expandido con tabla de 40 px por fila; sin cards.
- Tabla de enlaces/reglas: 40 px; URL truncada con `title` y copia; nunca wrap en la fila.
- El contenido scrollea dentro del panel del mensaje; la tab bar queda fija.

**Accesibilidad.**
- `Tabs` real para las tabs del mensaje y para el switcher de Checks; `aria-controls` y `tabpanel`.
- La barra apilada es `role="img"` con `aria-label` que incluye los tres valores; la leyenda es texto visible.
- Switches con label y descripción; el cambio de plataforma anuncia el nuevo score en `role="status"`.
- Warnings con `aria-expanded` y `aria-controls`; enlaces externos con `rel="noreferrer"` y aviso de nueva pestaña.
- Tablas con `caption`, headers reales y `scope="col"`; sin `aria-sort` si no se ordena.
- El iframe del preview no se reutiliza aquí; no hay contenido ejecutable.

**Movimiento.**
- Cambio de tab 180 ms, fade + 4 px.
- Barra de score 220 ms, una vez por resultado; no se reanima al volver a la tab.
- Acordeón de warnings 180 ms, altura + opacidad.
- Indicador indeterminado 1,4 s solo mientras corre; el punto de estado pulsa a 1,6 s solo si hay `RUNNING`.
- `prefers-reduced-motion`: sin barra indeterminada animada; se muestra un estado textual “Comprobando…”.

**Regla de visibilidad.**
- La tab Checks siempre está presente. Si no hay HTML ni enlaces, cada sub-check muestra `SKIP` con razón. Ocultar la tab contradice “no ocultar un check deshabilitado como si hubiera pasado” y elimina la explicación.
- La sub-tab Spam solo aparece si SpamAssassin o Rspamd están activos. Si no, Ajustes › Checks explica por qué.

---

### 2.3 Crear mensaje

**Anatomía.**
- Sheet lateral de 720 px; 100 % de ancho por debajo de 900 px.
- Header: título “Crear mensaje”, subtítulo “Se guarda directamente en Mailpit; no pasa por SMTP ni por chaos”, chip `Mailpit · en vivo`.
- Cuerpo scrolleable con cuatro secciones separadas por `Separator`:
  1. **Destinatarios:** From obligatorio (input único); To, Cc, Bcc y Reply-To con chips y validación al salir.
  2. **Contenido:** tabs Texto / HTML; al menos uno; HTML en mono, sin editor enriquecido.
  3. **Metadatos:** proyecto con `Select` (no texto libre), tags no gestionados con chips y sugerencias, headers clave/valor con restringidos bloqueados.
  4. **Adjuntos:** dropzone, lista con tamaño y opción “inline” que pide `ContentID`.
- Footer fijo: Cancelar (ghost) y “Crear mensaje” (primario). Contador de tags “0/100” a la izquierda.

**Jerarquía.**
1. Título 16 px; subtítulo 12 px muted.
2. Título de sección 14 px; descripción 12 px.
3. Label 10 px mono uppercase; input 34 px; ayuda 12 px; error 12 px.
4. Chips de destinatario/tag 24–26 px; mono 10–11 px.
5. Footer 64 px con CTA de 34 px.

**Estados.**
- **Pristine:** CTA habilitado solo si From es válido y hay al menos un destinatario. La API permite `To` vacío, pero el composer exige uno para evitar fixtures inútiles; es una decisión de producto, no una restricción del endpoint.
- **Dirty:** al cerrar con Escape o scrim, `AlertDialog` “Descartar borrador” si hay cambios; si está pristine, cierra directo.
- **Invalid:** error inline por campo; el foco va al primer error al intentar crear.
- **Submitting:** CTA con spinner, `aria-busy`; campos bloqueados; no se pierde el contenido.
- **413:** `Alert` destructivo con el límite real y el tamaño intentado; se conserva el formulario.
- **503:** `Alert` ámbar con “Reintentar”; se conserva el formulario.
- **Success:** el sheet se cierra; toast “Mensaje creado” con acción “Ver mensaje”. Si el filtro activo no coincide con el proyecto, el toast añade “No aparece en el filtro actual” y la acción cambia el alcance.
- **Proyecto:** si la bandeja está en un proyecto, el `Select` arranca en ese proyecto; si está en “Todos” o “Sin proyecto”, arranca en “Sin proyecto”. Siempre se puede elegir uno existente.

**Densidad.**
- 720 px; padding 24 px; gap entre secciones 24 px; gap entre campos 12 px.
- Body con scroll interno; header y footer fijos.
- Dropzone 96 px de alto; filas de adjunto 48 px; lista máxima 200 px con scroll.
- Sin preview en vivo, sin cards, sin glass.

**Accesibilidad.**
- `Label` asociado a cada campo; ayuda y error con `aria-describedby`.
- Chips con botón “Quitar <valor>”; el foco vuelve al input después de añadir.
- El sheet atrapa el foco, cierra con Escape y devuelve el foco al disparador.
- El contador de tags y el límite son texto, no solo color.
- Los headers restringidos se muestran deshabilitados con explicación, no se ocultan.
- El dropzone es un botón nativo; el input file está fuera del orden de tabulación.

**Movimiento.**
- Sheet 180 ms, slide horizontal + fade; scrim con fade.
- Tabs Texto/HTML 180 ms, fade + 4 px.
- Chips 100 ms, fade + escala mínima; sin rebote.
- Sin animación de entrada por sección; el formulario no se anima al scrollear.

---

### 2.4 Reenviar (release)

**Anatomía.**
- `Dialog` de 520 px, centrado; no sheet.
- Header: “Reenviar a SMTP real”, subtítulo “Sale de Mailpit y se entrega al relay configurado”, chip `Mailpit · en vivo`.
- Cuerpo:
  1. **Destinatarios:** token field solo To; validación de allowlist/blocklist.
  2. **Relay:** definición de `host:puerto`, Return-Path, Override From, Preserve Message IDs; enlace “Ver en Ajustes › Entrega”.
  3. **Qué cambia:** lista de consecuencias con icono + texto: `Date` reescrita, `Bcc` eliminado, `Message-ID` conservado o nuevo, `Return-Path` forzado, `From` sustituido.
  4. **Aviso de auto-relay:** “Mailpit puede reenviar automáticamente; este mensaje podría haber salido ya.” No se afirma lo contrario.
- Footer: Cancelar + “Reenviar” (primario, no destructivo).

**Jerarquía.**
1. Título 16 px; subtítulo 12 px muted.
2. Título de bloque 14 px; labels 10 px mono.
3. Valores técnicos en mono 11–12 px; consecuencia en 13.5 px.
4. CTA 34 px; el foco inicial va a destinatarios.

**Estados.**
- **Sin relay:** la acción del menú aparece deshabilitada con razón y enlace a Ajustes › Entrega; el diálogo no se abre.
- **Inválido:** error inline por destinatario; CTA deshabilitado.
- **Sending:** CTA con spinner y `aria-busy`; campos bloqueados.
- **Accepted:** el diálogo se cierra; toast “Aceptado por `host:puerto`”. Nunca “Entregado”.
- **Failed:** `Alert` destructivo con el texto real de Mailpit y “Reintentar”; el diálogo permanece abierto.
- **Pruned/404:** estado vacío “El mensaje ya no existe” + “Cerrar” + “Actualizar bandeja”.
- **Demo:** si Mailpit deshabilita la operación, se explica y se bloquea.

**Densidad.**
- 520 px; body max-height 60vh con scroll; footer 56 px.
- Filas de consecuencia 32 px; definiciones 36 px; sin cards.
- El bloque “Qué cambia” es una lista, no una tabla anidada.

**Accesibilidad.**
- `Dialog` con `aria-labelledby` y `aria-describedby`; el subtítulo describe la consecuencia.
- Foco inicial en el primer destinatario; Escape cierra si no está enviando; retorno al disparador.
- Errores con `role="alert"`; el resultado se anuncia por toast (`aria-live`).
- El aviso de auto-relay es texto persistente, no un tooltip.
- Los enlaces a Ajustes conservan el contexto y el foco.

**Movimiento.**
- Overlay 180 ms, fade + 4 px; sin escala llamativa.
- Spinner del CTA mientras envía; sin progreso falso por destinatario.
- Sin “hold to confirm”, sin confeti, sin animación de éxito.

**Copy.**
- “Reenviar” y “Aceptado” son los términos máximos. “Entregado” está prohibido.
- La confirmación no promete estado final: el relay solo confirma aceptación.
- Sin Deshacer: el reenvío no se puede revertir. El diálogo es la última confirmación y debe decirlo.

---

### 2.5 Reasignar proyecto

**Anatomía.**
- `Dialog` de 480 px.
- Header: “Cambiar proyecto”, subtítulo “Solo cambia el tag de proyecto de este mensaje”.
- Tres radio cards:
  1. “Mover a un proyecto existente” + `Select` de proyectos.
  2. “Crear proyecto implícito” + input de slug/nombre; explica `wb.project.<slug>`.
  3. “Dejar sin proyecto” + explicación de Unassigned.
- Debajo, el campo dependiente de la opción seleccionada.
- Bloque “Cambio” con diff mono:
  ```
  - wb.project.mi-proyecto
  + wb.project.atlas
  ```
- Footer: Cancelar + “Mover mensaje” / “Crear y mover”.

**Jerarquía.**
1. Título 16 px; subtítulo 12 px.
2. Radio cards de 72 px: título 13.5 px, descripción 12 px, indicador de 16 px.
3. Campo dependiente 34 px; label 10 px mono.
4. Diff 12 px mono; signos `-`/`+` y color, nunca solo color.
5. CTA 34 px.

**Estados.**
- **Actual desconocido:** si el tag `wb.project.*` no está en el catálogo, se muestra `WARNING` “Tag desconocido” y la opción de repararlo; no se trata como proyecto válido.
- **Mover:** proyecto existente seleccionado; diff listo.
- **Crear:** slug válido; si ya existe, `WARNING` “Ya existe; se moverá a ese proyecto”, no error.
- **Unassigned:** se elimina el tag de proyecto; el diff lo muestra.
- **Saving:** CTA con spinner; cards bloqueadas.
- **Error 404/409:** `Alert` con el mensaje real; se refresca el catálogo y se conserva la selección.
- **Sin proyectos:** solo “Crear” y “Sin proyecto”; “Mover” se muestra deshabilitado con razón.

**Densidad.**
- 480 px; padding 20–24 px; cards de 72 px; gap 8 px.
- Diff máximo 4 líneas visibles; si hay más, `ScrollArea` de 80 px.
- Sin cards dentro de cards; las radio cards son opciones, no contenedores de formulario.

**Accesibilidad.**
- `RadioGroup` con `aria-label`; flechas, Home/End y Espacio/Enter.
- Cada card tiene label y descripción; `aria-describedby` enlaza la explicación.
- El campo dependiente aparece debajo y recibe el foco al elegir “Crear” o “Mover”.
- El diff se anuncia con `aria-describedby`; los signos están en el texto, no solo en CSS.
- El diálogo atrapa el foco y lo devuelve al chip de proyecto.

**Movimiento.**
- Dialog 180 ms, fade + 4 px.
- Anillo de selección de radio card 120 ms; sin rebote.
- El campo dependiente entra con fade de 120 ms y altura; sin desplazamiento lateral.

---

### 2.6 Tags

**Anatomía.**
- **Inspector (sheet lateral de 320–448 px):** sección “Tags” con label mono; chip de proyecto gestionado con punto de color, candado y botón de edición; chips de otros tags con `x`; input con sugerencias; contador `n/100`.
- **Ajustes › Tags (760 px):** header de sección, búsqueda, tabla de 40 px con Tag, Tipo, Mensajes y Acciones; tags de proyecto con candado y enlace “Cómo se reasigna”.
- **Rename:** `Dialog` de 440 px con tag actual, input, impacto “12 mensajes” y CTA.
- **Delete:** `AlertDialog` con conteo afectado; confirmación tipada solo para tags de proyecto.

**Jerarquía.**
1. Label de sección 10 px mono.
2. Chip de proyecto 26 px: punto 6 px, label mono 10 px, candado 12 px, edición 16 px.
3. Chip de tag normal 24 px: label mono 10 px, `x` 12 px.
4. Tabla: header 10 px mono; filas 40 px; tipo badge 24 px; acciones 28 px.
5. Impacto y diff en mono 11–12 px.

**Estados.**
- **Gestionado:** proyecto con candado; no editable como texto; edición abre reasignación.
- **Otro:** chip removible; guardado inmediato.
- **Desconocido:** `WARNING` “Tag desconocido” + “Reparar”; no se muestra como proyecto.
- **Límite:** `100/100`; input deshabilitado con razón “Máximo 100 tags”.
- **Saving:** chip en opacidad 0.6; input bloqueado; toast al terminar.
- **Undo (solo edición por mensaje):** toast de 5 s con “Deshacer”; al deshacer se reenvía la lista anterior completa. Rename y delete globales no tienen Undo: la salvaguarda es el diálogo con impacto y confirmación.
- **Error:** se revierte el cambio optimista y se muestra `Alert` con el mensaje real.
- **Rename:** solo tags no gestionados; proyecto muestra candado y enlace, no botón.
- **Delete:** tags no gestionados con confirmación simple; proyecto con frase tipada `eliminar`; los mensajes no se borran.
- **Asimetría deliberada:** renombrar un proyecto desde la administración global está prohibido porque mueve mensajes a otro proyecto sin el diálogo por mensaje; borrar el tag sí se permite porque solo quita la etiqueta y deja los mensajes en `UNASSIGNED`, con conteo y confirmación tipada.
- **Vacío:** `Empty` “No hay tags” + explicación de cómo se crean.
- **Sin resultados:** “No hay tags que coincidan” + “Limpiar búsqueda”.

**Densidad.**
- Inspector: chips en wrap, gap 4 px; input 34 px; contador 10 px mono.
- Tabla: 40 px; búsqueda 34 px; columna Mensajes 80 px tabular; acciones 28 px.
- Sin cards por tag; sin tablas dentro de cards.

**Accesibilidad.**
- Chips con botón “Quitar tag <valor>”; el foco vuelve al input.
- `aria-live="polite"` para “Tag añadido/eliminado”; no se anuncia cada tecla.
- Tabla con `caption`, headers y `aria-sort` si se ordena.
- El candado de proyecto tiene `aria-label` y texto visible “Gestionado”.
- El diálogo de rename asocia label, ayuda y error; el de delete explica la consecuencia y exige la frase.
- `PUT /tags` reemplaza: la UI siempre envía la lista completa; el error revierte.

**Movimiento.**
- Chip 100 ms, fade + escala mínima; sin rebote.
- Tabla 100 ms al hover; sin animación de salida de filas.
- Dialog 180 ms; toast de 5 s con Undo solo en la edición por mensaje (el resto de toasts, 4 s).
- `prefers-reduced-motion`: sin escala, solo fade.

---

### 2.7 Chaos

**Anatomía.**
- Ajustes › Chaos, sección de 760 px.
- Header: “Chaos SMTP”, chip `Mailpit · en vivo`, explicación “Simula rechazos SMTP en la ingesta y autenticación. No afecta al Send API ni a release.”
- Estado superior: si algún trigger > 0, franja hazard con rayo, “Chaos activo”, resumen y “Desactivar todo”; si no, “Chaos inactivo” neutro.
- Tres fieldsets: Sender, Recipient, Authentication. Cada uno:
  - nombre + descripción;
  - código 400–599 (input 80 px) con ayuda “4xx temporal · 5xx permanente”;
  - probabilidad con slider 0–100 + input numérico 64 px + `%` mono;
  - línea de efecto calculada.
- Save bar solo cuando hay cambios: “Descartar” + “Guardar chaos”.

**Jerarquía.**
1. Título de sección 16 px.
2. Nombre de trigger 14 px; descripción 12 px.
3. Label 10 px mono; valor 13.5 px; código y porcentaje en mono tabular.
4. Línea de efecto 12 px muted.
5. Banner 44 px; save bar 56 px.

**Estados.**
- **Capacidad deshabilitada:** `Empty`/`Alert` “Chaos no está habilitado en este Mailpit”; sin controles; explica el flag de arranque.
- **Inactivo:** tres probabilidades a 0; franja neutra.
- **Activo:** al menos una probabilidad > 0; franja hazard; resumen.
- **Dirty:** save bar visible; “Guardar chaos” habilitado; “Descartar” vuelve a los valores cargados.
- **Saving:** CTA con spinner; campos bloqueados.
- **Error:** `Alert` con el mensaje real; los valores editados se conservan.
- **Cambio remoto:** al refrescar, “Los valores cambiaron en Mailpit” + “Recargar”; no se pisa lo editado sin avisar.
- **Confirmación de desactivación:** `AlertDialog` “Desactivar chaos” con consecuencia “Los tres triggers pasan a 0 %”; CTA de advertencia (ámbar), no rojo: no destruye datos, restaura un estado seguro.

**Densidad.**
- Cada trigger 104–112 px; separador de 1 px; sin cards.
- Slider 32 px de alto; input de código 34 px; porcentaje 64 px.
- Banner 44 px; rayas solo en el tile de icono de 40 px, no en toda la franja.
- Save bar 56 px, sólida, dentro de la sección; no flotante global.

**Accesibilidad.**
- `fieldset`/`legend` por trigger; label visible en código y probabilidad.
- Slider con `aria-valuetext="50 por ciento"`; input numérico con `min`, `max`, `step` y error asociado.
- La línea de efecto es texto, no solo color.
- Banner `role="status"`, no `role="alert"`; no desaparece al navegar.
- El botón “Desactivar todo” tiene confirmación y foco inicial en Cancelar.
- `prefers-reduced-motion`: sin animación de slider; el patrón rayado es estático.

**Movimiento.**
- Banner estático; las rayas son textura, no animación.
- Slider 120 ms al arrastrar; sin pulso.
- Save bar 180 ms, slide-up + fade.
- Sin auto-desactivación, sin countdown, sin “arming switch”.

**Regla dura.**
- No hay switch maestro. La API no tiene switch global; un “on” no tendría semántica. La única acción global es “Desactivar todo”, que pone los tres a 0 %.

---

### 2.8 Adjuntos

**Anatomía.**
- Tab Adjuntos dentro del mensaje.
- Lista de filas de 56 px:
  - miniatura de 40×40 para `image/*`; tile de icono para el resto;
  - nombre 14 px truncado;
  - meta mono 11 px: `ContentType · tamaño`;
  - acciones: “Previsualizar” (si aplica), “Descargar”, menú “Copiar checksum”.
- Sheet de preview de 640 px:
  - header: nombre, tipo, tamaño;
  - body: pozo `surface-inset`; imagen centrada `object-contain`; PDF en iframe sandbox; texto en `pre` mono; no soportado → `Empty` + descarga;
  - pie: “Integridad” con MD5/SHA1/SHA256 y copia; “Descargar”.
- La miniatura se carga con `loading="lazy"`; si falla, se muestra el icono de archivo.

**Jerarquía.**
1. Nombre 14 px / 500; meta 11 px mono muted.
2. Miniatura 40 px; icono 16 px en el tile.
3. Sheet title 16 px; tipo/tamaño 11 px mono.
4. Checksums 11 px mono; label 10 px mono.
5. Acciones 28–32 px.

**Estados.**
- **Imagen:** miniatura + preview.
- **PDF:** icono + preview en iframe sandbox; si el navegador no lo renderiza, descarga.
- **Texto:** icono + preview mono.
- **No soportado:** icono + `Empty` “Vista previa no disponible” + descargar.
- **Loading:** skeleton de 40 px en la miniatura; skeleton en el sheet.
- **Broken:** icono de archivo; sin imagen rota.
- **Grande:** tamaño visible; preview solo si el tipo lo permite; descarga siempre.
- **Error:** `Alert` con el mensaje real y “Reintentar”; el resto de la lista sigue usable.
- **Sin adjuntos:** `Empty` “Sin adjuntos” con icono `Paperclip`.

**Densidad.**
- Filas de 56 px: excepción documentada a la regla de 40 px de tabla, porque la miniatura mide 40 px y necesita aire. No es una tabla de datos.
- Sheet 640 px; body 60vh; checksums en filas de 32 px.
- Sin cards por adjunto; sin galería.

**Accesibilidad.**
- Lista con `ul`/`li` o `role="list"`; cada fila tiene un botón de preview con `aria-label` que incluye el nombre.
- Imagen de preview con `alt="Vista previa de <nombre>"`; la miniatura es decorativa porque el nombre está al lado.
- Iframe con `title` descriptivo y `sandbox` sin scripts.
- Checksums con botón “Copiar MD5 de <nombre>”; feedback con icono + texto.
- El sheet devuelve el foco a la fila de origen al cerrar.
- `prefers-reduced-motion`: sin fade de imagen; el sheet sigue con 180 ms o 0.

**Movimiento.**
- Sheet 180 ms; imagen fade-in 120 ms al cargar.
- Hover de fila 100 ms, borde y fondo; sin zoom de miniatura.
- Sin carrusel, sin lightbox, sin animación de “apertura” exagerada.

---

### 2.9 Bandeja

**Anatomía.**
- Page header: “Inbox”, meta con alcance, conteo, no leídos y último recibido; acciones a la derecha.
- Toolbar: un solo `Search` input de 36 px con icono, clear y botón de ayuda `?`; el popover de sintaxis se abre desde ahí.
- Panel de lista (32 %, mínimo 24 %): header “Mensajes” + conteo + botón “Seleccionar”; `ScrollArea`; filas de 68 px (76 px con snippet de dos líneas en ≥900 px); footer con rango, página, selector 50/100/200 y flechas.
- Modo selección: checkboxes de 16 px en cada fila, barra flotante sólida de 56 px con conteo (“3 seleccionados · esta página”), “Marcar leído”, “Eliminar” y “Cancelar”.
- Detalle a la derecha; en móvil, lista y detalle se alternan.
- Guarda de ventana: si `total > 500`, línea mono “Viendo los últimos 500 de N” + “Abrir Mailpit”.

**Jerarquía.**
1. Título 20 px; meta 12 px.
2. Header de lista 10 px mono; conteo 12 px mono.
3. Fila: remitente 12 px; asunto 14 px / 500; snippet 12 px; meta 11 px mono; tag 10 px mono.
4. Footer 12 px mono; page stepper 28 px.
5. BulkActionBar 56 px; conteo 13.5 px; acciones 32 px.

**Estados.**
- **Loading:** skeleton con la geometría de la fila; no spinner suelto.
- **Empty:** `Empty` con icono, título y siguiente paso; si hay filtro, “Sin correos en <tag>” + cómo enviar.
- **No results:** “Sin resultados” + “Limpiar búsqueda”.
- **Error:** `Alert` con “No se pudo conectar” + “Reintentar”; si hay datos previos, se muestran con aviso “Mostrando la última lista”.
- **Stale:** aviso de actualización fallida sin borrar la lista.
- **Searching:** spinner pequeño dentro del input; el contenido anterior se atenúa, no desaparece.
- **Search error:** línea de 20 px bajo el input con `role="alert"` y el mensaje de Mailpit; no se convierte en una segunda toolbar.
- **Selection:** barra visible; filas con checkbox; el click en fila alterna selección, no abre mensaje. No se ofrece “Marcar no leído”: Mailpit v1.34.1 no lo persiste; si se verifica el fallo, se reevalúa.
- **New message:** tinte violeta al 8 % durante 700 ms, solo 1–3 mensajes.
- **Page guard:** “Viendo los últimos 500 de N”; no se finge que la ventana es todo el buzón.
- **Sin proyecto:** `UNASSIGNED` neutro con icono `Inbox` y color muted; un `wb.project.*` desconocido se muestra como `WARNING` “Tag desconocido” con acción de reparación. Ninguno se auto-crea.

**Densidad.**
- Lista 32 % (mín. 24 %), detalle 68 % (mín. 40 %); separador con 8 px de aire a cada lado.
- Fila 68 px; 76 px a ≥900 px con snippet de dos líneas.
- Footer envuelve en dos líneas si el panel es estrecho; el rango no se parte.
- BulkActionBar máx. 560 px; en móvil, ancho completo menos 16 px.
- Sin segunda fila de filtros, sin cards, sin métricas de calidad en la fila.

**Accesibilidad.**
- Modo normal: lista `role="listbox"`, filas `role="option"` con `aria-selected`; `j`/`k` solo cuando ya hay selección.
- Modo selección: el contenedor pasa a `list`/`listitem` y cada fila contiene un checkbox real; no se anida un checkbox dentro de un `option` ni de un botón.
- Búsqueda con label, `type="search"` y clear con “Limpiar búsqueda”; el popover de ayuda con foco y Escape.
- Conteos en `aria-live="polite"`; no se anuncia cada polling.
- Checkboxes con label “Seleccionar <asunto>”; el botón “Seleccionar” tiene `aria-pressed`.
- BulkActionBar `role="toolbar"` con `aria-label="Acciones de selección"`; el conteo se anuncia; el foco no se roba al aparecer.
- Al confirmar un borrado, `AlertDialog` con alcance y conteo; el foco vuelve a la lista.
- `prefers-reduced-motion`: sin stagger, sin tinte, sin slide de la barra.

**Movimiento.**
- Hover/selection de fila 100 ms; barra izquierda de 2 px, no fondo saturado.
- Entrada de filas 160 ms con stagger de 8×16 ms, solo las 10 primeras; el polling no re-anima.
- Nuevo mensaje: tinte 700 ms, solo 1–3.
- BulkActionBar 180 ms, slide-up; no tapa el footer.
- Cambio lista ↔ detalle en móvil 220 ms, fade + 12 px direccional.
- Sin scroll reveal, sin carrusel, sin animación de página completa.

**Modelo de alcance de selección.**
- La selección manual vive en la **página visible**; cambiar de página, filtro o búsqueda la limpia. La barra siempre dice “esta página”. Si había selección, se muestra un aviso breve “Selección limpiada”; no se pierde en silencio.
- Las acciones sobre todo el resultado (marcar todo leído, eliminar N) siguen en el menú “Acciones” del header y muestran el alcance en la confirmación.
- Esta separación evita dos semánticas de “seleccionar todo” y mantiene el MVP simple.

---

### 2.10 Fuente y fidelidad

**Anatomía.**
- Toolbar del mensaje: tabs, `Select` de fuente (`Renderizado`, `HTML fuente`, `Texto`, `Raw`), toggles de dispositivo solo en Renderizado y refresh.
- Renderizado: iframe en sandbox; línea mono “Preview en sandbox · recursos remotos bloqueados”; banner de imágenes remotas con “Cargar imágenes” y “Abrir en Mailpit”.
- HTML fuente: `SourcePanel` con highlight.js, copia y descarga `.eml`.
- Texto: `SourcePanel` plaintext desde `/view/{id}.txt`, no `detail.Text`, con nota “Texto renderizado por Mailpit”.
- Raw: `SourcePanel` plaintext del `.eml` desde `/api/v1/message/{id}/raw`; copia y descarga.
- Inspector: sección “Suscripción” con `List-Unsubscribe`; badge en el header solo si hay error de validación.

**Jerarquía.**
1. Tabs 13–14 px; selector de fuente 150 px; toggles 28 px.
2. Código 12 px / 1.5 mono; label de panel 10 px mono.
3. Banner de fidelidad 36 px; texto 12 px; acción 28 px.
4. Nota mono 11 px muted para “sandbox”, “Mailpit” y rutas.
5. Badge de suscripción 26 px, solo en error.

**Estados.**
- **Renderizado:** carga del iframe; imágenes bloqueadas (banner info); cargando imágenes (botón con spinner); cargadas (banner success + “Volver a bloquear”); error (Alert + “Reintentar”).
- **HTML fuente:** con HTML; sin HTML → `Empty` “Sin parte HTML” + “Ver texto”; copia con feedback.
- **Texto:** con texto; sin texto → `Empty` “Sin parte de texto” + “Ver HTML”; copia.
- **Raw:** cargando (skeleton); error (Alert + “Reintentar”); código; copia y descarga.
- **Suscripción:** sin cabecera → no se muestra la sección; válida → enlaces; inválida → `WARNING` + explicación; múltiples enlaces → lista.
- **Imágenes remotas:** bloqueadas por defecto; carga solo para el mensaje actual; nunca se persiste como preferencia global.
- **Mensaje sin HTML:** Checks y HTML muestran `SKIP`, no PASS.

**Densidad.**
- Toolbar 36 px; panel de código a altura completa; scroll horizontal dentro del `pre`, nunca en la página.
- Banner 36 px; sin glass; fondo sólido teñido.
- Raw puede ser largo: `ScrollArea` + `pre` enfocable; sin números de línea ni minimapa.
- HTML con resaltado; Texto y Raw en mono plano.

**Accesibilidad.**
- `Select` con label “Fuente del mensaje”; `pre` enfocable para scroll por teclado.
- Botones de copia con label “Copiar HTML fuente”, “Copiar texto”, “Copiar raw”; feedback con icono + texto.
- Iframe con `title` que incluye el asunto y el modo; sandbox sin scripts.
- Banner de imágenes remotas con `role="status"`; enlace externo con aviso de nueva pestaña.
- Enlaces de `List-Unsubscribe` con label que incluye el destino; no se abren automáticamente.

**Movimiento.**
- Cambio de fuente/contenido 180 ms, fade + 4 px.
- Iframe 180 ms al entrar o recargar; sin typewriter ni scroll reveal.
- Copia 140 ms, icono con zoom; sin animación de código.
- `prefers-reduced-motion`: fade a 0 ms; el iframe aparece sin transición.

**Reglas de fidelidad.**
- Renderizado usa `/view/{id}.html`; Texto usa `/view/{id}.txt`; Raw usa `/message/{id}/raw`. No se usa `detail.Text` para la vista Texto.
- Las imágenes remotas se cargan solo con un flag explícito en la petición del mensaje; nunca se relaja la CSP de forma global.
- La UI dice “Preview en sandbox” y “Mailpit permite recursos remotos; este workbench los bloquea por defecto”. La diferencia es explícita, no silenciosa.
- `List-Unsubscribe` se valida en cliente para `mailto:` y `http(s):`; no se hace fetch ni se ejecuta nada. El badge solo aparece cuando hay un error accionable.
- No se afirma que el render sea idéntico al cliente de destino: es el render de Mailpit.

---

## 3. Primitivas a añadir y patrones a evitar

### 3.1 Primitivas estándar que faltan

Todas son wrappers de shadcn sobre Radix. El proyecto ya tiene `radix-ui` en `package.json`; se debe seguir el patrón actual `import { X } from "radix-ui"` y no añadir paquetes `@radix-ui/react-*` individuales.

| Primitiva | Para qué | Dónde se usa | Nota |
|---|---|---|---|
| `textarea` | Contenido Texto/HTML | Crear mensaje | Mono para HTML; autosize limitado, scroll interno. |
| `switch` | Preferencias y plataformas de check | Ajustes › Apariencia/Bandeja/Checks; Checks › HTML | Label a la izquierda; estado inmediato. |
| `slider` | Probabilidad de chaos | Ajustes › Chaos | `aria-valuetext`; sincronizado con input numérico. |
| `checkbox` | Selección múltiple y adjunto inline | Bandeja; Crear mensaje | 16 px; label asociado; no permanente en la lista. |
| `radio-group` | Reasignación de proyecto | Reasignar | Base de las radio cards; flechas y Home/End. |
| `label` | Formularios accesibles | Crear, Reenviar, Reasignar, Tags, Chaos, Ajustes | Label arriba; ayuda y error con `aria-describedby`. |
| `popover` | Ayuda de búsqueda y sugerencias de tags | Bandeja; Inspector; Crear mensaje | No usar para contenido modal; foco y Escape. |
| `progress` | Link check indeterminado | Checks › Enlaces | `value={null}` para indeterminado; `role="progressbar"`. |
| `dialog` | Release, reasignar, rename | F2, F6b, F7b | Se añade además de `alert-dialog`; este último se reserva para confirmaciones destructivas. |

**No se añaden:**
- `command`/`cmdk`: la ayuda de búsqueda y las sugerencias de tags se resuelven con `Popover` + lista de botones; no se justifica una dependencia.
- `form`/`react-hook-form`/`zod`: los formularios son pequeños y controlados; añadir un framework aumenta acoplamiento sin resolver un problema real.
- `data-table`/TanStack Table: las tablas son de 1–4 columnas y el orden es local; no hay paginación de servidor en el MVP.
- `chart`/Recharts/visx: prohibido por `DESIGN.md`.
- `dropzone`/`token-input` como librerías: se componen con `Input`, `Button`, `Badge` y manejadores nativos.
- `accordion`: `Collapsible` ya existe y los warnings son disclosures independientes; no hay grupo exclusivo que justifique la primitiva.

### 3.2 Patrones a evitar

| Patrón | Por qué evitarlo | Alternativa |
|---|---|---|
| Donut, gauge, sparkline, dashboard de cards | `DESIGN.md` prohíbe gráficos decorativos; el dato es técnico y comparativo. | Barra apilada, barra con umbral, tabla, números tabulares. |
| Glass en tablas, formularios, código, previews o chips | Rompe la legibilidad y la regla “datos en sólido”. | `surface` / `surface-inset`; glass solo en chrome. |
| Tres cards de marketing para Chaos | Convierte un riesgo global en una landing y diluye la densidad. | Tres fieldsets con separadores y un save bar. |
| Switch maestro de Chaos | La API no tiene switch global; un “on” no tendría semántica. | “Desactivar todo” como única acción global. |
| Hold-to-confirm, slide-to-confirm, confeti | Teatro de seguridad; no añade información y añade movimiento ornamental. | Diálogo con consecuencia + CTA explícito. |
| Command palette o constructor de filtros para la búsqueda | No es paridad y añade una segunda superficie de navegación. | Un input + popover de sintaxis. |
| Auto-run del link check al abrir la tab | Puede tardar y sorprender; el servidor de Mailpit hace el trabajo. | Botón “Comprobar enlaces” + estado vacío. |
| Columna permanente de checkboxes | Ruido visual y selección accidental. | Modo temporal + BulkActionBar. |
| Editar `wb.project.*` como texto libre | Permite tags inválidos y saltarse la reasignación auditada. | Chip gestionado + diálogo de reasignación. |
| Botón “Guardar” global en Ajustes | No hay backend para las preferencias locales; el guardado diferido no aporta. | Aplicación inmediata + chip `Local`; save bar solo en Chaos y diálogos en Tags. |
| Toast por cada preferencia local | El cambio ya es visible; el toast se vuelve ruido. | Estado del control + nota “Se guarda en este navegador”. |
| Preview en vivo en Crear mensaje | Duplica el renderizador y la CSP; el preview real existe después de crear. | Crear y luego “Ver mensaje”. |
| Lightbox/carrusel de adjuntos | Trata archivos como una galería y oculta la lista. | Lista + sheet de preview. |
| Cards dentro de cards | Rompe la jerarquía y añade bordes sin información. | Secciones con separadores y labels. |
| Avatares de personas | `DESIGN.md` los prohíbe; el inspector actual usa `Avatar` con iniciales. | Tile de remitente con icono o monograma cuadrado, no avatar. |
| “Entregado” o “delivered” | Mailpit solo confirma aceptación; prometer entrega es falso. | “Aceptado por host:puerto”. |
| Ocultar un check deshabilitado | Hace creer que pasó o que no existe. | `SKIP` con razón + acción concreta. |
| Contadores animados en runtime | Sugieren una tendencia que la API no da. | Números tabulares estáticos. |
| Cargar imágenes remotas por defecto | Rompe el contrato de CSP y la privacidad. | Bloqueadas + “Cargar imágenes” por mensaje. |
| `DataTable` o `TokenInput` genéricos | Abstracción preventiva para 2–3 usos concretos. | Composiciones locales con la misma gramática visual. |

---

## 4. Conflictos con el kit actual o con `DESIGN.md`

### 4.1 Conflictos de contrato

| # | Conflicto | Fuente | Impacto | Resolución propuesta |
|---|---|---|---|---|
| 1 | `DESIGN.md` declara Ajustes, Checks, Chaos, release y configuración de Mailpit fuera del corte actual. | `DESIGN.md`, “Corte actual”; `parity-analysis.md`, F1–F13. | El contrato visual no cubre las superficies nuevas. | Tratar este documento como contrato de la siguiente fase. Actualizar `DESIGN.md` **cuando se apruebe la implementación**, no ahora. |
| 2 | La sidebar dice “Sin Settings”; Ajustes entra en el footer de la sidebar. | `DESIGN.md`, Components/Sidebar. | Cambia la navegación primaria. | Entrada discreta en el footer, no un grupo nuevo; actualizar el contrato al implementar. |
| 3 | Las tabs actuales son Vista previa, Headers y Adjuntos; Checks no existe. | `MessagePreview.tsx`; `DESIGN.md`. | Cambia el orden y la densidad de la cabecera. | Orden `Vista previa · Headers · Checks · Adjuntos`; Checks antes de Adjuntos. Actualizar `DESIGN.md`. |
| 4 | La toolbar “solo búsqueda”; F12 añade ayuda de sintaxis y selección. | `DESIGN.md`, Layout; F12. | Riesgo de una segunda fila de controles. | La ayuda vive **dentro** del input; “Seleccionar” vive en el header de la lista, no en la toolbar. No hay chips de filtros. |
| 5 | `DESIGN.md` prohíbe avatares de personas; el inspector usa `Avatar` con iniciales. | `DESIGN.md`, Don’t; `MessageInspector.tsx`. | Inconsistencia visual y de contrato. | Al tocar el inspector, sustituir por un tile de remitente (icono `AtSign` o monograma cuadrado) sin `Avatar`. |
| 6 | El token `--wb-mail-row-height-touch` es 64 px, por debajo del mínimo 68 px. | `tokens.css`; `DESIGN.md`, densidad. | Filas táctiles fuera de contrato. | Subir a 68 px o documentar la excepción táctil; recomiendo 68 px. |
| 7 | La miniatura de adjunto mide 40 px, pero la regla de tabla es 40 px de fila. | F10; `DESIGN.md`, tablas. | La fila no cabe con aire. | Filas de adjunto de 56 px; es una lista, no una tabla de datos. Documentar la excepción. |
| 8 | El vocabulario de estados no incluye `INFO`; link check necesita distinguir 3xx de 4xx/5xx. | `DESIGN.md`, States; F4. | Riesgo de usar PASS/FAIL de forma engañosa. | Añadir la etiqueta `INFO` con el token `info` existente; timeout se queda en `WARNING` con la razón “timeout”. No se añaden tokens. |
| 9 | El kit no tiene `dialog`; parity propone “AlertDialog o Dialog”. | `src/components/ui/`; parity 8.1. | Release/Reassign/Rename necesitan un modal no destructivo. | Añadir `dialog` estándar; reservar `alert-dialog` para confirmaciones destructivas. |
| 10 | Parity pide `ToggleGroup` para el switcher de Checks; el patrón cambia paneles. | parity 6.2/8.1. | `ToggleGroup` no comunica `tabpanel`. | Usar `Tabs` con piel segmentada; el resultado visual es el mismo y la semántica es correcta. |
| 11 | Parity propone un switch maestro de Chaos. | parity F8/6.6. | Control sin semántica real; la API no tiene switch global. | Eliminarlo; “Desactivar todo” pone los tres a 0 %. Documentar la divergencia. |
| 12 | Parity pide toast en cada preferencia local. | parity F13. | Ruido y confirmación redundante. | Sin toast; chip `Local` + estado del control. Un solo aviso al entrar en la sección. |
| 13 | Parity incluye “imágenes remotas” como preferencia global. | parity F13; F11. | Contradice CSP y la carga explícita por mensaje. | Eliminar la preferencia global; mantener “Cargar imágenes” por mensaje. |
| 14 | Parity incluye “sugerencias” como preferencia sin superficie definida. | parity F13. | Setting muerto. | Eliminarlo; la ayuda de sintaxis está siempre disponible en el popover. |
| 15 | Parity menciona `CodeBlock` para la configuración del relay. | parity F9/6.1. | No hay claves YAML verificadas que mostrar. | Tabla de configuración efectiva + enlace a docs; `CodeBlock` solo para valores copiables, no para un snippet inventado. |
| 16 | Parity dice que la tab Checks “no aparece” y a la vez que hay un estado `SKIP`. | parity F3/6.2. | Contradicción de discoverability. | La tab siempre aparece; cada sub-check muestra `SKIP` con razón. Spam sí se oculta si el servicio no existe. |
| 17 | `Alert` del kit fuerza `role="alert"`. | `src/components/ui/alert.tsx`. | Un banner informativo o de chaos se anunciaría de forma assertiva. | Para banners persistentes, composición `Callout` con `role="status"`; reservar `Alert` para errores. |
| 18 | `Badge` mide 20 px; `DESIGN.md` pide `StatusBadge` de 26 px. | `badge.tsx`; `DESIGN.md`, Components. | Los estados se ven más pequeños que el contrato. | No reutilizar `Badge` para estados; crear `StatusBadge` de 26 px con icono 12 px + label 10 px mono. |
| 19 | `Button` no tiene altura 34 px: default 32, `lg` 36. | `button.tsx`; `DESIGN.md`, Components. | CTA de página ligeramente fuera de escala. | Usar 32 px en densidad y 34 px solo en CTA de página mediante clase local; o aceptar 32/36 y actualizar el contrato. |
| 20 | `Tabs` `variant="line"` dibuja el indicador 5 px por debajo (`after:bottom-[-5px]`). | `tabs.tsx`. | Se corta en contenedores con `overflow: hidden` o se solapa con el borde. | Añadir padding inferior al contenedor o usar un indicador inset; verificar en Checks y MessagePreview. |
| 21 | `Empty` trae borde dashed por defecto. | `empty.tsx`. | Choca con “panel sólido, sin ilustraciones”. | Usar `border-0` como ya hace la app, o cambiar el default del primitivo. |
| 22 | `SheetContent` limita a `sm:max-w-sm` (384 px). | `sheet.tsx`. | El composer de 720 px se corta. | Override `sm:max-w-[720px]`; preview de adjunto `sm:max-w-[640px]`. |
| 23 | La fila de bandeja usa `AlertTriangle` para “Sin proyecto”; `DESIGN.md` define `UNASSIGNED` como neutro con icono `Inbox`. | `InboxList.tsx`; `DESIGN.md`, States. | Un estado normal parece una advertencia. | `UNASSIGNED` con icono `Inbox` y color muted; el triángulo se reserva para `wb.project.*` desconocido. |
| 24 | La lista usa `<button role="option">`; en modo selección no se puede anidar un checkbox dentro de un `option`/botón. | `InboxList.tsx`; F12c. | Patrón interactivo inválido y foco confuso. | Modo normal: listbox/option. Modo selección: lista `list`/`listitem` con checkbox real. |

### 4.2 Conflictos menores de implementación

- **`Sheet` y `Dialog` con formularios:** el panel debe ser sólido (`bg-card`/`surface`), no glass. El scrim puede desenfocar; el contenido no.
- **Foco en scroll:** los rings de inputs dentro de `ScrollArea` pueden recortarse; usar `focus-visible:ring-inset` o padding interno.
- **Tabla de enlaces:** URLs largas no deben wrap en la fila de 40 px; truncar con `title` y copia.
- **Tags y `PUT`:** cualquier editor debe enviar la lista completa; el “Undo” también. No existe un “añadir tag” atómico.
- **Chaos y polling:** no hay evento WebSocket; refrescar al entrar, al guardar y con una acción explícita. No prometer tiempo real.
- **Release y auto-relay:** `/webui` no publica `--smtp-relay-all` ni `--smtp-relay-matching`; el aviso debe ser honesto.
- **Duplicados:** `DuplicatesIgnored` explica por qué un fixture no aparece dos veces; no es un error de la UI.

---

## 5. Top 10 decisiones

1. **Checks es evidencia, no un dashboard.** Barra apilada, desglose textual, switches de plataforma y warnings expandibles. Sin donut, sin gauge, sin cards de métricas. Es la decisión que más protege la densidad y la credibilidad del dato.
2. **El switcher de Checks tiene piel segmentada y semántica de tabs.** `Tabs` con estilo segmented, no `ToggleGroup`. Se ve como un control de vista, se anuncia como `tablist` y el contenido mantiene `tabpanel`.
3. **Crear mensaje es un sheet de composición, no una página ni un wizard.** Secciones que replican el payload, footer fijo, sin preview en vivo. El copy “Crear mensaje” y el subtítulo “no pasa por SMTP ni por chaos” evitan la expectativa falsa de un envío real.
4. **Reenviar es un diálogo de consecuencia.** Destinatarios, relay efectivo y bloque “Qué cambia”; CTA primario, no destructivo. El estado máximo es “Aceptado”, nunca “Entregado”. Sin hold-to-confirm.
5. **El tag de proyecto es gestionado.** Se muestra con candado y se cambia solo con el diálogo de reasignación (radio cards + diff). Renombrar proyectos desde Ajustes › Tags está prohibido; borrar exige confirmación tipada.
6. **Chaos no tiene switch maestro.** Tres triggers con probabilidad y código, guardado explícito y banner hazard persistente. La única acción global es “Desactivar todo”; no se inventan auditoría, historial ni auto-desactivación.
7. **Ajustes declara la procedencia y no promete escritura donde no la hay.** `Local`, `Mailpit · solo lectura`, `Mailpit · en vivo`. Las preferencias locales se aplican al cambiar; Chaos tiene save bar y Tags usa diálogos; Mailpit y Entrega son definiciones.
8. **La selección múltiple es un modo temporal con alcance explícito.** Checkboxes solo al entrar en modo selección; la barra dice “esta página”; las acciones por query siguen en el menú “Acciones”. No hay columna permanente ni “seleccionar todos los resultados” por defecto.
9. **La bandeja conserva su gramática y gana profundidad, no toolbar.** La búsqueda sigue siendo un input con ayuda contextual; la paginación es un stepper compacto con guarda de ventana; la fila no muestra scores ni checks.
10. **Cero librerías nuevas y glass solo en el chrome.** Se añaden nueve wrappers Radix y composiciones locales; nada de charts, data grids, librerías de formularios, dropzones o token inputs empaquetados. Los datos y los formularios viven en superficies sólidas; el vidrio se queda en topbar, sidebar y main.

---

## 6. Cobertura y fuentes

### 6.1 Checklist de cobertura

| Capacidad | Matriz | Ficha | Primitivas nuevas |
|---|---|---|---|
| F1 Crear mensaje | 1.2 | 2.3 | `textarea`, `label`, `checkbox`, `popover` |
| F2 Reenviar | 1.2 | 2.4 | `dialog`, `label` |
| F3 HTML check | 1.1 | 2.2 | `switch` |
| F4 Link check | 1.1 | 2.2 | `switch`, `progress` |
| F5 Spam | 1.1 | 2.2 | `progress` |
| F6 Tags por mensaje | 1.2 | 2.6 | `popover`, `label` |
| F6b Reasignar | 1.2 | 2.5 | `dialog`, `radio-group`, `label` |
| F7 Tags globales | 1.2 | 2.6 | `dialog`, `label` |
| F8 Chaos | 1.2 | 2.7 | `slider`, `label` |
| F9 Diagnóstico / Entrega | 1.2 | 2.1 | — |
| F10 Adjuntos / Preview | 1.1 | 2.8 | — |
| F11 Fuente / Unsubscribe | 1.1 | 2.10 | — |
| F12 Búsqueda / Paginación / Selección | 1.3 | 2.9 | `popover`, `checkbox` |
| F13 Preferencias | 1.3 | 2.1 | `switch`, `label` |

### 6.2 Referencias

**Catálogos**
- PaceUI Components: <https://paceui.com/components>
- Arc Components: <https://uiarc.dev/components/>
- Arc, índice completo para asistentes: <https://uiarc.dev/llms.txt>

**PaceUI**
- Approval Card: <https://paceui.com/components/agents/approval-card>
- Chat Composer: <https://paceui.com/components/agents/chat-composer>
- Token Input: <https://paceui.com/components/ui-sdk/token-input>
- Pagination: <https://paceui.com/components/motion/pagination>
- Progress: <https://paceui.com/components/motion/progress>

**Arc**
- Drawer: <https://uiarc.dev/components/drawer>
- Dialog: <https://uiarc.dev/components/dialog>
- File dropzone: <https://uiarc.dev/components/file-dropzone>
- Tag input: <https://uiarc.dev/components/tag-input>
- Radio cards: <https://uiarc.dev/components/radio-cards>
- Switch: <https://uiarc.dev/components/switch>
- Slider: <https://uiarc.dev/components/slider>
- Segmented control: <https://uiarc.dev/components/segmented-control>
- Progress: <https://uiarc.dev/components/progress>
- Accordion: <https://uiarc.dev/components/accordion>
- Announcement bar: <https://uiarc.dev/components/announcement-bar>
- Sortable data table: <https://uiarc.dev/components/sortable-data-table>
- Filter toolbar: <https://uiarc.dev/components/filter-toolbar>
- Search field: <https://uiarc.dev/components/search-field>
- Pagination: <https://uiarc.dev/components/pagination>
- Code block: <https://uiarc.dev/components/code-block>
- Settings page (Pro): <https://uiarc.dev/components/blocks/settings-page>
- Selection toolbar (Pro): <https://uiarc.dev/components/blocks/selection-toolbar>

**Arc, referencias de catálogo**
- Tabs: <https://uiarc.dev/components/tabs>
- Popover: <https://uiarc.dev/components/popover>
- Checkbox: <https://uiarc.dev/components/checkbox>
- Badge: <https://uiarc.dev/components/badge>
- Alert: <https://uiarc.dev/components/alert>
- Copy button: <https://uiarc.dev/components/copy-button>
- Empty state: <https://uiarc.dev/components/empty-state>
- Textarea: <https://uiarc.dev/components/textarea>
- Inline edit: <https://uiarc.dev/components/inline-edit>
- Undo toast (Pro): <https://uiarc.dev/components/undo-toast>

### 6.3 Nota de verificación

- Las páginas Markdown de Arc se leyeron completas para los patrones principales; documentan anatomía, teclado, accesibilidad y movimiento.
- Las páginas de PaceUI se leyeron en texto; algunas descripciones son breves y no cubren todos los estados. Se usaron como inspiración de estructura, no como especificación de implementación.
- Las páginas marcadas “Pro” (Settings page, Selection toolbar, Undo toast) se verificaron a nivel de página y descripción; su código no está disponible. Solo se extrajo el patrón, no el código.
- Las referencias de catálogo sin página Markdown leída en detalle se citan por su descripción pública; no se les atribuyen comportamientos no documentados.
- No se copió código, CSS, assets ni nombres de clases de las referencias. Los nombres de patrones son propios de este documento.
