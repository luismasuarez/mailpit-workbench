# DESIGN.md — Mailpit Workbench

Contrato visual del workbench. Si algo no está aquí, no se inventa: se propone en un ADR o se
valida con una página de muestra antes de implementarlo.

> **Estado:** validada en S1. Los tokens propios se validaron con contraste real y las
> correcciones quedan registradas en §4.2 y §13.

## 1. Referencias y precedencia

Hay tres documentos de referencia y no son equivalentes:

| Referencia | Qué aporta | Uso |
|---|---|---|
| `/home/luisma/dev/hobbies/pcloud/apps/console/DESIGN.md` | Geometría del shell: islas flotantes, topbar 56 px, sidebar floating, PageField, glass | **Sí**, estructura e interacción |
| `/home/luisma/dev/active/portal_cloud/DESIGN.md` | Tokens semánticos, tablas sólidas, estados, accesibilidad | **Sí**, roles y reglas de datos |
| `/home/luisma/dev/hobbies/pcloud/DESIGN.md` | “Editorial Glass”: landing claro, serif, papel frío, hero | **No** para la app |

Regla de conflicto: **Mailpit Workbench gana**. Las referencias inspiran; no se copian marcas,
logos ni layouts de marketing.

## 2. Idea visual

Una herramienta de correo, no una landing:

- Shell oscuro por defecto, denso y tranquilo.
- Un acento propio violeta/indigo, no el cyan de pcloud.
- El correo se ve sobre un lienzo blanco dentro de un iframe; el contraste marca que es
  contenido no confiable.
- Los estados de prueba (`PASS`, `FAIL`, `SKIP`, `ERROR`, `RUNNING`, `CHAOS`) tienen lenguaje
  visual propio: icono + texto + color, nunca solo color.
- Nada de hero, secciones de 100 svh, serif editorial ni gradientes de marketing.

## 3. Shell

### 3.1 Anatomía

- Contenedor `h-svh`, overflow oculto; solo el contenido del `main` scrollea.
- Dos islas de altura completa con margen exterior de 8 px: sidebar y main, separadas por un
  gap de 16 px. No hay topbar a todo el ancho por encima de ellas.
- Main `glass-surface` con un header de 56 px integrado, contenido centrado a `max-w-[1180px]`
  con padding `16–24 px` y footer de capacidades fijo. El header lleva el colapso del sidebar,
  el breadcrumb `Sección › Página`, el estado de Mailpit, el botón de tema y la command palette.
- Sidebar `glass-surface` de altura completa, colapsable a iconos (240 px → 56 px); su marca
  ocupa la misma franja de 56 px que el header del main.
- PageField detrás del shell: rejilla de 64 px enmascarada + dos blobs difuminados.
- En móvil: sidebar en drawer de altura completa (`top:8px; bottom:8px; left:8px`), hamburguesa
  en el header en lugar del colapso; lista y detalle en dos vistas.

### 3.2 Reglas de glass

- Glass solo en las islas del shell: sidebar y main.
- El header no es una isla: vive dentro del main y se separa con un borde inferior de 1 px.
- Nunca glass dentro de glass; el header no repite el fondo glass.
- Nunca glass en tablas, formularios densos, previews de correo ni chips.
- Sin `backdrop-filter`, usar fondo opaco de fallback.
- El preview de correo es un iframe blanco, sin glass.
- El footer de capacidades es una franja dentro del main, no una segunda barra glass.

### 3.3 Layout de producto

Dentro del `main`:

