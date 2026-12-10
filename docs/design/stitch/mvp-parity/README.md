# MVP UI — Paridad funcional con Mailpit

> **Estado:** propuesta de diseño, 2026-12-10. No sustituye `DESIGN.md` ni las decisiones de
> producto; las decisiones que cambian arquitectura deben ir a un ADR.
> **Fuente auditada:** Mailpit `v1.34.1` en `http://127.0.0.1:8025/`, API `/api/v1`, SMTP
> `127.0.0.1:1025`. Se revisó a 1440 × 1024, 600 × 691 y con una instancia vacía temporal para el
> estado sin mensajes.
> **Objetivo:** que el workbench sea la UI principal y cubra los flujos reales de Mailpit sin
> copiar su marca ni su layout, usando el design system Instrument Glass.

## 0. Resumen ejecutivo

La UI de Mailpit tiene más flujos de los que muestra la pantalla de inbox: búsqueda con sintaxis,
tags editables, siete vistas de contenido por mensaje, descargas en cuatro formatos, checks de HTML
y links, ajustes de Web UI, chaos y un About con runtime. El workbench ya define el shell, la lista,
el preview, el inspector y los estados base; lo que falta es **mapear cada capacidad** y **diseñar
los estados que Mailpit resuelve con modales o acciones inmediatas**.

Decisiones centrales de este pack:

1. **Tres paneles en desktop** (lista 360 + preview + inspector 320), no el layout de dos de
   Mailpit. Es una mejora deliberada y ya está en `DESIGN.md`.
2. **Cuatro tabs + selector de fuente**: Vista previa, Headers, Checks, Adjuntos; HTML source,
   Texto y Raw viven dentro de Vista previa. No se pierde ninguna vista de Mailpit.
3. **Tags de proyecto gestionados**: `wb.project.*` no se edita como texto libre. Cambiar de
   proyecto o reparar un tag es un flujo explícito (M-13).
4. **Acciones destructivas con confirmación**. No se copia el ajuste de Mailpit que permite saltar
   las confirmaciones de “Delete all” y “Mark all read”.
5. **Leer no cierra el detalle**: abrir marca leído y muestra un toast con Deshacer; marcar no
   leído se queda en el detalle. Mailpit vuelve a la lista.
6. **About y Settings se unifican** en una página de ajustes con estado, runtime, preferencias y
   licencias. Chaos vive ahí, con banner persistente cuando está activo.
7. **Checks y chaos se diseñan ahora, se implementan después**. En el MVP se muestran como
   disponibilidad/SKIP con razón, nunca como PASS.

El pack tiene **14 prompts**: 1 maestro de mapeo y 13 pantallas/estados. Los prompts completos están
en `prompts/`; cada uno incluye el preámbulo global y el prompt negativo, listo para pegar en Stitch.

## 1. Qué se auditó

| Superficie | Qué se revisó |
|---|---|
| Shell | Logo, búsqueda global, autocompletado, ayuda, tamaño de página, paginación, sidebar, drawer, estado de conexión |
| Bandeja | Filas, no leído, adjunto, tag, hora, tamaño, fila activa, vacío, sin resultados, paginación |
| Búsqueda | Texto libre, sintaxis completa, exclusión, frases, combinación, tags, autocompletado, ayuda, URL |
| Detalle | Metadatos, tags editables, siete tabs, fuentes, device toggles, iframe, adjuntos, hashes, descargas, anterior/siguiente |
| Acciones | Marcar no leído, eliminar, eliminar todo, marcar todo leído, confirmaciones, “skip confirmations” |
| Checks | HTML check con score, plataformas, warnings, ayuda; link check bajo demanda y opciones |
| Settings | Tema, zona horaria, colores de tag, tabs de checks, confirmaciones, sugerencias de búsqueda |
| Chaos | Triggers sender/recipient/auth, response code, probabilidad |
| About | Versión, links, DB, RAM, uptime, contadores SMTP, refresh, licencias |
| Estados | Vacío, sin resultados, offline (no existe en Mailpit), read-only (no existe), podado, responsive |

Todo lo descrito se observó en `v1.34.1`; no se extrapoló a otras versiones. Las capturas de la
auditoría están en `/tmp/opencode/mailpit-audit/` (local, no versionado). La instancia temporal
vacía se levantó en `127.0.0.1:8126` y se eliminó al terminar.

## 2. Inventario de la UI real

### 2.1 Shell y navegación

