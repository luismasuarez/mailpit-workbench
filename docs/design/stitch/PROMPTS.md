# Stitch — Prompts de UI/UX para Mailpit Workbench

> **Estado:** propuesta de dirección visual para S2–S8. No sustituye DESIGN.md, ROADMAP.md ni los ADR.
> **Objetivo:** dar a Google Stitch un sistema visual y prompts por superficie para generar diseños
> coherentes, modernos y profesionales, con énfasis en glassmorphism, luz y contraste real.
> **Idioma de la UI:** español neutro. **Idioma de los prompts:** español, con términos de diseño
> en inglés cuando aportan precisión.

## 1. Artefacto y alcance

Este pack tiene dos piezas:

1. **DESIGN.md** (en esta misma carpeta): el sistema de diseño listo para importar en Stitch como
   design system. Define tokens, tipografía, superficies, componentes, estados y reglas de
   contraste.
2. **PROMPTS.md** (este archivo): la abstracción de UI/UX, el preámbulo global, el prompt ancla y
   un prompt por pantalla, además de refinamientos y QA.

La UI que se diseña es la del **Mailpit Workbench**: una herramienta local para desarrolladores que
organiza un Mailpit compartido por proyecto y convierte correo, plantillas, fixtures, escenarios,
assertions, chaos y release en un flujo reproducible. No es una landing, no es un cliente de correo
genérico y no es un dashboard de marketing.

Los valores **#f87171** (texto FAIL) y **#6a8288** (borde interactivo) son propuestas de
accesibilidad para la generación visual. No son tokens normativos hasta validarlos con contraste
real e incorporarlos a DESIGN.md y tokens.css en el slice que corresponda. El resto deriva de
DESIGN.md, del modelo de dominio y del contrato con Mailpit.

### 1.1 Qué se diseña primero

La pantalla ancla es **Inbox poblado**. Define la gramática de las dos islas de altura completa
(sidebar y main) con el header dentro del main, la densidad, el glass, la luz y los estados. Las demás pantallas reutilizan esa gramática. Si una pantalla nueva
entra en conflicto con el ancla, gana el ancla.

### 1.2 Superficies cubiertas

| Superficie | Pantallas | Prioridad |
|---|---|---|
| Shell y bandeja | Inbox poblado, mensaje abierto, command palette, inbox vacío, Mailpit caído | Núcleo |
| Proyectos y sistema | Proyectos, crear proyecto, overview/ingesta, ajustes/capacidades, onboarding | Núcleo |
| Template Lab | Lista, editor, preview/checks, versiones, diff | Núcleo |
| Fixtures y escenarios | Lista, detalle/editor, editor de escenario | Extendido |
| Runs y evidencia | Lista de runs, detalle/timeline, reporte, comparación | Núcleo |
| Operaciones | Chaos, release readiness, resultado de release | Extendido |
| Móvil | Inbox, mensaje, run detail | Opcional |

## 2. Cómo usar este pack en Stitch

### 2.1 Flujo recomendado

1. Crea un proyecto **Web** llamado **Mailpit Workbench**. Elige **Thinking with 3 Pro** para las
   pantallas densas y **2.5 Pro** si quieres comparar fidelidad. Activa el modo oscuro.
2. Sube **DESIGN.md** como design system, ponlo como default y aplícalo a todas las pantallas.
3. Genera la pantalla ancla con el **Prompt ancla** de la sección 6. Refínala hasta que el shell,
   la densidad y el glass estén bien. Guarda una captura.
4. Para cada pantalla nueva, pega el **Preámbulo global** y el prompt de esa pantalla. Usa la
   captura del ancla como **reference image** solo para materiales, luz y densidad; no para copiar
   el layout.
5. Después de cada generación, selecciona todas las pantallas y **reaplica el design system**.
   Stitch no recuerda el prompt anterior; el design system y la referencia visual son la memoria.
6. Genera en lotes de 1–3 pantallas. La calidad baja cuando se piden 5 pantallas complejas de una
   vez. Si un lote se degrada, divídelo.
7. Exporta a Figma o código y pasa el **QA visual** de la sección 13.

### 2.2 Ajustes del proyecto

| Ajuste | Valor |
|---|---|
| Device type | Web |
| Frame desktop | 1440 × 1024 |
| Frame móvil | 390 × 844 (proyecto App aparte) |
| Tema | Dark por defecto; light como variante |
| Idioma | Español neutro |
| Design system | DESIGN.md de esta carpeta |
| Modo | Thinking with 3 Pro para datos; 2.5 Pro para fidelidad |
| Referencia | Captura del Inbox ancla |

### 2.3 Orden de generación

1. Ancla: Inbox poblado.
2. Mensaje abierto, command palette, inbox vacío, Mailpit caído.
3. Proyectos, crear proyecto, overview/ingesta, ajustes/capacidades, onboarding.
4. Templates: lista, editor, preview/checks, versiones, diff.
5. Fixtures, escenario, runs, detalle de run.
6. Reporte, comparación, chaos, release readiness, resultado de release.
7. Móvil, solo si se necesita; proyecto App separado.

### 2.4 Qué pegar exactamente

- **Atajo listo para copiar:** abre `docs/design/stitch/PROMPT-ANCLA.txt`. Ya contiene el preámbulo,
  el prompt L1-1 y el prompt negativo. Copia todo el archivo y pégalo en Stitch.
- **Siguientes pantallas:** cada archivo de `docs/design/stitch/prompts/` ya trae el preámbulo, el
  prompt de esa pantalla y el prompt negativo. Copia el archivo completo, sin editar.
- **Primera generación:** si prefieres hacerlo a mano, pega el Preámbulo global y, debajo, el Prompt
  ancla L1-1. Nada más.
- **Siguientes pantallas a mano:** el Preámbulo global, el prompt de la pantalla y, si hace falta, el
  Prompt negativo. Una pantalla por generación.
- **Si Stitch solo acepta un campo:** concatena los bloques en ese orden; no pegues el archivo
  completo ni los 28 prompts juntos.
- **Si generas en lote:** usa el mismo preámbulo y pide 1–3 pantallas conectadas como máximo; luego
  reaplica el design system.

## 3. La abstracción visual

### 3.1 Tesis

**Instrument Glass.** Un control room nocturno con vidrio ahumado en el chrome y planos sólidos para
el dato. La luz es direccional y escasa; el violeta es una señal, no un baño de color. La densidad
es de herramienta: filas de 40 px, títulos de 20 px, labels mono de 10 px. El resultado debe verse
caro y calmado, no recargado ni “AI-generated”.