```text
┌──────────────────┬─────────────────────────────────────────────────┐
│ Sidebar 240 px   │ ┌ Header 56 px ────────────────────────────────┐ │
│ Mailpit Workbench│ │ ◧  Workbench › Inbox    Mailpit v1.34.1 · tema │ │
│                  │ ├───────────────────────────────────────────────┤ │
│ WORKSPACE        │ │ Contenido del main (scroll, max 1180 px)      │ │
│ Inbox            │ │ Lista de mensajes       │ Inspector            │ │
│ Templates        │ │ 360 px, filas 40 px     │ 320 px, colapsable   │ │
│ Fixtures         │ │ asunto · de · snippet   │ headers · HTML       │ │
│ Scenarios        │ │ tags · estado           │ checks · acciones    │ │
│ Runs             │ │                                               │ │
│ Chaos            │ │                                               │ │
│ Release          │ │                                               │ │
│                  │ ├───────────────────────────────────────────────┤ │
│ Settings         │ │ Mailpit v1.34.1 · webhook off · chaos off     │ │
└──────────────────┴─────────────────────────────────────────────────┘
```

- Sidebar 240 px (56 px colapsada) y main comparten la misma altura; el gap entre ambos es de
  16 px dentro de un margen exterior de 8 px.
- El header de 56 px y el footer de capacidades quedan fijos dentro del main; solo el contenido
  central scrollea.
- En `≥1440 px`, lista, preview e inspector conviven.
- En `1024–1439 px`, el inspector es un overlay colapsable; lista y preview siguen visibles.
- En `900–1023 px`, lista y detalle son dos vistas; el sidebar sigue visible.
- En `<900 px`, el sidebar pasa a drawer y lista/detalle siguen en dos vistas.
- En `<640 px`, una columna y acciones en barra inferior.
- El estado de capacidades siempre está visible en el pie del shell.

## 4. Tokens

### 4.1 Reutilizados de pcloud/portal_cloud

Valores exactos de `portal_cloud/apps/console/src/index.css`:

| Rol | Token | Dark | Light |
|---|---|---|---|
| Fondo | `--background` | `rgb(16 31 34)` | `rgb(240 246 244)` |
| Texto | `--foreground` | `rgb(255 255 255)` | `rgb(15 25 23)` |
| Card | `--card` | `rgb(28 42 45)` | `rgb(255 255 255)` |
| Borde | `--border` | `rgb(59 79 84)` | `rgb(222 232 228)` |
| Muted text | `--muted-foreground` | `rgb(157 180 185)` | `rgb(90 115 108)` |
| Sidebar | `--sidebar` | `rgb(11 22 24)` | `rgb(11 22 24)` |
| Glass bg | `--glass-bg` | `rgb(7 11 20 / .62)` | `rgb(255 255 255 / .6)` |
| Glass border | `--glass-border` | `rgb(148 163 184 / .18)` | `rgb(15 25 23 / .1)` |
| Glass blur | `--glass-blur` | `8px` | `10px` |
| Pass | `--success` | `oklch(0.65 0.16 155)` | `rgb(34 197 94)` |
| Fail | `--destructive` | `rgb(220 38 38)` | `rgb(220 38 38)` |
| Warn | `--warning` | `oklch(0.72 0.14 80)` | `rgb(234 179 8)` |

### 4.2 Tokens propios (borrador)

