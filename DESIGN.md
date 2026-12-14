---
version: alpha
name: Mailpit Workbench — Instrument Glass
description: "Un control room oscuro y luminoso para probar correo en local: chrome de vidrio ahumado, planos de datos sólidos, bandeja maestro-detalle con inspector bajo demanda y luz violeta de señal."
colors:
  primary: "#7561d4"
  primary-hover: "#6851c3"
  secondary: "#9db4b9"
  tertiary: "#b4abff"
  neutral: "#101f22"
  background: "#101f22"
  background-deep: "#0b1618"
  surface: "#1c2a2d"
  surface-raised: "#223236"
  surface-inset: "#0c1114"
  on-surface: "#ffffff"
  text-muted: "#9db4b9"
  text-disabled: "#6f858a"
  border: "#3b4f54"
  border-strong: "#6a8288"
  accent-soft: "#231f38"
  success: "#04ab62"
  warning: "#d29922"
  error: "#DC2626"
  error-text: "#f87171"
  info: "#38bdf8"
  chaos: "#d29922"
  mail-canvas: "#ffffff"
  code-bg: "#0c1114"
  glass-smoke: "#0b1018"
  glass-border: "#94a3b8"
  project-1: "#df7e7f"
  project-2: "#d78951"
  project-3: "#b69d3a"
  project-4: "#6cb26f"
  project-5: "#00b5b5"
  project-6: "#58a5e4"
  project-7: "#9e91e4"
  project-8: "#c882c2"
typography:
  page-title:
    fontFamily: Outfit
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.02em
  section-title:
    fontFamily: Outfit
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: Outfit
    fontSize: 13.5px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Outfit
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
  label-mono:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0.14em
  table-header:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0.12em
  mono-id:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0.02em
  code:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
  metric:
    fontFamily: Outfit
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.02em
  dialog-title:
    fontFamily: Outfit
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.3
rounded:
  sm: 6px
  md: 9px
  lg: 12px
  xl: 14px
  2xl: 18px
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
  shell-gap: 8px
  topbar-height: 56px
  sidebar-width: 240px
  sidebar-collapsed: 56px
  row-height: 40px
  content-max: 1180px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 34px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 34px
  button-ghost:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.md}"
    padding: 10px
    height: 32px
  button-destructive:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 34px
  input:
    backgroundColor: "{colors.surface-inset}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 10px
    height: 34px
  search:
    backgroundColor: "{colors.surface-inset}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 10px
    height: 34px
  nav-item-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    height: 36px
  status-badge:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.full}"
    padding: 8px
    height: 26px
  table-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    height: 40px
  inbox-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    height: 68px
  card-solid:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: 16px
  inspector-drawer:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 8px
  glass-chrome:
    backgroundColor: "{colors.glass-smoke}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: 12px
  overlay-glass:
    backgroundColor: "{colors.glass-smoke}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.2xl}"
    padding: 16px
  code-block:
    backgroundColor: "{colors.code-bg}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 12px
  page-header:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-surface}"
    height: 56px
---

# Mailpit Workbench — Instrument Glass

## Overview

Mailpit Workbench es una herramienta local para desarrolladores que convierte un Mailpit compartido en una bandeja legible por proyecto. Los tags `wb.project.*` de Mailpit son los proyectos; el workbench los usa como filtros y no mantiene un registro paralelo. La UI debe sentirse como un **control room nocturno**: precisa, densa, calmada y luminosa, no como una landing ni como un dashboard genérico de SaaS.

En desktop, Inbox es **lista + mensaje**: la lista ocupa una columna redimensionable y el mensaje se lee al lado sin perder el contexto. En móvil, la lista y el mensaje se alternan. El inspector no compite por el espacio: se abre bajo demanda como drawer lateral.

La dirección visual se llama **Instrument Glass**. El chrome de la aplicación —topbar, sidebar y superficie principal— es vidrio ahumado sobre un fondo verde-azulado profundo con una rejilla enmascarada y dos luces violeta/índigo muy suaves. Los datos —tablas, formularios, código, inspector y preview de correo— viven en **planos sólidos** para que se lean sin esfuerzo. La luz es direccional: un borde superior de 1 px, un brillo interior y halos cortos en el acento violeta. El vidrio no es decoración: marca la jerarquía del chrome y desaparece donde importa el dato.

