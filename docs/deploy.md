# Despliegue con Docker

Guía completa para desplegar Mailpit Workbench con Docker: Compose de dos contenedores, imagen
todo-en-uno con Mailpit incluido, autenticación y TLS en el borde, persistencia, respaldo,
actualización, límites y troubleshooting.

Para Dokploy (imagen GHCR, Basic Auth de Traefik y envío SMTP interno desde otros proyectos) usa
[`deploy/dokploy/README.md`](../deploy/dokploy/README.md). Para VPS con reverse proxy genérico,
forward-auth/SSO, Kubernetes y CI usa [`docs/other-deployments.md`](other-deployments.md).

## Reglas clave

- **El dominio HTTP de la UI/API no recibe correo.** El dominio (`https://mailpit.example.com`)
  solo sirve el workbench y proxea `/api/*`, `/view/*` y el WebSocket `/api/events`. El correo de
  las aplicaciones entra por SMTP en el puerto `1025`.
- **Las aplicaciones envían SMTP al puerto `1025` por la red interna** (por ejemplo
  `mailpit-workbench:1025` o `mailpit:1025`), nunca al dominio HTTPS ni al puerto `8025`.
- **No publiques los puertos `1025`, `8025`, `1110` ni `8026` en el host cuando uses un reverse
  proxy.** Publica solo loopback para el proxy (o deja que Traefik/Dokploy lo haga por su red) y
  expón únicamente el dominio HTTPS.
- **Basic Auth (o SSO/forward-auth) en el borde protege la UI, `/api`, `/view` y el WebSocket
  `/api/events`, pero no protege SMTP.** El puerto `1025` no pasa por el proxy HTTP.
- **El workbench no tiene cuentas por usuario:** es un buzón compartido de un solo tenant. Toda
  persona autenticada en el borde ve todos los correos capturados y puede administrar tags, chaos o
  mensajes según los permisos de Mailpit.
- **Las notificaciones del navegador requieren HTTPS y permiso explícito del usuario** (Ajustes ›
  Bandeja); el título y el favicon con no leídos funcionan igualmente en contexto seguro. Con la
  pestaña cerrada no hay notificaciones: Mailpit no dispone de Web Push/backend de suscripciones.

## Modos de despliegue