La tensión creativa que hay que resolver: el usuario quiere glassmorphism e iluminación, pero la
herramienta necesita contraste y legibilidad. La respuesta es **glass en el chrome, luz en los
bordes, glow en las señales y superficies sólidas para los datos**. Si se pone glass en todas
partes, se pierde contraste y se vuelve un mockup genérico. Si se quita todo el glass, se pierde la
identidad. El equilibrio es el producto.

### 3.2 Superficies

| Superficie | Material | Dónde | Regla |
|---|---|---|---|
| Page field | Fondo profundo + rejilla 64 px + blobs | Detrás de todo | Nunca compite con el texto |
| Chrome glass | Vidrio ahumado, blur 10 px, borde 1 px, highlight superior | Sidebar y main; header integrado | Solo una capa; nunca anidado |
| Data plane | Sólido #1c2a2d / #223236, borde 1 px | Tablas, formularios, inspector, listas | Sin blur; contraste primero |
| Inset well | Sólido #0c1114, borde, sombra interior | Editor, código, preview, evidencia | El dato manda |
| Overlay | Glass denso 88 %, sombra profunda | Command palette, diálogos, popovers | Una capa por encima del chrome |
| Mail canvas | Blanco puro | Iframe de correo | Fuera del tema; no glass |
| Hazard | Ámbar + rayas diagonales | Chaos activo | Solo operaciones destructivas |

### 3.3 Luz y glass

- **Luz clave:** arriba a la izquierda. **Ambiente:** violeta/índigo abajo a la derecha.
- **Borde de luz:** 1 px interior en el borde superior del glass. Es la firma, no un glow.
- **Glow permitido:** foco, CTA primario, nav activo, punto de estado running/healthy.
- **Glow prohibido:** texto, tablas, cards completas, badges, previews, formularios.
- **Profundidad:** borde + contraste + sombra corta. No sombras difusas gigantes.
- **Sin glass-in-glass:** un panel sólido dentro de main glass está bien; un panel glass dentro de
  main glass no.
- **Fallback:** si no hay backdrop-filter, el glass usa #0f171c opaco; el layout no cambia.

### 3.4 Contraste

| Uso | Token | Ratio mínimo |
|---|---|---:|
| Texto principal sobre fondo | #ffffff / #101f22 | 16.9:1 |
| Texto secundario sobre fondo | #9db4b9 / #101f22 | 7.8:1 |
| Texto principal sobre panel | #ffffff / #1c2a2d | 14.8:1 |
| Texto secundario sobre panel | #9db4b9 / #1c2a2d | 6.8:1 |
| Texto acentuado | #b4abff / #101f22 | 8.2:1 |
| FAIL como texto | #f87171 / #101f22 | 6.1:1 |
| PASS como texto | #04ab62 / #1c2a2d | 4.9:1 |
| WARNING como texto | #d29922 / #1c2a2d | 5.9:1 |
| Texto de CTA primario | #ffffff / #7561d4 | 4.75:1 |
| Texto de CTA destructivo | #ffffff / #dc2626 | 4.83:1 |

Reglas duras: no usar #7561d4 como texto sobre oscuro (3.56:1); no usar #dc2626 como texto sobre
oscuro (3.50:1); no usar #6f858a para lectura. El foco usa 2 px de acento con offset 2 y halo.

### 3.5 Estados

| Estado | Color | Icono | Copy |
|---|---|---|---|
| PASS | #04ab62 | check | PASS |
| FAIL | #f87171 | x | FAIL |
| SKIP | #9db4b9 | minus | SKIP |
| ERROR | #d29922 | triangle | ERROR |
| RUNNING | #7561d4 | pulso | RUNNING |
| QUEUED | #9db4b9 | clock | QUEUED |
| CHAOS | #d29922 + rayas | zap | CHAOS |
| PRUNED | #9db4b9 | slash | PODADO |
| UNASSIGNED | #9db4b9 | inbox | SIN PROYECTO |

Release: requested, accepted, failed. Nunca delivered. Un check no disponible es SKIP con razón,
nunca PASS. Un error de infraestructura es ERROR, no FAIL.

### 3.6 Componentes que deben verse consistentes

- Shell de dos islas de altura completa; header 56 dentro del main; sidebar 240/56; gap 16; main max 1180; footer de capacidades.
- Page header con título 20/600 y acciones a la derecha.
- Toolbar con búsqueda, filtros y vista; 40 px.
- Tablas sólidas de 40 px con cabecera mono; selección con barra violeta.
- StatusBadge pill de 26 px con icono + label + color.
- Paneles sólidos con header de 40 px; sin card dentro de card.
- CodeBlock y editor con fondo #0c1114 y sintaxis contenida.
- MailPreview blanco sobre pozo oscuro; toolbar y device toggle.
- RunTimeline vertical con nodos y timestamps mono.
- Command palette glass denso, búsqueda arriba y hints de teclado.
- Empty/Error/Loading con siguiente paso y skeleton, no spinner suelto.

## 4. Preámbulo global

Pega este bloque al inicio de cada generación. No lo parafrasees: Stitch pierde consistencia cuando
cambian los términos.

```text
PREAMBULO GLOBAL

Diseña una aplicación web de escritorio para desarrolladores llamada Mailpit Workbench: un plano de
control local para probar correo transaccional con Mailpit. Es una herramienta densa, precisa y
calmada; no es una landing, no es un cliente de correo genérico y no es un dashboard de marketing.

Dirección visual: Instrument Glass. Un control room oscuro y luminoso. El chrome (sidebar y
superficie principal, con el header integrado en esta última) es vidrio ahumado; los datos (tablas,
formularios, código, inspector y preview de correo) son superficies sólidas. No copies la UI ni la
marca de Mailpit o mi-consola; el acento es violeta, no cyan. La luz es direccional, no decorativa:
borde superior de 1 px, brillo interior y halos cortos en el acento violeta. Nada de glass dentro de
glass; nada de glass en tablas, formularios, código o preview de correo.

Paleta: fondo #101f22; sidebar #0b1618; superficies #1c2a2d y #223236; inset #0c1114; acento
#7561d4; hover #6851c3; texto acentuado #b4abff; lavado #231f38; texto #ffffff; muted #9db4b9;
borde #3b4f54; borde fuerte #6a8288; éxito #04ab62; warning #d29922; error #dc2626 y texto de error
#f87171; canvas de correo #ffffff; código #0c1114. Usa el DESIGN.md adjunto como fuente de tokens;
no inventes colores.

Tipografía: Outfit para UI y títulos; JetBrains Mono solo para IDs, tags, headers, timings, código y
labels. Escala densa: título 20/600, sección 14/600, cuerpo 13.5/400, label mono 10/500 uppercase
con tracking .14em, código 12. Sin serif.

Shell: dos islas de altura completa con 8 px de margen exterior y 16 px entre ellas: sidebar de
240 px (colapsable a 56) y main glass, que integra un header de 56 px, el contenido y el footer de
capacidades. Fondo con rejilla de 64 px enmascarada y dos blobs violeta/índigo al 10–16 % de
opacidad, blur 90 px. Sidebar con proyecto activo, grupos WORKSPACE y OPERATIONS. El header del main
lleva el colapso del sidebar, el breadcrumb, el estado de Mailpit, ⌘K y el tema. Footer de
capacidades siempre visible dentro del main: Mailpit v1.34.1, webhook off, chaos off, relay off.

Estados: PASS verde, FAIL rojo claro, SKIP gris, ERROR ámbar, RUNNING violeta, QUEUED neutro, CHAOS
ámbar rayado. Siempre icono + texto + color; nunca solo color. No usar delivered; el máximo es
accepted.

Contraste: texto normal mínimo 4.5:1 sobre su fondo real; foco mínimo 3:1; bordes interactivos
visibles. No usar #7561d4 como texto sobre oscuro; para texto usar #b4abff. No usar #dc2626 como
texto sobre oscuro; usar #f87171.

UI en español neutro. Copy de desarrollador, directo, sin marketing, sin emojis. Iconos lineales de
16 px, stroke 1.5, estilo Lucide. Sin fotos, sin avatares de personas, sin ilustraciones 3D.

NO: hero, serif, gradientes de marketing, texto con gradiente, neón ciberpunk, glass en tablas,
glass dentro de glass, cards flotantes por todas partes, dashboard genérico de SaaS, sombras difusas
enormes, texto gris claro sobre gris, bordes arcoíris, emojis como iconos, New ✨, métricas falsas,
gráficos decorativos, FAB.
```

