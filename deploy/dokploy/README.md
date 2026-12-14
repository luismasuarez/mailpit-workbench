# Despliegue en Dokploy

Esta guía cubre la imagen todo-en-uno de Mailpit Workbench (`Dockerfile.mailpit`) desplegada en
Dokploy con Basic Auth de Dokploy/Traefik y el envío interno desde otros proyectos.

## 1. Publicar la imagen

La imagen todo-en-uno se publica en GitHub Container Registry con el workflow
`.github/workflows/publish-image.yml`:

1. Sube los cambios y publica un tag `v*`:

   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

   También puedes lanzarlo manualmente desde GitHub → **Actions → Publish image → Run workflow**.

2. El workflow publica `ghcr.io/<owner>/mailpit-workbench` con los tags `latest`, la versión del
   tag (`1.0.0`) y el SHA corto.

3. Si Dokploy va a descargar la imagen sin credenciales de registry, pon el paquete de GHCR como
   público en GitHub → **Packages** → `mailpit-workbench` → **Package settings** → **Change
   visibility → Public**. Si prefieres mantenerlo privado, añade en Dokploy las credenciales del
   registry (`ghcr.io`, usuario de GitHub y un token con `read:packages`).

Alternativa sin GHCR: en Dokploy crea una Application desde el repositorio Git con **Build Type:
Dockerfile** y **Dockerfile path: `Dockerfile.mailpit`**. El build es más lento porque compila el
frontend dentro de Dokploy, pero no requiere publicar imagen.

## 2. Crear el servicio en Dokploy (ruta recomendada: Application)

Usa una **Application** para que Dokploy gestione Basic Auth desde su interfaz.

1. En tu proyecto de Dokploy crea una Application llamada `mailpit-workbench`.
2. En **Source**:
   - Elige **Docker Image** y usa `ghcr.io/<owner>/mailpit-workbench:latest` (o el tag fijado,
     por ejemplo `:1.0.0`), o
   - elige tu repositorio Git y el Dockerfile `Dockerfile.mailpit`.
3. En **Advanced → Networks**, confirma que el servicio está conectado a `dokploy-network` (es lo
   habitual por defecto). Anota la red si usas una red personalizada.
4. Variables de entorno opcionales:

   ```env
   MP_DATABASE=/data/mailpit.db
   MP_MAX_MESSAGES=1000
   MP_MAX_AGE=7d
   ```

   Si quieres conservar los correos entre redeploys, monta un volumen persistente en `/data` desde
   Dokploy. Sin volumen, Mailpit usa almacenamiento efímero del contenedor.

5. En **Domains**, añade tu dominio, por ejemplo `mailpit.tudominio.com`, apuntando al puerto
   interno **`8025`**, con HTTPS/Let's Encrypt activado. No publiques `1025` ni `8025` como puertos
   del host; el dominio debe entrar por Traefik.
6. En **Advanced → Security** (o **Basic Auth**, según la versión de Dokploy) crea un usuario y una
   contraseña fuerte. Dokploy crea el middleware `basicAuth` de Traefik y lo asocia al router.
   Esto protege la UI, `/api`, `/view` y el WebSocket `/api/events`.
   - Si prefieres login con MFA/SSO, activa la protección SSO de Dokploy en lugar de Basic Auth.
7. Haz **Deploy** y comprueba:
   - Sin credenciales: `curl -I https://mailpit.tudominio.com/` responde `401`.
   - En incógnito: el navegador pide usuario/contraseña y luego carga el workbench.
   - `https://mailpit.tudominio.com/api/v1/info` responde tras autenticarse.

No añadas `--ui-auth-file` de Mailpit a la vez que Basic Auth de Dokploy con credenciales
distintas: Traefik puede eliminar la cabecera `Authorization` y Mailpit devolvería `401`.

## 3. Conectar una aplicación para enviar correos de prueba

La autenticación HTTP del workbench no afecta al envío SMTP. La aplicación debe hablar con Mailpit por
la red interna de Docker, nunca por el dominio público ni por el puerto `1025` publicado a internet.

1. Asegúrate de que la aplicación y `mailpit-workbench` están en la **misma red** de Dokploy
   (`Advanced → Networks`; normalmente `dokploy-network`). Si la aplicación usa una red aislada,
   conéctala a la misma red que Mailpit o agrégalas a una red común.