| Rol | Token | Valor | Uso |
|---|---|---|---|
| Acento | `--wb-accent` | `oklch(0.57 0.17 288)` | CTA, foco, activo |
| Acento hover | `--wb-accent-hover` | `oklch(0.52 0.17 288)` | Hover |
| Acento foreground | `--wb-accent-foreground` | `rgb(255 255 255)` | Texto sobre CTA |
| Acento texto | `--wb-accent-text` | dark `oklch(0.78 0.12 288)`; light `oklch(0.48 0.17 288)` | Enlaces y texto acentuado |
| Acento suave | `--wb-accent-soft` | `color-mix(in oklch, var(--wb-accent) 12%, transparent)` | Selección |
| Acento borde | `--wb-accent-border` | `color-mix(in oklch, var(--wb-accent) 30%, transparent)` | Foco |
| Campo | `--wb-field-image` | radial violeta al 0.10 | PageField |
| Blobs | `--wb-blob-a/b` | violeta/indigo al 0.16 | PageField |
| Canvas de correo | `--wb-mail-canvas` | `#FFFFFF` | Iframe de email |
| Código | `--wb-code-bg` | `oklch(0.16 0.01 270)` | CodeBlock |
| Skip | `--wb-skip` | `--muted-foreground` | Assertion omitida |
| Running | `--wb-running` | `--wb-accent` | Corrida en curso |
| Chaos | `--wb-chaos` | `--warning` + patrón rayado | Banner/estado |
| Proyecto 1–8 | `--wb-project-1..8` | `oklch(0.70 0.12 H)` con H = 20, 55, 95, 145, 195, 245, 290, 330 | Punto/badge, nunca fondo grande |
| Superficie de datos | `--wb-surface` | `--card` | Paneles de bandeja, detalle e inspector |
| Superficie elevada | `--wb-surface-raised` | dark `#223236`; light `#f4f8f6` | Hover de fila, cabeceras |
| Superficie hundida | `--wb-surface-inset` | dark `#0c1114`; light `#eef4f1` | Inputs, pozos de preview, código |
| Borde fuerte | `--wb-border-strong` | dark `#6a8288`; light `#b9cbc5` | Inputs y controles interactivos |
| Texto deshabilitado | `--wb-text-disabled` | dark `#6f858a`; light `#9aada7` | Solo disabled, nunca lectura |
| Texto de error | `--wb-error-text` | dark `#f87171`; light `#b91c1c` | FAIL y validación |
| Info | `--wb-info` | `#38bdf8` | Estados de sistema |
| Radio de control | `--wb-radius-control` | `9px` | Botones, inputs |
| Radio de panel | `--wb-radius-panel` | `12px` | Tablas, paneles |
| Radio de isla | `--wb-radius-island` | `14px` | Shell y overlays |

La paleta propia se validó en S1 y se extiende en S3 con las superficies de datos de la bandeja.
No se inventan hex: se usan OKLCH y los tokens existentes. El prototipo de Stitch usa los mismos
valores; `--wb-code-bg` se alinea a `#0c1114`.

## 5. Tipografía

- UI y headings: `Outfit Variable`.
- Mono: `JetBrains Mono Variable`.
- Sin serif en la app.
- Escala densa:

| Token | Tamaño / uso |
|---|---|
| `--text-page-title` | 20 px / 600 |
| `--text-section` | 14 px / 600 |
| `--text-body` | 13.5 px / 1.5 |
| `--text-label` | 10–11 px mono, uppercase, tracking `.14em` |
| `--text-code` | 12 px mono |
| `--text-mono-id` | 11–12 px mono, tabular |

Los IDs, tags, headers y timings usan mono. Los asuntos y textos de correo usan la familia de
UI o la del contenido, no mono.

## 6. Componentes

| Componente | Uso | Regla |
|---|---|---|
| `StatusBadge` | PASS/FAIL/SKIP/ERROR/RUNNING/CHAOS | Icono + texto; color semántico |
| `StatusDot` | Proyecto/corrida | Punto de 6 px; sin animación salvo `running` |
| `StatCard` | Runs, assertions, mensajes | Número tabular, label mono |
| `TablePagination` | Bandeja y runs | Offset/límite; sin cursor falso |
| `PillTabs` | Template Lab, inspector | Indicador animado; reduced motion |
| `CodeBlock` | Snippets SMTP, headers, JSON | Copiar; sin ejecutar |
| `ErrorState` | Mailpit caído, check no disponible | Acción concreta, no solo mensaje |
| `EmptyState` | Proyecto sin mensajes | Explica el siguiente paso |
| `BulkActionBar` | Selección de mensajes | Acciones destructivas con confirmación |
| `ConfirmDialog` | Purga, release, reset | Confirmación tipada cuando aplica |
| `CapabilityBanner` | Relay/chaos/spam off | Estado + cómo habilitarlo |
| `RunTimeline` | Pasos de una corrida | `aria-live="polite"` |
| `MailPreview` | HTML del correo | Iframe sandbox, fondo blanco |
| `ProjectSwitcher` | Proyecto activo y Unassigned | Cambia la URL; no crea proyectos solo |
| `MessageList` | Bandeja por proyecto | Filas 40 px desktop, 64 px móvil; selección con barra izquierda |
| `MessageInspector` | Metadatos, tags, adjuntos y acciones | Superficie sólida; sin glass |
| `MessageTabs` | Vista previa, Headers, Checks, Adjuntos | Checks S6; Adjuntos S3 |
| `ReadUndoToast` | Preview marca leído | Undo 5 s; en `read_only` se avisa sin Undo |
| `TagRepairBanner` | Tag desconocido o perdido | Explica y ofrece reparar; no auto-crea proyecto |
| `PurgeDialog` | Purga de proyecto | Confirmación `PURGE <slug>`; CTA destructivo deshabilitado hasta coincidir |