| Elemento | Comportamiento en Mailpit | Adaptación en el workbench |
|---|---|---|
| Logo “Mailpit” | Vuelve al inbox | Marca en la sidebar; el breadcrumb vuelve a Inbox |
| Búsqueda global | Input + botón; navega a `/search?q=` | Búsqueda en la toolbar de la bandeja; `⌘K` la enfoca |
| Limpiar búsqueda | Botón × dentro del input | Mismo control, con `Esc` |
| Autocompletado | Tags, hints de teclado, ayuda | Tags, operadores, recientes y ayuda de sintaxis |
| Ayuda de búsqueda | Modal con tabla de filtros y ejemplos clicables | Sheet lateral “Ayuda de sintaxis” (misma tabla) |
| Tamaño de página | 25/50/100/200 en el topbar | Selector en el pie de la lista |
| Rango | “1–6 of 6” | “1–12 de 12” en el pie |
| Página anterior/siguiente | Flechas en el topbar | Flechas en el pie; deshabilitadas en extremos |
| Toggle de sidebar | Drawer en <lg | Drawer + hamburguesa en <900 px |
| Inbox + badge | Link + contador de no leídos | Nav Inbox + badge; el badge se actualiza con el índice |
| Mark all read | Acción global o sobre resultados; confirmación | Menú “Acciones” + diálogo con alcance y conteo |
| Delete all | Acción global o sobre resultados; confirmación | Menú “Acciones” + diálogo destructivo |
| Tags (cabecera) | Colapsable; lista de tags | Filtros de bandeja; el tag de proyecto se gestiona aparte |
| Tag item | Link a `tag:<name>`; color autogenerado; icono activo | Chip/filtro; color de proyecto fijo; el tag de proyecto no se borra |
| About | Modal con About/License | Settings > Estado + Acerca de; sin modal |
| Settings | Modal Web UI/Chaos | Página Settings con sub-navegación |
| Tema | Auto/Light/Dark/Deep dark | Sistema/Claro/Oscuro; sin deep dark |
| Zona horaria | Selector enorme para fechas | Selector con búsqueda en Settings > Bandeja |
| Colores de tag | Toggle de colores autogenerados | No se copia; los proyectos usan `--wb-project-*` |
| Mostrar tab HTML check | Toggle | Toggle en Settings > Checks |
| Mostrar tab Link check | Toggle | Toggle en Settings > Checks |
| Skip confirmaciones | Toggle que salta confirmaciones de bulk | **No se copia**; el borrado siempre confirma |
| Sugerencias de búsqueda | Toggle | Toggle en Settings > Bandeja |
| Chaos | Tab en Settings con 3 triggers | Settings > Chaos + banner de shell |
| Runtime / About | DB, RAM, uptime, contadores SMTP, refresh | Card “Runtime” en Settings > Mailpit |
| Licencias | Acordeón por dependencia | Acordeón en Settings > Acerca de |

### 2.2 Bandeja

| Elemento | Comportamiento en Mailpit | Adaptación |
|---|---|---|
| Fila | Remitente, To, subject, snippet, tag, adjunto, tamaño, hora | Misma información; fila de 68 px, no 40 px |
| No leído | Solo tinte de fondo; sin punto | Punto + texto accesible; la barra se reserva a selección |
| Fila activa | Fondo elevado + barra | Barra violeta de 2 px + fondo elevado |
| Click en fila | Abre `/view/<id>` | Abre el detalle en el panel derecho o en dos vistas |
| Click en tag | Filtra por `tag:<name>` | El tag de proyecto cambia de proyecto; otros tags filtran |
| Adjunto | Icono de clip | Icono + tooltip “1 adjunto” |
| Tamaño/hora | Mono, a la derecha | Mono tabular, a la derecha |
| Selección | No existe | MVP sin checkboxes; M-06 muestra la selección posterior |
| Vacío | “No messages in your mailbox” | Empty state con SMTP, X-Tags y pasos (M-08) |
| Sin resultados | “No results for <query>” | Empty state con limpiar y ayuda (M-08) |
| Paginación | Topbar; tamaño de página | Pie de lista con rango, tamaño y flechas |
| Refresh | No existe botón | Refresh explícito que ejecuta full sync |
| Orden | Solo recientes | Selector Recientes/Antiguos (mejora nuestra) |
| Proyectos | No existen; todo son tags | Project switcher + Unassigned, capa propia |

### 2.3 Búsqueda

Mailpit evalúa una consulta con prefijos y términos especiales. El workbench debe conservar la
sintaxis y, además, ofrecer un constructor de filtros para quien no la memoriza.

| Operador | Significado | Ejemplo |
|---|---|---|
| `to:<term>` | Header To | `to:"john doe"` |
| `from:<term>` | Header From | `from:"support@example.com"` |
| `subject:<term>` | Asunto | `subject:invoice` |
| `cc:<term>` | Header Cc | `cc:"team@example.com"` |
| `bcc:<term>` | Header Bcc | `bcc:"audit@example.com"` |
| `reply-to:<term>` | Header Reply-To | `reply-to:"noreply@example.com"` |
| `addressed:<term>` | From/To/Cc/Bcc/Reply-To | `addressed:"john"` |
| `message-id:<id>` | Message-Id | `message-id:12345` |
| `is:unread` | No leídos | `is:unread` |
| `is:read` | Leídos | `is:read` |
| `has:attachment` | Con adjuntos | `has:attachment` |
| `has:inline` | Con imágenes inline | `has:inline` |
| `is:tagged` | Con al menos un tag | `is:tagged` |
| `tag:<name>` | Tag específico | `tag:wb.project.mi-proyecto` |
| `before:<date>` | Antes de (YYYY/MM/DD) | `before:2026/12/01` |
| `after:<date>` | Desde (YYYY/MM/DD) | `after:2026/12/01` |
| `larger:<size>` | Mayor o igual (K, KB, M, MB) | `larger:2M` |
| `smaller:<size>` | Menor que | `smaller:1.5MB` |
| `!` o `-` | Excluir | `!is:read`, `-from:noreply` |
| Comillas | Frase exacta | `"john doe"` |
| Espacio | Combinar términos | `subject:invoice !is:read has:attachment` |

