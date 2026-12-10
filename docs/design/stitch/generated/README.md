# Diseños generados en Stitch — índice y mapa de navegación

> Proyecto Stitch: `projects/15069630045055875735` · título **Mailpit Workbench — MVP Paridad**
> Design system aplicado: `assets/9482cf9d1018477d9227b787c1c88f81` (**Instrument Glass**)
> Prompt pack fuente: `docs/design/stitch/mvp-parity/prompts/` · Contrato visual: `DESIGN.md`
> Frame de referencia: 1440 × 1024 (móvil 390 × 844)

Cada carpeta contiene `index.html` (HTML exportado por Stitch, sin retocar) y `screenshot.png`
captura headless a 1440 × 1024. El HTML es **referencia de composición y copy**, no código de
producción: la implementación usa tokens `--wb-*` y los primitivos `src/components/ds/`.

## Cómo se conectan las pantallas

```
                        ┌──────────────────────────────┐
                        │  AppShell (sidebar+header)   │  siempre visible
                        └──────────────┬───────────────┘
                                       │
        ┌──────────────────────────────┼──────────────────────────────┐
        │                              │                              │
   #/inbox                        #/settings                    #/templates…
        │                              │                              │
   InboxPage                      SettingsPage                 UnavailablePage
   ├─ InboxToolbar (M-01, M-02)    ├─ Apariencia                (razón + fase + acción)
   ├─ MessageList (M-01, M-08)     ├─ Bandeja
   ├─ MessageDetail (M-03, M-04)   ├─ Mailpit (M-07)
   │   ├─ Vista previa (iframe)    ├─ Checks (M-05)
   │   ├─ Headers (M-04)           ├─ Chaos (M-12)
   │   ├─ Checks (M-05)            └─ Acerca de
   │   └─ Adjuntos
   └─ Inspector (M-03, M-13)

   Estados transversales: M-09 (offline/read-only/podado) → banners del shell y bloqueo de
   acciones; M-06 (confirmaciones/bulk/toasts) → dialogs sobre InboxPage.
```

Reglas de conexión:

1. **El shell nunca cambia**. Sidebar, header de 56 px y footer de capacidades son constantes; las
   pantallas solo reemplazan el contenido de `main`.
2. **La lista manda**. Seleccionar una fila actualiza detalle e inspector; el detalle no sustituye la
   lista en desktop (sí en <900 px, M-10/M-11).
3. **El inspector es contexto del mensaje**, no un panel global: se colapsa en <1440 px y se abre
   como overlay.
4. **Settings absorbe About y Chaos** (M-07, M-12). No hay modales separados.
5. **Toda capacidad no implementada** se muestra como disponible-con-fase, nunca como acción muerta
   (M-05 checks, M-12 chaos, M-13 reasignar).

## Inventario

| Código | Pantalla | Stitch `htmlCode.name` | Artefactos | Implementación |
|---|---|---|---|---|
| M-01 | Inbox poblado | `files/0c3df64d16d94f9cbef9ff6b0d248020` | `M-01-inbox/` | `src/pages/InboxPage.tsx` |
| M-02 | Búsqueda y filtros | `files/ef4cc9dc2cd2475a9845ac96ab013f19` | `M-02-busqueda/` | `InboxToolbar` (M-02) |
| M-03 | Mensaje abierto | `files/5630dc99c42a4061b1ac533e759c5883` | `M-03-mensaje/` | `MessageDetail` + `Inspector` |
| M-04 | Headers, fuente y raw | `files/d77c9e93b55d49f3b50ee03cd97ca69d` | `M-04-fuente-headers/` | tabs de `MessageDetail` |
| M-05 | Checks HTML/link | — | pendiente | tab Checks (SKIP en MVP) |
| M-06 | Acciones y confirmaciones | — | pendiente | `ConfirmDialog` + toasts |
| M-07 | Ajustes y estado | `files/c41efd9cbb654cc89e3e933e0d69e6a3` | `M-07-ajustes/` | `src/pages/SettingsPage.tsx` |
| M-08 | Inbox vacía / sin resultados | — | pendiente | empty states |
| M-09 | Offline, read-only, podado | `files/ca770b3d9a994cc39e1b711a361aaabf` | `M-09-estados/` | banners + bloqueo |
| M-10 | Inbox móvil | — | pendiente | <900 px |
| M-11 | Mensaje móvil | — | pendiente | <640 px |
| M-12 | Chaos | — | pendiente | Settings > Chaos |
| M-13 | Reasignar proyecto | — | pendiente | Inspector > proyecto |

## Drift global del design system de Stitch

Las pantallas se generan con el design system **Instrument Glass** de Stitch, que reinterpreta la
paleta en claves Material 3 (`#01161a`, `#cfe7ec`, `#cabeff`…) e importa Material Symbols. El
contrato real es `DESIGN.md`, ya portado a `src/styles/tokens.css`; la implementación **nunca** toma
los hexes del HTML de Stitch. Esto aplica a todas las pantallas y no se repite por carpeta.

Consecuencias prácticas al implementar:

- Colores: `--wb-*`, nunca valores del HTML.
- Iconos: `Icon` (Lucide 16 px, stroke 1.5), nunca Material Symbols.
- Estados: `StatusBadge` con icono + texto + color; el ámbar de chaos/warning es `#d29922`.
- Runtime y matrices: tablas reales con `th`, no grids de divs.

## Drift conocido por pantalla

Se implementa el **spec del prompt**, no el bug del render. Cada desviación se anota aquí y en el
código cuando afecte a una decisión.

### M-01 Inbox

- Correcto: shell de dos islas, tres paneles, chips, lista de 68 px, inspector con checks en SKIP.
- Drift menor: el selector "Fuente" y la fila de tabs se comprimen a 1440 px. En código la fila de
  tabs ocupa el ancho completo y el selector vive en la toolbar derecha.

### M-03 Mensaje abierto

- Correcto: tres paneles, tabs con contadores, inspector completo, toast de leído.
- Drift grave: el header del detalle se comprime (meta roto en columnas de 90 px) y las acciones se
  desbordan. **No se reproduce**: header con `min-width: 0` y acciones en `flex-wrap`.
- Drift: el correo es un `div` simulado, no un `iframe`. En código siempre es `<iframe sandbox>`.
- Drift: `SKIP` sin icono y con gris bajo. En código `StatusBadge` con icono + texto.

### M-04 Headers

- Correcto: tabla de headers con filtro y copiar, tabs, inspector.
- Drift: tokens inventados (`#01161a`, `#23383c`…), Material Symbols en vez de Lucide, altura de
  islas incompleta, sin rejilla ni blobs. En código se usan los tokens reales y el shell ocupa
  `100svh`.
- Falta en el render: header del detalle y visor de código. Se implementan por spec (M-04).
