# Desarrollo local

Guía paso a paso para ejecutar Mailpit Workbench en tu máquina con Vite y Mailpit. Para desplegar
en Docker, un servidor o Dokploy usa [`docs/deploy.md`](deploy.md),
[`deploy/dokploy/README.md`](../deploy/dokploy/README.md) o
[`docs/other-deployments.md`](other-deployments.md).

## Requisitos

| Herramienta | Versión | Notas |
|---|---|---|
| Node.js | 20.19+ (`engines`); recomendado 22 | CI y las imágenes Docker usan Node 22. |
| pnpm | 12 | CI instala pnpm 12; los Dockerfiles fijan `pnpm@12.15.0`. |
| Docker + plugin Compose | Actual | Opcional si ya tienes un Mailpit v1.35.1 nativo o compartido. |
| Mailpit | v1.35.1 | El contrato OpenAPI está fijado a esa versión. |
| Git | Actual | Necesario para clonar y para los hooks de pre-commit. |

Opcional para E2E: Google Chrome del sistema o Chromium de Playwright (ver
[`e2e/README.md`](../e2e/README.md)).

## 1. Clonar e instalar

Sustituye `<owner>` por el propietario del repositorio o de tu fork:

```bash
git clone https://github.com/<owner>/mailpit-workbench.git
cd mailpit-workbench
pnpm install
```

