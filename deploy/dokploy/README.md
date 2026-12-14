# Despliegue en Dokploy

Runbook paso a paso para desplegar la imagen todo-en-uno de Mailpit Workbench (`Dockerfile.mailpit`)
en Dokploy con HTTPS, Basic Auth/SSO en Traefik y envío interno de correo desde otras aplicaciones
y proyectos del mismo Dokploy.

Reglas que aplican a todo el runbook:

- El dominio público (`https://mailpit.example.com`) sirve el workbench y su API proxeada; **no
  recibe correo**. Las aplicaciones envían SMTP al puerto `1025` por la red interna de Docker.
- No publiques `1025`, `8025`, `1110` ni `8026` en el host; entra siempre por Traefik al puerto
  interno `8025`.
- Basic Auth o SSO en Traefik protege la UI, `/api`, `/view` y el WebSocket `/api/events`, pero
  **no protege SMTP**. El aislamiento de `1025` depende de la red interna o de auth SMTP.
- El workbench no tiene cuentas por usuario: todas las personas autenticadas ven el mismo buzón y
  todos los correos capturados.
- La interfaz de Dokploy cambia entre versiones; donde diga «según tu versión de Dokploy», busca
  la etiqueta equivalente en tu panel.

Para una visión general de los modos Docker y del borde TLS/auth, consulta
[`docs/deploy.md`](../../docs/deploy.md). Para VPS genéricos, Kubernetes y CI, consulta
[`docs/other-deployments.md`](../../docs/other-deployments.md).

## 1. Publicar la imagen en GHCR

La imagen todo-en-uno se publica en GitHub Container Registry (GHCR) con el workflow
`.github/workflows/publish-image.yml`. Sustituye `<owner>` por el propietario del repositorio o de
tu fork (por ejemplo, tu usuario u organización de GitHub).

### Opción A: tag `v*` o ejecución manual del workflow

1. Publica un tag `v*` (o deja que release-please lo cree al mergear su PR de release):

   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

   También puedes lanzarlo manualmente desde GitHub → **Actions → Publish image → Run workflow**.

2. El workflow construye `Dockerfile.mailpit` para `linux/amd64` y publica
   `ghcr.io/<owner>/mailpit-workbench` con estos tags (en un push de tag `v*`; una ejecución
   manual sin tag no genera el tag semver):

   | Tag | Ejemplo | Uso |
   |---|---|---|
   | `latest` | `latest` | Mutable; solo para pruebas. |
   | Versión semver sin `v` | `1.0.0` | Recomendado en producción; fija una versión. |
   | SHA corto del commit | `sha-abc1234` | Trazabilidad exacta de un build. |

   Verifica que la imagen existe y se puede descargar:

   ```bash
   docker pull ghcr.io/<owner>/mailpit-workbench:1.0.0
   docker image inspect ghcr.io/<owner>/mailpit-workbench:1.0.0 --format '{{.RepoDigests}}'
   ```

### Opción B: package público o privado en GHCR

- **Público (sin credenciales en Dokploy):** en GitHub → **Packages** → `mailpit-workbench` →
  **Package settings** → **Change visibility → Public**. Dokploy podrá descargar la imagen sin
  registry credentials.
- **Privado:** en Dokploy añade las credenciales del registry (según tu versión, en **Settings →
  Registry** o en la configuración del servidor/registry de Dokploy):
  - Registry: `ghcr.io`
  - Usuario: tu usuario de GitHub
  - Contraseña/token: un token con permiso `read:packages` (por ejemplo un PAT clásico con
    `read:packages` o un fine-grained token con lectura de packages).

  No pegues tokens en el repositorio ni en variables de build de la aplicación.

### Alternativa sin GHCR: build desde Git en Dokploy

En lugar de publicar la imagen, puedes crear una Application desde el repositorio Git con:

- **Source:** repositorio Git de Mailpit Workbench.
- **Build Type:** Dockerfile.
- **Dockerfile path:** `Dockerfile.mailpit`.

El build es más lento porque compila el frontend dentro de Dokploy y necesita recursos para Node 22
/ pnpm, pero no requiere publicar la imagen. Si necesitas los `ARG` de build
(`VITE_MAILPIT_UI`, `VITE_MAILPIT_SMTP`), configúralos en los build args de Dokploy si tu versión
lo permite; si no, usa la imagen de GHCR construida con esos argumentos o reconstruye con un
Dockerfile adaptado.