## 5. Prompt negativo

Añade este bloque al final de cualquier prompt si Stitch se va hacia un mockup genérico.

```text
EVITA TERMINANTEMENTE

No hero ni sección de marketing. No serif. No gradientes de fondo morados ni texto con gradiente.
No neón ciberpunk ni halos de colores. No glass en tablas, formularios, código, previews, chips o
badges. No glass dentro de glass. No cards de glass anidadas. No dashboard de cards genérico. No
métricas inventadas ni gráficos decorativos. No fotos, avatares de personas ni ilustraciones 3D. No
emojis como iconos. No badges New ✨. No esquinas rectas mezcladas con pills por todas partes. No
texto gris claro sobre gris oscuro. No texto violeta #7561d4 sobre oscuro. No rojo #dc2626 como
texto sobre oscuro. No “delivered”. No sombras gigantes y difusas. No FAB. No más de un acento.
No más de una dirección de luz. No animaciones ornamentales.
```

## 6. Lote 1 — Núcleo de bandeja

### L1-1 · Inbox poblado (pantalla ancla)

Genera esta pantalla primero y refínala hasta que sea la referencia del producto.

```text
Genera una pantalla web desktop de 1440x1024 para Mailpit Workbench: la bandeja de un proyecto
llamado Mi Proyecto. Es la pantalla ancla del producto. Debe verse como una herramienta de desarrollo
premium, densa y calmada, con glass ahumado en el chrome y datos sólidos.

Shell: dos islas de altura completa con 8 px de margen exterior y 16 px entre ellas sobre un fondo
#101f22 con rejilla de 64 px enmascarada y dos blobs violeta/índigo muy suaves. Sidebar de 240 px
con switcher de proyecto “Mi Proyecto” (punto ámbar, slug mono “mi-proyecto”, chevron), grupos WORKSPACE y
OPERATIONS, item activo Inbox con barra izquierda violeta y lavado, badges de conteo, y footer con
Settings. Main glass a la derecha, con header de 56 px que lleva el colapso del sidebar, breadcrumb
“Mi Proyecto › Inbox”, chip de estado “Mailpit v1.34.1” con punto verde, botón “⌘K Buscar o ejecutar” y
toggle de tema; contenido máximo 1180 px, padding 24 px. Footer de capacidades dentro del main:
“Mailpit v1.34.1 · webhook off · chaos off · relay off”.

Contenido: page header “Inbox” con subtítulo “12 mensajes · 3 sin leer · último hace 2 min” y
acciones “Abrir Mailpit” (secundario) y “Enviar prueba” (primario violeta). Toolbar con búsqueda
“Buscar en Mi Proyecto…”, chips “Todos”, “No leídos”, “Con adjuntos”, “Con checks” y selector “Ordenar:
Recientes”.

Tres paneles sólidos con 12 px de separación:

1. Lista de 360 px: header “Mensajes 12” con checkbox y refresh; filas de 40 px. Fila seleccionada
   “Tu voucher está listo”, remitente “Mi Proyecto”, hora “10:42”, snippet “Aprovecha tu voucher antes
   del 31 de diciembre”, punto violeta de no leído, tag mono “wb.project.mi-proyecto”. Otras filas:
   “Bienvenida a Mi Proyecto”, “Factura #1042 pagada”, “Restablece tu contraseña”. Una fila con clip de
   adjunto. Hover sutil, sin cards.
2. Preview flexible: toolbar con tabs “Vista previa”, “Headers”, “Checks” y acciones “Abrir en
   Mailpit” y “Descargar .eml”. Pozo oscuro con un lienzo de correo blanco de 600 px, centrado,
   borde 1 px y sombra corta. El correo es de Mi Proyecto: logo textual “MI PROYECTO”, titular “Tu voucher
   está listo”, párrafo breve, CTA violeta “Ver voucher”, footer con dirección y baja. El correo es
   blanco y legible; no es glass.
3. Inspector de 320 px: remitente con iniciales, To, fecha; tags; sección “Checks” con HTML check
   PASS, Links PASS 8/8 y Spam SKIP con razón “SpamAssassin no disponible” y enlace “Configurar”;
   adjuntos; acciones “Marcar no leído”, “Descargar .eml” y “Release” deshabilitado con razón
   “Relay deshabilitado”.

Detalles visuales: borde superior de luz en las dos islas glass; selección violeta con barra de 2 px;
tipografía Outfit + JetBrains Mono; labels mono uppercase; iconos lineales de 16 px; foco visible.
El punto focal es el contraste entre el lienzo blanco del correo y el chrome oscuro. La composición
debe verse ordenada, con aire justo y sin ruido. No uses cards dentro de cards, no uses glass en la
lista ni en el inspector, no inventes gráficos.
```

### L1-2 · Mensaje abierto

