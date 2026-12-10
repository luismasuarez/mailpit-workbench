# Mailpit Workbench

UI de escritorio para probar correo transaccional en local sobre [Mailpit](https://mailpit.axllent.org/).
Mailpit sigue siendo el motor (SMTP, API, tags y preview); este workbench añade una bandeja
legible con filtros por tag, lectura de HTML/fuente/headers y acciones seguras.

Estado actual: **inbox-first**. No hay registro de proyectos, autenticación ni configuración de
Mailpit desde la UI. Los tags `wb.project.*` de Mailpit son los proyectos: la barra lateral los
detecta y los usa como filtro. Para separar correos, la app que envía añade
`X-Tags: wb.project.<slug>`.

## Requisitos

- Node 20.19+ y pnpm.
- Mailpit escuchando en `http://127.0.0.1:8025` (HTTP/API) y `127.0.0.1:1025` (SMTP).

## Arranque

```bash
pnpm install
pnpm dev        # http://127.0.0.1:5173
pnpm build      # tsc -b && vite build
pnpm lint       # oxlint
pnpm check      # lint + typecheck + build
```

Si otro proyecto ocupa el 5173, Vite elige el siguiente puerto libre y lo imprime en consola.
`MAILPIT_URL` permite apuntar a otra instancia (por defecto `http://127.0.0.1:8025`); el proxy de
Vite reescribe `Origin` porque Mailpit rechaza orígenes ajenos. El mismo proxy reenvía el WebSocket
`/api/events` que alimenta el indicador `live` y bloquea recursos remotos en `/view` con CSP.
`VITE_MAILPIT_SMTP` cambia la dirección SMTP que muestra la sidebar (por defecto `127.0.0.1:1025`).

## Estructura

```
src/
  app/            shell con Sidebar de shadcn, estado y breadcrumb
  components/     inbox, mensaje, headers, fuente y primitivas ui/ (shadcn)
  features/inbox/ bandeja, búsqueda y alcance por tag
  hooks/          use-mobile
  pages/          InboxPage
  lib/            adaptador de Mailpit, tags y formateo
  styles/         tokens Instrument Glass, base y resaltado
DESIGN.md         contrato visual y capa de componentes
```

La UI usa **shadcn/ui (Radix + Tailwind v4)**. El tema de shadcn se alimenta de
`src/styles/tokens.css`; no se usa el tema neutro por defecto. `highlight.js` resuelve el
resaltado del fuente HTML.

## Diseño

El sistema visual es **Instrument Glass**: chrome de vidrio ahumado sobre un fondo verde-azulado,
datos en superficies sólidas y un único acento violeta. Los tokens viven en `src/styles/tokens.css`
y se derivan de `DESIGN.md`.

El correo se lee en un iframe sandbox con fondo blanco. La vista de fuente permite HTML resaltado,
texto plano, copiar y descargar el `.eml`; los headers se muestran en tabla con filtro y copia.

## Reglas de producto

- Las acciones destructivas siempre confirman; el borrado masivo se limita al tag o búsqueda activa.
- “Marcar todo leído” y “Eliminar todo” respetan el alcance actual, nunca el buzón completo cuando hay un tag.
- Marcar como no leído está deshabilitado con Mailpit v1.34.1: la API acepta `Read:false` con IDs pero no lo persiste. El toast de leído no ofrece Deshacer por la misma razón.
- Un check no disponible es SKIP con razón, nunca PASS.
- El máximo estado de release es `accepted`; no se usa "delivered".
- El preview de correo es un iframe en sandbox con recursos remotos bloqueados por CSP.
- El copy de UI va en español neutro; los términos técnicos conservan su nombre real.
- Fuera de este corte: proyectos CRUD, plantillas, fixtures, escenarios, runs, checks, chaos,
  release, auth, CORS/TLS y edición de tags.