## 2. Crear la Application en Dokploy

La ruta recomendada es una **Application**, porque Dokploy gestiona el middleware `basicAuth` de
Traefik desde su interfaz.

1. **Crear el servicio.** En tu proyecto de Dokploy crea una Application llamada
   `mailpit-workbench` (o el nombre que quieras; ese nombre será el hostname interno habitual en
   la red de Dokploy).

2. **Configurar Source.**
   - Elige **Docker Image** y usa `ghcr.io/<owner>/mailpit-workbench:1.0.0` (o el tag fijado que
     corresponda; evita `latest` en producción).
   - Si el paquete es privado, asocia las credenciales del registry del paso 1.
   - Alternativa: elige el repositorio Git y el Dockerfile `Dockerfile.mailpit` (ver opción B del
     paso 1).

3. **Redes.** En **Advanced → Networks** (o **Networks**, según tu versión), confirma que el
   servicio está conectado a `dokploy-network`, que es lo habitual por defecto. Anota el nombre de
   la red si usas una red personalizada. Esta red es la que permitirá que otras aplicaciones del
   mismo Dokploy resuelvan `mailpit-workbench` y le hablen por SMTP al puerto `1025`.

4. **Variables de entorno.** Opcionales pero recomendadas:

   ```env
   MP_DATABASE=/data/mailpit.db
   MP_MAX_MESSAGES=1000
   MP_MAX_AGE=7d
   ```

   - `MP_DATABASE=/data/mailpit.db` activa la base SQLite persistente. Mailpit usa por defecto una
     base temporal y conserva como máximo 500 mensajes; `MP_MAX_MESSAGES` y `MP_MAX_AGE` ajustan
     la retención.
   - Sin `MP_DATABASE` los correos se pierden al recrear el contenedor, aunque montes el volumen.

5. **Volumen persistente.** En Dokploy, monta un volumen persistente en `/data` (según tu versión,
   en **Advanced → Volumes** o en la sección **Volumes** del servicio). Sin volumen, cada redeploy
   de Dokploy recrea el contenedor y se pierde la base de datos. Con `MP_DATABASE=/data/mailpit.db`
   y el volumen en `/data`, los correos sobreviven a reinicios y redeploys.

   Respalda el volumen si los correos importan; puedes copiar el fichero `/data/mailpit.db*` con
   el contenedor detenido o con una herramienta de backup del host.

6. **Dominio y HTTPS.** En **Domains**, añade `mailpit.example.com` apuntando al puerto interno
   **`8025`** y activa HTTPS/Let's Encrypt. Antes, crea el registro DNS `A`/`AAAA` de
   `mailpit.example.com` hacia el servidor de Dokploy.

   - No añadas mapeos de puertos del host para `1025`, `8025` ni `8026`; el dominio debe entrar por
     Traefik al puerto `8025`.
   - El dominio HTTPS solo sirve la UI/API del workbench; no es un servidor SMTP.

7. **Autenticación en el borde.** En **Advanced → Security** o **Basic Auth** (el nombre depende de
   tu versión de Dokploy), crea un usuario y una contraseña fuerte. Dokploy genera el middleware
   `basicAuth` de Traefik y lo asocia al router del dominio. Eso protege la UI, `/api`, `/view` y
   el WebSocket `/api/events`.

   - Si prefieres MFA/SSO, activa la protección SSO de Dokploy en lugar de Basic Auth (según tu
     versión y proveedor configurado). La protección debe cubrir todas las rutas, incluido
     `/api/events`.
   - No actives a la vez `--ui-auth-file` de Mailpit con credenciales distintas a las del borde:
     Traefik puede eliminar o consumir la cabecera `Authorization` y Mailpit devolvería `401`. Si
     autenticas en Traefik, deja el auth HTTP de Mailpit desactivado.

8. **Deploy.** Guarda y haz **Deploy**. Revisa los logs del servicio y el estado del contenedor en
   Dokploy.

### Verificar la Application

Sustituye el dominio y las credenciales por los valores reales de tu despliegue. Los ejemplos usan
placeholders para que no se copien credenciales reales al repositorio.