El resultado es una herramienta moderna y profesional para desarrolladores: alta densidad, contraste real, estados explícitos y un único acento violeta que funciona como señal. Nada de neón, nada de vidrio sobre vidrio, nada de gradientes de marketing. Tampoco es un clon de la UI de Mailpit ni de la marca de otra consola: la geometría de islas es una referencia, la identidad es propia.

> **Corte actual (2026-12-10): Inbox-first.** Implementado: shell con Sidebar, tag rail, bandeja, mensaje, headers, fuente resaltada, adjuntos, marcado de leído y borrado con alcance. Marcar como no leído no está disponible con Mailpit v1.34.1: su API acepta `Read:false` con IDs pero no lo persiste. Fuera: proyectos CRUD, plantillas, fixtures, escenarios, runs, checks, chaos, release, auth y configuración de Mailpit. Las secciones de este documento que mencionan esas capacidades son contratos de fases futuras, no UI actual.
>
> **Actualización (2026-12-11): plan S0–S11 implementado.** Ya existen Ajustes (Apariencia, Bandeja, Mailpit, Entrega, Checks, Tags, Chaos, Acerca de), tab Checks, composer, release a SMTP, editor de tags, administración global de tags, banner de chaos, preferencias locales y lazy loading. La descripción histórica anterior se conserva; las superficies nuevas siguen el contrato Instrument Glass y las enmiendas detalladas de tokens/componentes quedan pendientes de revisión.

## Colors

La paleta es dark-first y de bajo ruido. El fondo es un verde-azulado profundo, no negro puro; las superficies son sólidas y ligeramente más claras; el violeta es el único acento interactivo. El canvas del correo es blanco puro y queda fuera del tema del shell.