```text
Misma shell, tokens y design system que el Inbox ancla. Genera una pantalla desktop 1440x1024 de
“Mensaje abierto” para el correo “Tu voucher está listo” de Mi Proyecto.

Breadcrumb “Mi Proyecto › Inbox › Tu voucher está listo”. Header: botón back, asunto 20/600, línea
“Mi Proyecto <no-reply@mi-proyecto.local> · hace 2 min”, tags mono “wb.project.mi-proyecto” y “wb.run.01J8Z9”.
Acciones: “Marcar no leído” (secundario), “Descargar .eml” (ghost), “Abrir en Mailpit” (secundario)
y overflow.

Tabs: “Vista previa” activa, “Headers”, “Checks 3”, “Adjuntos 1”. Layout de dos columnas: izquierda
65 % con pozo oscuro y lienzo blanco del correo a 600 px, toolbar con ancho desktop/móvil, zoom y
“Actualizar preview”; derecha 35 % con rail sólido: “Checks” (HTML PASS, Links PASS 8/8, Spam SKIP
con razón), “Release” deshabilitado con explicación “Relay deshabilitado. Configura
MP_SMTP_RELAY_*”, y “Metadatos” con Message-ID, tamaño 48 KB, creado, proyecto y corrida en mono.

El rail tiene separadores de 1 px, labels mono y acciones discretas. El correo blanco es el foco.
No glass en el rail ni en el preview. No muestres “delivered”. No agregues gráficos.
```

### L1-3 · Command palette

```text
Misma shell que el Inbox ancla, pero con el fondo atenuado y desenfocado. Genera un overlay de
command palette centrado de 640x480, glass denso al 88 % con borde de luz y sombra profunda. Es la
única capa glass por encima del chrome; no anides glass dentro.

Contenido: input de búsqueda “Buscar mensajes, plantillas o comandos…” con icono de lupa y hint
“esc”. Grupos: “IR A” con Inbox, Runs, Chaos; “ACCIONES” con “Crear proyecto”, “Enviar prueba”,
“Ejecutar escenario”; “MENSAJES RECIENTES” con “Tu voucher está listo · Mi Proyecto” y “Bienvenida a
Mi Proyecto · Mi Proyecto”; “PLANTILLAS” con “Bienvenida · v3”. La fila seleccionada “Ejecutar escenario”
tiene lavado violeta, barra izquierda de 2 px y texto blanco. Footer con hints “↑↓ navegar”, “↵
abrir”, “esc cerrar” en mono. La jerarquía es búsqueda, grupo, fila; sin iconos decorativos grandes.
```

### L1-4 · Inbox vacío

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 del Inbox de Mi Proyecto sin mensajes. No es
una landing: es un empty state de herramienta.

Page header “Inbox” con subtítulo “0 mensajes · esperando el primer correo”. Panel sólido centrado
de 760 px con icono de inbox dentro de un anillo violeta tenue, título “Aún no hay mensajes en
Mi Proyecto”, texto “Envía un correo a 127.0.0.1:1025 con el tag del proyecto. El workbench lo indexará
automáticamente.” Debajo, dos bloques de código copiables: “SMTP 127.0.0.1:1025” y “X-Tags:
wb.project.mi-proyecto”. Luego una lista de 3 pasos: “1. Envía desde tu app”, “2. Espera la indexación”,
“3. Abre el mensaje”. CTA primario “Enviar prueba” y secundario “Abrir Mailpit”. Footer de
capacidades visible. Sin glass en el panel; sin ilustraciones decorativas; sin hero.
```

### L1-5 · Mailpit sin conexión

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 del Inbox con Mailpit caído. El resto de
la UI sigue navegable; no es una pantalla de error completa.

Header del main con chip rojo “Mailpit sin conexión” y punto rojo. Debajo del page header, banner sólido
teñido de rojo con icono de alerta, título “No se puede conectar con Mailpit”, texto “Comprueba que
el contenedor esté arriba y que MAILPIT_API apunte a http://127.0.0.1:8025”, código de error
“MAILPIT_UNREACHABLE” y request ID mono. Acciones “Reintentar” (primario) y “Ver configuración”
(secundario). La lista y el preview muestran skeletons/zonas deshabilitadas; el sidebar y el footer
siguen activos. El banner no es glass; es sólido y con contraste alto. No uses una ilustración de
error ni un modal.
```

## 7. Lote 2 — Proyectos y ajustes

### L2-1 · Proyectos

```text
Misma shell, tokens y design system. Genera una pantalla desktop 1440x1024 de “Proyectos”.

Page header “Proyectos” con subtítulo “3 proyectos en este workspace” y CTA primario “Nuevo
proyecto”. Debajo, una franja sólida de métricas con separadores de 1 px: “3 proyectos”, “12 sin
leer”, “2 runs hoy”, “Mailpit v1.34.1 · conectado”. Sin cards de dashboard.

Tabla sólida con columnas: Proyecto, Slug, Mensajes, Última corrida, Actividad, Acciones. Filas:
“Mi Proyecto” activa con punto ámbar, slug mono “mi-proyecto”, 12 mensajes, última corrida PASS, “hace 2 min”,
badge “Activo”; “Acme” con punto azul, 4 mensajes, última corrida FAIL, “hace 1 h”; “Unassigned” con
punto gris, 2 mensajes, “Sin proyecto”, “hace 3 h”. La fila activa tiene barra izquierda violeta y
lavado tenue. Cabecera mono uppercase de 10 px; filas de 40 px; acciones en iconos. Footer de
capacidades. Sin glass en la tabla; sin cards.
```

### L2-2 · Crear proyecto

```text
Misma shell y tokens. Genera un diálogo modal de 560 px sobre la pantalla de Proyectos, con scrim
oscuro y modal sólido (no glass en el formulario). Título “Nuevo proyecto”, subtítulo “Se creará
workspace/projects/<slug>/project.yaml”.

Campos: Nombre “Mi Proyecto”; Slug “mi-proyecto” con prefijo mono y ayuda “wb.project.mi-proyecto”; Descripción
“Correo transaccional de la agencia”; Color con 8 swatches y el ámbar seleccionado; From por defecto
“no-reply@mi-proyecto.local”; Entorno “dev”. A la derecha, panel de preview “Ingesta” con bloque de
código “X-Tags: wb.project.mi-proyecto” y dirección plus “inbox+wb.project.mi-proyecto@example.test”, ambos
con botón copiar. Validación inline en el slug si está vacío. Footer: “Cancelar” (ghost) y “Crear
proyecto” (primario). Labels arriba, ayudas en muted, foco violeta. Sin glass; sin hero.
```

### L2-3 · Overview de proyecto

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 del proyecto “Mi Proyecto”.

Header: punto ámbar, “Mi Proyecto” 20/600, slug mono “mi-proyecto”, badge “Activo”; acciones “Abrir inbox”
(primario), “Editar” (secundario), overflow. Tabs: “Resumen” activa, “Ingesta”, “Ajustes”,
“Peligro”.