```bash
# Exporta tus credenciales en variables para no escribirlas en scripts ni en el repositorio
export WB_USER='usuario'
export WB_PASS='clave'

# Sin credenciales: Basic Auth debe responder 401
# (con SSO/forward-auth puede ser 302 o 401 según la configuración)
curl -I https://mailpit.example.com/

# Con Basic Auth: /api/v1/info devuelve el JSON de la instancia
curl -fsS --user "$WB_USER:$WB_PASS" https://mailpit.example.com/api/v1/info | head -c 400; echo

# CSP estricta aplicada al preview a través del dominio (el id de ejemplo no necesita existir)
curl -sSI --user "$WB_USER:$WB_PASS" \
  'https://mailpit.example.com/view/anything.html?embed=1' \
  | grep -i content-security-policy

# Comprobar el contenedor en el servidor (nombre exacto según Dokploy)
docker ps --filter name=mailpit-workbench
docker logs --tail 100 <nombre-del-contenedor>
```

Comprobaciones en el navegador:

- En una ventana de incógnito, `https://mailpit.example.com/` pide usuario/contraseña y después
  carga el workbench.
- El indicador `live` de la barra lateral se actualiza al recibir un correo (WebSocket
  `/api/events` funcionando a través de Traefik y de la autenticación).
- Tras un redeploy, si configuraste volumen `/data` y `MP_DATABASE`, los mensajes anteriores siguen
  visibles.

## 3. Conectar otra aplicación de Dokploy para enviar correo

La autenticación HTTP del workbench no afecta al envío SMTP. La aplicación debe hablar con Mailpit
por la **red interna de Docker**, nunca por el dominio público ni por un puerto `1025` publicado a
internet.

### 3.1. Red compartida y DNS interno

1. Asegúrate de que la aplicación y `mailpit-workbench` están en la **misma red** de Dokploy. En
   **Advanced → Networks** de la aplicación, conecta el servicio a `dokploy-network` (o a la misma
   red personalizada donde esté Mailpit). Si la aplicación usa una red aislada, conéctala a la
   misma red que Mailpit o agrégalas a una red común.

   Si la aplicación es un stack Compose con una red interna propia (por ejemplo
   `mi-proyecto-net` con `internal: true`), el servicio que envía correo (normalmente `worker`)
   debe estar también en `dokploy-network`. El resto de la red interna sigue aislada.

2. Obtén el nombre DNS interno de Mailpit. Prueba primero con el nombre del servicio o del
   contenedor que muestra Dokploy (normalmente `mailpit-workbench`):

   ```bash
   # En el terminal del contenedor de la aplicación:
   getent hosts mailpit-workbench
   nc -zv mailpit-workbench 1025
   ```

   Si no resuelve, mira el nombre real del contenedor en Dokploy (pestaña **Docker**) o en el
   servidor:

   ```bash
   docker network inspect dokploy-network \
     --format '{{range .Containers}}{{.Name}} {{end}}'
   ```

   Usa ese nombre exacto como host SMTP. Si la aplicación está en un Compose con alias propio,
   también puedes crear un alias interno en tu stack; el hostname debe ser resoluble desde los
   contenedores de la aplicación y apuntar al contenedor de Mailpit en `dokploy-network`.

### 3.2. Configurar el mailer de la aplicación

Ejemplo genérico de variables de entorno de una aplicación/worker (los nombres exactos dependen de
tu framework):

```env
SMTP_HOST=mailpit-workbench
SMTP_PORT=1025
SMTP_USER=
SMTP_PASS=
SMTP_SECURE=false
SMTP_FROM=no-reply@example.test
SMTP_TAGS=wb.project.mi-proyecto
```

Ejemplo para Laravel:

```env
MAIL_MAILER=smtp
MAIL_HOST=mailpit-workbench
MAIL_PORT=1025
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_ENCRYPTION=null
MAIL_FROM_ADDRESS=no-reply@example.test
MAIL_FROM_NAME="Mi Proyecto"
```

Notas para el mailer:

- Host interno, puerto `1025`, SMTP sin TLS (`secure=false` / `MAIL_ENCRYPTION=null`) y sin
  credenciales por defecto. En versiones recientes de Laravel el cifrado puede configurarse con
  `MAIL_SCHEME=null`; consulta la documentación de tu versión de Laravel.
- Si tu framework no lee `SMTP_TAGS` por sí solo, añade el header `X-Tags` al mensaje o configura
  el transporte para enviarlo; el tag `wb.project.mi-proyecto` es lo que agrupa los correos en el
  filtro **Mi Proyecto** del workbench.