2. Obtén el nombre DNS interno de Mailpit. Prueba primero con el nombre del servicio o del
   contenedor que muestra Dokploy:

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

   Usa ese nombre exacto en `MAIL_HOST`.

3. Configura el mailer de la aplicación. Ejemplo para Laravel:

   ```env
   MAIL_MAILER=smtp
   MAIL_HOST=mailpit-workbench
   MAIL_PORT=1025
   MAIL_USERNAME=
   MAIL_PASSWORD=
   MAIL_ENCRYPTION=null
   MAIL_FROM_ADDRESS=dev@example.test
   ```

   En otros frameworks: host interno, puerto `1025`, SMTP sin TLS (`secure=false`) y sin
   credenciales. Después del cambio, limpia caché de configuración si aplica
   (`php artisan config:clear`) y redeploy/restart de la aplicación.

   Si la aplicación usa un Compose con una red interna propia (por ejemplo
   `mi-proyecto-net: internal: true`), el servicio que envía correo suele ser `worker`: añade
   `dokploy-network` a sus `networks` y define en el entorno del stack
   `SMTP_HOST=<appName de Mailpit Workbench>`, `SMTP_PORT=1025`, `SMTP_FROM` y, si quieres agrupar
   los correos en el workbench, `SMTP_TAGS=wb.project.mi-proyecto`. Al desplegar, los logs del
   worker deben mostrar `smtp verified` con el host y puerto internos.

4. Envía un correo de prueba desde la aplicación (por ejemplo, un reset de contraseña). Abre la URL
   de Mailpit Workbench con tu Basic Auth y el mensaje deberá aparecer en la bandeja.

5. Si quieres aislar el SMTP para que solo la aplicación pueda inyectar correo, crea una red Docker
   privada y conecta solo la aplicación y Mailpit; mantén Mailpit también en `dokploy-network`
   para Traefik. Como alternativa, activa autenticación SMTP en Mailpit con `--smtp-auth-file` o
   `MP_SMTP_AUTH_FILE` y configura las mismas credenciales en la aplicación (sin TLS dentro de
   Docker necesitarás `--smtp-auth-allow-insecure`, o configura TLS).

## 4. Alternativa: desplegar como Docker Compose

Si prefieres un stack Compose con volumen persistente y un hostname interno fijo
(`mailpit-workbench`), usa `deploy/dokploy/docker-compose.yml`. En Dokploy crea un servicio
**Docker Compose**, pega el contenido del archivo y ajusta `MAILPIT_WORKBENCH_IMAGE` si quieres
fijar una versión concreta.

- Añade un dominio al servicio `mailpit`, puerto `8025`, con HTTPS.
- El alias de red `mailpit-workbench` queda disponible para la aplicación en `dokploy-network`.
- En Dokploy, la interfaz de **Basic Auth** integrada está pensada para Applications; para un
  Compose crea el middleware en la configuración dinámica de Traefik:

  ```yaml
  http:
    middlewares:
      mailpit-workbench-auth:
        basicAuth:
          users:
            - "admin:$apr1$reemplaza-por-tu-hash"
  ```

  Genera el hash con `htpasswd -nbB admin 'tu-contraseña'` (o `openssl passwd -apr1`) y asocia
  `mailpit-workbench-auth@file` en el campo **Middlewares** del dominio de Dokploy. Si tu versión de
  Dokploy ya ofrece Basic Auth para Compose en la UI, úsala directamente.

## 5. Checklist de seguridad

- No publiques `1025`, `1110` ni `8026` en el host; solo el dominio HTTPS hacia `8025`.
- Activa Basic Auth o SSO antes de compartir la URL.
- Usa HTTPS con Let's Encrypt desde Dokploy/Traefik.
- No uses el dominio público de Mailpit como servidor SMTP de la aplicación; usa el host interno `:1025`.
- Considera limitar `MP_MAX_MESSAGES`/`MP_MAX_AGE` y respaldar el volumen `/data` si los correos
  importan.
- El workbench no tiene cuentas por usuario: toda persona autenticada ve todos los correos.
