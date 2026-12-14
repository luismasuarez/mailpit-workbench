# Otros despliegues: VPS, reverse proxy, Kubernetes y CI

Esta guía cubre despliegues fuera de Dokploy y del Compose de desarrollo: un VPS o host Docker con
Caddy, nginx o Traefik delante, forward-auth/SSO, Kubernetes, uso en CI/E2E y cómo conectan las
aplicaciones al SMTP sin exponerlo a internet.

Para los modos Docker principales (Compose de dos contenedores e imagen todo-en-uno) consulta
[`docs/deploy.md`](deploy.md). Para Dokploy consulta
[`deploy/dokploy/README.md`](../deploy/dokploy/README.md).

## Reglas clave

- **El dominio HTTP de la UI/API no recibe correo.** `https://mailpit.example.com` sirve el
  workbench, su API proxeada y el preview; el correo entra por SMTP en el puerto `1025`.
- **Las aplicaciones envían SMTP al puerto `1025` por una red interna** (Docker, Kubernetes, VPN o
  red privada), nunca al dominio HTTPS ni a un `1025` publicado en internet.
- **No publiques `1025`, `8025`, `1110` ni `8026` en el host cuando uses un reverse proxy.**
  Publica solo loopback (`127.0.0.1:8025:8025`) para el proxy y expón únicamente 80/443 (o el
  ingress HTTPS).
- **Basic Auth o forward-auth/SSO protege la UI, `/api`, `/view` y el WebSocket `/api/events`,
  pero no protege SMTP.** El puerto `1025` no pasa por el proxy HTTP.
- **El workbench no tiene cuentas por usuario:** es un buzón compartido. Todas las personas
  autenticadas ven todos los correos capturados.

## 1. VPS o host Docker con reverse proxy

Topología recomendada:

```text
Internet --443/80--> Caddy / nginx / Traefik (TLS + Basic Auth o forward-auth)
                         |
                         v
                  127.0.0.1:8025 (contenedor mailpit-workbench)
                         |
                         v
                  Mailpit interno 127.0.0.1:8026

Aplicación (contenedor en mailpit-net) --SMTP mailpit-workbench:1025--> Mailpit
```

### 1.1. Preparar el contenedor en el servidor

Usa la imagen todo-en-uno publicada en GHCR (sustituye `<owner>` y `<tag>`):

```bash
docker pull ghcr.io/<owner>/mailpit-workbench:<tag>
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

- `127.0.0.1:8025:8025` publica el workbench solo en loopback para el reverse proxy del host. No
  añadas `-p 1025:1025` ni `-p 8025:8025` sin IP de loopback.
- Si otra aplicación contenedorizada del mismo host debe enviar correo, conéctala a `mailpit-net`.
  El DNS de Docker resolverá `mailpit-workbench` y podrá hablar con `mailpit-workbench:1025` sin
  publicar el puerto SMTP en el host.
- Si una aplicación nativa del host (no contenedorizada) necesita enviar SMTP, añade
  `-p 127.0.0.1:1025:1025` (solo loopback) y configura `127.0.0.1:1025`. Nunca publiques `1025` en
  `0.0.0.0`.
- Si construyes tu propia imagen, hazlo con los `ARG` para que los enlaces de la UI apunten a tu
  dominio y hostname interno:

  ```bash
  docker build -f Dockerfile.mailpit \
    --build-arg VITE_MAILPIT_UI=https://mailpit.example.com \
    --build-arg VITE_MAILPIT_SMTP=mailpit-workbench:1025 \
    -t ghcr.io/<owner>/mailpit-workbench:<tag> .
  ```

- Comprueba el DNS: el registro `A`/`AAAA` de `mailpit.example.com` debe apuntar al servidor
  (`<IP_DEL_SERVIDOR>`). Abre solo 80/443 en el firewall público; el resto se queda en la red
  interna.

### 1.2. Docker Compose en un servidor

Si prefieres Compose en el host (en lugar del `docker run` anterior; en esta ruta no ejecutes
`docker network create mailpit-net`, porque el compose crea la red con ese nombre), guarda un
archivo como `compose.yaml` fuera del repositorio:

```yaml
services:
  mailpit-workbench:
    image: ghcr.io/<owner>/mailpit-workbench:<tag>
    restart: unless-stopped
    ports:
      - "127.0.0.1:8025:8025"
      # Descomenta solo si una app nativa del host necesita SMTP por loopback:
      # - "127.0.0.1:1025:1025"
    environment:
      MP_DATABASE: /data/mailpit.db
      MP_MAX_MESSAGES: "1000"
      MP_MAX_AGE: 7d
    volumes:
      - mailpit-data:/data
    networks:
      - mailpit-net

