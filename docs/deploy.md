# Despliegue con Docker

El workbench se publica como una imagen propia (`Dockerfile` multi-stage) y un `docker-compose.yml`
que levanta Mailpit y el workbench en la misma red. Caddy sirve el build estático y actúa como proxy
same-origin de `/api`, `/api/events` y `/view`, de modo que el navegador solo habla con el puerto 8080.

## Arranque

```bash
docker compose up --build
```

En segundo plano:

```bash
docker compose up --build -d
docker compose down
```

| Puerto | Servicio | Uso |
|---|---|---|
| `8080` | workbench | UI del workbench, API y preview proxeados |
| `8025` | mailpit | UI y API oficiales de Mailpit |
| `1025` | mailpit | SMTP para que las aplicaciones envíen correo |

Abre `http://localhost:8080`. La UI oficial de Mailpit queda en `http://localhost:8025` y el SMTP en
`localhost:1025`.

La primera build instala dependencias con pnpm 12 sobre Node 22 y ejecuta `pnpm build`; la imagen final
solo contiene Caddy, `dist/` y `deploy/Caddyfile`. No hay secretos ni variables de build en la imagen.

## Imagen todo-en-uno para Mailpit

`Dockerfile.mailpit` construye una sola imagen con Mailpit y el workbench, pensada para instalarse
como sustituto del contenedor oficial:

```bash
docker build -f Dockerfile.mailpit -t ghcr.io/luismasuarez/mailpit-workbench:1.0.0 .
docker run --rm -p 1025:1025 -p 8025:8025 \
  ghcr.io/luismasuarez/mailpit-workbench:1.0.0
```

- Workbench (UI pública): <http://localhost:8025>
- SMTP: `localhost:1025`
- Mailpit escucha su HTTP/API únicamente en `127.0.0.1:8026` dentro del contenedor; Caddy expone el
  workbench en `8025`, reescribe `Host`/`Origin` y mantiene la CSP estricta de `/view`.
- El entrypoint reenvía sus argumentos a `/mailpit`, así que opciones como `--database`,
  `--ui-auth-file` o `--smtp-auth-file` siguen funcionando:
  `docker run ... ghcr.io/luismasuarez/mailpit-workbench:1.0.0 --ui-auth-file /auth/mailpit.htpasswd`.
  No pases `--listen`: rompería el proxy interno.
- Las variables `MP_*` de Mailpit siguen aplicando. El healthcheck reutiliza `/mailpit readyz`
  contra el puerto interno `8026`.
- `VITE_MAILPIT_UI` y `VITE_MAILPIT_SMTP` se pueden fijar como `ARG` de build para ajustar los
  enlaces mostrados por la UI. En este modo no hay UI oficial pública: el enlace a Mailpit apunta al
  propio workbench, y el enlace «ver en Mailpit» de cada mensaje funciona como ruta same-origin
  `/view/...` solo si se accede desde `localhost:8025`.
- La imagen incluye `LICENSE`, `THIRD-PARTY-NOTICES.md` y la licencia MIT de Mailpit en
  `/licenses/`. Sigue siendo un proyecto comunitario no oficial.

`deploy/Caddyfile` usa variables con los valores del compose como defecto
(`WORKBENCH_PORT=8080`, `MAILPIT_UPSTREAM=mailpit:8025`); la imagen todo-en-uno los sobrescribe con
`WORKBENCH_PORT=8025` y `MAILPIT_UPSTREAM=127.0.0.1:8026` sin afectar a `docker compose`.

La publicación de la imagen a GHCR y el despliegue en Dokploy con Basic Auth de Traefik y envío
interno desde otros proyectos están en [`deploy/dokploy/README.md`](../deploy/dokploy/README.md).

## Cómo se compone

- **Build**: Node 22 + pnpm 12, `pnpm install --frozen-lockfile` y `pnpm build`.
- **Runtime**: `caddy:2-alpine` sirve `/srv` con fallback a `index.html` para las rutas del router.
- **Proxy**: `/api/*` y `/view/*` van a `mailpit:8025`. Incluye `/api/events` (WebSocket) y deja pasar
  la cabecera `Authorization`.
- **Origen**: Caddy reescribe `Host` y `Origin` a `http://mailpit:8025` porque Mailpit rechaza
  peticiones cuyo origen no coincide con su propio host.
- **CSP**: `/view/*` recibe la misma política que el proxy de dev/preview, y `allowremote=1` amplía
  únicamente `img-src`.
- **Sin TLS**: el contenedor habla HTTP. TLS se termina en un proxy externo.
- **Licencias**: la imagen incluye `LICENSE` y `THIRD-PARTY-NOTICES.md` en `/licenses/`; los textos
  OFL de las fuentes viajan en `dist/fonts/`.

## Autenticación de Mailpit

Por defecto no hay autenticación: cualquiera que alcance el 8080 (o el 8025) puede leer todo el correo
capturado. Para exigir Basic Auth en la UI y la API, crea un fichero de credenciales y móntalo:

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