Resumen: franja de métricas “12 mensajes”, “3 sin leer”, “8 assertions”, “última corrida PASS”.
Dos columnas: izquierda 60 % con “Mensajes recientes” (tabla de 3 filas con asunto, de, hora,
estado) y “Runs recientes” (2 filas con run ID mono, escenario, estado, duración); derecha 40 % con
“Ingesta” (bloque de código SMTP y X-Tags), “Capacidades” (Relay off, Spam off, Chaos on, Webhook
off) con badges y acciones “Configurar”, y “Workspace” con ruta “./workspace/projects/mi-proyecto” en
mono. Paneles sólidos, sin glass; sin cards anidadas.
```

### L2-4 · Ajustes y capacidades

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Ajustes”, sección “Capacidades”.

Layout de dos columnas: subnav izquierda de 200 px con “Conexión”, “Capacidades” activa,
“Workspace”, “Retención”, “Apariencia”, “Acerca de”; contenido a la derecha.

Contenido: panel “Mailpit” con URL “http://mailpit:8025”, versión “v1.34.1”, estado “Conectado”
verde, latencia “12 ms”, auth “Sin auth”, botón “Probar conexión”. Panel “Capacidades” con filas:
Message relay FAIL/off con acción “Configurar MP_SMTP_RELAY_*”; Spam checks SKIP/off con “Configurar
SpamAssassin o Rspamd”; Chaos PASS/on con “Gestionar perfiles”; Webhook SKIP/off con “Configurar
MP_WEBHOOK_URL”. Cada fila con icono + label + descripción + acción. Panel “Modo lectura” solo si la
versión es desconocida: banner ámbar “v1.x no validada; acciones destructivas bloqueadas”. Panel
“Workspace” con ruta, proyectos y tamaño de base. Formularios sólidos, labels arriba, sin glass.
```

### L2-5 · Onboarding de primer arranque

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 del primer arranque, sin proyectos.

Sidebar visible pero con secciones vacías/deshabilitadas. Main con panel sólido centrado de 760 px.
Título “Pon en marcha tu workbench”; subtítulo “Tres pasos para capturar tu primer correo”. Stepper
vertical: “1. Mailpit conectado” con check verde, versión y capacidad “Chaos on”; “2. Crea tu primer
proyecto” con campos Nombre “Mi Proyecto” y Slug “mi-proyecto”, y preview “wb.project.mi-proyecto”; “3. Envía tu
primer correo” con bloque de código SMTP y X-Tags (bloqueado hasta crear el proyecto). CTA primario
“Crear proyecto”; secundario “Ver documentación”. Footer de capacidades. Instrumento, no landing:
sin hero, sin ilustración grande, sin marketing.
```

## 8. Lote 3 — Template Lab

### L3-1 · Lista de templates

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Templates”.

Page header “Templates” con subtítulo “Versiones inmutables · preview real · checks” y CTA
“Nueva plantilla”. Toolbar con búsqueda “Buscar plantillas…”, filtros “Todas”, “Publicadas”,
“Borradores” y orden “Actualizadas”.

Tabla sólida: Nombre, Asunto, Versión, Checks, Usada por, Actualizada, Acciones. Filas:
“Bienvenida” con slug mono “welcome”, asunto “Bienvenido a {{product}}”, badge “v3 Borrador”, checks
PASS, “2 fixtures”, “hace 5 min”; “Voucher” v2 Publicada, checks PASS, 1 fixture; “Reset password”
v1 Publicada, checks SKIP, 0 fixtures. La fila “Bienvenida” seleccionada con barra violeta. Cabecera
mono, filas de 40 px, acciones icono. Sin glass en la tabla.
```

### L3-2 · Editor de template

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 del Template Lab para “Bienvenida”.

Header: breadcrumb “Templates › Bienvenida”, título “Bienvenida” 20/600, badge “v3 Borrador”,
acciones “Guardar borrador” (secundario), “Publicar versión” (primario), “Enviar prueba” (ghost).

Tres paneles: izquierda 220 px con lista de plantillas y debajo “Versiones” (v3 Borrador actual, v2
Publicada, v1 Publicada) con timestamps mono; centro flexible con tabs “HTML”, “Texto”, “Variables”,
“Datos” y editor de código oscuro #0c1114 con line numbers y sintaxis contenida (violeta, menta,
ámbar); derecha 380 px con preview blanco del correo “Bienvenido a Mi Proyecto”, toggle Desktop/Móvil,
botón “Actualizar preview” y checks compactos (HTML PASS, Links PASS, Spam SKIP). Debajo del editor,
status bar “HTML · 4.2 KB · UTF-8 · variables 3/3” con acción “Validar”. El preview blanco es el
foco; el editor es sólido, no glass. Sin cards dentro de cards.
```

### L3-3 · Preview y checks

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Preview · Bienvenida v3”.

Header con back, título “Preview · Bienvenida v3”, badge “Borrador”, acciones “Abrir en Mailpit”,
“Enviar prueba”, “Publicar versión”. Layout 65/35: izquierda con pozo oscuro, toolbar de ancho
Desktop/Móvil y zoom, y lienzo blanco del correo de bienvenida; derecha con rail sólido de checks:
“HTML check” PASS con cobertura de clientes y 0 errores; “Link check” PASS con tabla de 8 enlaces
(URL mono, estado 200, tipo); “Spam check” SKIP con razón “SpamAssassin no disponible” y acción
“Configurar”; “Variables” con chips product, userName, voucherCode. El correo es blanco; el rail es
sólido. Sin glass; sin gráficos.
```

### L3-4 · Historial de versiones

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Historial · Bienvenida”.

Header “Historial de versiones” con subtítulo “Las versiones publicadas son inmutables”; acciones
“Comparar” (primario) y “Volver al editor”. Layout de dos columnas: izquierda 60 % con timeline
vertical de versiones: v3 Borrador actual (hash mono, autor, hace 5 min, checks PASS), v2 Publicada
(hash, autor, 2026-12-09, checks PASS), v1 Publicada (hash, autor, 2026-12-08, checks SKIP). Cada
nodo con badge de estado, resumen de cambios y acciones “Ver”, “Comparar”, “Usar en fixture”.
Derecha 40 % con detalle de la versión seleccionada: asunto, variables, archivos, checks y badge
“Publicada”. Sólido, sin glass, sin cards anidadas.
```

### L3-5 · Diff de versiones

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Comparar v2 → v3”.

Header “Comparar v2 → v3” con toggle “Unificado / Lado a lado” y tabs “HTML”, “Texto”, “Asunto”.
Diff viewer de ancho completo sobre fondo #0c1114, line numbers, mono 12 px; adiciones con lavado
verde tenue, eliminaciones con lavado rojo tenue; resumen “+12 −4”. A la derecha o debajo, panel de
“Impacto en checks”: HTML PASS → PASS, Links 8/8 → 9/9, Spam SKIP → SKIP; y “Versión” v2 → v3.
Acciones “Descartar” (ghost) y “Publicar v3” (primario). Sin glass en el diff; sin colores
arcoíris; solo diferencias reales.
```