volumes:
  mailpit-data:

networks:
  mailpit-net:
    name: mailpit-net
```

Arranque y verificación:

```bash
docker compose -f compose.yaml config
docker compose -f compose.yaml up -d
docker compose -f compose.yaml ps
curl -fsS http://127.0.0.1:8025/api/v1/info
```

- No se publica `1025` en el host: solo los contenedores conectados a `mailpit-net` alcanzan
  `mailpit-workbench:1025`.
- Una aplicación externa a este Compose puede unirse a la red externa `mailpit-net`:

  ```yaml
  services:
    app:
      # ...
      environment:
        MAIL_HOST: mailpit-workbench
        MAIL_PORT: "1025"
      networks:
        - mailpit-net

  networks:
    mailpit-net:
      external: true
  ```

  La red `mailpit-net` la crea el compose anterior con `name: mailpit-net` (no hace falta
  `docker network create` si usas esa ruta); no la marques como `internal: true` si el reverse
  proxy también debe llegar al contenedor. Para aislar el resto del tráfico de la app, usa una red
  interna adicional para la app y deja `mailpit-net` solo para Mailpit y el worker que envía
  correo.

### 1.3. Caddy con Basic Auth y TLS automático

Genera el hash de la contraseña:

```bash
caddy hash-password --plaintext 'tu-contraseña-fuerte'
```

Caddyfile:

```caddyfile
mailpit.example.com {
	encode zstd gzip

	basic_auth {
		# Sustituye el hash por la salida de: caddy hash-password --plaintext '...'
		admin $2a$14$reemplaza-por-tu-hash
	}

	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		-Server
	}

	reverse_proxy 127.0.0.1:8025
}
```

- Caddy obtiene y renueva el certificado TLS automáticamente si el DNS apunta al servidor y los
  puertos 80/443 están abiertos.
- Caddy reenvía WebSocket (`/api/events`) sin configuración extra y no buffea el upgrade.
- La autenticación se aplica a todas las rutas, incluidas `/api/*`, `/view/*` y `/api/events`.
- Si usas otro puerto interno en lugar de `127.0.0.1:8025`, ajusta `reverse_proxy`.

### 1.4. nginx con TLS y Basic Auth

Crea el fichero de credenciales (instala `apache2-utils`/`htpasswd` según tu distribución):

```bash
htpasswd -cB /etc/nginx/.htpasswd admin
```

Configuración de ejemplo (`/etc/nginx/conf.d/mailpit-workbench.conf`):

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    listen [::]:80;
    server_name mailpit.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name mailpit.example.com;

    ssl_certificate     /etc/letsencrypt/live/mailpit.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mailpit.example.com/privkey.pem;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # Permite adjuntos grandes en el composer; Mailpit limita el tamaño por mensaje (50 MB por defecto)
    client_max_body_size 60m;

    auth_basic           "Mailpit Workbench";
    auth_basic_user_file /etc/nginx/.htpasswd;

    location / {
        proxy_pass http://127.0.0.1:8025;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
        proxy_buffering off;
    }
}
```

Comprueba la configuración y recarga:

```bash
nginx -t && systemctl reload nginx
```

- `proxy_http_version 1.1` + `Upgrade`/`Connection` son necesarios para el WebSocket
  `/api/events`; el timeout largo y `proxy_buffering off` evitan cortes.
- `auth_basic` se hereda en todas las rutas, incluidas `/api` y el WebSocket.
- Si usas Certbot u otro cliente, sustituye las rutas de los certificados por las reales de tu
  emisor; los nombres mostrados son los habituales de Let's Encrypt.
- Para HTTP/2, añade `http2 on;` (nginx ≥ 1.25) o `http2` en `listen` según tu versión.

### 1.5. Traefik con Basic Auth

Si ya tienes Traefik como reverse proxy (por ejemplo en un host fuera de Dokploy), etiqueta el
contenedor/servicio para que enrute `mailpit.example.com` al puerto `8025` y aplique un middleware
`basicAuth`:

```yaml
services:
  mailpit-workbench:
    image: ghcr.io/<owner>/mailpit-workbench:<tag>
    restart: unless-stopped
    environment:
      MP_DATABASE: /data/mailpit.db
      MP_MAX_MESSAGES: "1000"
      MP_MAX_AGE: 7d
    volumes:
      - mailpit-data:/data
    networks:
      - mailpit-net
      - traefik
    labels:
      - traefik.enable=true
      - traefik.docker.network=traefik
      - traefik.http.routers.mailpit-workbench.rule=Host(`mailpit.example.com`)
      - traefik.http.routers.mailpit-workbench.entrypoints=websecure
      - traefik.http.routers.mailpit-workbench.tls.certresolver=letsencrypt
      - traefik.http.routers.mailpit-workbench.middlewares=mailpit-workbench-auth@docker
      - traefik.http.services.mailpit-workbench.loadbalancer.server.port=8025
      - traefik.http.middlewares.mailpit-workbench-auth.basicauth.users=admin:$$apr1$$reemplaza-por-tu-hash

volumes:
  mailpit-data:

networks:
  mailpit-net:
    name: mailpit-net
  traefik:
    external: true
```

- Genera el hash con `htpasswd -nbB admin 'tu-contraseña-fuerte'` y escápalo para Compose
  duplicando cada `$` (`$apr1$...` → `$$apr1$$...`).
- Ajusta `entrypoints`, `certresolver` y el nombre de la red `traefik` a tu instalación. No se
  publica ningún puerto del contenedor; Traefik lo alcanza por la red `traefik` en `8025`.
- Traefik soporta WebSocket a través del router; el middleware `basicAuth` se evalúa en el
  handshake HTTP del WebSocket y protege también `/api/events`.
- `1025` no se publica: solo los servicios de `mailpit-net` pueden enviar SMTP.

### 1.6. Forward-auth / SSO (Authentik, Authelia, OIDC)

Si prefieres SSO/MFA en lugar de Basic Auth:

- Termina TLS en el reverse proxy y delega la autenticación en un servicio de forward-auth
  (`forward_auth` en Caddy, `auth_request` en nginx, middleware `forwardAuth` en Traefik) o en un
  proxy de autenticación (por ejemplo, un outpost de Authentik, Authelia o oauth2-proxy).
- La verificación debe cubrir **todas** las rutas: `/`, `/api/*`, `/view/*` y el handshake del
  WebSocket `/api/events`. Si solo proteges `/`, la API y el WebSocket quedan expuestos.
- El proxy debe reenviar cookies de sesión y cabeceras de identidad; para WebSocket, el handshake
  debe pasar la autenticación y después el upgrade debe llegar al workbench (`127.0.0.1:8025`).
- No existe una configuración universal: la URI del endpoint de verificación, los headers de
  identidad y el flujo de login dependen del proveedor y de su versión. Consulta la documentación
  de tu proveedor para el gateway que uses.

Ejemplo de patrón con Caddy (sustituye la URI y los headers por los de tu proveedor):

```caddyfile
mailpit.example.com {
	forward_auth <servicio-forward-auth>:<puerto> {
		# URI de verificación documentada por tu proveedor (Authentik/Authelia/oauth2-proxy)
		uri /ruta-de-verificacion
		copy_headers X-Authentik-Username X-Authentik-Groups X-Authentik-Email
	}

	reverse_proxy 127.0.0.1:8025
}
```

Con nginx, el patrón equivalente es un `location = /_auth` con `auth_request /_auth;` dentro del
servidor que hace `proxy_pass http://127.0.0.1:8025;`; con Traefik, un middleware `forwardAuth`
que apunta a la URL de tu proveedor y `authResponseHeaders` con las cabeceras que quieras propagar.
Prueba siempre con una sesión sin autenticar que `/`, `/api/v1/info` y el WebSocket devuelven
`401`/redirección, y con sesión válida que los tres funcionan.

Recuerda: forward-auth/SSO es una capa HTTP. **No protege el puerto SMTP `1025`.** El aislamiento
de SMTP debe resolverse con red privada, VPN o auth/TLS SMTP.

### 1.7. Límites de seguridad del host

- Publica solo 80/443 en el firewall público; bloquea `1025`, `1110`, `8025` y `8026` desde
  internet (`ufw`, `nftables`, security groups del proveedor).
- Si un contenedor publica un puerto en `0.0.0.0`, Docker puede saltarse reglas de firewall del
  host; usa siempre `127.0.0.1:<puerto>:<puerto>` para el proxy y no publiques SMTP.
- Configura `MP_MAX_MESSAGES` y `MP_MAX_AGE`, y respalda `/data` si los correos importan.
- El workbench está pensado y probado en `/`; no se soporta servirlo bajo un prefijo de ruta
  (como el `--webroot` de Mailpit). Usa un subdominio dedicado, no
  `https://app.example.com/mailpit/`.
- No uses el dominio público de Mailpit como SMTP de tus aplicaciones: el dominio HTTP no recibe
  correo.

## 2. Kubernetes (esquema)

No hay manifiestos Kubernetes en este repositorio; este es un esqueleto mínimo para adaptar. Usa la
imagen todo-en-uno y un solo replica: SQLite es un fichero local y el workbench es un buzón
compartido, así que no escales horizontalmente contra el mismo volumen.

Puntos clave:

- **Deployment** (`replicas: 1`): contenedor con `image: ghcr.io/<owner>/mailpit-workbench:<tag>`,
  variables `MP_DATABASE=/data/mailpit.db`, `MP_MAX_MESSAGES`, `MP_MAX_AGE` y volumen `/data`.
- **PVC** `ReadWriteOnce` montado en `/data`. Si el almacenamiento de tu clúster es de red, revisa
  las limitaciones de SQLite WAL y valora `MP_DISABLE_WAL=true`.
- **Service** `ClusterIP` con dos puertos: `8025` (HTTP/UI/API) y `1025` (SMTP). El puerto `1025`
  es solo interno; no lo expongas con `LoadBalancer`/`NodePort` ni mediante Ingress.
- **Ingress** HTTPS para `mailpit.example.com` → Service puerto `8025`. El controlador debe
  soportar WebSocket y timeouts largos para `/api/events`; en ingress-nginx, por ejemplo,
  `nginx.ingress.kubernetes.io/proxy-read-timeout: "3600"` y
  `nginx.ingress.kubernetes.io/proxy-send-timeout: "3600"`; el resto de anotaciones depende de tu
  controlador.
- **TLS**: `cert-manager` o un Secret TLS existente; redirige HTTP a HTTPS.
- **Basic Auth / SSO**: en ingress-nginx puedes usar
  `nginx.ingress.kubernetes.io/auth-type: basic` y
  `nginx.ingress.kubernetes.io/auth-secret` apuntando a un Secret con el fichero `htpasswd` (la
  clave del Secret y las anotaciones exactas dependen de la versión del controlador). Como
  alternativa, usa `auth-url`/`auth-signin` con oauth2-proxy o un `forwardAuth` en Traefik/
  ingress. La autenticación debe cubrir Ingress completo, incluido `/api/events`.
- **Imagen privada de GHCR**: crea un `imagePullSecret` y añádelo al Pod:

  ```bash
  kubectl create secret docker-registry ghcr-pull \
    --docker-server=ghcr.io \
    --docker-username='<usuario>' \
    --docker-password='<token-con-read-packages>'
  ```

- **Secret de Basic Auth**: no guardes credenciales en el YAML del repo; crea el Secret desde un
  fichero `htpasswd` generado localmente con `htpasswd -cB`.
- **Aplicaciones del clúster**: envían SMTP a
  `mailpit-workbench.<namespace>.svc.cluster.local:1025` (o `mailpit-workbench:1025` dentro del
  mismo namespace). Añade una `NetworkPolicy` si quieres limitar qué pods pueden alcanzar el
  puerto `1025`.
- **Probes**: `httpGet /` en `http:8025` para readiness/liveness, o `exec ["/mailpit", "readyz"]`.
- **No uses subruta en el Ingress**: el workbench está pensado para `/`.

Esqueleto YAML (sustituye `<owner>`, `<tag>`, namespaces, storage class y anotaciones de tu
controlador; no es un manifiesto listo para producción sin revisar TLS, auth y probes):

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: mailpit-workbench-data
spec:
  accessModes: ["ReadWriteOnce"]
  resources:
    requests:
      storage: 5Gi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: mailpit-workbench
spec:
  replicas: 1
  selector:
    matchLabels:
      app: mailpit-workbench
  template:
    metadata:
      labels:
        app: mailpit-workbench
    spec:
      # imagePullSecrets:
      #   - name: ghcr-pull
      containers:
        - name: mailpit-workbench
          image: "ghcr.io/<owner>/mailpit-workbench:<tag>"
          ports:
            - name: http
              containerPort: 8025
            - name: smtp
              containerPort: 1025
          env:
            - name: MP_DATABASE
              value: /data/mailpit.db
            - name: MP_MAX_MESSAGES
              value: "1000"
            - name: MP_MAX_AGE
              value: 7d
          readinessProbe:
            httpGet:
              path: /
              port: http
          livenessProbe:
            httpGet:
              path: /
              port: http
          volumeMounts:
            - name: data
              mountPath: /data
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: mailpit-workbench-data
---
apiVersion: v1
kind: Service
metadata:
  name: mailpit-workbench
spec:
  selector:
    app: mailpit-workbench
  ports:
    - name: http
      port: 8025
      targetPort: http
    - name: smtp
      port: 1025
      targetPort: smtp
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: mailpit-workbench
  annotations:
    nginx.ingress.kubernetes.io/proxy-read-timeout: "3600"
    nginx.ingress.kubernetes.io/proxy-send-timeout: "3600"
    # Basic Auth con ingress-nginx: crea un Secret con el fichero htpasswd y
    # añade aquí auth-type/auth-secret según la versión de tu controlador.
spec:
  ingressClassName: nginx
  tls:
    - hosts: ["mailpit.example.com"]
      secretName: mailpit-workbench-tls
  rules:
    - host: mailpit.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: mailpit-workbench
                port:
                  name: http
```

## 3. CI y E2E

El workbench no expone una API propia: `/api/v1/*` es la API de Mailpit proxeada por Caddy.
Para tests automáticos puedes hablar directamente con la API de Mailpit en `8025` y enviar correo
por SMTP en `1025`; el workbench solo es necesario si quieres probar o depurar la interfaz.

### Pipeline con Mailpit como service container

Ejemplo para GitHub Actions (es el mismo patrón que usan los workflows E2E del repositorio):

```yaml
jobs:
  integration:
    runs-on: ubuntu-latest
    services:
      mailpit:
        image: axllent/mailpit:v1.35.1
        ports:
          - 1025:1025
          - 8025:8025
        options: >-
          --health-cmd "wget -q -O /dev/null http://127.0.0.1:8025/api/v1/info || exit 1"
          --health-interval 10s
          --health-timeout 3s
          --health-retries 5
          --health-start-period 5s
    env:
      MAILPIT_URL: http://127.0.0.1:8025
      # Si tu app lee estas variables para enviar SMTP desde el runner:
      MAIL_HOST: 127.0.0.1
      MAIL_PORT: "1025"
    steps:
      - uses: actions/checkout@v4
      - name: Check Mailpit
        run: curl -fsS "$MAILPIT_URL/api/v1/info"
      - name: Run integration tests
        run: |
          # Sustituye este comando por los tests de tu aplicación.
          # En este repositorio el equivalente contra Mailpit es pnpm test:e2e.
          pnpm test
```

- En los pasos que corren en el runner, Mailpit está en `127.0.0.1:1025` y `127.0.0.1:8025`.
- Si tu aplicación corre en un contenedor o en un job con `container:`, usa el nombre del servicio
  (`mailpit:1025` / `mailpit:8025`) dentro de la red del job, o levanta tu propio Compose.
- Para probar la UI con Playwright, puedes levantar el workbench (`pnpm dev` contra Mailpit o la
  imagen todo-en-uno en un Compose) y apuntar `MAILPIT_URL`/`PLAYWRIGHT_BASE_URL`; en este
  repositorio `pnpm test:e2e` ya arranca Vite y usa Mailpit en `127.0.0.1:8025`. Detalles en
  [`e2e/README.md`](../e2e/README.md).
- Los workflows `.github/workflows/e2e.yml` y `.github/workflows/e2e-relay.yml` muestran el patrón
  completo con `axllent/mailpit:v1.35.1` y el fixture de relay.

### Buenas prácticas en CI

- Usa contenedores efímeros por job; no apuntes los tests al Mailpit de producción con Basic
  Auth/SSO.
- Aísla cada test con tags únicos (`wb.project.e2e-<sufijo>`) y limpia con la API
  (`DELETE /api/v1/search` por tag o `DELETE /api/v1/messages` con `IDs: []`); así los tests no
  dependen de estado previo.
- No publiques SMTP fuera de la red del job; en Compose usa el nombre de servicio (`mailpit:1025`)
  y en Kubernetes el Service interno.
- No guardes credenciales, tokens ni dominios reales en el repositorio; los ejemplos usan
  placeholders y el repo se escanea con gitleaks.

## 4. Conectar aplicaciones externas o de desarrollo sin exponer SMTP

Elige el mecanismo según dónde viva la aplicación:

### Misma red Docker/Kubernetes

- **Docker Compose:** conecta la app a `mailpit-net` y usa `mailpit-workbench:1025` (o el nombre
  de servicio de tu compose). No hace falta publicar `1025` en el host.
- **Kubernetes:** usa `mailpit-workbench.<namespace>.svc.cluster.local:1025`; limitar con
  `NetworkPolicy` si hace falta.
- **Dokploy:** sigue [`deploy/dokploy/README.md`](../deploy/dokploy/README.md) (`dokploy-network`
  + `mailpit-workbench:1025`).

### VPN o red privada

- Si la app no está en la misma red Docker/Kubernetes, conéctala por VPN (WireGuard, Tailscale,
  VPN corporativa) o red privada.
- Publica el SMTP solo en la interfaz privada/VPN o mantenlo en loopback y accede por túnel:
  `docker run ... -p <IP_VPN>:1025:1025` (sustituye `<IP_VPN>` por la IP privada de la VPN) o
  `-p 127.0.0.1:1025:1025` + túnel SSH desde el equipo de desarrollo
  (`ssh -L 1025:127.0.0.1:1025 <usuario>@<servidor>`).
- En Kubernetes puedes usar `kubectl port-forward svc/mailpit-workbench 1025:1025` con tus
  credenciales de clúster.
- Nunca publiques `1025` en la interfaz pública del servidor.

### Red no confiable: TLS + autenticación SMTP

Si el tráfico SMTP cruza una red no confiable, no basta con ocultar el puerto: activa TLS y
autenticación SMTP en Mailpit. Son opciones distintas del HTTP Basic Auth/SSO del borde.

1. Crea un fichero de credenciales SMTP (formato `usuario:hash` o `usuario:password`; para bcrypt,
   `htpasswd -nbB mailer 'cambia-esta-clave' > smtp-auth.txt`).
2. Proporciona certificado y clave TLS a Mailpit con `--smtp-tls-cert` / `--smtp-tls-key` o las
   variables `MP_SMTP_TLS_CERT` / `MP_SMTP_TLS_KEY`.
3. Activa la autenticación con `--smtp-auth-file` / `MP_SMTP_AUTH_FILE` (o `MP_SMTP_AUTH`).
4. Exige cifrado con `--smtp-require-starttls` / `MP_SMTP_REQUIRE_STARTTLS=true` (STARTTLS) o
   `--smtp-require-tls` / `MP_SMTP_REQUIRE_TLS=true` (TLS implícito). Sin TLS, Mailpit rechaza
   PLAIN/LOGIN salvo que añadas `--smtp-auth-allow-insecure` /
   `MP_SMTP_AUTH_ALLOW_INSECURE=true`, que solo es aceptable en una red interna de confianza.

Ejemplo con la imagen todo-en-uno (monta los ficheros como solo lectura):

```bash
docker run -d --name mailpit-workbench --restart unless-stopped \
  --network mailpit-net --network-alias mailpit-workbench \
  -p 127.0.0.1:8025:8025 \
  -p <IP_VPN>:1025:1025 \
  -v mailpit-workbench-data:/data \
  -v "$PWD/smtp-auth.txt:/auth/smtp-auth.txt:ro" \
  -v "$PWD/tls.crt:/auth/tls.crt:ro" \
  -v "$PWD/tls.key:/auth/tls.key:ro" \
  -e MP_DATABASE=/data/mailpit.db \
  -e MP_SMTP_AUTH_FILE=/auth/smtp-auth.txt \
  -e MP_SMTP_TLS_CERT=/auth/tls.crt \
  -e MP_SMTP_TLS_KEY=/auth/tls.key \
  -e MP_SMTP_REQUIRE_STARTTLS=true \
  ghcr.io/<owner>/mailpit-workbench:<tag>
```

Configura en la aplicación el host/`<IP_VPN>`, puerto `1025`, usuario/contraseña SMTP y STARTTLS
(según el cliente). En Compose/Dokploy con red interna de confianza, en lugar de TLS puedes usar
`MP_SMTP_AUTH_FILE` + `MP_SMTP_AUTH_ALLOW_INSECURE=true` y las mismas credenciales en la app.

Opcionalmente, restringe los destinatarios aceptados con `--smtp-allowed-recipients` /
`MP_SMTP_ALLOWED_RECIPIENTS` (expresión regular) si solo quieres capturar correos de dominios de
prueba.

### Resumen de qué protege cada cosa

| Mecanismo | Protege UI/API/WebSocket | Protege SMTP `1025` |
|---|---|---|
| Basic Auth / forward-auth en el reverse proxy | Sí | **No** |
| Red interna Docker/Kubernetes/VPN | No (solo restringe origen) | Sí, por aislamiento de red |
| `--ui-auth-file` / `MP_UI_AUTH_FILE` de Mailpit | Sí (HTTP) | No |
| `--smtp-auth-file` / `MP_SMTP_AUTH_FILE` + TLS | No | Sí |
| `--smtp-auth-allow-insecure` sin TLS | No | Solo en red de confianza |

Recuerda que el workbench no tiene cuentas por usuario: el buzón es compartido y todas las
personas con acceso HTTP ven todos los correos.
