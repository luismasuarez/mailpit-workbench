# Mailpit Workbench

[English](README.en.md) · **Español**

[![CI](https://github.com/luismasuarez/mailpit-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/luismasuarez/mailpit-workbench/actions/workflows/ci.yml)

UI de escritorio para probar correo transaccional en local sobre [Mailpit](https://mailpit.axllent.org/).
Mailpit sigue siendo el motor (SMTP, API, tags y preview); este workbench añade una bandeja
legible con filtros por tag, lectura de HTML/fuente/headers, checks, composer y acciones seguras.

> Proyecto comunitario no oficial. No está afiliado ni respaldado por Mailpit.

Estado actual: **inbox-first y paridad funcional con Mailpit**. No hay registro de proyectos ni
autenticación. Los tags `wb.project.*` de Mailpit son los proyectos: la barra lateral los detecta y
los usa como filtro. Para separar correos, la app que envía añade `X-Tags: wb.project.<slug>`.

## Demo

[![Demo del workbench](docs/demo/workbench-demo-poster.jpg)](docs/demo/workbench-demo.mp4)

Recorrido de ~25 s por la bandeja, el filtro por proyecto, el mensaje, headers, adjuntos, composer y
checks. Generado con `pnpm demo:record`; detalles en [`docs/demo/README.md`](docs/demo/README.md).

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

Los tipos de Mailpit se generan desde `src/api/mailpit-openapi.json`, fijado a v1.35.1. El archivo
generado se versiona; `pnpm gen:api` es determinista y no necesita el servidor en marcha. La matriz
de compatibilidad está en [`docs/product/mailpit-compatibility.md`](docs/product/mailpit-compatibility.md).

Si otro proyecto ocupa el 5173, Vite elige el siguiente puerto libre y lo imprime en consola.
`MAILPIT_URL` permite apuntar a otra instancia (por defecto `http://127.0.0.1:8025`); el proxy de
Vite reescribe `Origin` porque Mailpit rechaza orígenes ajenos. El mismo proxy reenvía el WebSocket
`/api/events` que alimenta el indicador `live` y controla la CSP de `/view`. `VITE_MAILPIT_SMTP`
cambia la dirección SMTP que muestra la sidebar (por defecto `127.0.0.1:1025`).

## Docker

```bash
docker compose up --build
```

- Workbench: <http://localhost:8080>
- UI oficial de Mailpit: <http://localhost:8025>
- SMTP: `localhost:1025`

Para una sola imagen con Mailpit y el workbench en el mismo contenedor (UI en `8025`, SMTP en
`1025`):

```bash
docker build -f Dockerfile.mailpit -t mailpit-workbench:local .
docker run --rm -p 1025:1025 -p 8025:8025 mailpit-workbench:local
```

Despliegue, autenticación, TLS y límites en [`docs/deploy.md`](docs/deploy.md). Para Dokploy
(imagen GHCR, Basic Auth en Traefik y conexión SMTP interna desde otros proyectos) sigue
[`deploy/dokploy/README.md`](deploy/dokploy/README.md).

## Estructura

```
src/
  api/            cliente de Mailpit, tipos generados, keys y errores
  app/            router, providers (preferencias + i18n), shell, realtime y error boundary
  components/     mensaje, headers, fuente y primitivas ui/ (shadcn)
  features/       mailbox, message, composer, taxonomy, chaos, instance y settings
  hooks/          use-mobile
  lib/            tags, formato, eventos, preferencias y utilidades
  lib/i18n/       catálogos en/es, resolución de locale y traducción
  styles/         tokens Instrument Glass, base y resaltado
  test/           setup de Vitest y fixtures
DESIGN.md         contrato visual y capa de componentes
docs/product/     análisis de paridad, mapeo de componentes y arquitectura
```

La UI usa **shadcn/ui (Radix + Tailwind v4)**. El tema de shadcn se alimenta de
`src/styles/tokens.css`; no se usa el tema neutro por defecto. `highlight.js` resuelve el
resaltado del fuente HTML y se carga bajo demanda.

## Baseline implementado

El plan S0–S11 está implementado y verificado:

- TypeScript estricto, Vitest + Testing Library y bootstrap de tema/densidad/movimiento antes del paint.
- Tipos generados desde el OpenAPI de Mailpit v1.35.1; capa `src/api/*` con fetch tipado, errores y URLs.
- Router con estado de bandeja en la URL (`tag`, `q`, `page`, `pageSize`, `id`) y deep links.
- TanStack Query, invalidación por WebSocket, polling solo como fallback y mutaciones optimistas.
- `useCapabilities()` como fuente única de relay, spam, chaos, duplicados y `hideDeleteAllButton`.
- `ErrorState` compartido y error boundary de ruta.
- Preferencias locales: idioma (`system`/`en`/`es`), tema sistema/claro/oscuro, densidad, movimiento
  reducido, filas por página, zona horaria y marcar leído al abrir.

## Idioma

La UI admite inglés y español sin dependencias nuevas. La preferencia `locale` vive en `wb.prefs`
(`system` por defecto) y se controla en Ajustes › Apariencia. `system` resuelve
`navigator.languages` y cae en `en` cuando no hay coincidencia; un valor explícito `en`/`es` gana
siempre. El bootstrap de `index.html` fija `<html lang>` antes del paint y el provider lo mantiene
sincronizado al cambiar la preferencia.

La migración i18n está completa para toda la UI: fundación, shell (sidebar, breadcrumbs y fallback de
Ajustes), bandeja, mensaje (header, preview, headers, fuente, adjuntos, inspector y release), checks,
composer, chrome de Ajustes, todas las secciones con contenido de Ajustes (Apariencia, Bandeja,
Mailpit, Entrega, Tags, Chaos y Acerca de), banner global de Chaos, diálogos y etiquetas accesibles.
Las marcas y términos técnicos no se traducen, y el contenido que devuelve Mailpit se muestra tal
cual.

Superficies de mensaje:

- Adjuntos con miniatura para imágenes, menú por fila y sheet de preview de 640 px con checksums
  MD5/SHA1/SHA256, visor de solo lectura y descarga.
- Fuente con modos Renderizado, HTML fuente, Texto y Raw. Texto y Raw se piden bajo demanda.
- `List-Unsubscribe` en el inspector, con enlaces `mailto:`/`http(s):` y errores de validación.
- Imágenes remotas bloqueadas por defecto, con carga explícita por mensaje. El proxy amplía
  `img-src` solo cuando la petición de `/view/` lleva `allowremote=1`.
- Checks: HTML con score, barra apilada, plataformas y warnings; enlaces con ejecución manual y
  estados 2xx/3xx/4xx/timeout; spam condicional a SpamAssassin/Rspamd.

Acciones:

- Composer “Crear mensaje” con destinatarios, Texto/HTML, proyecto, tags, headers personalizados y
  adjuntos base64/inline. Se guarda directamente en Mailpit; no pasa por SMTP ni por chaos.
- Editor de tags por mensaje y reasignación de proyecto con diff y Undo.
- Administración global de tags en Ajustes, con rename de no-proyecto y borrado con confirmación
  tipada para proyectos.
- Release a SMTP real con validación de destinatarios, resumen del relay y bloque “Qué cambia”.
  El máximo estado verificable es “Aceptado”; nunca “Entregado”.
- Chaos con tres triggers, código 400–599, probabilidad 0–100, banner hazard persistente y
  “Desactivar todo”. Sin switch maestro, auditoría ni auto-desactivación inventadas.

## Rendimiento

El bundle inicial quedó en ~856 kB (260 kB gzip). Composer, Ajustes, Checks y `SourcePanel`
(incluido `highlight.js`) se cargan en chunks lazy; el composer se precarga al hacer hover/focus o
pulsar `⌘N`/`Ctrl+N`. Vite mantiene el aviso de chunk inicial >500 kB; es la deuda de rendimiento
pendiente junto con las fuentes self-hosted.

## Diseño

El sistema visual es **Instrument Glass**: chrome de vidrio ahumado sobre un fondo verde-azulado,
datos en superficies sólidas y un único acento violeta. Los tokens viven en `src/styles/tokens.css`
y se derivan de `DESIGN.md`.

El correo se lee en un iframe sandbox con fondo blanco. La vista de fuente permite HTML resaltado,
texto de Mailpit y raw, copiar y descargar el `.eml`; los headers se muestran en tabla con filtro y
copia. Los adjuntos abren un sheet sólido de 640 px con pozo oscuro, checksums y descarga.

## Documentación de producto

- [`docs/product/parity-analysis.md`](docs/product/parity-analysis.md): qué expone Mailpit, qué falta,
  dónde vive cada capacidad y cómo se relacionan.
- [`docs/product/component-mapping.md`](docs/product/component-mapping.md): el mejor representante
  visual para cada funcionalidad, con componentes, estados, densidad y movimiento.
- [`docs/product/frontend-architecture-review.md`](docs/product/frontend-architecture-review.md):
  revisión de `portal_cloud/apps/console` y arquitectura objetivo del workbench.
- [`docs/product/decision-log.md`](docs/product/decision-log.md): resolución de contradicciones y
  decisiones pendientes de aprobación. Es la fuente de verdad ante conflicto.

## Licencia

Este workbench se publica bajo la [licencia MIT](LICENSE). El inventario de dependencias de
producción y de las fuentes web está en [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).

Mailpit es un proyecto aparte, mantenido por su propio autor y con su propia licencia MIT; este
repositorio no redistribuye su código ni sus avisos.

## Reglas de producto

- Las acciones destructivas siempre confirman; el borrado masivo se limita al tag o búsqueda activa.
- “Marcar todo leído” y “Eliminar todo” respetan el alcance actual, nunca el buzón completo cuando hay un tag.
- El estado leído/no leído se sincroniza con Mailpit y el toggle funciona en ambos sentidos; cada
  cambio muestra un toast con Deshacer.
- Un check no disponible es SKIP con razón, nunca PASS.
- El máximo estado de release es `accepted`; no se usa “delivered”.
- El preview de correo es un iframe en sandbox; las imágenes remotas se cargan solo con acción explícita.
- Los tags de proyecto no se editan como texto libre: se reasignan desde el mensaje.
- El copy de UI vive en catálogos `en`/`es`; el español es neutro y los términos técnicos conservan su nombre real.
- Fuera de este corte: proyectos CRUD, plantillas, escenarios, runs, auth, CORS/TLS y fuentes
  self-hosted; la i18n está completa y la UI cubre inglés y español (ver [Idioma](#idioma)).