## 9. Lote 4 — Fixtures, escenarios y runs

### L4-1 · Lista de fixtures

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Fixtures”.

Page header “Fixtures” con subtítulo “Mensajes reproducibles para tus escenarios” y CTA “Nuevo
fixture”. Toolbar con búsqueda y filtros “Todos”, “EML”, “Plantilla”.

Tabla sólida: Nombre, Tipo, Origen, Proyecto, Validación, Último uso, Acciones. Filas:
“invoice-paid” con badge “EML”, origen “message.eml”, validación PASS, último uso “hace 1 h”;
“welcome-real” con badge “Plantilla”, origen “Bienvenida v3”, validación PASS; “voucher-expired” con
badge “Plantilla”, origen “Voucher v2”, validación WARNING con razón “Variable voucherCode
requerida”. Filas de 40 px, cabecera mono, badge de tipo, acciones icono. Sin glass.
```

### L4-2 · Detalle de fixture

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Fixture · invoice-paid”.

Header: back, título “invoice-paid”, badge “EML”, badge “Válido” verde; acciones “Validar”
(secundario), “Enviar a Mailpit” (primario), “Duplicar” (ghost), overflow. Tabs “Definición”,
“Preview”, “Validación”.

Layout 55/45: izquierda con formulario sólido: Nombre, Slug mono, Tipo “EML”, Archivo
“message.eml”, Tamaño “12 KB”, Tags “factura, pago”, From “billing@mi-proyecto.local”, To
“dev@mi-proyecto.local”; derecha con panel de preview: resumen MIME, headers principales en mono, lista de
adjuntos y hash SHA-256. Abajo, panel “Validación” con tres filas PASS: MIME válido, rutas dentro del
workspace, tamaño permitido. Formularios sólidos, labels arriba, sin glass.
```

### L4-3 · Editor de escenario

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Escenario · Checkout completo”.

Header: título “Checkout completo”, badge “Borrador”, “4 pasos”; acciones “Validar” (secundario),
“Ejecutar escenario” (primario), “Guardar” (ghost). Layout de tres columnas: izquierda 260 px con
lista vertical de pasos y drag handles: “1 SEND invoice-paid”, “2 WAIT tag wb.project.mi-proyecto 15s”,
“3 ASSERT voucher”, “4 ASSERT link 200”; botón “Añadir paso”. Centro flexible con editor del paso
seleccionado “ASSERT voucher”: target, operador, esperado, severidad, switch “Detener al fallar”,
notas. Derecha 320 px con “Resumen” (3 fixtures, 4 assertions, ~18 s), “Validación” (3 PASS, 1
WARNING) y “Última corrida” con estado FAIL y duración. Pasos en cards sólidas, no glass; tipografía
densa; estados con icono + label.
```

### L4-4 · Lista de runs

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Runs”.

Page header “Runs” con subtítulo “Evidencia de cada corrida” y CTA “Ejecutar escenario”. Franja de
métricas: “12 runs”, “10 passed”, “1 failed”, “1 error”, “media 8.4 s”. Toolbar con filtros
“Todos”, “Running”, “Passed”, “Failed”, “Error” y búsqueda por run ID.

Tabla sólida: Run ID, Escenario, Proyecto, Estado, Assertions, Duración, Inicio, Rama. Filas:
run_01J8Z9 FAILED 8/9 9.2s “10:42” “main”; run_01J8Z8 PASSED 9/9 7.8s “10:31” “main”;
run_01J8Z7 ERROR 0/9 2.1s “10:18” “feat/checkout”; run_01J8Z6 RUNNING 3/9 “—” “10:45” “main”.
Run ID en mono, estado con badge icono+label, assertions tabular. Sin glass; paginación al pie.
```

### L4-5 · Detalle de run

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Run · run_01J8Z9”.

Header: back, run ID mono 20/600, badge FAIL, escenario “Checkout completo”, proyecto “Mi Proyecto”;
acciones “Reintentar” (primario), “Exportar reporte” (secundario), overflow. Franja de metadatos:
inicio 10:42, duración 9.2 s, rama main, commit a1b2c3d, actor luis, Mailpit v1.34.1.

Dos columnas: izquierda 60 % con timeline vertical de 4 pasos: SEND invoice-paid PASS, WAIT tag
wb.project.mi-proyecto PASS 1.2 s, ASSERT subject_contains “Voucher” PASS, ASSERT link_status 200 FAIL
(expected 200, actual 404). Nodos con icono, timestamps mono, detalle expandible; la línea vertical
es de 1 px. Derecha 40 % con resumen “8 PASS · 1 FAIL · 1 SKIP · 0 ERROR” y barra segmentada; lista
de assertions con filas expandibles; panel “Evidencia” con bloque JSON del fallo. El FAIL usa texto
#f87171, no #dc2626. Sin glass; sin gráficos decorativos.
```

## 10. Lote 5 — Evidencia y operaciones

### L5-1 · Reporte de corrida

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Reporte · run_01J8Z9”.

Header “Reporte de corrida” con badge FAIL y acciones “Exportar JSON”, “Exportar HTML”,
“Reproducir fallo”. Franja de resumen con 5 métricas: 8 PASS, 1 FAIL, 1 SKIP, 0 ERROR, 9.2 s.
Filtros “Todas”, “Pass”, “Fail”, “Skip”, “Error”.

Tabla sólida de assertions: #, Assertion, Target, Expected, Actual, Estado, Evidencia. Filas:
subject_contains “Voucher”, target voucher, expected “contiene Voucher”, actual “contiene Voucher”,
PASS, “Ver”; link_status 200, target voucher, expected 200, actual 404, FAIL, “Ver”; spam_score,
target voucher, expected <5, actual “no disponible”, SKIP, “Ver”. La fila FAIL está expandida y
muestra un bloque de evidencia con la URL y el status. Sin glass; tabla densa y legible.
```

### L5-2 · Comparación de corridas

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Comparar corridas”.