| Elemento | Comportamiento | Adaptación |
|---|---|---|
| Texto libre | Busca en el mensaje | Igual; búsqueda local en MVP |
| Autocompletado | Tags + hints + ayuda | Tags, operadores, recientes; `↑↓/↵/esc` |
| Ayuda | Modal con tabla | Sheet lateral con la misma tabla |
| Ruta de resultados | `/search?q=` | `?q=` en la bandeja; misma URL compartible |
| Sin resultados | “No results for <query>” | Empty state + limpiar + ayuda |
| Tamaño de página en 0 | Selector deshabilitado | Igual |
| Inbox en búsqueda | El item Inbox se vuelve “Back” | Enlace “Volver a Inbox” + breadcrumb |
| Zona horaria | Afecta fechas | Setting en Bandeja |
| Búsqueda avanzada | Solo sintaxis | Constructor + modo “Sintaxis” (misma consulta) |

### 2.4 Detalle del mensaje

| Elemento | Comportamiento en Mailpit | Adaptación |
|---|---|---|
| Layout desktop | Lista + detalle (dos paneles) | Lista + preview + inspector (tres paneles) |
| Volver | “Return to inbox” / Back | Back en móvil; “Volver a Inbox” en la lista |
| Mark unread | Marca y vuelve a la lista | Marca y se queda; toast con Deshacer |
| Delete | Borra de inmediato, sin confirmar | Confirmación (M-06); nunca inmediato |
| Download | Raw, HTML body, HTML screenshot, Text body, adjuntos | Mismo menú; formatos no disponibles deshabilitados |
| Anterior/siguiente | Flechas; `false`/disabled en extremos | Igual, sin volver a la lista |
| Metadatos | From, To, Subject, Date + size, Tags | Inspector con De/Para/Fecha/Tamaño/Tags |
| Mailto | Links en From/To | Links `mailto:`; copiar dirección |
| Tags | Chips con x; se borran al instante | Tag de proyecto gestionado; otros tags editables después |
| Añadir tag | Combobox con sugerencias; permite nuevo | Mismo patrón, con validación de slug/tag |
| Regex de tag | Letras, números, `- _ . @`, espacio; 100 chars | Validación equivalente si se permiten tags libres |
| Attachment count | Pill “Attachment (1)” | Badge en inspector + tab Adjuntos |
| Tabs | HTML, HTML Source, Text, Headers, Raw, HTML Check, Link Check | 4 tabs + selector Fuente (HTML/Texto/Raw) |
| Headers | Filtro + lista key/value; “No matching headers” | Igual, con copiar por fila |
| HTML Source | Código HTML | Fuente > HTML, con copiar/descargar |
| Text | Texto plano | Fuente > Texto |
| Raw | Iframe/raw | Fuente > Raw, con copiar/descargar |
| HTML Check | Donut, plataformas, warnings, caniemail | Tab Checks; post-MVP |
| Link Check | Botón “Check message links”, resultados, settings | Tab Checks > Links; post-MVP |
| Tabs responsive | Se colapsan en “Checks” + labels cortos | Tabs scrolling + selector; sin pérdida |
| Device toggles | Phone, tablet, display | Mismos tres; zoom queda para S4 |
| Iframe | HTML renderizado; auto-height | Sandbox, CSP, imágenes remotas bloqueadas |
| Adjuntos | Cards de 180 px; click abre la parte | Inspector + tab Adjuntos; descarga únicamente |
| Detalles de adjunto | Disposition, content type, MD5/SHA1/SHA256 | Sheet “Ver detalles” con hashes copiables |
| Leído al abrir | Marca leído, sin undo | Marca leído + toast Deshacer 5 s |
| Deep link | `/view/<id>` | `/inbox/<id>` y `/projects/:slug/inbox/:id` |
| Podado | No existe estado UI | Badge PODADO + placeholder (M-09) |

### 2.5 Settings, About y Chaos