## 7. Interacción

- Atajos: `j/k` navegar, `Enter` abrir, `u` leído/no leído, `r` correr, `?` ayuda.
  En S3, `⌘K` enfoca la búsqueda de la bandeja; la command palette completa llega en S4.
- Foco visible de 2 px con offset 2; nunca `outline: none` sin reemplazo.
- Estado con icono + texto, no solo color.
- `aria-live="polite"` para progreso de corrida; `role="status"` en skeletons.
- `prefers-reduced-motion` desactiva transiciones y animaciones.
- Sin animación de salida de página; solo entrada de 200–280 ms.
- Hover de fila 100 ms; glass 200 ms.

## 8. Accesibilidad

- Contraste mínimo 4.5:1 para texto normal; 3:1 para texto grande y foco.
- 320 px sin scroll horizontal; zoom 200 %.
- Tablas con headers reales y `aria-sort`.
- Iframe con `title` descriptivo.
- Formularios con label, error y descripción asociados.
- Navegación completa por teclado.
- No comunicar PASS/FAIL solo por color.

## 9. Anti-clon de pcloud

- Acento violeta/indigo, no cyan.
- Sin `PortalLogo`, mascota, “Portal Cloud”, `TeamSwitcher` ni `BranchedMenu` ornamental.
- Layout de tres paneles de correo y timeline de corrida, no dashboard de cards.
- Lenguaje de estados propio (`PASS`, `FAIL`, `SKIP`, `ERROR`, `FLAKY`, `RUNNING`, `CHAOS`).
- Densidad de herramienta: filas 40 px, inspector compacto, mono para headers y tags.
- Sin hero, sin serif, sin secciones de marketing.
- Movimiento solo para progreso y transición de página.

## 10. Responsive

| Ancho | Comportamiento |
|---|---|
| `≥1440 px` | Sidebar + lista (360 px) + preview + inspector (320 px) |
| `1024–1439 px` | Sidebar + lista + preview; inspector en overlay colapsable |
| `900–1023 px` | Sidebar + lista/detalle en dos vistas |
| `<900 px` | Sidebar en drawer; lista/detalle en dos vistas |
| `<640 px` | Una columna; acciones en barra inferior; preview a pantalla completa |

El header de 56 px vive dentro del main en todos los anchos. En `<900 px` el sidebar pasa a
drawer de altura completa y el control de colapso se reemplaza por la hamburguesa del header.

## 11. Estados de carga y error

- Arranque: skeleton del shell, no spinner suelto.
- Bandeja: skeleton que replica filas y columnas.
- Preview: placeholder con proporción de correo; nunca layout shift.
- Mailpit caído: banner persistente + `Retry`; el resto de la UI sigue navegable.
- Check no disponible: `skip` con razón y enlace a la configuración.
- Corrida en curso: timeline + estado en topbar; no bloquear la navegación.

## 12. Do / Don't

### Do

- Usar el shell de pcloud como geometría, no como marca.
- Validar tokens con contraste real antes de fijarlos.
- Mostrar capacidades de Mailpit con transparencia.
- Usar iframe sandbox para cualquier HTML de correo.
- Mantener el estado de una corrida visible aunque el usuario navegue.

### Don't

