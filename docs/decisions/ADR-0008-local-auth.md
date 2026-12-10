# ADR-0008 — Auth local single-operator

- **Status:** accepted
- **Date:** 2026-12-10
- **Supersedes:** —
- **Superseded by:** —

## Contexto

S3 es la primera superficie con mutaciones reales: crear y archivar proyectos, purgar
mensajes, marcar leído y descargar contenido. El producto v1 es local, single-operator y
loopback por defecto. D-008 ya aceptó ese modelo; faltaba el mecanismo de sesión.

Mailpit puede tener su propia Basic auth (`MP_UI_AUTH` y `MP_SEND_API_AUTH_*`), pero el
workbench no debe reutilizarla para el navegador. Las credenciales de Mailpit viven
server-side; el frontend nunca las recibe. Los tags no son una frontera de seguridad y no
se simula multi-tenant con ellos.

## Decisión

**Auth local single-operator, habilitada por defecto**, implementada en S3.0.

- `WORKBENCH_AUTH=local` por defecto. `disabled` solo se permite con
  `WORKBENCH_ALLOW_INSECURE_AUTH=1` para tests y smoke, y muestra un warning en el banner.
- Password con **Argon2id** (`@node-rs/argon2`; memoria/iteraciones de OWASP), mínimo 12
  caracteres. Sin reglas de composición ni recuperación por correo.
- Bootstrap con `WORKBENCH_ADMIN_PASSWORD_HASH` para automatización o un token de un solo
  uso impreso una vez, guardado como hash en `settings` y con expiración de 24 h.
- Sesión en cookie `wb_session` `HttpOnly`, `SameSite=Lax`, `Path=/`; `Secure` solo si hay
  HTTPS. TTL 7 días deslizante; token aleatorio de 32 bytes; en DB solo SHA-256; rotación
  al login; logout global opcional.
- CSRF con cookie legible `wb_csrf` y header `X-CSRF-Token` en todo no-GET; validación de
  `Origin` cuando está presente. Exentos login/bootstrap y el webhook (Basic auth propia).
- Rate limit de login 5 intentos/minuto por IP+username, 429 con `Retry-After`.
- Sin RBAC en v1. Un solo usuario admin. Si hubiera varios usuarios, los tags no aíslan
  mensajes: haría falta una instancia Mailpit por frontera de confianza.
- Loopback por defecto. Exponer en LAN exige TLS y auth, y no es el modo v1.
- Logs sin cookies, tokens, passwords, hashes, asuntos, snippets ni cuerpos. Los errores de
  auth se registran sin usuario completo ni password.

## Alternativas consideradas

| Alternativa | Por qué se rechaza |
|---|---|
| Sin auth, solo loopback | S3 tiene purga y mutaciones; el puerto 8080 se publica en localhost y cualquier proceso local podría actuar |
| Basic auth del navegador | Peor UX, sin CSRF ni sesión deslizante, y mezcla credenciales con Mailpit |
| Reutilizar la auth de Mailpit | El workbench necesita su propia sesión y no debe pedir credenciales de Mailpit al navegador |
| OAuth/IdP externo | Contradice local-first, single-operator y cero configuración |
| Multi-usuario con RBAC | Fuera de v1; los tags no son seguridad y exigiría multi-instancia |
| Argon2id vs scrypt | La arquitectura fija Argon2id; scrypt queda como fallback solo con ADR nueva |

## Consecuencias

- El primer arranque pide setup si no hay usuario ni hash de password.
- El bundle puede usar un hash de test para CI; el flujo real imprime un token una vez.
- El webhook usa credenciales separadas y no depende de la sesión del navegador.
- El preview y los adjuntos comparten cookie de sesión; el iframe sandbox no permite
  `allow-same-origin`, pero la petición inicial sí lleva cookie.
- Un usuario olvidado no se recupera por correo: se reinicia el bootstrap en un workspace
  controlado. Se documenta en el runbook.
- La auth no protege contra un proceso local con acceso al workspace o a la DB; el modelo
  de amenaza sigue siendo single-operator.

## Validación

- Bootstrap por token y por hash; segundo bootstrap rechazado.
- Login correcto/incorrecto; rate limit a los 5 intentos.
- API sin sesión → `AUTH_REQUIRED`; mutación sin CSRF → `CSRF_INVALID`.
- Cookie con `HttpOnly`/`SameSite`; expiración y logout global.
- `WORKBENCH_AUTH=disabled` solo con el flag explícito; warning visible.
- Logs sin password, cookie, token ni hash.
- Playwright: setup → login → crear proyecto → logout.

## Referencias

- [Plan de S3](../plans/S3-projects-tags-inbox.md).
- [Arquitectura](../architecture.md) §9.
- [Modelo de dominio](../domain-model.md).
- [ADR-0006](ADR-0006-distribution-bundle.md).