Header “Comparar corridas” con dos selectores “Baseline: run_01J8Z8 (PASSED)” y “Candidata:
run_01J8Z9 (FAILED)”; resumen “1 regresión · 1 mejora · 0 cambios de plantilla”. Tabla de
diferencias: Assertion, Baseline, Candidata, Delta. link_status: 200 → 404, regresión FAIL;
subject_contains: PASS → PASS, sin cambio; spam_score: SKIP → SKIP, sin cambio; html_check: PASS →
PASS, sin cambio. Panel lateral “Impacto”: template v2 → v3, checks 8/8 → 7/9, duración 7.8 s → 9.2
s. Solo diferencias reales; sin gráficos; sin glass.
```

### L5-3 · Chaos

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Chaos” con el modo habilitado y un
lease activo.

Header “Chaos” con badge ámbar “Habilitado” y subtítulo “Fallos SMTP controlados con snapshot y
restauración”. Banner de hazard sólido con rayas diagonales ámbar tenues: “Chaos activo · lease
hasta 14:32 · perfil 451 temporal”; acción “Restaurar ahora”. Formulario sólido: trigger segmented
“Sender / Recipient / Authentication” con Recipient activo; código 451; probabilidad 100 % con
slider; destinatario “dev@mi-proyecto.local”; duración “5 min”; CTA “Aplicar perfil” ámbar. Debajo, dos
paneles “Snapshot antes” y “Snapshot después” con bloques JSON mono. A la derecha, “Auditoría” con
3 eventos y timestamps. Ámbar solo en chaos; el resto del chrome violeta. Sin glass en el formulario.
```

### L5-4 · Release readiness

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Release” con relay deshabilitado.

Header “Release” con badge ámbar “Relay deshabilitado” y subtítulo “El release requiere relay,
allowlist y checks en verde”. Banner sólido: “MessageRelay.Enabled = false. Configura
MP_SMTP_RELAY_* para habilitar release.” con acción “Ver configuración”.

Layout 60/40: izquierda con selector de mensaje “Tu voucher está listo · Mi Proyecto”, destinatarios
allowlist con chips “dev@mi-proyecto.local” y “qa@mi-proyecto.local”, checklist de readiness: assertions PASS,
links PASS, HTML check PASS, spam SKIP con razón, versión de plantilla fijada v3; campo de
confirmación tipada “Escribe RELEASE para confirmar”; CTA “Solicitar release” deshabilitado con
razón. Derecha con panel “Por qué no está disponible” y bloque de código de relay, más nota
“accepted no significa delivered”. Sólido, sin glass; el estado deshabilitado debe ser claro, no
gris sobre gris.
```

### L5-5 · Resultado de release

```text
Misma shell y tokens. Genera una pantalla desktop 1440x1024 de “Release · rel_01J8ZA”.

Header “Release” con badge verde “accepted” (nunca delivered), subtítulo “Mailpit aceptó el relay”;
acciones “Ver mensaje” y “Exportar auditoría”. Franja de metadatos: mensaje, destinatarios, relay,
iniciado, aceptado, request ID mono.

Layout 60/40: izquierda con timeline “requested → accepted” y detalle del relay; tabla de auditoría
con actor, acción, timestamp, resultado; derecha con “Checks antes/después” (HTML PASS → PASS, Links
8/8 → 8/8, Spam SKIP → SKIP) y nota destacada “accepted no es delivered; no hay confirmación de
entrega”. Sólido, sin glass; verde solo en el estado accepted y los checks pass; sin celebrar con
confeti ni hero.
```

## 11. Lote 6 — Móvil (opcional)

Crea un proyecto **App** separado, frame 390x844. No mezcles frames móviles en el proyecto Web. La
shell se traduce: header de 56 px dentro del main, sidebar en drawer de altura completa, lista y
detalle en dos vistas, acciones sticky abajo.

### L6-1 · Inbox móvil

```text
Genera una pantalla móvil 390x844 de Mailpit Workbench, Inbox de Mi Proyecto. Header del main de 56 px
con hamburger, “Mi Proyecto”, chip de Mailpit compacto y icono de búsqueda. Page header “Inbox” con
subtítulo “12 mensajes · 3 sin leer” y acción “Enviar prueba” en icono. Búsqueda de ancho completo y
chips horizontales “Todos”, “No leídos”, “Con adjuntos”.