`pnpm install` ejecuta el script `prepare`, que configura `core.hooksPath` a `.githooks`. Ese hook
de pre-commit exige `gitleaks` instalado; si el comando falla o no quieres instalar gitleaks
todavía, revisa [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## 2. Levantar Mailpit

Mailpit escucha por defecto en `127.0.0.1:1025` (SMTP) y `127.0.0.1:8025` (UI/API HTTP).

### Opción A: Docker Compose (recomendada)

El `docker-compose.yml` del repositorio fija `axllent/mailpit:v1.35.1` y espera a su healthcheck:

```bash
docker compose up -d mailpit
docker compose ps
```

Comprueba que responde:

```bash
curl -fsS http://127.0.0.1:8025/api/v1/info
```

### Opción B: `docker run`

```bash
docker run --rm --name mailpit-dev -p 1025:1025 -p 8025:8025 axllent/mailpit:v1.35.1
```

Sin volumen persistente, los correos se pierden cuando se elimina el contenedor. Mailpit usa por
defecto una base temporal y conserva como máximo 500 mensajes; puedes ajustarlo con
`MP_MAX_MESSAGES` y `MP_MAX_AGE` si lo necesitas.

Si el puerto HTTP `8025` está ocupado, detén el otro proceso o cambia el mapeo del host (por
ejemplo `-p 8026:8025`) y apunta `MAILPIT_URL` a ese puerto. Si solo está ocupado el `1025`, cambia
únicamente el mapeo SMTP (por ejemplo `-p 1026:1025`) y usa esa dirección al enviar correo y en
`VITE_MAILPIT_SMTP`.

## 3. Levantar el workbench

```bash
pnpm dev
```

Abre <http://127.0.0.1:5173>. Si el puerto 5173 está ocupado, Vite elige el siguiente puerto libre
y lo imprime en la consola.

El servidor de Vite hace de proxy same-origin:

- Reenvía `/api/*` y `/view/*` a `MAILPIT_URL` (incluido el WebSocket `/api/events`).
- Reescribe `Origin` a la URL de Mailpit porque Mailpit rechaza orígenes distintos al suyo.
- Aplica la CSP estricta a `/view/*` y solo amplía `img-src` cuando la petición lleva
  `allowremote=1`.

Para probar el build de producción en local:

```bash
pnpm build
pnpm preview   # http://127.0.0.1:4173, con el mismo proxy que dev
```

## Variables de entorno

| Variable | Cuándo se lee | Valor por defecto | Uso |
|---|---|---|---|
| `MAILPIT_URL` | Al arrancar Vite (`dev`/`preview`) | `http://127.0.0.1:8025` | Destino del proxy de Vite para `/api` y `/view`, incluido el WebSocket. No se expone al navegador. |
| `VITE_MAILPIT_SMTP` | En build/dev (Vite la incrusta en el bundle) | `127.0.0.1:1025` | Dirección SMTP que muestra la barra lateral/ajustes como referencia para enviar correo. |
| `VITE_MAILPIT_UI` | En build/dev (Vite la incrusta en el bundle) | `http://127.0.0.1:8025` | URL base para el enlace «Abrir Mailpit» y para abrir el preview de un mensaje en la UI oficial. |

Notas importantes:

- `MAILPIT_URL` se lee desde `process.env` en `vite.config.ts`; defínela en la shell antes de
  arrancar Vite y reinicia el servidor tras cambiarla. No la pongas solo en `.env.local` esperando
  que el proxy la lea.

  ```bash
  MAILPIT_URL=http://127.0.0.1:8027 pnpm dev
  ```

- `VITE_MAILPIT_SMTP` y `VITE_MAILPIT_UI` sí se pueden definir en `.env.local` (ignorado por Git)
  o en la shell. Al ser variables `VITE_*` quedan visibles en el bundle del navegador: no pongas
  secretos ahí.

  ```dotenv
  # .env.local
  VITE_MAILPIT_SMTP=127.0.0.1:1025
  VITE_MAILPIT_UI=http://127.0.0.1:8025
  ```

- En desarrollo no hay autenticación: no expongas el servidor de Vite fuera de `127.0.0.1`.

## Scripts

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo de Vite en `http://127.0.0.1:5173`. |
| `pnpm build` | `tsc -b && vite build`; genera `dist/`. |
| `pnpm preview` | Sirve `dist/` en `http://127.0.0.1:4173` con el proxy de Mailpit. |
| `pnpm lint` | Oxlint. |
| `pnpm typecheck` | TypeScript (`tsc -b`). |
| `pnpm test` | Vitest + Testing Library (una pasada). |
| `pnpm test:watch` | Vitest en modo watch. |
| `pnpm check` | `lint` + `typecheck` + `build`; mismo chequeo que CI. |
| `pnpm test:e2e` | Playwright contra un Mailpit real; requiere Mailpit y navegador. |
| `pnpm test:e2e:ui` | Playwright en modo UI interactivo. |
| `pnpm gen:api` | Regenera `src/api/types.gen.ts` desde el OpenAPI fijado. |
| `pnpm demo:record` | Regenera el vídeo demo (requiere ffmpeg y Chrome; ver [`docs/demo/README.md`](demo/README.md)). |
| `pnpm secrets:scan` | Gitleaks sobre el historial Git con `.gitleaks.toml`. |
| `pnpm secrets:scan:files` | Gitleaks sobre los archivos del directorio con `.gitleaks.toml`. |

Los tipos de Mailpit se generan desde `src/api/mailpit-openapi.json`, fijado a v1.35.1. El archivo
generado se versiona; `pnpm gen:api` es determinista y no necesita Mailpit en marcha. La matriz de
compatibilidad y el procedimiento para actualizar el pin están en
[`docs/product/mailpit-compatibility.md`](product/mailpit-compatibility.md).

## Enviar un correo de prueba

Los proyectos son tags `wb.project.*` de Mailpit: la barra lateral detecta los tags
`wb.project.<slug>` y los usa como filtros. Para que un correo aparezca en el proyecto
`mi-proyecto`, añade `X-Tags: wb.project.mi-proyecto` (o el campo `Tags` en la API).

### Desde la UI

Usa el botón **Crear mensaje** del composer. El mensaje se guarda directamente en Mailpit a través
de la API; no pasa por SMTP ni por chaos.

### Por SMTP con Python (sin dependencias externas)

```bash
python3 - <<'PY'
from email.message import EmailMessage
import smtplib

msg = EmailMessage()
msg["From"] = "no-reply@example.test"
msg["To"] = "dev@example.test"
msg["Subject"] = "Prueba local"
msg["X-Tags"] = "wb.project.mi-proyecto"
msg.set_content("Hola desde SMTP local")
msg.add_alternative(
    "<p>Hola desde <strong>SMTP local</strong></p>",
    subtype="html",
)

with smtplib.SMTP("127.0.0.1", 1025) as smtp:
    smtp.send_message(msg)
PY
```

### Por SMTP con `swaks` (opcional)

```bash
swaks --server 127.0.0.1:1025 \
  --from no-reply@example.test \
  --to dev@example.test \
  --header 'X-Tags: wb.project.mi-proyecto' \
  --header 'Subject: Prueba local' \
  --body 'Hola desde SMTP local'
```

### Directamente por la API de Mailpit

El endpoint `/api/v1/send` crea el mensaje sin pasar por SMTP ni chaos:

```bash
curl -fsS -X POST http://127.0.0.1:8025/api/v1/send \
  -H 'Content-Type: application/json' \
  -d '{
    "From": { "Email": "no-reply@example.test", "Name": "Workbench" },
    "To": [{ "Email": "dev@example.test" }],
    "Subject": "Prueba local vía API",
    "Text": "Hola desde la API",
    "Tags": ["wb.project.mi-proyecto"]
  }'
```

También puedes usar el proxy del workbench en `http://127.0.0.1:5173/api/v1/send` con el mismo
cuerpo.

## Inspeccionar la UI y la API

- **Workbench:** <http://127.0.0.1:5173>. La barra lateral muestra `Todos`, los proyectos
  detectados a partir de `wb.project.*` y `Sin proyecto`. El indicador `live` usa el WebSocket
  `/api/events` (con polling como fallback).
- **UI oficial de Mailpit:** <http://127.0.0.1:8025>.
- **API de Mailpit:**

  ```bash
  # Información de la instancia
  curl -fsS http://127.0.0.1:8025/api/v1/info

  # Listado de mensajes
  curl -fsS http://127.0.0.1:8025/api/v1/messages

  # Búsqueda (ejemplo por tag)
  curl -fsS 'http://127.0.0.1:8025/api/v1/search?query=tag%3Awb.project.mi-proyecto'

  # Capacidades expuestas por Mailpit (relay, spam, chaos...)
  curl -fsS http://127.0.0.1:8025/api/v1/webui
  ```

  Los mismos endpoints están disponibles a través del proxy same-origin del workbench en
  `http://127.0.0.1:5173/api/v1/...`. La referencia de la API está en
  <https://mailpit.axllent.org/docs/api-v1/> y el subconjunto que consume el workbench en
  [`docs/product/mailpit-compatibility.md`](product/mailpit-compatibility.md).

## Notificaciones y badge de pestaña

Workbench refleja los correos no leídos en la pestaña del navegador:

- El **título** muestra `(n)` delante de `Mailpit Workbench`.
- El **favicon** lleva un contador de no leídos y se restaura cuando llega a `0`.
- Si el navegador soporta `navigator.setAppBadge` (por ejemplo una PWA instalada), también se
  actualiza el badge del sistema.
- Las **notificaciones de escritorio** avisan de cada correo nuevo con remitente y asunto; al
  pulsar la notificación se enfoca la pestaña y se abre ese mensaje. Hay un throttle de 2 s para
  no encadenar avisos idénticos.

Para activarlas ve a **Ajustes › Bandeja › Notificaciones del navegador** y pulsa **Activar
notificaciones**. El navegador pedirá permiso; si lo deniegas, la propia fila lo indica y hay que
volver a permitirlo en los ajustes del sitio y recargar. Una vez concedido, el interruptor permite
silenciarlas sin retirar el permiso.

Requisitos y límites:

- `Notification` necesita un **contexto seguro**: `https://` o `http://localhost` /
  `http://*.localhost` en navegadores modernos. En `http://127.0.0.1` también se considera local.
- Las notificaciones funcionan mientras Workbench está abierta en una pestaña (aunque esté en
  segundo plano). Con la pestaña cerrada harían falta Service Worker, Web Push y un backend de
  suscripciones; Mailpit no lo ofrece.
- En navegadores que no soportan notificaciones o `setAppBadge`, el título y el favicon siguen
  funcionando y Ajustes muestra el estado correspondiente.

## Tests y verificación

```bash
pnpm check                 # lint + typecheck + build
pnpm test                  # unitarias e integración React
pnpm test:e2e              # requiere Mailpit en 127.0.0.1:8025/1025 y navegador
```

La suite E2E, sus variables (`MAILPIT_URL`, `PLAYWRIGHT_BASE_URL`,
`PLAYWRIGHT_CHROMIUM_EXECUTABLE`) y el fixture de relay están documentados en
[`e2e/README.md`](../e2e/README.md). Para revisar secretos antes de un commit o PR, consulta
[`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Troubleshooting

| Síntoma | Causa probable | Solución |
|---|---|---|
| `502` o `ECONNREFUSED` en `/api/...` | Mailpit no está levantado o `MAILPIT_URL` apunta mal | Comprueba `curl http://127.0.0.1:8025/api/v1/info`, ajusta `MAILPIT_URL` y reinicia `pnpm dev`. |
| `403 Blocked due to CORS violation` | La petición llega a Mailpit con un `Origin` distinto o sin pasar por el proxy de Vite | Accede siempre por `http://127.0.0.1:5173`; no llames al navegador contra `:8025` desde otro origen. |
| El puerto 5173 está ocupado | Otro proyecto de Vite está corriendo | Vite elige otro puerto y lo imprime en consola; usa la URL que muestre. |
| El indicador `live` no cambia | Un proxy intermedio buffea o corta `/api/events` | No pongas otro proxy delante de Vite en desarrollo; revisa que el WebSocket `/api/events` llegue a Mailpit. |
| Las imágenes remotas del correo no cargan | CSP estricta por diseño | Usa la acción explícita «cargar imágenes» del mensaje (`allowremote=1`). |
| El correo enviado no aparece | Hay un filtro de proyecto/búsqueda activo, se perdió al reiniciar Mailpit o se podó por límite | Selecciona `Todos`, limpia la búsqueda, revisa `/api/v1/messages` y reinicia Mailpit si hace falta. |
| El correo no lleva proyecto | Falta el tag `wb.project.<slug>` | Añade `X-Tags: wb.project.mi-proyecto` o el campo `Tags` al enviar. |
| `VITE_MAILPIT_*` no cambia nada | Las variables `VITE_*` se incrustan al arrancar/compilar | Reinicia `pnpm dev` o ejecuta de nuevo `pnpm build`; borra la caché del navegador si hace falta. |
| `pnpm dev` falla al iniciar | Versión de Node antigua o dependencias desactualizadas | Usa Node 20.19+ (recomendado 22), ejecuta `pnpm install` y revisa el error concreto. |
| El commit se bloquea por `gitleaks` | El hook de pre-commit no encuentra `gitleaks` o detecta un patrón | Instala `gitleaks` o corrige el hallazgo; consulta [`CONTRIBUTING.md`](../CONTRIBUTING.md). No uses `--no-verify` como norma. |
| `pnpm test:e2e` no encuentra navegador | Playwright necesita Chrome del sistema o Chromium | Sigue las opciones de [`e2e/README.md`](../e2e/README.md) o define `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. |