| Modo | Cuándo usarlo | Puertos / URLs | Guía |
|---|---|---|---|
| **Compose de dos contenedores** (`docker-compose.yml`) | Probar el stack completo en una máquina o servidor pequeño; desarrollo con Docker. | Workbench `8080`, UI/API oficial de Mailpit `8025`, SMTP `1025`. | Este documento, [sección 1](#1-compose-de-dos-contenedores). |
| **Imagen todo-en-uno** (`Dockerfile.mailpit`) | Un solo contenedor gestionado como sustituto del contenedor oficial de Mailpit; base para Dokploy y servidores con reverse proxy. | Caddy público `8025`, Mailpit interno `127.0.0.1:8026`, SMTP `1025`. | Este documento, [sección 2](#2-imagen-todo-en-uno-dockerfilemailpit). |
| **Dokploy Application** | Producción interna con HTTPS, Basic Auth/SSO de Traefik y SMTP por `dokploy-network`. | Dominio HTTPS `mailpit.example.com` → contenedor `8025`; apps → `mailpit-workbench:1025`. | [`deploy/dokploy/README.md`](../deploy/dokploy/README.md). |
| **VPS/Docker genérico, Kubernetes, CI** | Reverse proxy Caddy/nginx/Traefik, forward-auth (Authentik, Authelia, SSO), Kubernetes o pipelines. | Dominio HTTPS propio → reverse proxy → `127.0.0.1:8025`; SMTP interno `:1025`. | [`docs/other-deployments.md`](other-deployments.md). |

Flujo típico en producción:

```text
Navegador --HTTPS--> Reverse proxy / Traefik (TLS + Basic Auth o SSO)
                          |
                          v
                    workbench Caddy :8025 (imagen todo-en-uno)
                          |
                          v
                    Mailpit HTTP/API 127.0.0.1:8026 (solo loopback)

Aplicación (misma red interna) --SMTP :1025--> Mailpit
```

El dominio público no atiende SMTP. La aplicación y Mailpit comparten red Docker para entregar el
correo por `1025`.

## 1. Compose de dos contenedores

`docker-compose.yml` levanta Mailpit (`axllent/mailpit:v1.35.1`) y el workbench (`Dockerfile`
multi-stage) en la misma red. Caddy sirve el build estático en el puerto `8080` y actúa como proxy
same-origin de `/api`, `/api/events` y `/view`, de modo que el navegador solo habla con `8080`.

### Arranque

```bash
docker compose up --build
```

En segundo plano:

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f
docker compose down
```

| Puerto | Servicio | Uso |
|---|---|---|
| `8080` | `workbench` | UI del workbench, API y preview proxeados. |
| `8025` | `mailpit` | UI y API oficiales de Mailpit. |
| `1025` | `mailpit` | SMTP para que las aplicaciones envíen correo. |

Abre `http://localhost:8080`. La UI oficial de Mailpit queda en `http://localhost:8025` y el SMTP
en `localhost:1025`.

### Qué construye

- **Build:** `node:22-alpine`, instala `pnpm@12.15.0`, ejecuta `pnpm install --frozen-lockfile` y
  `pnpm build`. No hay secretos ni variables de build en la imagen.
- **Runtime:** `caddy:2-alpine` sirve `/srv` con fallback a `index.html` para las rutas del router.
- **Proxy:** `/api/*` y `/view/*` van a `mailpit:8025`, incluido el WebSocket `/api/events`.
  Caddy reescribe `Host` y `Origin` a `http://mailpit:8025` porque Mailpit rechaza peticiones cuyo
  origen no coincide con su host, y deja pasar la cabecera `Authorization`.
- **CSP:** `/view/*` recibe la misma política que el proxy de desarrollo; `allowremote=1` amplía
  únicamente `img-src`.
- **Licencias:** incluye `LICENSE` y `THIRD-PARTY-NOTICES.md` en `/licenses/`; los textos OFL de las
  fuentes viajan en `dist/fonts/`.
- **Healthcheck:** Mailpit comprueba `/api/v1/info`; el workbench comprueba `/` en `8080` y espera
  a que Mailpit esté sano.

### Build manual y publicación

El compose es la vía soportada para construir la imagen de dos contenedores. El workflow
`.github/workflows/publish-image.yml` publica únicamente la imagen todo-en-uno
(`Dockerfile.mailpit`); si necesitas publicar la imagen de dos contenedores en un registry, hazlo
con tu propio pipeline a partir de `Dockerfile`.

La imagen de dos contenedores usa los valores de compilación por defecto de
`VITE_MAILPIT_UI` (`http://127.0.0.1:8025`) y `VITE_MAILPIT_SMTP` (`127.0.0.1:1025`). El `Dockerfile`
actual no declara `ARG` para esas variables; si vas a servir el workbench en un dominio remoto y
quieres que los enlaces de la UI apunten a ese dominio, añade `ARG`/`ENV` al `Dockerfile` y
reconstruye (ver [Límites conocidos](#limites-conocidos)).

### Persistencia opcional

Mailpit usa una base temporal en memoria/almacenamiento efímero del contenedor: al hacer
`docker compose down` se pierden los mensajes. No hay volúmenes obligatorios. Para conservarlos,
crea un `docker-compose.override.yml`:

```yaml
services:
  mailpit:
    environment:
      MP_DATABASE: /data/mailpit.db
    volumes:
      - mailpit-data:/data

volumes:
  mailpit-data:
```

Comprueba con `docker compose config` que el override se aplica. El volumen no basta por sí solo:
`MP_DATABASE=/data/mailpit.db` es lo que indica a Mailpit que use almacenamiento persistente.

### Autenticación de Mailpit (opcional)

Por defecto no hay autenticación: cualquiera que alcance el `8080` o el `8025` puede leer todo el
correo capturado. Para exigir Basic Auth en la UI y la API de Mailpit, crea un fichero de
credenciales y móntalo:

```bash
# bcrypt (recomendado); el formato user:hash lo entiende go-htpasswd
htpasswd -nbB admin 'cambia-esta-clave' > mailpit.htpasswd
```

Añade un `docker-compose.override.yml`:

```yaml
services:
  mailpit:
    command: ["--ui-auth-file", "/auth/mailpit.htpasswd"]
    volumes:
      - ./mailpit.htpasswd:/auth/mailpit.htpasswd:ro
```

El fichero también admite `user:password` en texto plano; úsalo solo en local. Como alternativa,
`MP_UI_AUTH="usuario:clave"` define credenciales en línea (separadas por espacios) y
`MP_UI_AUTH_FILE` apunta a un fichero de credenciales.

Dos consecuencias importantes:

1. **Healthcheck.** Con auth activa, `/api/v1/info` responde `401` y el healthcheck por defecto
   marca Mailpit como unhealthy, por lo que el workbench no arranca. Cambia el healthcheck a una
   ruta que no pasa por el middleware de auth:

   ```yaml
       healthcheck:
         test: ["CMD-SHELL", "wget -q -O /dev/null http://127.0.0.1:8025/livez"]
   ```

2. **Login en el workbench.** La app no implementa login. Al ser same-origin, el navegador puede
   mostrar el diálogo Basic al recibir el `401`, pero ese flujo no está probado en este
   repositorio. Para una exposición pública, autentica en el proxy externo (Basic, OIDC o
   forward-auth) y, si quieres, deja además el auth de Mailpit para la UI oficial.

No actives a la vez Basic Auth del proxy externo y `--ui-auth-file` de Mailpit con credenciales
distintas: el proxy puede consumir o eliminar la cabecera `Authorization` y Mailpit devolvería
`401`. Si usas autenticación en el borde, es más simple no activar el auth de Mailpit.

## 2. Imagen todo-en-uno (`Dockerfile.mailpit`)

`Dockerfile.mailpit` construye una sola imagen con el workbench y el binario de Mailpit v1.35.1,
pensada para instalarse como sustituto del contenedor oficial o detrás de un reverse proxy.

### Qué contiene

- **Build:** Node 22 + pnpm 12 compilan el frontend; acepta `VITE_MAILPIT_UI` y
  `VITE_MAILPIT_SMTP` como `ARG` de build.
- **Runtime:** `caddy:2-alpine` + `/mailpit` (copiado de `axllent/mailpit:v1.35.1`); incluye
  `tzdata`.
- **Caddy público en `8025`:** sirve `/srv` y proxea `/api/*`, `/view/*` y `/api/events` al
  upstream interno.
- **Mailpit interno en `127.0.0.1:8026`:** el `ENV` de la imagen fija
  `MP_UI_BIND_ADDR=127.0.0.1:8026`, `MAILPIT_UPSTREAM=127.0.0.1:8026` y `WORKBENCH_PORT=8025`.
  Caddy reescribe `Host`/`Origin` y mantiene la CSP estricta de `/view`; no hay UI oficial de
  Mailpit expuesta públicamente.
- **Entrypoint:** `deploy/entrypoint.sh` arranca `/mailpit "$@"` y Caddy, propaga el primer fallo y
  reenvía señales de parada.
- **Puertos declarados:** `1025/tcp` (SMTP), `1110/tcp` (POP3 de Mailpit; el servidor POP3 solo se
  activa si se configura auth de POP3, no lo publiques) y `8025/tcp` (Caddy).
- **Healthcheck:** `HEALTHCHECK --interval=15s --start-period=10s --start-interval=1s CMD
  ["/mailpit", "readyz"]`.
- **Licencias:** `/licenses/` incluye `LICENSE`, `THIRD-PARTY-NOTICES.md` y la licencia MIT de
  Mailpit. Sigue siendo un proyecto comunitario no oficial.

### Construir la imagen

```bash
docker build -f Dockerfile.mailpit \
  --build-arg VITE_MAILPIT_UI=https://mailpit.example.com \
  --build-arg VITE_MAILPIT_SMTP=mailpit-workbench:1025 \
  -t ghcr.io/<owner>/mailpit-workbench:<tag> .
```

`<owner>` es el propietario del repositorio o de tu fork; `<tag>` es una versión fija (por ejemplo
`1.1.0`) o el SHA corto. Evita `latest` en producción.

Variables de build:

| `ARG` | Valor por defecto si se omite | Uso |
|---|---|---|
| `VITE_MAILPIT_UI` | `http://127.0.0.1:8025` | URL para «Abrir Mailpit» y para abrir el preview en la UI oficial. En la imagen todo-en-uno no hay UI oficial pública: si lo fijas a tu dominio público (`https://mailpit.example.com`), el enlace «ver en Mailpit» de cada mensaje funciona como ruta same-origin `/view/...`; sin fijarlo apunta a `localhost:8025` y solo sirve si accedes desde el propio host. |
| `VITE_MAILPIT_SMTP` | `127.0.0.1:1025` | Dirección SMTP que muestra la barra lateral como referencia. En Dokploy/red interna usa el hostname interno, por ejemplo `mailpit-workbench:1025`. |

### Ejecutar en local

```bash
docker run --rm --name mailpit-workbench \
  -p 1025:1025 \
  -p 8025:8025 \
  -v mailpit-workbench-data:/data \
  -e MP_DATABASE=/data/mailpit.db \
  ghcr.io/<owner>/mailpit-workbench:<tag>
```

- Workbench (UI pública): <http://localhost:8025>
- SMTP: `localhost:1025`

### Ejecutar en servidor detrás de un reverse proxy

No publiques `1025` ni `8025` en `0.0.0.0`. Publica solo loopback para el proxy y deja SMTP en una
red Docker privada:

```bash
docker network create mailpit-net   # una sola vez

docker run -d --name mailpit-workbench --restart unless-stopped \
  --network mailpit-net --network-alias mailpit-workbench \
  -p 127.0.0.1:8025:8025 \
  -v mailpit-workbench-data:/data \
  -e MP_DATABASE=/data/mailpit.db \
  -e MP_MAX_MESSAGES=1000 \
  -e MP_MAX_AGE=7d \
  ghcr.io/<owner>/mailpit-workbench:<tag>
```

- El reverse proxy del host (Caddy, nginx, Traefik, Dokploy) escucha en `443` y reenvía a
  `http://127.0.0.1:8025`.
- Las aplicaciones contenedorizadas se conectan a `mailpit-net` y envían SMTP a
  `mailpit-workbench:1025`. El DNS interno resuelve el nombre/alias solo dentro de la red.
- Si una aplicación en el propio host necesita SMTP, publica `-p 127.0.0.1:1025:1025` (solo
  loopback) además del puerto `8025`; nunca `-p 1025:1025`, que lo abriría en todas las interfaces.
- Si usas Kubernetes u otra plataforma, consulta [`docs/other-deployments.md`](other-deployments.md).

Para más detalle de red, firewall y conexión de aplicaciones, consulta
[`docs/other-deployments.md`](other-deployments.md).

### Argumentos de Mailpit y variables `MP_*`

El entrypoint reenvía sus argumentos a `/mailpit`, así que opciones como `--database`,
`--ui-auth-file` o `--smtp-auth-file` siguen funcionando:

```bash
docker run --rm --name mailpit-workbench \
  -p 127.0.0.1:8025:8025 \
  -v "$PWD/mailpit.htpasswd:/auth/mailpit.htpasswd:ro" \
  ghcr.io/<owner>/mailpit-workbench:<tag> \
  --ui-auth-file /auth/mailpit.htpasswd
```

- **No pases `--listen`** ni sobrescribas `MP_UI_BIND_ADDR`: Mailpit debe escuchar en
  `127.0.0.1:8026` para que Caddy pueda proxearle. Cambiar el bind rompe el proxy interno.
- Las variables `MP_*` de Mailpit siguen aplicando (`MP_DATABASE`, `MP_MAX_MESSAGES`, `MP_MAX_AGE`,
  `MP_UI_AUTH_FILE`, `MP_SMTP_AUTH_FILE`, `MP_SMTP_AUTH_ALLOW_INSECURE`, etc.).
- El healthcheck ejecuta `/mailpit readyz` contra el puerto interno `8026`; no lo sustituyas por
  uno que dependa de una ruta autenticada.
- Recuerda la advertencia de autenticación: no combines `--ui-auth-file` con Basic Auth del proxy
  externo usando credenciales distintas. El auth SMTP es independiente y sí puede convivir con el
  auth HTTP del borde.

## 3. Autenticación, TLS y reverse proxy en el borde

El trabajo de TLS y autenticación se hace fuera del contenedor. La imagen habla HTTP plano en el
puerto `8025` (o el workbench de dos contenedores en `8080`); Caddy interno tiene `auto_https off`
y no emite certificados. El borde debe:

1. Terminar TLS (Let's Encrypt o certificado propio) y redirigir HTTP → HTTPS.
2. Exigir Basic Auth o forward-auth/SSO **antes** de llegar al workbench.
3. Permitir el upgrade WebSocket de `/api/events`, sin buffering y con timeouts largos (Mailpit
   hace ping/pong cada ~54 s).
4. Preservar la cabecera `Authorization` si usas Basic Auth en el borde o en Mailpit.
5. Enviar HSTS (`Strict-Transport-Security`); el contenedor no lo añade.

Ejemplo mínimo con Caddy del host (TLS automático + Basic Auth):

```caddyfile
mailpit.example.com {
	basic_auth {
		# Genera el hash con: caddy hash-password --plaintext 'tu-contraseña-fuerte'
		admin $2a$14$reemplaza-por-tu-hash
	}

	header Strict-Transport-Security "max-age=31536000; includeSubDomains"

	reverse_proxy 127.0.0.1:8025
}
```

Caddy reenvía WebSocket automáticamente y añade TLS con Let's Encrypt si el DNS apunta al servidor
y los puertos 80/443 están abiertos. Para nginx, Traefik, forward-auth (Authentik/Authelia/SSO) y
configuraciones completas, consulta [`docs/other-deployments.md`](other-deployments.md).

Qué protege cada capa:

| Capa | Protege | No protege |
|---|---|---|
| Reverse proxy / Traefik con Basic Auth o SSO | UI, `/api/*`, `/view/*`, WebSocket `/api/events`. | Puerto SMTP `1025`. |
| Mailpit `--ui-auth-file` / `MP_UI_AUTH_FILE` | UI/API de Mailpit y, a través del proxy, las rutas proxeadas. | SMTP `1025` salvo que actives `--smtp-auth-file`. |
| Mailpit `--smtp-auth-file` / `MP_SMTP_AUTH_FILE` | Autenticación SMTP (requiere TLS o `--smtp-auth-allow-insecure`). | HTTP/UI. |
| Red Docker privada / firewall | Aislamiento de red del puerto `1025`. | Acceso de contenedores que compartan esa red. |

El workbench no tiene login propio ni cuentas por usuario: Basic Auth/SSO del borde es una única
credencial compartida (o una sesión SSO por persona, pero todas ven el mismo buzón). Toda persona
autenticada ve todos los correos, tags y ajustes.

## 4. Persistencia, retención y respaldo

- Por defecto Mailpit usa una base SQLite temporal que se elimina al terminar el proceso. Un
  volumen montado sin `MP_DATABASE` no persiste nada.
- Para persistir, define `MP_DATABASE=/data/mailpit.db` (o el fichero que prefieras dentro del
  volumen) y monta un volumen persistente en `/data`.
- Retención: Mailpit conserva por defecto un máximo de 500 mensajes y no aplica límite de edad. En
  los ejemplos se usa `MP_MAX_MESSAGES=1000` y `MP_MAX_AGE=7d`; ajusta ambos a tu necesidad o pon
  `MP_MAX_MESSAGES=0` para desactivar el borrado automático.
- En Compose el volumen puede ser un volumen nombrado (`mailpit-data:/data`). En Dokploy monta un
  volumen persistente en `/data` desde la UI. En Kubernetes usa un PVC `ReadWriteOnce`.
- SQLite usa WAL por defecto; si el volumen vive en NFS/Samba puede dar problemas. Usa
  almacenamiento local de bloque o valora `MP_DISABLE_WAL=true`.

### Respaldo y restauración (imagen todo-en-uno)

Respalda en caliente o con el contenedor parado; para una copia consistente, detén el contenedor o
copia el fichero de base de datos y sus ficheros WAL asociados:

```bash
# Respaldo del volumen mailpit-workbench-data a un tar.gz en el directorio actual
docker run --rm \
  -v mailpit-workbench-data:/data:ro \
  -v "$PWD:/backup" \
  alpine sh -c 'tar czf /backup/mailpit-data-$(date +%F).tar.gz -C /data .'
```

Restauración en un volumen nuevo (con el contenedor detenido):

```bash
docker run --rm \
  -v mailpit-workbench-data:/data \
  -v "$PWD:/backup" \
  alpine sh -c 'tar xzf /backup/mailpit-data-AAAA-MM-DD.tar.gz -C /data'
```

Sustituye la fecha del archivo por el respaldo que quieras restaurar. En Compose, respalda el
volumen `mailpit-data` de forma equivalente o copia el fichero `/data/mailpit.db*` desde el
contenedor.

## 5. Logs, healthchecks y verificación

### Logs

```bash
docker logs -f mailpit-workbench                 # imagen todo-en-uno
docker compose logs -f workbench mailpit         # Compose de dos contenedores
```

En Dokploy usa la pestaña de logs del servicio.

### Healthchecks

```bash
# Estado de salud de la imagen todo-en-uno
docker inspect --format '{{.State.Health.Status}}' mailpit-workbench

# Estado de los servicios Compose
docker compose ps
```

El healthcheck de la imagen todo-en-uno ejecuta `/mailpit readyz` cada 15 s (con `start-period` de
10 s). El workbench de Compose comprueba `http://127.0.0.1:8080/` y Mailpit comprueba
`http://127.0.0.1:8025/api/v1/info`; si activas auth de Mailpit, recuerda cambiar el healthcheck
de Mailpit a `/livez` como se explica en la sección 1.

### Verificación

Compose:

```bash
docker compose config
docker compose ps

# API a través del proxy same-origin del workbench
curl -fsS http://localhost:8080/api/v1/info

# CSP aplicada al preview (se comprueba la cabecera aunque el id no exista)
curl -sSI 'http://localhost:8080/view/anything.html?embed=1' | grep -i content-security-policy

# API directa de Mailpit
curl -fsS http://localhost:8025/api/v1/info

# WebSocket (opcional, requiere websocat)
websocat ws://localhost:8080/api/events
```

Imagen todo-en-uno:

```bash
docker ps --filter name=mailpit-workbench
docker inspect --format '{{.State.Health.Status}}' mailpit-workbench

curl -fsS http://127.0.0.1:8025/api/v1/info
curl -fsSI http://127.0.0.1:8025/

# CSP aplicada al preview (se comprueba la cabecera aunque el id no exista)
curl -sSI 'http://127.0.0.1:8025/view/anything.html?embed=1' | grep -i content-security-policy
```

Con autenticación en el borde (sustituye dominio y credenciales por los tuyos):

```bash
# Exporta tus credenciales en variables para no escribirlas en scripts ni en el repositorio
export WB_USER='usuario'
export WB_PASS='clave'

# Sin credenciales: 401 (Basic Auth) o 302/401 (SSO/forward-auth)
curl -I https://mailpit.example.com/

# Con Basic Auth: 200 y JSON de la instancia
curl -fsS --user "$WB_USER:$WB_PASS" https://mailpit.example.com/api/v1/info

# El WebSocket también pasa por la autenticación del borde
export WB_AUTH_B64='<base64-de-usuario:clave>'
websocat -H="Authorization: Basic $WB_AUTH_B64" wss://mailpit.example.com/api/events
```

No guardes credenciales reales en scripts ni en el repositorio.

## 6. Actualizar Mailpit y la imagen

### Actualizar la imagen del workbench

- **Producción:** fija un tag concreto (`ghcr.io/<owner>/mailpit-workbench:1.1.0` o un SHA corto)
  en lugar de `latest`. Descarga la nueva versión, recrea el contenedor/servicio y verifica
  `/api/v1/info` y `/`:

  ```bash
  docker pull ghcr.io/<owner>/mailpit-workbench:<nuevo-tag>
  docker rm -f mailpit-workbench 2>/dev/null || true
  docker run -d --name mailpit-workbench --restart unless-stopped \
    --network mailpit-net --network-alias mailpit-workbench \
    -p 127.0.0.1:8025:8025 \
    -v mailpit-workbench-data:/data \
    -e MP_DATABASE=/data/mailpit.db \
    ghcr.io/<owner>/mailpit-workbench:<nuevo-tag>
  ```

  En Compose: `docker compose build --pull && docker compose up -d`. En Dokploy: actualiza el tag de
  la imagen/stack y haz redeploy. Haz un respaldo del volumen `/data` antes de actualizar si los
  correos importan; para volver atrás, vuelve al tag anterior y, si es necesario, restaura el
  respaldo.

- **Publicación automática:** el workflow `.github/workflows/publish-image.yml` se dispara con
  tags `v*` o manualmente (**Actions → Publish image → Run workflow**). Publica
  `ghcr.io/<owner>/mailpit-workbench` con los tags `latest`, la versión semver (sin `v`) y el SHA
  corto, para `linux/amd64`, usando `Dockerfile.mailpit`.

### Actualizar la versión de Mailpit

El repositorio fija Mailpit v1.35.1 en dos sitios:

- `docker-compose.yml`: `image: axllent/mailpit:v1.35.1`.
- `Dockerfile.mailpit`: `FROM axllent/mailpit:v1.35.1 AS mailpit`.

Para actualizar:

1. Cambia el tag en ambos archivos.
2. Si el contrato OpenAPI puede haber cambiado, descarga el nuevo spec y ejecuta `pnpm gen:api`,
   `pnpm test` y `pnpm check`; sigue el procedimiento de
   [`docs/product/mailpit-compatibility.md`](product/mailpit-compatibility.md) y actualiza ese
   documento.
3. Reconstruye y prueba la imagen (`docker compose up --build` o el build de `Dockerfile.mailpit`).
4. Publica una nueva release/tag del repositorio si usas GHCR; el workflow construirá la imagen con
   el nuevo binario.

## Límites conocidos

- **Un solo buzón compartido:** no hay multiusuario, multiinquilino, cuentas por usuario ni
  aislamiento por cuenta. Los tags `wb.project.*` solo filtran la vista; cualquier persona con
  acceso al workbench ve todo el correo.
- **Sin TLS ni auth propia del workbench:** el contenedor habla HTTP. La seguridad de acceso
  depende del reverse proxy externo (Basic Auth, OIDC o forward-auth) y, opcionalmente, del auth de
  Mailpit.
- **SMTP sin auth por defecto:** Mailpit no exige autenticación SMTP ni cifra el puerto `1025` por
  defecto. Cualquiera que alcance ese puerto puede inyectar correo. Mantenlo en una red interna o
  activa auth/TLS de SMTP en Mailpit.
- **El dominio HTTP no recibe correo:** apuntar el SMTP de una aplicación a
  `https://mailpit.example.com` no funciona; usa el hostname interno y el puerto `1025`.
- **Enlaces de compilación:** el enlace a la UI oficial y la dirección SMTP que muestra la app son
  valores de compilación (`VITE_MAILPIT_UI`, `VITE_MAILPIT_SMTP`). En la imagen todo-en-uno se
  pasan como `ARG` de build. En el `Dockerfile` de dos contenedores no existen esos `ARG`/`ENV`
  actualmente; por defecto apuntan a `http://127.0.0.1:8025` y `127.0.0.1:1025`, que en un
  despliegue remoto son el localhost del visitante. Añádelos y reconstruye si usas esa imagen en
  remoto.
- **Proxy same-origin:** Caddy fija `Host` y `Origin` al upstream (`mailpit:8025` en Compose,
  `127.0.0.1:8026` en la imagen todo-en-uno). Si cambias el nombre o puerto del servicio Mailpit,
  actualiza `MAILPIT_UPSTREAM` o los `header_up` de `deploy/Caddyfile`; de lo contrario Mailpit
  devuelve `403 Blocked due to CORS violation`.
- **Sin subruta (`--webroot`):** el workbench está pensado y probado en `/`; servir la app bajo un
  prefijo de ruta no está soportado. Usa un subdominio dedicado (`mailpit.example.com`).
- **CSP del shell:** `deploy/Caddyfile` aplica CSP estricta a `/view/*`, pero no define CSP para el
  shell del workbench; endurecerla requiere auditar el bootstrap inline y los estilos.
- **Sin rate limit ni cuotas de aplicación:** Mailpit tiene límites de mensajes y tamaño
  (`MP_MAX_MESSAGES`, `MP_MAX_AGE`, `MP_MAX_MESSAGE_SIZE`), pero no hay control de usuarios ni
  cuotas por aplicación. No actives `MP_ALLOW_INTERNAL_HTTP_REQUESTS` en exposiciones no confiables
  (permitiría SSRF en link/HTML checks).
- **Almacenamiento:** sin `MP_DATABASE` + volumen, los correos se pierden al recrear el contenedor.
  Un volumen en sistema de archivos de red puede requerir `MP_DISABLE_WAL=true`.

## Troubleshooting

| Síntoma | Causa probable | Solución |
|---|---|---|
| `502` en `/api/...` en Compose | Mailpit caído o nombre de servicio incorrecto | Ejecuta `docker compose ps` y `docker compose logs mailpit`; revisa `MAILPIT_UPSTREAM` y los `header_up` de `deploy/Caddyfile`. |
| El contenedor todo-en-uno se reinicia o Caddy devuelve `502` | Mailpit interno no arranca o se pasó `--listen`/se sobrescribió `MP_UI_BIND_ADDR` | Revisa `docker logs mailpit-workbench`; no pases `--listen` y deja `MP_UI_BIND_ADDR=127.0.0.1:8026`. |
| `403 Blocked due to CORS violation` | `Host`/`Origin` no coinciden con el upstream | Revisa que ambos `header_up` apunten a `MAILPIT_UPSTREAM`; si cambias el servicio Mailpit en Compose, actualiza el nombre/puerto. |
| `403 Blocked due to disallowed Host header` | Mailpit arrancó con `--allowed-hosts`/`MP_ALLOWED_HOSTS` restrictivo | Añade el host interno a la allowlist (por ejemplo `mailpit:8025` en Compose). Los loopback (`127.0.0.1`) siempre están permitidos en Mailpit. |
| Mailpit unhealthy tras activar auth | `/api/v1/info` devuelve `401` | Cambia el healthcheck de Compose a `wget -q -O /dev/null http://127.0.0.1:8025/livez`. |
| `401` continuo con Basic Auth del borde activo | Mailpit también tiene `--ui-auth-file` con otras credenciales o el proxy elimina/reescribe `Authorization` | Quita el auth de Mailpit si autenticas en el borde o alinea credenciales; comprueba el middleware de Traefik/proxy. |
| Bucle de redirección con SSO/forward-auth | Configuración del proveedor o cookies no reenviadas | Revisa la configuración del forward-auth para tu versión de Dokploy/proxy, la cookie de sesión y los headers `X-Forwarded-*`. |
| El indicador `live` no se actualiza | El proxy externo corta o buffea el WebSocket, o la auth bloquea `/api/events` | Habilita upgrade de WebSocket, desactiva buffering y usa timeout largo en `/api/events`; verifica que ese path pase por la misma auth que la UI. |
| Las imágenes del correo no cargan | CSP estricta, comportamiento esperado | Usa «cargar imágenes» en el mensaje (`allowremote=1`). |
| Una ruta profunda devuelve `404` | Falta el fallback de la SPA en un proxy/file server propio | Conserva `try_files {path} /index.html` en Caddy o sirve siempre a través del contenedor workbench; no publiques `dist/` con un servidor estático sin fallback. |
| El correo desaparece tras reiniciar/redeploy | Almacenamiento temporal sin `MP_DATABASE` o sin volumen | Configura `MP_DATABASE=/data/mailpit.db` y monta un volumen persistente en `/data`; comprueba que no se está usando otro volumen. |
| Los enlaces a `127.0.0.1:8025`/`1025` no funcionan en remoto | Valores de compilación por defecto | Reconstruye la imagen todo-en-uno con `--build-arg VITE_MAILPIT_UI=https://mailpit.example.com --build-arg VITE_MAILPIT_SMTP=mailpit-workbench:1025`; en `Dockerfile` añade `ARG`/`ENV` y reconstruye. |
| Una app no puede enviar correo al dominio HTTPS | El dominio HTTP no recibe SMTP | Configura la app con el hostname interno y el puerto `1025` en la misma red Docker (por ejemplo `mailpit-workbench:1025`); no uses `https://mailpit.example.com`. |
| La app no resuelve `mailpit-workbench` o `mailpit` | Contenedor en otra red o nombre incorrecto | Conecta ambos contenedores a la misma red (`docker network inspect`), añade el alias correspondiente y prueba `getent hosts` y `nc -zv <host> 1025` desde el contenedor de la app. |
| `docker build` falla en `pnpm install --frozen-lockfile` | `pnpm-lock.yaml` desincronizado con `package.json` | Ejecuta `pnpm install` en local, revisa y confirma el lockfile; reconstruye. |
| `docker pull ghcr.io/...` devuelve `denied` | Paquete GHCR privado o tag inexistente | Haz público el paquete o configura credenciales del registry (`ghcr.io`, usuario y token con `read:packages`); verifica que el workflow publicó ese tag. |
| El puerto `8025`/`1025` está ocupado en Compose | Otro Mailpit o workbench ya está corriendo en el host | Detén el otro proceso (`docker ps`, `docker compose down`) o cambia el mapeo del host solo para pruebas locales. No lo publiques en producción. |