| Elemento | Mailpit | Adaptación |
|---|---|---|
| Tema | Auto, Light, Dark, Deep dark | Sistema, Claro, Oscuro |
| Zona horaria | Selector con cientos de zonas | Selector con búsqueda; solo fechas |
| Colores de tag | Autogenerados on/off | Colores de proyecto fijos; no se copia |
| HTML check tab | Mostrar/ocultar | Toggle en Checks |
| Link check tab | Mostrar/ocultar | Toggle en Checks |
| Skip confirmaciones | Salta confirmaciones de bulk | No se copia; siempre confirmar borrado |
| Sugerencias de búsqueda | On/off | On/off en Bandeja |
| Chaos sender | Response code + probabilidad | Card en Settings > Chaos; post-MVP |
| Chaos recipient | Response code + probabilidad | Card en Settings > Chaos; post-MVP |
| Chaos auth | Response code + probabilidad | Card en Settings > Chaos; post-MVP |
| About links | OpenAPI, GitHub, docs | Mismos links en Acerca de |
| DB size | Card | Runtime table |
| RAM usage | Card | Runtime table |
| Runtime stats | Uptime, deleted, accepted, rejected | Runtime table + refresh |
| Licencias | Acordeón por dependencia | Acordeón en Acerca de |

### 2.6 Estados y responsive

| Estado / ancho | Mailpit | Adaptación |
|---|---|---|
| Vacío | “No messages in your mailbox” | Empty state con SMTP/X-Tags (M-08) |
| Sin resultados | “No results for <query>” | Empty state con limpiar/ayuda (M-08) |
| Offline | No existe | Banner persistente + stale (M-09) |
| Read-only | No existe | Banner + acciones deshabilitadas (M-09) |
| Podado | No existe | Badge + detalle placeholder (M-09) |
| ≥1440 px | Lista + detalle | Sidebar + lista + preview + inspector |
| 1024–1439 px | Lista + detalle | Sidebar + lista + preview; inspector overlay |
| 900–1023 px | Lista/detalle | Sidebar + lista/detalle en dos vistas |
| <900 px | Drawer + lista/detalle | Drawer + dos vistas |
| <640 px | Una columna | Una columna + barra inferior |
| Tema auto | prefers-color-scheme | Sistema/Claro/Oscuro |

## 3. Mapa de adaptación

### 3.1 Shell

Mailpit tiene un topbar a todo el ancho y una sidebar de navegación. Nosotros no copiamos eso: la
marca y la navegación viven en la sidebar; el header del main lleva breadcrumb, estado, `⌘K` y tema;
la búsqueda de bandeja vive en la toolbar; el tamaño de página y la paginación viven en el pie de la
lista. Así no hay dos barras compitiendo ni un topbar de 56 px duplicado.

El estado de Mailpit no es un modal de About: es un chip en el header y una card en Settings. El
footer de capacidades sigue siempre visible: versión, live events, webhook, chaos y relay.

### 3.2 Bandeja y acciones

La lista mantiene la información de Mailpit pero con nuestra densidad y nuestros estados. El no
leído no es solo un tinte: punto + barra + texto accesible. La fila activa usa barra violeta.

Las acciones globales de Mailpit (`Mark all read`, `Delete all`) se mueven a un menú “Acciones” en
la cabecera de la página, porque son contextuales al proyecto y a los filtros. La confirmación
incluye el alcance exacto: proyecto, filtros y conteo. En el MVP no hay checkboxes; la selección
múltiple y la BulkActionBar se diseñan en M-06 como estado posterior, no como requisito de paridad.

### 3.3 Búsqueda

La búsqueda conserva la sintaxis completa de Mailpit, pero no obliga a usarla. El usuario puede:

1. escribir texto libre;
2. usar el constructor de filtros (De, Para, Asunto, Etiqueta, Estado, Adjuntos, Fecha, Tamaño);
3. cambiar a “Sintaxis” y pegar una consulta de Mailpit.

El modo sintaxis es la vía de paridad: si el BFF no puede evaluar un campo localmente, la consulta se
ejecuta en Mailpit y se presenta con la misma lista. Los chips de consulta y la URL `?q=` mantienen
el estado compartible. La ayuda es una sheet lateral con la tabla completa, no un modal gigante.

### 3.4 Detalle y tabs

Mailpit tiene siete tabs; nosotros tenemos cuatro y un selector de fuente. El mapeo es:

| Mailpit | Workbench |
|---|---|
| HTML | Vista previa > Fuente: Renderizado |
| HTML Source | Vista previa > Fuente: HTML |
| Text | Vista previa > Fuente: Texto |
| Headers | Tab Headers |
| Raw | Vista previa > Fuente: Raw |
| HTML Check | Tab Checks > HTML |
| Link Check | Tab Checks > Links |

El inspector absorbe metadatos, tags, adjuntos, checks resumidos y acciones. Esto evita una fila de
siete tabs y mantiene el foco en el correo. En móvil, las tabs hacen scroll horizontal y el selector
de fuente se colapsa en un dropdown.

### 3.5 Tags y proyectos

Mailpit permite editar tags como texto libre. En el workbench, `wb.project.*` es una frontera de
producto: el tag de proyecto se muestra como gestionado y no se edita en el inspector. Las acciones
permitidas son:

- **Cambiar proyecto**: reasigna el tag y actualiza el índice, con confirmación y auditoría.
- **Crear proyecto desde un tag desconocido**: crea `project.yaml`, valida el slug y mueve el mensaje.
- **Dejar en Unassigned**: elimina el tag desconocido y mantiene el mensaje visible.