Lista de mensajes a ancho completo, filas de 64 px: asunto 14/600, remitente y snippet 12 muted,
hora mono 10, punto violeta de no leído, tag mono. Fila “Tu voucher está listo” seleccionada con
barra violeta. Footer compacto “Mailpit v1.34.1 · relay off” o solo estado en el header. Sin
inspector; al tocar una fila se abre el detalle. Sin glass en la lista; sin FAB.
```

### L6-2 · Mensaje móvil

```text
Genera una pantalla móvil 390x844 del mensaje “Tu voucher está listo”. Header con back, asunto
truncado y overflow. Cabecera con remitente, fecha y tags mono. Tabs horizontales “Vista previa”,
“Headers”, “Checks”. Lienzo blanco del correo a ancho completo con padding 16 px; toolbar compacta
con Desktop/Móvil y zoom. Debajo, acordeón “Checks” con HTML PASS, Links PASS, Spam SKIP. Barra
inferior sticky con “Marcar no leído”, “Descargar” y “Más”. Sin glass en el correo; sin scroll
horizontal; targets de 44 px.
```

### L6-3 · Run detail móvil

```text
Genera una pantalla móvil 390x844 de “Run · run_01J8Z9”. Header con back, run ID truncado y badge
FAIL. Franja de metadatos en dos líneas: escenario, proyecto, duración, rama. Timeline vertical de
pasos a ancho completo: SEND PASS, WAIT PASS, ASSERT subject PASS, ASSERT link FAIL; cada paso con
timestamp mono y detalle expandible. Debajo, resumen “8 PASS · 1 FAIL · 1 SKIP” y lista de
assertions. Barra inferior sticky “Reintentar” y “Exportar”. Sin glass en la timeline; FAIL en
#f87171; sin gráficos.
```

## 12. Prompts de refinamiento

Úsalos después de generar, no los mezcles con un cambio de layout. Un prompt, un cambio.

### 12.1 Corregir exceso de glass

```text
Reduce el glass: deja vidrio ahumado solo en sidebar y main; el header del main es parte de su
superficie y se separa con un borde inferior de 1 px. Convierte la lista de mensajes, el inspector,
las tablas, los formularios, el editor y el preview de correo en superficies sólidas #1c2a2d con
borde 1 px #2e4145. Elimina cualquier glass dentro de glass. Mantén el borde superior de luz y la
sombra corta solo en el chrome.
```

### 12.2 Corregir contraste

```text
Sube el contraste: el texto principal debe ser #ffffff; el secundario #9db4b9; el texto acentuado
#b4abff. No uses #7561d4 como texto sobre oscuro ni #dc2626 como texto sobre oscuro; usa #f87171
para FAIL. Los estados deben llevar icono + label + color. Los bordes de inputs deben ser #6a8288.
El foco debe ser un anillo violeta de 2 px con offset 2 y halo tenue.
```

### 12.3 Corregir densidad

```text
Aumenta la densidad: filas de tabla de 40 px, cabecera de 32 px, títulos de página de 20 px, cuerpo
de 13.5 px, labels mono de 10 px. Reduce el padding vertical de las cards a 16 px y el gap entre
paneles a 12 px. Elimina los espacios vacíos grandes y las cards de marketing. La pantalla debe
verse como una herramienta, no como una landing.
```

### 12.4 Corregir navegación

```text
Mantén el shell exacto: dos islas de altura completa con 8 px de margen exterior y 16 px entre
ellas; sidebar de 240 px colapsable a 56 px y main glass con header de 56 px integrado, contenido
máximo de 1180 px y footer de capacidades visible. El colapso del sidebar vive en el header del
main. El sidebar tiene switcher de proyecto, grupos WORKSPACE y OPERATIONS, e item activo con barra
izquierda violeta de 2 px, lavado #231f38 y borde tenue. No cambies la navegación entre pantallas.
```

### 12.5 Corregir estados

```text
Unifica el lenguaje de estados: PASS verde #04ab62 con check; FAIL #f87171 con x; SKIP #9db4b9 con
minus; ERROR #d29922 con triangle; RUNNING #7561d4 con pulso; QUEUED #9db4b9 con clock; CHAOS
#d29922 con rayas y rayo. Todos con icono + texto + color. Nunca solo color. Un check no disponible
es SKIP con razón, nunca PASS. Release máximo accepted, nunca delivered.
```

### 12.6 Corregir copy

```text
Traduce toda la UI a español neutro. Mantén en inglés y mono los IDs, tags, headers, nombres de
estados del dominio y código. Elimina emojis, signos de admiración, “New ✨” y lenguaje de
marketing. Usa copy directo de desarrollador: “12 mensajes · 3 sin leer”, “Relay deshabilitado”,
“Envía un correo a 127.0.0.1:1025 con el tag wb.project.mi-proyecto”. No uses “delivered”.
```

### 12.7 Convertir a móvil

```text
Convierte esta pantalla a móvil 390x844. Mantén los tokens y el lenguaje visual. Header del main de
56 px con hamburger y título; sidebar en drawer de altura completa; contenido en una columna; filas
de lista de 64 px; acciones principales en una barra inferior sticky; preview de correo a ancho
completo; tabs horizontales con scroll. Sin scroll horizontal, sin FAB, sin glass en la lista.
```

## 13. QA visual antes de exportar

Marca cada punto en todas las pantallas. Si algo falla, usa el prompt de refinamiento correspondiente.

### 13.1 Shell y layout

- [ ] Dos islas de altura completa: sidebar y main con 8 px de margen exterior y 16 px entre ellas.
- [ ] Header de 56 px dentro del main con colapso del sidebar, breadcrumb, estado de Mailpit, ⌘K y tema.
- [ ] Sidebar de 240 px (56 px colapsado) con proyecto, WORKSPACE, OPERATIONS y footer con Settings.
- [ ] Main con contenido máximo 1180 px y footer de capacidades visible.
- [ ] Bandeja con lista 360, preview flexible e inspector 320.
- [ ] En móvil: drawer de altura completa, dos vistas, barra inferior; sin scroll horizontal.

### 13.2 Glass y luz

- [ ] Glass solo en sidebar, main y overlays; el header es parte de la superficie del main.
- [ ] Sin glass en tablas, formularios, código, preview, chips o badges.
- [ ] Sin glass dentro de glass.
- [ ] Borde superior de luz de 1 px en el chrome.
- [ ] Glow solo en foco, CTA, nav activo y puntos de estado.
- [ ] Blobs y rejilla al 10–16 % de opacidad, sin lavar el texto.
- [ ] Fallback opaco del glass definido.

### 13.3 Contraste y color

- [ ] Texto normal ≥4.5:1 sobre su fondo real.
- [ ] No hay #7561d4 como texto sobre oscuro.
- [ ] No hay #dc2626 como texto sobre oscuro.
- [ ] FAIL usa #f87171; PASS usa #04ab62; WARNING #d29922.
- [ ] Un solo acento violeta; sin cyan, sin arcoíris.
- [ ] Estados con icono + texto + color, nunca solo color.
- [ ] Canvas de correo blanco y legible.

### 13.4 Tipografía y densidad

- [ ] Outfit en UI y títulos; JetBrains Mono solo en datos técnicos.
- [ ] Título de página 20 px; sección 14 px; cuerpo 13.5 px.
- [ ] Labels mono 10 px uppercase con tracking .14em.
- [ ] Filas de tabla de 40 px; cabecera 32 px.
- [ ] Sin serif, sin emojis, sin iconos 3D.

### 13.5 Componentes y estados

- [ ] Tablas sólidas con cabecera mono, hover, selección y paginación.
- [ ] StatusBadge de 26 px con icono + label.
- [ ] Command palette glass denso, búsqueda arriba y hints de teclado.
- [ ] Empty state con siguiente paso y código copiable.
- [ ] Error state con código, acción y request ID.
- [ ] Loading con skeleton que replica la geometría, no spinner suelto.
- [ ] Confirmación tipada para acciones destructivas.
- [ ] Release muestra accepted o failed; nunca delivered.

### 13.6 Copy y accesibilidad

- [ ] UI en español neutro; IDs y código en inglés/mono.
- [ ] Copy de desarrollador, sin marketing ni emojis.
- [ ] Términos del dominio consistentes: proyecto, bandeja, plantilla, versión, fixture,
      escenario, corrida, assertion, check, lease, chaos, release.
- [ ] Foco visible de 2 px con offset.
- [ ] Navegación por teclado y atajos j/k, Enter, u, r, ?, ⌘K.
- [ ] Iframe de correo con título descriptivo.
- [ ] prefers-reduced-motion respetado.
- [ ] 320 px sin scroll horizontal; zoom 200 %.

## 14. Referencias

- DESIGN.md de este repositorio: contrato visual normativo.
- Stitch: Effective Prompting — <https://stitch.withgoogle.com/docs/learn/prompting/>
- Stitch: DESIGN.md specification — <https://stitch.withgoogle.com/docs/design-md/specification/>
- Stitch: Design systems — <https://stitch.withgoogle.com/docs/sdk/design-systems/>
- Stitch: Design modes — <https://stitch.withgoogle.com/docs/learn/design-modes/>
- Stitch: Device types — <https://stitch.withgoogle.com/docs/learn/device-types/>
- Mailpit contract — docs/mailpit-contract.md.
- Domain model — docs/domain-model.md.
- Product — docs/product.md.
