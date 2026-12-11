# Mailpit Workbench

UI de escritorio para probar correo transaccional en local sobre [Mailpit](https://mailpit.axllent.org/).
Mailpit sigue siendo el motor (SMTP, API, tags y preview); este workbench añade una bandeja
legible con filtros por tag, lectura de HTML/fuente/headers y acciones seguras.

Estado actual: **inbox-first**. No hay registro de proyectos ni autenticación. Los tags
`wb.project.*` de Mailpit son los proyectos: la barra lateral los detecta y los usa como filtro.
Para separar correos, la app que envía añade `X-Tags: wb.project.<slug>`. La ruta `/ajustes`
incluye Apariencia, Bandeja, Mailpit, Entrega y Acerca de. Las tabs de mensaje cubren vista
previa, headers y adjuntos; Checks, composer, tags, release y chaos siguen pendientes.

## Requisitos

- Node 20.19+ y pnpm.
- Mailpit escuchando en `http://127.0.0.1:8025` (HTTP/API) y `127.0.0.1:1025` (SMTP).

## Arranque

```bash
pnpm install
pnpm dev        # http://127.0.0.1:5173
pnpm build      # tsc -b && vite build
pnpm lint       # oxlint
pnpm test       # Vitest + Testing Library
pnpm check      # lint + typecheck + build
pnpm gen:api    # regenera src/api/types.gen.ts desde el OpenAPI fijado
```

Los tipos de Mailpit se generan desde `src/api/mailpit-openapi.json`, fijado a v1.34.1. El archivo
generado se versiona; `pnpm gen:api` es determinista y no necesita el servidor en marcha.

Si otro proyecto ocupa el 5173, Vite elige el siguiente puerto libre y lo imprime en consola.
`MAILPIT_URL` permite apuntar a otra instancia (por defecto `http://127.0.0.1:8025`); el proxy de
Vite reescribe `Origin` porque Mailpit rechaza orígenes ajenos. El mismo proxy reenvía el WebSocket
`/api/events` que alimenta el indicador `live` y bloquea recursos remotos en `/view` con CSP.
`VITE_MAILPIT_SMTP` cambia la dirección SMTP que muestra la sidebar (por defecto `127.0.0.1:1025`).

## Estructura

```
src/
  api/            cliente de Mailpit, tipos generados, keys y errores
  app/            router, providers, shell, realtime y error boundary
  components/     mensaje, headers, fuente y primitivas ui/ (shadcn)
  features/       mailbox, instance y settings
  hooks/          use-mobile
  lib/            tags, formato, eventos y utilidades
  styles/         tokens Instrument Glass, base y resaltado
  test/           setup de Vitest y fixtures
DESIGN.md         contrato visual y capa de componentes
docs/product/     análisis de paridad, mapeo de componentes y arquitectura
```

La UI usa **shadcn/ui (Radix + Tailwind v4)**. El tema de shadcn se alimenta de
`src/styles/tokens.css`; no se usa el tema neutro por defecto. `highlight.js` resuelve el
resaltado del fuente HTML.

## Baseline técnico

El baseline S0–S7b está implementado:

- TypeScript estricto, Vitest + Testing Library y bootstrap de tema antes del paint.
- Tipos generados desde el OpenAPI de Mailpit v1.34.1.
- Capa `src/api/*` con fetch tipado, errores y URLs.
- Router con estado de bandeja en la URL (`tag`, `q`, `page`, `pageSize`, `id`) y deep links.
- TanStack Query, invalidación por WebSocket, polling solo como fallback y mutaciones optimistas.
- `useCapabilities()` como fuente única de relay, spam, chaos, duplicados y `hideDeleteAllButton`.
- `ErrorState` compartido y error boundary de ruta.
- Ajustes con navegación por sección y preferencias locales; Mailpit, Entrega y Acerca de en
  modo de solo lectura.

S7a añade las superficies de mensaje:

- Adjuntos con miniatura para imágenes, menú por fila y sheet de preview de 640 px con checksums
  MD5/SHA1/SHA256, visor de solo lectura y descarga.
- Fuente con modos Renderizado, HTML fuente, Texto y Raw. Texto y Raw se piden bajo demanda y
  conservan el modo al cambiar de mensaje; un fallo muestra error con reintento.
- `List-Unsubscribe` en el inspector, con enlaces `mailto:`/`http(s):` y errores de validación;
  la cabecera solo muestra un badge cuando hay error.
- Imágenes remotas bloqueadas por defecto, con carga explícita por mensaje. El proxy amplía
  `img-src` solo cuando la petición de `/view/` lleva `allowremote=1`.

S7b añade la tab Checks:

- HTML check con score, barra apilada y desglose textual. Las plataformas de Mailpit se
  activan o desactivan en cliente; el score se recalcula sobre los resultados filtrados.
- Link check explícito, nunca automático. El switch de redirecciones invalida el resultado y
  exige una nueva ejecución. La tabla muestra URL, código, PASS/INFO/FAIL/WARNING y acciones.
- Spam solo aparece si Mailpit publica SpamAssassin o Rspamd; con ambos servicios hay selector.
  La barra de score marca el umbral y las reglas se ordenan por contribución.

Composer, tags, release y chaos (S8–S11) siguen pendientes.

## Diseño

El sistema visual es **Instrument Glass**: chrome de vidrio ahumado sobre un fondo verde-azulado,
datos en superficies sólidas y un único acento violeta. Los tokens viven en `src/styles/tokens.css`
y se derivan de `DESIGN.md`.

El correo se lee en un iframe sandbox con fondo blanco. La vista de fuente permite HTML resaltado,
texto de Mailpit y raw, copiar y descargar el `.eml`; los headers se muestran en tabla con filtro y
copia. Los adjuntos abren un sheet sólido de 640 px con pozo oscuro, checksums y descarga.

## Documentación de producto

Cuatro documentos de planteamiento de producto. El baseline técnico ya está implementado; las
superficies de producto que describen siguen pendientes.

- [`docs/product/parity-analysis.md`](docs/product/parity-analysis.md): qué expone Mailpit, qué falta,
  dónde vive cada capacidad y cómo se relacionan.
- [`docs/product/component-mapping.md`](docs/product/component-mapping.md): el mejor representante
  visual para cada funcionalidad, con componentes, estados, densidad y movimiento.
- [`docs/product/frontend-architecture-review.md`](docs/product/frontend-architecture-review.md):
  revisión de `portal_cloud/apps/console` y arquitectura objetivo del workbench.
- [`docs/product/decision-log.md`](docs/product/decision-log.md): resolución de contradicciones y
  decisiones pendientes de aprobación. Es la fuente de verdad ante conflicto.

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