Los tags globales (no `wb.project.*`) se muestran en el MVP como solo lectura; se editan después con
la misma UX de chips, pero sin tocar la asignación de proyecto.

### 3.6 Checks

En el MVP, Checks es una disponibilidad, no un resultado:

- HTML check: SKIP con razón “Se ejecuta en S6”.
- Link check: SKIP con razón “Se ejecuta en S6”.
- Spam: “No disponible” con enlace a Settings.

En post-MVP, M-05 reproduce el HTML check de Mailpit (donut, plataformas, warnings, caniemail) y el
link check bajo demanda con sus opciones. Nunca se muestra PASS sin snapshot; un error de
infraestructura es ERROR, no FAIL.

### 3.7 Settings y About

Mailpit separa Web UI, Chaos y About en modales. Nosotros unificamos en Settings:

- **Apariencia**: tema, densidad, reduced motion.
- **Bandeja**: filas por página, marcar leído, confirmaciones, sugerencias, zona horaria, tabs de
  checks.
- **Mailpit**: conexión, versión, última sync, live events, runtime, abrir UI.
- **Checks**: disponibilidad y toggles.
- **Chaos**: triggers y banner (post-MVP).
- **Datos**: índice, podados, full sync, purge.
- **Acerca de**: versión, links, licencias.

No copiamos “Skip delete all & Mark all read confirmation dialogs”: el borrado siempre confirma. La
zona horaria se mantiene porque afecta a `before/after`. Los colores de tag autogenerados no se
copian: nuestros proyectos usan colores estables.

### 3.8 Chaos

Chaos de Mailpit son tres triggers (sender, recipient, authentication) con response code y
probabilidad. En el workbench se convierte en Settings > Chaos con switch maestro, cards por trigger,
resumen, auditoría y banner persistente en el shell. Se activa solo con confirmación y no persiste
sin volver a confirmar. Es post-MVP.

### 3.9 Leído/no leído

Mailpit marca leído al abrir y “Mark unread” vuelve a la lista. Nosotros:

- marcamos leído al abrir;
- mostramos toast “Marcado como leído · Deshacer” 5 s;
- “Marcar como no leído” se queda en el detalle y muestra su propio toast;
- en read-only, el toast avisa que Deshacer no está disponible;
- el estado se refleja en el badge de Inbox, la fila y el inspector.

Esto preserva la función y evita perder el contexto de lectura.

> **Limitación actual (Mailpit v1.34.1):** la API acepta `Read:false` con IDs pero no
> persiste el estado. El workbench deshabilita “Marcar como no leído” con la razón visible y no
> ofrece Deshacer en el toast de leído. Revisar cuando Mailpit lo corrija.

### 3.10 Acciones destructivas

Mailpit borra un mensaje de inmediato y permite saltar las confirmaciones de “Delete all” y “Mark
all read”. Nosotros no copiamos ese riesgo:

| Acción | Mailpit | Workbench |
|---|---|---|
| Eliminar un mensaje | Inmediato, sin confirmar | Diálogo de confirmación |
| Eliminar todo | Confirmación (se puede saltar) | Confirmación obligatoria con alcance |
| Marcar todo leído | Confirmación (se puede saltar) | Confirmación por defecto; opción de no volver a preguntar |
| Purgar proyecto | No existe en la UI | Confirmación tipada `PURGE <slug>` |
| Deshacer borrado | No existe | No se promete; solo undo de leído |

### 3.11 Divergencias deliberadas

| Divergencia | Motivo |
|---|---|
| Tres paneles vs dos | El inspector necesita espacio; ya es contrato en `DESIGN.md` |
| Cuatro tabs + fuente vs siete tabs | Menos ruido, misma funcionalidad |
| Confirmaciones obligatorias | Seguridad y auditabilidad |
| Sin “skip confirmations” | Evitar borrados accidentales |
| No leer → no volver a lista | No perder el contexto |
| Tags de proyecto gestionados | Evitar romper la ingesta y la asignación |
| About como página | Un solo lugar para estado, runtime y licencias |
| Sin deep dark | `DESIGN.md` solo define dark/light; no inventar tokens |
| Sin colores autogenerados | Los proyectos tienen color estable |
| Checks como SKIP en MVP | Nunca PASS sin snapshot |
| Imágenes remotas bloqueadas | Seguridad del preview; carga explícita |
| Sin “delivered” | El máximo es accepted |

## 4. Cobertura MVP vs post-MVP

