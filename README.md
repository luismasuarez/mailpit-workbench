# Mailpit Workbench

UI de escritorio para probar correo transaccional en local sobre [Mailpit](https://mailpit.axllent.org/).
Mailpit sigue siendo el motor (API y SMTP); este workbench añade proyectos, índice local,
asignación por tag y estados explícitos para cada capacidad.

Estado actual: **MVP-2 en construcción**. Funcionan el shell, la bandeja a todo el ancho con
búsqueda, la vista de mensaje dedicada (preview, headers, checks y adjuntos), el inspector en
drawer animado, paginación local sobre la ventana de Mailpit, acciones de lectura y borrado con
confirmación, y los empty states. Checks, chaos, release y plantillas se muestran como capacidades
planificadas con su fase, nunca como acciones muertas.

## Requisitos

- Node 22+ y pnpm.
- Mailpit escuchando en `http://127.0.0.1:8025` (HTTP/API) y `127.0.0.1:1025` (SMTP).

## Arranque

```bash
pnpm install
pnpm dev        # http://127.0.0.1:5173
pnpm build      # tsc -b && vite build
pnpm lint       # oxlint
```

Si otro proyecto ocupa el 5173, Vite elige el siguiente puerto libre y lo imprime en consola.
`MAILPIT_URL` permite apuntar a otra instancia (por defecto `http://127.0.0.1:8025`); el proxy de
Vite reescribe `Origin` porque Mailpit rechaza orígenes ajenos. El mismo proxy reenvía el WebSocket
`/api/events` que alimenta el indicador `live` del footer. `VITE_MAILPIT_SMTP` cambia la dirección
SMTP que muestra ese footer (por defecto `127.0.0.1:1025`); Mailpit no expone su listener SMTP por
API.

## Estructura

```
src/
  app/            AppShell (sidebar + header + footer), navegación y CSS del shell
  components/     lista, preview, inspector, diálogos y toasts de la bandeja
  components/ds/  primitivos del design system (Button, Chip, Panel, Status…)
  features/inbox/ controlador de la bandeja, toolbar y CSS de los tres paneles
  pages/          InboxPage, SettingsPage, UnavailablePage
  lib/            adaptador de Mailpit y formateo
  styles/         tokens.css (Instrument Glass) y base/ds
docs/design/
  stitch/mvp-parity/   prompts de paridad con Mailpit y guía de generación
  stitch/generated/    HTML y capturas de cada pantalla + mapa de navegación
DESIGN.md         contrato visual (tokens, layout, componentes, motion)
```

## Diseño

El sistema visual es **Instrument Glass**: chrome de vidrio ahumado sobre un fondo verde-azulado,
datos en superficies sólidas y un único acento violeta. Los tokens viven en `src/styles/tokens.css`
y se derivan de `DESIGN.md`.

Las pantallas se diseñan primero en Stitch (Google) desde el pack `docs/design/stitch/mvp-parity/`
y se implementan después. `docs/design/stitch/generated/README.md` documenta cada pantalla, su
archivo en Stitch y cómo se conecta con las demás.

## Reglas de producto

- Las acciones destructivas siempre confirman; no existe "skip confirmations".
- Un check no disponible es SKIP con razón, nunca PASS.
- El máximo estado de release es `accepted`; no se usa "delivered".
- El preview de correo es siempre un iframe en sandbox con imágenes remotas bloqueadas.
- El copy de UI va en español neutro; los términos técnicos conservan su nombre real.