- Después de cambiar variables de entorno, limpia la caché de configuración si aplica
  (`php artisan config:clear`, `php artisan optimize:clear`) y haz redeploy o restart de la
  aplicación.
- Si envías desde un servicio `worker` de un Compose con red privada, añade `dokploy-network` a
  sus `networks` y define en el entorno del stack `SMTP_HOST=mailpit-workbench`,
  `SMTP_PORT=1025`, `SMTP_FROM=no-reply@example.test` y
  `SMTP_TAGS=wb.project.mi-proyecto`.

Ejemplo de Compose de aplicación con red privada y worker en `dokploy-network`:

```yaml
services:
  worker:
    image: ghcr.io/<owner>/mi-proyecto-worker:<tag>
    environment:
      SMTP_HOST: mailpit-workbench
      SMTP_PORT: "1025"
      SMTP_FROM: no-reply@example.test
      SMTP_TAGS: wb.project.mi-proyecto
    networks:
      - internal
      - dokploy-network

networks:
  internal:
    internal: true
  dokploy-network:
    external: true
```

En este ejemplo el worker habla con su base de datos por `internal` y con Mailpit por
`dokploy-network`. El nombre `mailpit-workbench` se resuelve por `dokploy-network`; `internal: true`
debe quedar solo en la red interna de la aplicación, nunca en `dokploy-network`.

### 3.3. Verificar el envío

1. **Logs de arranque.** Al desplegar, los logs del worker/aplicación deben mostrar la línea
   `smtp verified` junto al host y puerto internos (`mailpit-workbench:1025`). Si no aparece,
   revisa que las variables del mailer se hayan aplicado y que el worker esté conectado a
   `dokploy-network`.

2. **Prueba de conectividad interna.** Desde el contenedor de la aplicación:

   ```bash
   getent hosts mailpit-workbench
   nc -zv mailpit-workbench 1025
   ```

3. **Envío de extremo a extremo.** Dispara un correo real de prueba desde la aplicación (por
   ejemplo, un reset de contraseña o un comando de consola del mailer). Después:

   - Abre `https://mailpit.example.com/` con tu Basic Auth/SSO.
   - El mensaje debe aparecer en la bandeja. Si activaste `SMTP_TAGS`/`X-Tags`, filtra por el
     proyecto **Mi Proyecto** o busca el tag `wb.project.mi-proyecto` en el mensaje.
   - Verifica por API con autenticación:

     ```bash
     export WB_USER='usuario'
     export WB_PASS='clave'
     curl -fsS --user "$WB_USER:$WB_PASS" https://mailpit.example.com/api/v1/info
     curl -fsS --user "$WB_USER:$WB_PASS" https://mailpit.example.com/api/v1/messages
     ```

   - Revisa los headers del mensaje en el workbench (por ejemplo `X-Tags`) y confirma que el
     remitente/destinatario son los esperados.

4. **Aislamiento opcional del SMTP.** Si quieres que solo la aplicación pueda inyectar correo:

   - Crea una red Docker privada y conecta solo la aplicación y Mailpit; mantén Mailpit también en
     `dokploy-network` para que Traefik siga entrando al puerto `8025`. En una Application de
     Dokploy, la forma práctica es conectar la aplicación a la misma red de Mailpit o usar el
     stack Compose con alias; valora esta opción según tu topología.
   - Como alternativa, activa autenticación SMTP en Mailpit con `--smtp-auth-file` /
     `MP_SMTP_AUTH_FILE` (o `MP_SMTP_AUTH`) y configura las mismas credenciales en la aplicación.
     Sin TLS dentro de Docker necesitarás `--smtp-auth-allow-insecure` /
     `MP_SMTP_AUTH_ALLOW_INSECURE=true`, o configura TLS/STARTTLS en Mailpit
     (`--smtp-tls-cert`, `--smtp-tls-key`, `--smtp-require-starttls`). El auth SMTP es
     independiente del Basic Auth de Traefik.

## 4. Alternativa: desplegar como Docker Compose en Dokploy

Si prefieres un stack Compose con volumen persistente y un hostname interno fijo
(`mailpit-workbench`), usa `deploy/dokploy/docker-compose.yml`. En Dokploy crea un servicio
**Docker Compose**, pega el contenido del archivo y ajusta la variable `MAILPIT_WORKBENCH_IMAGE`
si quieres fijar una versión concreta de tu imagen:

```env
MAILPIT_WORKBENCH_IMAGE=ghcr.io/<owner>/mailpit-workbench:1.0.0
```

Notas del compose incluido:

- El servicio se llama `mailpit`, usa la imagen todo-en-uno, monta `mailpit-data:/data`, define
  `MP_DATABASE=/data/mailpit.db`, `MP_MAX_MESSAGES=1000` y `MP_MAX_AGE=7d`, y expone internamente
  `8025` y `1025` (sin publicar puertos en el host).
- El alias de red `mailpit-workbench` queda disponible para las aplicaciones en `dokploy-network`.
- Añade un dominio al servicio `mailpit`, puerto interno `8025`, con HTTPS. El tráfico entra por
  Traefik al puerto `8025` del contenedor.
- Si el package de GHCR es privado, configura las credenciales del registry en Dokploy antes de
  desplegar; el valor por defecto del archivo apunta a la imagen publicada por el propietario del
  repositorio, cámbialo por la tuya si hiciste fork o publicas con otro `<owner>`.

### Basic Auth en Traefik para el Compose

En Dokploy, la interfaz de **Basic Auth** integrada está pensada para Applications; para un Compose
crea el middleware en la configuración dinámica de Traefik (según tu versión de Dokploy, el
mecanismo para añadir configuración dinámica puede variar):

```yaml
http:
  middlewares:
    mailpit-workbench-auth:
      basicAuth:
        users:
          - "admin:$apr1$reemplaza-por-tu-hash"
```

Genera el hash con `htpasswd -nbB admin 'tu-contraseña'` (o `openssl passwd -apr1`) y coloca el
resultado completo `usuario:hash` en `users`. Asocia `mailpit-workbench-auth@file` en el campo
**Middlewares** del dominio de Dokploy. Si tu versión de Dokploy ya ofrece Basic Auth para Compose
en la UI, úsala directamente. Comprueba que el middleware se aplica a todas las rutas, incluido
`/api` y `/api/events`, y que la respuesta sin credenciales es `401`.

## 5. Troubleshooting

| Síntoma | Causa probable | Solución |
|---|---|---|
| Dokploy no puede descargar la imagen (`denied` / `pull access denied`) | Package GHCR privado sin credenciales o tag inexistente | Configura registry credentials con un token `read:packages` o haz público el package; verifica que el workflow publicó el tag (`latest`, `1.0.0`, SHA). |
| El dominio devuelve `502` | Puerto interno incorrecto o contenedor no sano | En Dokploy el dominio debe apuntar al puerto interno `8025` (no `1025`, `8026` ni `8080`); revisa logs y healthcheck del contenedor. |
| `404` en el dominio | Dominio asignado al servicio/puerto equivocado o router sin configurar | Revisa Domains del servicio, que el dominio apunte a `8025` y que Traefik tenga el router activo. |
| `401` incluso con las credenciales correctas | Conflicto con `--ui-auth-file` de Mailpit, `Authorization` consumida por Traefik o credenciales mal asociadas | Quita el auth de Mailpit si usas Basic Auth de Traefik; revisa el middleware asociado al router y prueba con `curl -u`. En SSO, revisa cookies/redirecciones. |
| `/` carga pero `/api/...` devuelve `502` | Mailpit interno caído o se pasó `--listen`/se cambió `MP_UI_BIND_ADDR` | Revisa logs del contenedor; Mailpit debe escuchar en `127.0.0.1:8026`; no pases `--listen`. |
| El indicador `live` no se actualiza | El middleware/proxy corta o buffea `/api/events` o la auth bloquea el WebSocket | Verifica que Basic Auth/SSO cubra `/api/events` y que Traefik/Dokploy permita WebSocket; prueba en incógnito y revisa logs del navegador (WS 401/403/502). |
| La app no conecta a SMTP (`Connection refused`/timeout/DNS) | App y Mailpit en redes distintas, hostname incorrecto o la app usa dominio HTTPS/puerto equivocado | Conecta ambos a `dokploy-network`; usa `mailpit-workbench:1025`; ejecuta `getent hosts mailpit-workbench` y `nc -zv mailpit-workbench 1025` dentro de la app; revisa que el worker esté en `dokploy-network`. |
| La app conecta pero falla el envío por TLS/auth | La app intenta STARTTLS/TLS o envía credenciales a un SMTP sin TLS/auth | Configura SMTP sin TLS y sin credenciales en la red interna; si activas auth SMTP, configura TLS o `MP_SMTP_AUTH_ALLOW_INSECURE=true` y las mismas credenciales en la app. |
| Los correos desaparecen tras redeploy | Falta volumen `/data` o falta `MP_DATABASE=/data/mailpit.db` | Configura ambos; un volumen sin `MP_DATABASE` no persiste la base. En Compose verifica el volumen `mailpit-data`. |
| Los logs del worker no muestran `smtp verified` | Variables de mailer no aplicadas, caché de configuración o falta red compartida | Limpia caché (`php artisan config:clear` si aplica), redeploy del worker, revisa `SMTP_HOST`/`MAIL_HOST` y la red. |
| El correo no aparece en el filtro del proyecto | La app no envía `X-Tags`/`SMTP_TAGS` o usa otro slug | Envía `X-Tags: wb.project.mi-proyecto`; el tag debe ser exactamente `wb.project.<slug>`. Revisa el tag en el mensaje o en `/api/v1/messages`. |
| Los enlaces de la UI apuntan a `127.0.0.1:8025`/`1025` | La imagen se construyó sin `VITE_MAILPIT_UI`/`VITE_MAILPIT_SMTP` | Construye/publica la imagen con `--build-arg VITE_MAILPIT_UI=https://mailpit.example.com --build-arg VITE_MAILPIT_SMTP=mailpit-workbench:1025` (o usa el build desde Git con build args). |
| Error `403 Blocked due to disallowed Host header` | Mailpit arrancó con `MP_ALLOWED_HOSTS` restrictivo | Añade `127.0.0.1`/el host interno correspondiente a la allowlist o elimina la restricción; los loopback están siempre permitidos. |
| El SSO redirige en bucle | Configuración del proveedor/proxy o headers `X-Forwarded-*` incorrectos | Revisa la configuración de Traefik/Dokploy para tu versión, el callback del proveedor y que las cookies de sesión lleguen al dominio. |