| Capacidad | Fase | Prompt |
|---|---|---|
| Inbox, filas, no leído, tags, adjunto, paginación | MVP-2 | M-01 |
| Búsqueda local, filtros, orden, chips, sin resultados | MVP-2 | M-02 |
| Búsqueda con sintaxis completa / proxy a Mailpit | Post-MVP | M-02 |
| Detalle, preview sandbox, inspector, tags de proyecto | MVP-2 | M-03 |
| Headers, HTML source, texto, raw | MVP-2 | M-04 |
| Adjuntos, hashes, descarga, `.eml` | MVP-2 | M-03 |
| Leído/no leído con Undo | MVP-2 | M-03, M-06 |
| Marcar todo leído / eliminar todo | Post-MVP (diseñado) | M-06 |
| Eliminar un mensaje con confirmación | Post-MVP (diseñado) | M-06 |
| Selección múltiple / BulkActionBar | Post-MVP | M-06 |
| Settings, estado, runtime, licencias | MVP-2 | M-07 |
| Vacío, sin resultados, Unassigned | MVP-2 | M-08 |
| Offline, read-only, podado | MVP-2 | M-09 |
| Móvil inbox / detalle | MVP-2 | M-10, M-11 |
| Checks HTML/link completos | Post-MVP | M-05 |
| Chaos | Post-MVP | M-12 |
| Reasignar proyecto / reparar tag | Post-MVP | M-13 |
| Enviar prueba | Post-MVP (S4) | M-01/M-08 lo muestran deshabilitado |
| Release | Post-MVP (S8) | Se mantiene deshabilitado en M-03 |
| HTML screenshot | Post-MVP | Menú de descargas de M-03/M-04 |

## 5. Pack de prompts

### 5.1 Archivos

| Código | Archivo | Pantalla / estado | Fase |
|---|---|---|---|
| M-00 | `prompts/M-00-master-mapeo.txt` | Brief de paridad y reglas | Base |
| M-01 | `prompts/M-01-inbox.txt` | Inbox poblado | MVP-2 |
| M-02 | `prompts/M-02-busqueda-filtros.txt` | Búsqueda, filtros, ayuda | MVP-2 |
| M-03 | `prompts/M-03-mensaje-abierto.txt` | Mensaje, preview, inspector, toast | MVP-2 |
| M-04 | `prompts/M-04-fuente-headers.txt` | Headers, HTML source, texto, raw | MVP-2 |
| M-05 | `prompts/M-05-checks.txt` | HTML check y link check completos | Post-MVP |
| M-06 | `prompts/M-06-acciones-confirmaciones.txt` | Bulk, borrado, confirmaciones, toasts | Post-MVP |
| M-07 | `prompts/M-07-ajustes-estado.txt` | Settings, Mailpit, runtime, licencias | MVP-2 |
| M-08 | `prompts/M-08-inbox-vacia.txt` | Inbox vacía, sin resultados, Unassigned | MVP-2 |
| M-09 | `prompts/M-09-offline-readonly-podado.txt` | Offline, read-only, podado | MVP-2 |
| M-10 | `prompts/M-10-inbox-movil.txt` | Inbox móvil | MVP-2 |
| M-11 | `prompts/M-11-mensaje-movil.txt` | Mensaje móvil | MVP-2 |
| M-12 | `prompts/M-12-chaos.txt` | Chaos | Post-MVP |
| M-13 | `prompts/M-13-reasignar-proyecto.txt` | Cambiar proyecto / reparar tag | Post-MVP |

Cada archivo de `prompts/` ya incluye el preámbulo global y el prompt negativo. Los fuentes por
pantalla están en `screens/`; `build.mjs` regenera los prompts completos con `node build.mjs`.

### 5.2 Orden de generación en Stitch

1. Carga el design system y usa M-00 como brief del proyecto.
2. Genera M-01 y úsala como ancla de la bandeja. Ajusta densidad, shell y glass.
3. Genera M-03 (mensaje) y M-04 (fuente/headers) como pareja.
4. Genera M-02 (búsqueda) y M-07 (settings).
5. Genera M-08 y M-09 (estados).
6. Genera M-06 (acciones) y M-13 (tags).
7. Genera M-10 y M-11 (móvil).
8. Deja M-05 (checks) y M-12 (chaos) para el final; son post-MVP.
9. Reaplica el design system después de cada lote y audita el HTML exportado.

### 5.3 Master prompt

