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

- Contenedor `h-svh`, overflow oculto; solo el `main` scrollea.
- Tres islas flotantes con margen de 8 px: topbar, sidebar y main.
- Topbar de 56 px con breadcrumb `Sección › Página`, estado de Mailpit, botón de tema y
  command palette.
- Sidebar `variant="floating"`, colapsable a iconos (240 px → 56 px).
- Main `glass-surface` con contenido centrado a `max-w-[1180px]`, padding `16–24 px`.
- PageField detrás del shell: rejilla de 64 px enmascarada + dos blobs difuminados.
- En móvil: sidebar en drawer; lista y detalle en dos vistas.

### 3.2 Reglas de glass

- Glass solo en el chrome: topbar, sidebar y main.
- Nunca glass dentro de glass.
- Nunca glass en tablas, formularios densos, previews de correo ni chips.
- Sin `backdrop-filter`, usar fondo opaco de fallback.
- El preview de correo es un iframe blanco, sin glass.

### 3.3 Layout de producto

Dentro del `main`:

```text
┌─────────────────────────────────────────────────────────────┐
│ Topbar: breadcrumb · Mailpit v1.34.1 · ⌘K · tema           │
├──────────────┬──────────────────────────┬───────────────────┤
│ Sidebar      │ Lista de mensajes        │ Inspector          │
│ Proyectos    │ 360 px, filas 40 px      │ 320 px, colapsable │
│ Inbox        │ asunto · de · snippet    │ headers · HTML     │
│ Templates    │ tags · estado            │ checks · acciones  │
│ Fixtures     │                          │                   │
│ Scenarios    │                          │                   │
│ Runs         │                          │                   │
│ Chaos        │                          │                   │
│ Release      │                          │                   │
├──────────────┴──────────────────────────┴───────────────────┤
│ Mailpit v1.34.1 · webhook off · chaos off · relay off       │
└─────────────────────────────────────────────────────────────┘
```

- En `<1200 px`, el inspector se colapsa.
- En `<900 px`, lista y detalle son dos vistas.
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

La paleta propia es **borrador**. Se valida con contraste real y una página de muestra en S1.
No se inventan hex: se usan OKLCH y los tokens existentes.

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

## 7. Interacción

- Atajos: `j/k` navegar, `Enter` abrir, `u` leído/no leído, `r` correr, `?` ayuda, `⌘K`
  command palette.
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
| `≥1200 px` | Sidebar + lista + inspector |
| `900–1199 px` | Sidebar + lista; inspector colapsable |
| `<900 px` | Lista y detalle en dos vistas; sidebar en drawer |
| `<640 px` | Una columna; acciones en menú; preview a pantalla completa |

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
