<p align="center">
  <img src="docs/design/logos/logo-09-official-icon.svg" width="96" height="96" alt="Mailpit Workbench" />
</p>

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

## Inicio rápido

| Modo | Para qué | Comando / URLs | Guía completa |
|---|---|---|---|
| **Local (Vite + Mailpit)** | Desarrollar la UI o probar correo en tu máquina. | `docker compose up -d mailpit` y `pnpm install && pnpm dev` → <http://127.0.0.1:5173> | [`docs/getting-started.md`](docs/getting-started.md) |
| **Docker Compose (2 contenedores)** | Probar el stack completo en una máquina. | `docker compose up --build` → workbench `:8080`, UI Mailpit `:8025`, SMTP `:1025` | [`docs/deploy.md`](docs/deploy.md) |
| **Imagen todo-en-uno** (`Dockerfile.mailpit`) | Un solo contenedor con Mailpit + workbench; base para Dokploy o reverse proxy. | `docker build -f Dockerfile.mailpit -t ghcr.io/<owner>/mailpit-workbench:<tag> .` y `docker run ...` → UI pública `:8025`, SMTP `:1025`, Mailpit interno `127.0.0.1:8026` | [`docs/deploy.md`](docs/deploy.md) |
| **Dokploy Application** | Despliegue con HTTPS + Basic Auth/SSO en Traefik y SMTP interno entre proyectos. | Imagen GHCR + dominio `mailpit.example.com`; las apps envían a `mailpit-workbench:1025` | [`deploy/dokploy/README.md`](deploy/dokploy/README.md) |
| **VPS genérico, Kubernetes, CI/E2E** | Reverse proxy Caddy/nginx/Traefik, forward-auth/SSO, Kubernetes o pipelines. | Dominio HTTPS → proxy → `127.0.0.1:8025`; SMTP por red privada `:1025` | [`docs/other-deployments.md`](docs/other-deployments.md) |

Reglas de seguridad que aplican a todos los despliegues:

- El dominio HTTP de la UI/API **no recibe correo**: las aplicaciones envían SMTP al puerto `1025`
  por la red interna (`mailpit-workbench:1025`), nunca al dominio HTTPS.
- No publiques `1025`, `8025`, `1110` ni `8026` en el host si usas un reverse proxy; expón solo
  HTTPS.
- Basic Auth/SSO en el borde protege UI, API, preview y WebSocket, pero **no protege SMTP**. El
  workbench no tiene cuentas por usuario: es un buzón compartido y todo usuario autenticado ve todos
  los correos.

## Desarrollo local

Requisitos: Node 20.19+ (recomendado 22), pnpm 12 y Mailpit v1.35.1 en `http://127.0.0.1:8025`
(HTTP/API) y `127.0.0.1:1025` (SMTP). Pasos completos, variables (`MAILPIT_URL`,
`VITE_MAILPIT_SMTP`, `VITE_MAILPIT_UI`), envío de correo de prueba y troubleshooting en
[`docs/getting-started.md`](docs/getting-started.md).

```bash
docker compose up -d mailpit   # Mailpit v1.35.1 en 8025/1025
pnpm install
pnpm dev                       # http://127.0.0.1:5173
pnpm check                     # lint + typecheck + build
pnpm test                      # Vitest + Testing Library
pnpm gen:api                   # regenera src/api/types.gen.ts desde el OpenAPI fijado
```

Los tipos de Mailpit se generan desde `src/api/mailpit-openapi.json`, fijado a v1.35.1. El archivo
generado se versiona; `pnpm gen:api` es determinista y no necesita el servidor en marcha. La matriz
de compatibilidad está en [`docs/product/mailpit-compatibility.md`](docs/product/mailpit-compatibility.md).

Si otro proyecto ocupa el 5173, Vite elige el siguiente puerto libre y lo imprime en consola.
`MAILPIT_URL` apunta el proxy de Vite a otra instancia; el proxy reescribe `Origin` porque Mailpit
rechaza orígenes ajenos, reenvía el WebSocket `/api/events` que alimenta el indicador `live` y
controla la CSP de `/view`.

## Docker en resumen

```bash
# Dos contenedores: workbench en 8080, UI oficial de Mailpit en 8025, SMTP en 1025
docker compose up --build

# Imagen todo-en-uno: UI pública en 8025, SMTP en 1025, Mailpit interno en 127.0.0.1:8026
docker build -f Dockerfile.mailpit -t ghcr.io/<owner>/mailpit-workbench:<tag> .
docker run --rm -p 1025:1025 -p 8025:8025 ghcr.io/<owner>/mailpit-workbench:<tag>
```

Despliegue completo (Compose, imagen todo-en-uno, persistencia `/data` con
`MP_DATABASE=/data/mailpit.db`, TLS, auth en el borde, actualización y límites) en
[`docs/deploy.md`](docs/deploy.md). Para Dokploy sigue
[`deploy/dokploy/README.md`](deploy/dokploy/README.md).

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/getting-started.md`](docs/getting-started.md) | Desarrollo local paso a paso, variables, scripts, envío de correo de prueba, API/UI y troubleshooting. |
| [`docs/deploy.md`](docs/deploy.md) | Despliegue Docker: Compose de dos contenedores, imagen todo-en-uno, auth/TLS en el borde, persistencia y respaldo, actualización, límites y troubleshooting. |
| [`deploy/dokploy/README.md`](deploy/dokploy/README.md) | Runbook de Dokploy: publicación GHCR, Application, Dominio/HTTPS, Basic Auth/SSO de Traefik, SMTP interno en `dokploy-network`, Compose alternativo y checklist de seguridad. |
| [`docs/other-deployments.md`](docs/other-deployments.md) | VPS con Caddy/nginx/Traefik, forward-auth/SSO, Kubernetes, CI/E2E y conexión SMTP sin exponer `1025`. |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Entorno local, chequeos, commits, releases, gitleaks y respuesta ante fugas. |
| [`docs/product/mailpit-compatibility.md`](docs/product/mailpit-compatibility.md) | Contrato OpenAPI consumido, versión fijada de Mailpit y actualización del pin. |
| [`e2e/README.md`](e2e/README.md) | Suite Playwright, fixture de relay y ejecución local/CI. |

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
  reducido, filas por página, zona horaria, marcar leído al abrir y notificaciones del navegador.
- Badge de no leídos en título/favicon (y `setAppBadge` si está soportado) y notificaciones de
  escritorio con permiso explícito desde Ajustes › Bandeja.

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
  revisión de `mi-proyecto/apps/console` y arquitectura objetivo del workbench.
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