```text
PROMPT MAESTRO — MAPEO DE PARIDAD CON MAILPIT

No generes una pantalla todavía. Usa este bloque como brief del proyecto y como contrato de
adaptación. Después genera una pantalla por prompt, en el orden indicado.

OBJETIVO

Mailpit Workbench es la UI principal para ver y probar correo transaccional en local. Mailpit sigue
siendo el motor: su API, su SMTP y sus eventos live. El workbench añade proyectos, índice local,
asignación por tag y, más adelante, checks, chaos y release. La UI de Mailpit v1.34.1 es la
referencia funcional: todo lo que un desarrollador hace hoy allí debe tener un lugar equivalente en
el workbench, sin copiar su marca, su topbar ni su estética.

REGLA DE ORO

Paridad funcional, no copia visual. Cada botón, estado y flujo de Mailpit se mapea a un componente
del design system Instrument Glass. Si una capacidad no está implementada todavía, se muestra como
disponible/próxima con una razón y una acción; nunca como PASS, nunca como un botón muerto.

SUPERFICIES DE MAILPIT QUE HAY QUE CUBRIR

1. Shell: logo, búsqueda global, tamaño de página, paginación, sidebar, tags, About, Settings.
2. Bandeja: lista de mensajes, no leído, adjunto, tag, hora, tamaño, paginación, vacío.
3. Búsqueda: texto libre, sintaxis avanzada, autocompletado, ayuda, filtros por tag/estado/fecha.
4. Detalle: metadatos, tags editables, HTML, HTML source, texto, headers, raw, checks, adjuntos,
   descargas, marcar no leído, eliminar, mensaje anterior/siguiente.
5. Checks: HTML check con score y warnings; link check bajo demanda y sus opciones.
6. Settings: tema, zona horaria, colores de tag, tabs de checks, confirmaciones, autocompletado.
7. Chaos: triggers de sender, recipient y authentication con response code y probabilidad.
8. About: versión, documentación, tamaño de base, RAM, uptime, contadores SMTP, licencias.
9. Estados: vacío, sin resultados, offline, read-only, mensaje podado, carga y error.

MAPA DE ADAPTACIÓN

- El topbar de Mailpit no se copia. El brand vive en la sidebar; la búsqueda en la toolbar de la
  bandeja o en ⌘K; el tamaño de página y la paginación en el pie de la lista; el estado y el tema en
  el header del main.
- La sidebar de Mailpit no se copia. El project switcher reemplaza la lista de tags de proyecto; los
  tags globales se convierten en filtros de la bandeja; Mark all read y Delete all pasan a un menú
  de acciones contextual en la cabecera de la bandeja.
- La lista de Mailpit se mantiene como lista, pero con filas de 68 px, indicador explícito de no
  leído, tag de proyecto, adjunto y snippet. Sin checkboxes en el MVP; la selección múltiple y la
  BulkActionBar son un estado posterior.
- Las siete tabs de Mailpit se reducen a cuatro tabs primarias: Vista previa, Headers, Checks y
  Adjuntos. HTML source, Texto y Raw viven en un selector "Fuente" dentro de Vista previa. No se
  pierde ninguna vista.
- El inspector de 320 px reemplaza el rail de metadatos de Mailpit y absorbe tags, adjuntos, checks
  resumidos, release deshabilitado y acciones.
- Los tags `wb.project.*` son una frontera de producto: se muestran como tag gestionado, no se
  editan como texto libre. Cambiar de proyecto o reparar un tag es una acción explícita con
  confirmación. Otros tags de Mailpit son de solo lectura en el MVP y editables después.
- Las acciones destructivas siempre confirman. No se copia el ajuste "Skip delete all & Mark all
  read confirmation dialogs". El borrado de un mensaje no es inmediato.
- Abrir un mensaje marca leído, pero el detalle se queda abierto y muestra un toast con Deshacer.
  Marcar no leído también queda en el detalle. Mailpit vuelve a la lista; nosotros no rompemos el
  contexto.
- About se convierte en Settings > Estado de Mailpit + Acerca de. No hay modal de About separado.
- Chaos se convierte en Settings > Chaos + banner persistente cuando está activo. No vive en la
  navegación principal sin advertencia.
- La búsqueda avanzada conserva la sintaxis de Mailpit como modo "Sintaxis" y añade un constructor
  de filtros para no obligar a memorizarla. Si el BFF todavía no evalúa un campo, se muestra como
  próximo, no se oculta.
- El preview siempre es un iframe sandbox blanco. Las imágenes remotas se bloquean y se cargan con
  una acción explícita. Nunca se ejecuta HTML de correo en el documento principal.

PANTALLAS Y ORDEN

00. Este brief.
01. Inbox poblado: lista, no leídos, tags, adjunto, acciones, paginación.
02. Búsqueda y filtros: autocompletado, constructor, sintaxis, resultados, sin resultados.
03. Mensaje abierto: preview, inspector, tags, adjuntos, acciones, toast de leído.
04. Fuente y headers: HTML source, texto, headers con filtro y raw.
05. Checks: HTML check y link check completos. Post-MVP.
06. Acciones y confirmaciones: marcar todo leído, eliminar todo, eliminar uno, selección, toasts.
07. Ajustes y estado: preferencias, Mailpit, runtime, licencias, Checks, Chaos.
08. Inbox vacía y sin resultados: SMTP, X-Tags, primeros pasos.
09. Offline, read-only y podado: banners, lista stale, acciones bloqueadas.
10. Inbox móvil.
11. Mensaje móvil.
12. Chaos: triggers y banner. Post-MVP.
13. Reasignar proyecto / reparar tag: flujo propio sobre tags de Mailpit.

INVARIANTES

- PASS/FAIL/SKIP/ERROR/RUNNING/CHAOS siempre con icono + texto + color.
- Un check no disponible es SKIP con razón, nunca PASS.
- Release máximo accepted; nunca delivered.
- No hay botones muertos: si una acción no está disponible, se explica y se ofrece el siguiente paso.
- Toda acción destructiva tiene confirmación con alcance y consecuencia.
- El estado de Mailpit y las capacidades siempre son visibles en el footer del shell.
- Teclado: j/k, Enter, u, r, ?, Tab, ⌘K. Foco visible. reduced motion sin pulsos.
- 320 px sin scroll horizontal. La lista y el detalle se separan en dos vistas por debajo de 900 px.
- Copy en español neutro; términos técnicos en inglés cuando son el nombre real (HTML, Headers,
  Raw, Checks, Message-ID, SMTP).

CÓMO USAR ESTE PACK

Pega el prompt de una pantalla por generación. No pegues los 13 juntos. Usa la captura de M-01 como
referencia de materiales y densidad; si el pack anterior sigue en el workspace, L1-1 también sirve.
Nunca uses la referencia para copiar el layout de Mailpit. Reaplica el design system después de cada
generación.
```