## 6. Checklist de seguridad

- [ ] El dominio `https://mailpit.example.com` usa HTTPS con Let's Encrypt (o certificado válido) y
      redirige HTTP a HTTPS.
- [ ] Basic Auth o SSO está activo **antes** de compartir la URL, y cubre `/`, `/api/*`, `/view/*`
      y `/api/events`. Sin credenciales, el dominio responde `401` (o redirección SSO).
- [ ] No hay puertos del host publicados para `1025`, `8025`, `1110` ni `8026`; solo entra tráfico
      por Traefik a `8025` vía dominio.
- [ ] Las aplicaciones envían SMTP a `mailpit-workbench:1025` por `dokploy-network` (o red privada
      común); no usan el dominio público ni el puerto `1025` expuesto a internet.
- [ ] La aplicación/worker está conectado a `dokploy-network` (o red común) y el resto de su red
      interna sigue aislada; los logs muestran `smtp verified`.
- [ ] Se entiende que Basic Auth/SSO no protege SMTP y que cualquier contenedor de la red común
      puede inyectar correo en `1025` salvo que se aísle la red o se active auth SMTP con TLS o
      `MP_SMTP_AUTH_ALLOW_INSECURE=true`.
- [ ] `MP_DATABASE=/data/mailpit.db` y volumen persistente `/data` configurados; existe un
      procedimiento de respaldo y restauración probado.
- [ ] `MP_MAX_MESSAGES` y `MP_MAX_AGE` fijados según necesidad para evitar crecimiento ilimitado.
- [ ] La imagen usa un tag fijo (versión o SHA), no `latest`; el workflow publica solo imágenes
      `linux/amd64` desde el repositorio correcto.
- [ ] No se activa `--ui-auth-file` de Mailpit con credenciales distintas al Basic Auth del borde;
      si se usa SSO, no se mezcla con Basic Auth de Mailpit.
- [ ] El workbench es un buzón compartido sin cuentas por usuario: el acceso se limita a personas
      de confianza y no se usa para datos sensibles de producción.
- [ ] No hay credenciales, dominios reales, IPs, tokens ni identificadores privados en el
      repositorio; `pnpm secrets:scan` y el hook de gitleaks pasan.