1. **Healthcheck.** Con auth activa, `/api/v1/info` responde 401 y el healthcheck por defecto marca
   Mailpit como unhealthy, por lo que el workbench no arranca. Cambia el healthcheck a una ruta que no
   pasa por el middleware de auth:

   ```yaml
       healthcheck:
         test: ["CMD-SHELL", "wget -q -O /dev/null http://127.0.0.1:8025/livez"]
   ```

2. **Login en el workbench.** La app no implementa login. Al ser same-origin, el navegador puede mostrar
   el diálogo Basic al recibir el 401, pero ese flujo no está probado en este repositorio. Para una
   exposición pública, autentica en el proxy externo (Basic, OIDC o forward-auth) y, si quieres, deja
   además el auth de Mailpit para la UI oficial.

## TLS detrás de un proxy externo

No hay certificados ni HSTS dentro de Compose. El proxy externo termina TLS y reenvía a
`127.0.0.1:8080`:

- Debe permitir el upgrade WebSocket de `/api/events`.
- Debe preservar `Authorization`.
- Debe evitar buffering en esa ruta y usar timeouts largos (Mailpit hace ping/pong cada ~54 s).
- Debe fijar HSTS; el contenedor no lo hace.

Ejemplo con nginx:

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 443 ssl http2;
    server_name workbench.example.com;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 3600s;
        proxy_buffering off;
    }
}
```

Si expones los puertos en un servidor remoto, publica solo loopback y deja que el proxy externo sea la
única entrada:

```yaml
    ports:
      - "127.0.0.1:8080:8080"
```

## CSP del preview

`deploy/Caddyfile` replica la política de `vite.config.ts` para `/view/*`:

```text
default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline';
font-src 'self' data:; media-src 'self'; script-src 'none'; form-action 'none'; base-uri 'none'
```

Con `?allowremote=1`, solo cambia `img-src` a `img-src * data:`. El resto de directivas se mantienen.
Caddy elimina la CSP que envía Mailpit y aplica esta, además de `X-Content-Type-Options: nosniff`.

La CSP del shell del workbench no se define aquí: endurecerla requiere auditar el bootstrap inline y
los estilos, y queda fuera de este despliegue.

## Persistencia (opcional)

Mailpit usa almacenamiento en memoria dentro del contenedor: al hacer `docker compose down` se pierden
los mensajes. No hay volúmenes obligatorios. Si necesitas conservarlos, añade un override:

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

## Verificación

```bash
docker compose config

# API a través del proxy same-origin
curl -fsS http://localhost:8080/api/v1/info

# CSP aplicada al preview
curl -fsSI 'http://localhost:8080/view/anything.html?embed=1' | grep -i content-security-policy

# WebSocket (opcional, requiere websocat)
websocat ws://localhost:8080/api/events
```

## Límites conocidos

- Herramienta local de un solo buzón: no hay multiusuario, multiinquilino ni aislamiento por cuenta.
- Sin TLS ni HSTS propios; sin auth propia. La seguridad de acceso depende del proxy externo y del
  auth de Mailpit.
- Mailpit no exige autenticación SMTP por defecto: cualquiera que alcance el 1025 puede inyectar correo.
- El enlace a la UI oficial y la dirección SMTP que muestra la app son valores de compilación
  (`VITE_MAILPIT_UI`, `VITE_MAILPIT_SMTP`). La imagen usa los valores por defecto
  `http://127.0.0.1:8025` y `127.0.0.1:1025`: en un despliegue remoto esos enlaces apuntan al
  localhost del visitante. Para cambiarlos hay que añadir `ARG`/`ENV` al `Dockerfile` y reconstruir.
- El proxy fija `Host` y `Origin` a `mailpit:8025`. Si cambias el nombre o el puerto del servicio
  Mailpit, actualiza ambos `header_up` o Mailpit devolverá `403 Blocked due to CORS violation`.
- Solo HTTP dentro de la red de Compose; no publiques el 8080 sin un proxy que aplique TLS.

## Troubleshooting

| Síntoma | Causa probable | Solución |
|---|---|---|
| `502` en `/api/...` | Mailpit caído o nombre de servicio incorrecto | `docker compose ps` y `docker compose logs mailpit` |
| `403 Blocked due to CORS violation` | `Host`/`Origin` no coinciden con el upstream | Revisa los `header_up` de `deploy/Caddyfile` |
| `403 Blocked due to disallowed Host header` | Mailpit arrancó con `--allowed-hosts` restrictivo | Añade `mailpit:8025` a la allowlist |
| Mailpit unhealthy tras activar auth | `/api/v1/info` devuelve 401 | Cambia el healthcheck a `/livez` |
| El indicador `live` no se actualiza | El proxy externo corta o buffea el WebSocket | Habilita upgrade y desactiva buffering en `/api/events` |
| Las imágenes del correo no cargan | CSP estricta, comportamiento esperado | Usa “cargar imágenes” (`allowremote=1`) en el mensaje |
| Ruta profunda devuelve 404 | Falta el fallback de la SPA | Conserva `try_files {path} /index.html` |
| El correo desaparece tras reiniciar | Almacenamiento en memoria | Configura `MP_DATABASE` y un volumen |
| Enlaces a `127.0.0.1:8025`/`1025` no funcionan en remoto | Valores de compilación por defecto | Añade `ARG`/`ENV` al `Dockerfile` y reconstruye |