### 5.4 Ajustes de Stitch

| Ajuste | Valor |
|---|---|
| Device | Web |
| Frame desktop | 1440 × 1024 |
| Frame móvil | 390 × 844 (proyecto aparte) |
| Tema | Dark por defecto; light como variante |
| Idioma | Español neutro |
| Design system | Instrument Glass (`docs/design/stitch/DESIGN.md` o el preamble) |
| Modo | Thinking with 3 Pro para densidad; 2.5 Pro para fidelidad |
| Referencia | Captura de M-01 (o L1-1 si sigue en el workspace) para materiales, no para layout |

### 5.5 Cómo pegar

1. Abre el archivo de la pantalla en `prompts/`.
2. Pega el archivo completo en Stitch; ya trae preámbulo y prompt negativo.
3. Genera una pantalla por vez.
4. Guarda el HTML y la captura en `generated/M-xx-.../`.
5. Reaplica el design system y revisa el checklist de §6.
6. Si hay drift, corrige el prompt o registra la decisión en la tabla de divergencias.

## 6. QA visual y funcional

- [ ] Cada botón de Mailpit tiene un control equivalente o una razón visible.
- [ ] No hay botones muertos ni acciones sin feedback.
- [ ] No leído se distingue por icono + texto, no solo por color.
- [ ] Borrar un mensaje nunca es inmediato; borrar todo tiene alcance y conteo.
- [ ] “Skip confirmations” no existe.
- [ ] Checks no muestra PASS sin snapshot; el MVP muestra SKIP con razón.
- [ ] Release nunca muestra delivered.
- [ ] El iframe es sandbox, sin scripts, sin same-origin y con imágenes remotas bloqueadas.
- [ ] `⌘K` enfoca la búsqueda; `j/k`, Enter, u, r y ? funcionan y tienen foco visible.
- [ ] La lista y el detalle no pierden el estado al navegar.
- [ ] 320 px sin scroll horizontal; 640/900/1024/1440 se comportan según `DESIGN.md`.
- [ ] `prefers-reduced-motion` desactiva pulsos y transiciones.
- [ ] El footer de capacidades está visible en desktop y el estado de Mailpit en móvil.
- [ ] Copy en español neutro, sin emojis, sin “delivered”, sin métricas inventadas.

## 7. Decisiones abiertas

1. ¿La edición de tags globales entra en MVP-2 o se queda post-MVP? La recomendación es post-MVP;
   el MVP solo gestiona `wb.project.*` y Unassigned.
2. ¿El proxy de búsqueda avanzada a Mailpit entra en MVP-2? La recomendación es diseñarlo ahora y
   implementarlo si el uso real lo pide; el constructor local cubre el 80 %.
3. ¿“Eliminar mensaje” entra en MVP-2? Mailpit lo tiene; la recomendación es incluirlo con
   confirmación y auditoría, aunque el plan original lo dejaba para después.
4. ¿“Enviar prueba” se muestra deshabilitado en el header o se oculta hasta S4? La recomendación es
   mostrarlo deshabilitado con razón, como en M-01.
5. ¿Se mantiene el deep dark de Mailpit? La recomendación es no: `DESIGN.md` define dark/light y no
   se inventan tokens.
6. ¿La lista usa checkboxes de selección en MVP-2? La recomendación es no; primero paridad de
   lectura, luego selección.
7. ¿La zona horaria se muestra en el header de la lista o solo en Settings? La recomendación es solo
   Settings, con la zona visible en el tooltip de las fechas.

## 8. Referencias

- `DESIGN.md` — contrato visual del workbench.
- `docs/design/stitch/DESIGN.md` — design system para Stitch, si sigue en el workspace; si no,
  usa el preámbulo de `preamble.txt` como fuente de tokens.
- `docs/design/stitch/prompts/L1-1-inbox-poblado-pantalla-ancla.txt` y `L1-2-mensaje-abierto.txt`
  — anclas visuales previas, si siguen en el workspace. Si no están, usa M-01 y M-03 como ancla.
- ADR-0009 — workbench como UI principal con paridad funcional de Mailpit.
- Mailpit v1.34.1 — UI y API auditadas en `http://127.0.0.1:8025/`.