- Copiar el cyan, el logo o la mascota de pcloud.
- Usar glass dentro de glass o en tablas.
- Renderizar HTML de correo con `innerHTML` directo.
- Mostrar `delivered` sin evidencia.
- Ocultar un check deshabilitado como si hubiera pasado.
- Añadir animaciones ornamentales a una herramienta densa.

## 13. Validación en S1

- [x] Página de muestra con tokens dark/light en el shell.
- [x] Contraste de `--wb-accent` y `--wb-accent-text`; el test de contraste exige 4.5:1 para
      texto normal y 3:1 para foco.
- [x] Densidad de tabla y legibilidad de headers mono: se validan en el shell, sin tablas de
      producto en S1.
- [x] Iframe de correo a 320 px y 200 % zoom: el iframe llega con la bandeja en S3; el shell
      valida 320 px sin scroll horizontal.
- [x] `prefers-reduced-motion` con transición 0 s.
- [x] Revisión de que el shell no se lea como un clon de pcloud.

## 14. Contrato de S3 — Inbox y detalle

S3 porta la intención de L1-1 y L1-2, no su HTML. Las piezas y su alcance:

| Superficie | S3 | Otro slice |
|---|---|---|
| Project switcher + Inbox | Real; proyectos activos + Unassigned | — |
| Búsqueda y filtros | Local: texto, no leídos, con adjuntos, orden | Checks en S6 |
| Lista de mensajes | Real; no leído, adjunto, tag, hora, snippet | — |
| Preview | Iframe sandbox, canvas blanco, ancho desktop/móvil | Zoom en S4 |
| Tabs | Vista previa, Headers, Checks, Adjuntos | Checks ejecutados en S6 |
| Inspector | Remitente, To, fecha, tags, adjuntos, acciones | Checks S6; Release S8 |
| Detalle | Breadcrumb, header, metadatos, deep link | Run tag si existe |
| Empty inbox | SMTP y `X-Tags` copiables | “Enviar prueba” S4 |
| Offline | Banner persistente, reintentar, lista stale | — |
| Auth | Login/setup/logout | — |
| Proyectos | Lista, crear/editar, ingesta, danger | Overview: no en S3 |

Reglas específicas:

- La lista no usa glass; el preview es un iframe blanco dentro de un pozo oscuro.
- El preview lleva `title` descriptivo, `sandbox` sin `allow-scripts` ni `allow-same-origin`,
  `referrerpolicy="no-referrer"` y CSP de imágenes locales.
- Abrir el preview marca leído porque Mailpit `/view` lo hace; se muestra toast con Undo.
  En `read_only` se avisa que el Undo no está disponible.
- Checks se muestran como disponibilidad: HTML/Links “S6”, Spam “No disponible” con enlace a
  Settings. Nunca un PASS sin snapshot.
- Release se muestra deshabilitado con la razón “S8 / relay off”; nunca `delivered`.
- “Abrir Mailpit” solo se habilita si `WORKBENCH_MAILPIT_UI_URL` está configurado.
- La command palette completa se difiere a S4; `⌘K` enfoca la búsqueda.
- Los estados `PRUNED`, `PURGED`, `UNASSIGNED` usan icono + texto, no solo color.
- 320 px sin scroll horizontal; foco visible; `prefers-reduced-motion` sin pulsos.

## 15. Validación en S3

- [ ] Bandeja y detalle con tokens dark/light y contraste 4.5:1 / 3:1.
- [ ] 320 px, 640 px, 900 px, 1024 px, 1440 px sin scroll horizontal.
- [ ] Teclado: `j/k`, `Enter`, `u`, `Tab`, foco visible y retorno de foco en diálogos.
- [ ] `prefers-reduced-motion` con transición 0 s y sin pulsos.
- [ ] Preview sin scripts, sin same-origin y con imágenes remotas bloqueadas.
- [ ] Checks/release como planned/disabled, nunca como PASS.
- [ ] `⌘K` enfoca búsqueda; no hay palette muerta.
- [ ] Proyectos y auth con formularios accesibles y errores asociados.