- **Background (#101f22):** fondo de la aplicación y de la página.
- **Background deep (#0b1618):** sidebar y zonas hundidas del shell.
- **Surface (#1c2a2d):** tablas, paneles, formularios e inspector.
- **Surface raised (#223236):** hover de filas, cabeceras de tabla y controles elevados.
- **Surface inset (#0c1114):** inputs, editor de código, pozos de preview y bloques de evidencia.
- **On-surface (#ffffff):** texto principal.
- **Text muted (#9db4b9):** metadatos, ayudas y texto secundario.
- **Text disabled (#6f858a):** solo estados deshabilitados; nunca texto de lectura.
- **Border (#3b4f54):** separadores decorativos de 1 px.
- **Border strong (#6a8288):** bordes de inputs, controles y límites interactivos.
- **Primary (#7561d4):** relleno de CTA, foco, selección y barra activa.
- **Primary hover (#6851c3):** hover del CTA primario.
- **Tertiary / accent text (#b4abff):** texto acentuado, iconos activos y enlaces sobre oscuro.
- **Accent soft (#231f38):** lavado de selección y fondo de nav activo.
- **Success (#04ab62):** PASS, healthy, conectado.
- **Warning (#d29922):** atención, SKIP no; SKIP es neutro.
- **Error (#DC2626):** relleno de acciones destructivas y FAIL.
- **Error text (#f87171):** texto de FAIL sobre oscuro; nunca el rojo de relleno como texto.
- **Info (#38bdf8):** información neutral y estados de sistema.
- **Chaos (#d29922):** chaos activo, siempre con patrón rayado y icono de rayo.
- **Mail canvas (#ffffff):** iframe de correo, siempre blanco.
- **Code bg (#0c1114):** editor y bloques de código.

Los ocho colores de proyecto —project-1 a project-8— se usan solo como punto de 6 px, barra de 2 px o borde de tag. Nunca como fondo grande, nunca como texto, nunca como único portador de significado.

### Contraste

El contraste se valida sobre el fondo real compuesto, no sobre el token aislado. Estas parejas son el mínimo aceptado:

| Pareja | Ratio | Uso |
|---|---:|---|
| #ffffff sobre #101f22 | 16.9:1 | Texto principal |
| #9db4b9 sobre #101f22 | 7.8:1 | Texto secundario |
| #ffffff sobre #1c2a2d | 14.8:1 | Texto en paneles |
| #9db4b9 sobre #1c2a2d | 6.8:1 | Metadatos en paneles |
| #b4abff sobre #101f22 | 8.2:1 | Texto acentuado |
| #f87171 sobre #101f22 | 6.1:1 | Texto FAIL |
| #04ab62 sobre #1c2a2d | 4.9:1 | Texto PASS |
| #d29922 sobre #1c2a2d | 5.9:1 | Texto WARNING |
| #ffffff sobre #7561d4 | 4.75:1 | Texto de CTA primario |
| #ffffff sobre #dc2626 | 4.83:1 | Texto de CTA destructivo |

Reglas duras:

- **Nunca** usar #7561d4 como texto sobre #101f22: 3.56:1. Para texto, usar #b4abff.
- **Nunca** usar #dc2626 como texto sobre oscuro: 3.50:1. Para texto, usar #f87171.
- **Nunca** usar #6f858a para texto que deba leerse; solo disabled.
- El foco usa el acento con un halo; el borde interactivo usa border-strong.
- En modo claro, el texto es #0f1917 sobre #f0f6f4 (16.4:1), el muted es #5a736c (4.7:1) y el error de texto es #b91c1c (5.9:1).

## Typography

Outfit para toda la UI, títulos y cuerpo. JetBrains Mono solo para datos que realmente son técnicos: IDs, tags, headers de correo, timings, código, valores tabulares y labels de sección. No hay serif en la aplicación. El correo dentro del iframe conserva su propia tipografía y no hereda la del shell.

| Token | Tamaño / peso | Uso |
|---|---|---|
| page-title | 20 px / 600 / -0.02em | Título de página |
| section-title | 14 px / 600 | Título de panel o sección |
| body | 13.5 px / 400 / 1.5 | Texto de interfaz |
| body-sm | 12 px / 400 | Ayudas y metadatos |
| label-mono | 10 px / 500 / uppercase / 0.14em | Labels de navegación y grupos |
| table-header | 10 px / 500 / uppercase / 0.12em | Cabecera de tabla |
| mono-id | 11 px / 400 / 0.02em | IDs, tags, timings |
| code | 12 px / 400 / 1.5 | Código y headers |
| metric | 24 px / 600 / tabular | Números de resumen |
| dialog-title | 16 px / 600 | Título de diálogo |

La escala es densa: el título de página no pasa de 20–24 px, las filas de tabla miden 40 px y las etiquetas mono no se usan como decoración. Los asuntos de correo y el cuerpo de la UI usan Outfit; los IDs y tags usan JetBrains Mono.

## Layout

La referencia desktop es 1440 × 1024. El contenedor es h-svh con overflow oculto. El page header y la toolbar son fijos; el `wb-main__content` no scrollea como bloque. Solo scrollean las áreas de datos: la lista, el preview, headers, fuente y adjuntos. La shell usa el `Sidebar` de shadcn: 240 px expandida y 56 px colapsada. El topbar de 56 px vive dentro del main. El contenido del main se limita a 1180 px y se centra, con padding de 16–24 px.

Dentro del main:

- Page header de Inbox: título de 20 px, meta con el tag activo y conteos, y acciones a la derecha. Sin hero, sin eyebrow gigante.
- Toolbar: solo búsqueda; 36 px de alto. Los filtros de estado, el orden y el refresco duplicado quedan fuera de este corte.
- Contenido: dos paneles sólidos con separador redimensionable y 8 px de aire a cada lado del separador; 12 px de separación del header.
- El estado de Mailpit y la dirección SMTP (etiquetada y con acción de copiar) viven en el footer de la sidebar; no hay footer de capacidades duplicado.

La bandeja en desktop es **lista + mensaje**:

- La lista muestra remitente, asunto, snippet, tag de proyecto, adjunto, tamaño y hora en formato de 12 horas. Es una columna de ~32 % con mínimo de 24 %.
- El mensaje se lee al lado; no se sustituye la lista. La cabecera del mensaje trae asunto, remitente, fecha larga de 12 horas y tamaño, tags y acciones.
- El inspector se abre bajo demanda desde `Más acciones → Inspector`, como `Sheet` lateral sobre un scrim.
- La vista de mensaje conserva tabs de `Vista previa`, `Headers` y `Adjuntos`, selector de fuente, toggles de dispositivo y refresh del preview. Checks queda fuera de este corte.
- En móvil, la lista y el mensaje se alternan; el botón volver vive en la cabecera del mensaje.
- La paginación vive en el footer de la lista: 50/100/200 por página sobre la ventana cargada de Mailpit, sin cursor falso.

Las pantallas de datos no se convierten en una cuadrícula de cards. Se usan tablas, listas, timelines y paneles sólidos. Los formularios se agrupan en secciones con labels, no en cards flotantes.

## Elevation & Depth

Hay cuatro capas y no se mezclan:

1. **Page field (fondo):** rejilla de 64 px enmascarada y dos blobs violeta/índigo con blur de 90 px y opacidad 0.10–0.16.
2. **Chrome glass:** topbar, sidebar y main. Vidrio ahumado, blur de 10 px, saturación 115 %.
3. **Planos de datos:** tablas, formularios, inspector, código, preview. Superficie sólida, borde de 1 px, sin blur.
4. **Overlays:** diálogos, dropdowns, `Sheet` del inspector y toasts. Una capa por encima del chrome, con opacidad alta y sombra profunda.

Receta del glass:

- Fondo: gradiente vertical de rgba(20, 28, 44, 0.72) a rgba(7, 11, 20, 0.62).
- Blur: 10 px, saturate(115 %). Fallback opaco: #0f171c.
- Borde: 1 px rgba(148, 163, 184, 0.18).
- Highlight: inset 0 1px 0 rgba(255, 255, 255, 0.08).
- Sombra: 0 18px 50px rgba(0, 0, 0, 0.28).
- Radio: 14 px.

Receta de superficie sólida:

- Fondo: #1c2a2d o #223236.
- Borde: 1 px #2e4145.
- Sin sombra o con una sombra muy corta.
- Radio: 12 px.
- Hover de fila: #223236; selección: lavado violeta al 10 % con barra izquierda de 2 px.

Reglas de luz:

- La luz clave viene de arriba a la izquierda; el ambiente violeta, de abajo a la derecha.
- El borde superior de 1 px es la firma del sistema; no es un glow.
- El glow se reserva para foco, CTA primario, nav activo y punto de estado. Nunca para texto, tablas o cards completas.
- Sin glass dentro de glass. Sin glass en tablas, formularios, código, preview de correo, chips o badges.
- Sin halos neón ni sombras de color grandes. La profundidad viene del contraste y del borde, no del blur.

## Shapes

La forma es contenida y técnica. Botones e inputs: 9 px. Paneles y cards: 12 px. Islas del shell: 14 px. Diálogos: 18 px. Badges y pills: full. No se mezclan esquinas rectas y muy redondeadas en la misma vista. Evitar el exceso de pills: solo estados, tags y filtros.

## Components

- **Shell:** topbar, sidebar y main son islas glass; el contenido interior es sólido. La shell usa `SidebarProvider` + `SidebarInset` de shadcn; no hay barra de navegación de módulos.
- **Topbar:** 56 px; trigger de sidebar; breadcrumb `Mailpit › tag activo`; chip de Mailpit con punto + versión; toggle de tema. Sin avatar ni menú de usuario.
- **Sidebar:** 240 px expandida, 56 px colapsada a iconos. Header con marca; grupo `Bandejas` con `Todos`, los tags `wb.project.*` y `Sin proyecto`; conteo por tag; tooltip en modo icono; footer con estado de Mailpit, SMTP y `Abrir Mailpit`. Sin Settings ni command palette.
- **Botones:** primario violeta con texto blanco, highlight interior y sombra corta violeta; secundario sólido con borde; ghost transparente; destructivo rojo; icon button de 28–34 px. Alturas 28/32/34 px. Foco de 2 px con offset 2 y halo.
- **Inputs:** fondo inset, borde border-strong, label arriba, ayuda y error asociados; focus con anillo violeta; los campos técnicos usan mono. Sin glass.
- **Tablas:** superficie sólida; cabecera mono uppercase de 10 px; filas de 40 px; hover y selección; checkbox a la izquierda; acciones a la derecha; paginación en el footer. Nunca glass.
- **Tabs:** underline con indicador de acento (o pill con borde de acento); 28–36 px de alto; sin glass.
- **StatusBadge:** 26 px, pill, icono de 12 px + label mono de 10 px + color semántico. PASS, FAIL, SKIP, ERROR, RUNNING, QUEUED, CHAOS. Nunca solo color.
- **StatusDot:** 6 px; halo de 3 px solo en running o healthy; sin animación salvo running.
- **Paneles:** surface sólida, header de 40 px, título de sección y acción; sin card dentro de card.
- **InboxList:** panel sólido con `ScrollArea`; header con label `Mensajes` y conteo; filas de 68 px (76 px con snippet de dos líneas en ≥900 px); separadores de 1 px; footer con rango, páginas y selector 50/100/200. Estado vacío con `Empty`.
- **MessageDetail:** panel de mensaje con cabecera propia: asunto, remitente/fecha/tamaño, tags y acciones (marcar leído, más acciones, eliminar). El preview ocupa el resto del panel. Marcar no leído aparece deshabilitado con la razón mientras Mailpit v1.34.1 no persista ese estado.
- **InspectorDrawer:** `Sheet` lateral de shadcn, panel sólido, scrim tenue. Se abre desde `Más acciones → Inspector`, cierra con Escape o clic en el scrim. No reserva columna permanente.
- **CodeBlock:** fondo code-bg, borde, copiar y descargar; HTML fuente con resaltado `highlight.js` (violeta, menta, ámbar); texto plano en mono; sin ejecutar. En Ajustes se reutiliza para comandos de arranque de Mailpit, con tabs `Binario`/`Docker` y copia, sin resaltado ni ejecución.
- **MailPreview:** pozo oscuro con un lienzo blanco de correo centrado; toolbar con tabs `Vista previa`, `Headers` y `Adjuntos`, selector de fuente `Renderizado/HTML fuente/Texto`, toggles desktop/tablet/mobile y refresh. Iframe con título descriptivo y sandbox; recursos remotos bloqueados por CSP. Abrir el mensaje marca leído y muestra un toast; Deshacer no está disponible porque Mailpit v1.34.1 no persiste el estado no leído. Los adjuntos se descargan; nunca se ejecutan.
- **RunTimeline:** línea vertical de 1 px, nodos de estado, timestamps mono, detalle expandible; el paso running pulsa; aria-live polite.
- **AssertionMatrix:** tabla con esperado, actual, estado y evidencia; fila expandible; filtros por estado; sin gráficos decorativos.
- **DiffViewer:** lado a lado o unificado; fondo code-bg; adiciones verde tenue, eliminaciones rojo tenue; mono; resumen +N −N.
- **CommandPalette:** overlay glass de 88 % de opacidad, 640 px, búsqueda arriba, grupos, fila seleccionada con lavado violeta, hints de teclado; una sola capa de glass.
- **Banners:** capability, error y read-only; superficie sólida teñida, icono + texto + acción; no modal salvo bloqueo real.
- **EmptyState:** panel sólido con icono en anillo, título, explicación y siguiente paso concreto; código copiable si aplica; sin ilustraciones decorativas.
- **ErrorState:** código de error, mensaje, request ID mono y acción concreta; el resto de la UI sigue navegable.
- **ConfirmDialog:** título, consecuencia, campo de confirmación tipada cuando es destructivo, CTA destructivo deshabilitado hasta coincidir.
- **BulkActionBar:** barra flotante inferior, sólida, con conteo, acciones y cancelar; no glass.
- **Toasts:** esquina inferior derecha, sólidos, 4 s, con acción Undo cuando aplica.
- **ProjectSwitcher:** fila de 44 px con punto de color, nombre, slug mono y chevron; lista con proyectos y Unassigned; no auto-crear proyectos.

### Component Kit files

Styled HTML sticker sheets in `components/`, with `<!-- COMPONENT: name -->`
comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

### Do

- Usar glass solo en el chrome y en overlays; una capa, nunca anidada.
- Mantener los datos en superficies sólidas y con contraste alto.
- Usar el violeta como señal: CTA, foco, nav activo, selección y running.
- Reservar el glow para foco, CTA, nav activo y puntos de estado.
- Usar icono + texto + color para cada estado.
- Mantener la densidad: tablas de 40 px, filas de bandeja de 68–76 px, títulos de 20 px, labels mono de 10 px.
- Mantener un único foco de datos: la lista o el detalle, nunca ambos compitiendo por el ancho.
- Mostrar capacidades reales y acciones concretas cuando algo no está disponible.
- Usar español neutro y términos del dominio.
- Diseñar primero la pantalla ancla de Inbox y reutilizar su gramática.

### Don't

- No usar glass en tablas, formularios, código, previews, chips o badges.
- No anidar glass dentro de glass ni usar glass a pantalla completa.
- No usar gradientes de marketing, texto con gradiente ni neón ciberpunk.
- No usar #7561d4 como texto sobre oscuro ni #dc2626 como texto sobre oscuro.
- No usar un dashboard de cards genérico ni un hero.
- No usar serif, emojis, avatares de personas, fotos de stock ni ilustraciones 3D.
- No usar “delivered”: el máximo es “accepted”.
- No ocultar un check deshabilitado como si hubiera pasado.
- No usar más de un acento ni más de una dirección de luz.
- No usar animaciones ornamentales ni pulsos fuera de running.
- No reservar una columna permanente para el inspector: se abre bajo demanda.
- No llenar la toolbar de la lista con filtros, orden o refrescos duplicados en este corte.
- No inventar métricas, gráficos o estados que el producto no tiene.
- No copiar la UI, el logo o la mascota de Mailpit ni de otras herramientas; el acento es violeta, no cyan.

## Iconography

Iconos lineales de 16 px, stroke 1.5, estilo Lucide. 12 px dentro de badges y chips. Sin emojis, sin iconos 3D, sin mascotas. El punto de proyecto es un círculo de 6 px, no un icono. Los iconos de estado siempre acompañan a un label.

## Motion

- Escala: fast 120 ms, row 100 ms, overlay 180 ms, screen 220 ms, page 240 ms; easing `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Hover de fila y barra de selección: 100 ms.
- Glass hover: 200 ms.
- Entrada de página: 240 ms, opacidad y 8 px de desplazamiento; sin animación de salida.
- Vista móvil lista ↔ detalle: 220 ms, fade y 12 px de desplazamiento direccional; sin animación de salida.
- Contenido de tabs: 180 ms, fade y 4 px; el iframe del preview entra con fade.
- Entrada de filas de la lista: 160 ms con stagger limitado a 8 x 16 ms (tope 288 ms), solo las 10 primeras.
- Aviso de mensaje nuevo: tinte violeta al 8 % que se desvanece en 700 ms, solo cuando llegan 1-3 mensajes.
- Copiado: el icono entra con zoom en 140 ms.
- Refresh: el icono gira mientras carga.
- Shimmer de skeleton: barrido por transform en 1.4 s.
- Press de botones: scale 0.98 con `motion-safe`.
- Divisor de paneles: 120 ms al hover y al arrastrar.
- Inspector drawer: entrada y salida de 180 ms con slide horizontal + fade; el scrim acompaña con fade.
- Running: pulso de 1.6 s solo en el punto de estado.
- Overlays: 150-200 ms.
- prefers-reduced-motion: duracion 0 y una sola iteracion para animaciones, transiciones y pulsos; sin desplazamientos ni slide.

Sin animaciones ornamentales. El movimiento comunica progreso, cambio de vista o foco.

## States

| Estado | Color | Icono | Regla |
|---|---|---|---|
| PASS | #04ab62 | check | Éxito verificado |
| FAIL | #f87171 texto / #DC2626 relleno | x | Assertion fallida |
| SKIP | #9db4b9 | minus circle | Omitido con razón; no cuenta como pass |
| ERROR | #d29922 | triangle | Infraestructura o timeout |
| RUNNING | #7561d4 | pulso | En curso; aria-live |
| QUEUED | #9db4b9 | clock | Esperando lease |
| CHAOS | #d29922 + rayas | zap | Chaos activo, con patrón |
| PRUNED | #9db4b9 | slash | Mensaje podado por Mailpit |
| UNASSIGNED | #9db4b9 | inbox | Sin proyecto; nunca auto-crear |

Estados de release: requested (neutro), accepted (verde), failed (rojo). Nunca delivered.

Carga: skeleton que replica la geometría final; nunca spinner suelto. Vacío: explica el siguiente paso. Error: código, acción y request ID. Capacidad no disponible: se muestra como no disponible con la acción concreta, nunca como pass. Modo lectura: banner persistente y acciones destructivas bloqueadas.

Una corrida en curso muestra un indicador en la topbar y la timeline, pero no bloquea la navegación. Si chaos está activo, el shell muestra un banner hazard persistente y el footer lo refleja; el aviso no desaparece al cambiar de pantalla.

## Data Display

Las tablas y matrices son el corazón del producto. Números tabulares, timings mono, IDs truncados con copia, tags como chips mono pequeños. Las filas seleccionadas usan barra izquierda violeta, no fondo saturado. Las cabeceras son sticky.

La bandeja pagina sobre la ventana cargada de Mailpit (500 mensajes por defecto) con páginas de 50/100/200. No hay cursor falso ni paginación infinita: el footer muestra `inicio–fin de total` y deshabilita los extremos.

Los timelines muestran pasos con estado, hora y detalle; el paso activo es el único que pulsa. Los diffs muestran solo diferencias reales. Los checks muestran icono + label + evidencia. No se inventan gráficos, sparklines ni métricas decorativas.

## Accessibility

- Texto normal ≥4.5:1; texto grande y foco ≥3:1.
- Foco visible de 2 px con offset 2 y halo; nunca outline none sin reemplazo.
- Navegación completa por teclado; j/k, Enter, u, r, /, Escape, ⌘K.
- Status con icono + texto, no solo color.
- Tablas con headers reales y aria-sort.
- Iframe de correo con title descriptivo.
- Formularios con label, error y descripción asociados.
- El botón del inspector expone `aria-expanded` y `aria-controls`; el drawer se anuncia con `aria-hidden` cuando está cerrado, mueve el foco al abrir, cierra con Escape y lo devuelve al botón al cerrar.
- 320 px sin scroll horizontal; zoom 200 %.
- aria-live polite para runs; role status para skeletons.
- prefers-reduced-motion respetado.

## Responsive

| Ancho | Comportamiento |
|---|---|
| ≥1200 px | Sidebar fija + lista (32 %) y mensaje (68 %) redimensionables; inspector como `Sheet` |
| 900–1199 px | Sidebar fija + lista/mensaje redimensionables; inspector `Sheet`; snippet a 2 líneas |
| <900 px | Sidebar en `Sheet` de shadcn; lista o mensaje a todo el ancho; inspector `Sheet`; snippet a 1 línea |
| <640 px | Una columna; acciones de cabecera compactas; inspector a todo el ancho |

En móvil, la topbar conserva 56 px y la navegación pasa a `Sheet`. El mensaje ocupa el ancho completo; el inspector se abre sobre el mensaje con animación y sin reservar columna. Nunca hay scroll horizontal.

## Component layer

La UI usa **shadcn/ui (Radix + Tailwind v4)** para primitivas: `Sidebar`, `Resizable`, `Tabs`, `Table`, `Empty`, `AlertDialog`, `Sheet`, `Sonner`, `Button`, `Input`, `Badge`, `DropdownMenu`, `ScrollArea`, `Skeleton`, `Tooltip`, `Breadcrumb` y `Avatar`. El tema de shadcn se alimenta de `src/styles/tokens.css`: no se usa el tema neutro por defecto. `highlight.js` solo resuelve el resaltado del fuente HTML.

## Content & Tone

UI en español neutro e inglés. El texto de la interfaz vive en catálogos tipados `en`/`es`
(`src/lib/i18n/messages/`); `en` es la fuente y define las claves, y `es` se tipa contra ellas. El
español es neutro (sin voseo ni regionalismos) y las marcas y términos técnicos no se traducen:
`Mailpit`, `SMTP`, `Checks`, `Tags`, `Chaos`, `HTML`, `WebSocket`, IDs, headers y tags. Las frases
con `<code>`, enlaces o énfasis se componen en JSX, no dentro del catálogo. La migración está
completa para toda la UI: shell, sidebar, breadcrumbs, bandeja, mensaje (header, preview, headers,
fuente, adjuntos, inspector y release), checks, composer, chrome y secciones de Ajustes, banner
global de Chaos, diálogos y etiquetas accesibles. El contenido que devuelve Mailpit no se traduce.

Copy de desarrollador: directo, específico, sin marketing. Los términos del dominio se mantienen: bandeja, mensaje, tag, proyecto, headers, adjuntos, leído, no leído. Los IDs, tags, headers y código van en inglés/mono.

Ejemplos: “12 mensajes · 3 sin leer”; “Envía un correo a 127.0.0.1:1025 con el tag wb.project.mi-proyecto”; “Sin proyecto: los correos sin tag de proyecto aparecen aquí”; “Preview en sandbox · recursos remotos bloqueados”.

No usar signos de admiración, emojis, “¡Genial!”, “New ✨” ni lenguaje de landing.

## Decisiones de UI/UX (iteración reciente)

Notas de las decisiones tomadas en la iteración de UX/motion de la bandeja. Cada punto refleja un problema reportado y la solución adoptada.

### Shell y layout
- **Altura definitiva del shell**: `.wb-main` usa `height: 100svh` con `overflow: hidden`. Antes la altura era por contenido, así que una tabla larga (Headers) estiraba la página hasta el navbar. Ahora la lista, el preview y los tabs scrollean por dentro.
- **Aire en el split**: 8 px a cada lado del divisor redimensionable. `react-resizable-panels` fuerza `padding/margin: 0` inline, así que el espacio se aplica como `margin-inline` al `.wb-panel` interno de cada lado.
- **Buscador**: el anillo de foco se dibuja `inset` (`focus-visible:ring-inset`) para no cortarse contra el `overflow: hidden` de `.wb-page`.

### Bandeja (lista)
- **Jerarquía de color de la fila**: asunto dominante (14 px, peso 500, `--wb-on-surface` en no leído / `--wb-text-muted` en leído); remitente secundario; meta en `--wb-text-disabled`; snippet en `--wb-text-disabled`. El tag de proyecto sigue en `--wb-tertiary` y el punto de no leído en `--wb-primary`. Antes todos los textos compartían el mismo gris.
- **Paginación**: el footer envuelve en dos líneas cuando el panel es estrecho; el rango no se parte a mitad de palabra (`whitespace-nowrap`) y el selector se ensanchó a 118 px para mostrar “50 por página” completo.
- **Entrada de filas**: solo las 10 primeras animan (160 ms, stagger de 8 × 16 ms); el polling de 4 s no las re-anima porque la `key` es el ID del mensaje.
- **Aviso de mensaje nuevo**: tinte violeta al 8 % que se desvanece en 700 ms, solo cuando llegan 1–3 mensajes (evita flash masivo en la primera carga o en cambios de página).
- **Navegación por teclado (`j`/`k`)**: solo navega si ya hay un mensaje seleccionado. Antes, con ninguna selección, `j` seleccionaba el primer mensaje (que podía ser un correo recién llegado) y lo marcaba como leído. Ahora no auto-selecciona.
- **Press de fila**: `:active` con fondo raised y barra inset.

### Detalle del mensaje
- **Tabs**: indicador activo en color de acento (`--wb-primary`); el contenido de cada tab entra con fade + 4 px (180 ms). Se eliminó el anillo/caja de foco que hacía que la tab pareciera un botón pulsado; el foco de teclado reutiliza el subrayado.
- **Headers**: cabecera sticky con fondo sólido (`bg-card`) y línea inferior, para que las filas no se vean por debajo. Los valores de header ya no tienen scroll anidado; la fila crece y la tabla scrollea entera.
- **Estados vacíos**: icono de 48 px en círculo con borde y color de acento; iconos por caso (`MailOpen`, `Paperclip`, `MailWarning`) en lugar de `File`.
- **Carga**: skeleton con barrido por `transform` (más barato que `background-position`); el icono de refresh gira mientras carga.
- **Copiado**: gesto unificado (icono entra con zoom en 140 ms) en headers, fuente y dirección SMTP.

### Sidebar
- **Dirección SMTP**: etiquetada con icono `Server` y label `SMTP`, tooltip explicativo y botón de copiar con feedback.

### Fechas
- Formato largo de 12 horas: `10 de diciembre de 2026, 3:21 p. m.` en la cabecera del mensaje y en el inspector; la lista usa hora de 12 h.

### Motion
- Escala de motion: fast 120 ms, row 100 ms, overlay 180 ms, screen 220 ms, page 240 ms; easing `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Vista móvil lista ↔ detalle: 220 ms, fade y 12 px direccional, sin animación de salida.
- `prefers-reduced-motion`: guarda global que pone a 0 ms y una sola iteración las animaciones, transiciones y pulsos (incluidos los delays), además de los tokens.
- Sin animaciones ornamentales: no page transitions fullscreen, scroll reveal, text reveal, tilt/magnetic, carousels ni gráficos decorativos. El movimiento comunica progreso, cambio de vista o foco.

### Accesibilidad
- El foco del buscador no se corta por el `overflow: hidden` del contenedor (ring inset).
- El inspector y los overlays respetan reduced motion.
- Los cambios de estado (copiado, nuevo mensaje) no dependen solo del color: icono + texto.
