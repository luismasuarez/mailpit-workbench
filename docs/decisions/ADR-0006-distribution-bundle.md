# ADR-0006 — Distribución: bundle local de dos servicios

- **Status:** accepted
- **Date:** 2026-12-10
- **Supersedes:** —
- **Superseded by:** —

## Contexto

S0 aceptó TypeScript end-to-end (ADR-0001) y midió un bundle de dos servicios: un comando,
`cold_start_ms=1509` y solo dos puertos en loopback. La decisión de producto es que ese bundle
sea la unidad de distribución: Mailpit y el workbench se levantan juntos, en local, con una sola
URL y sin configuración previa. Esta ADR fija las reglas que S1 implementa y que S3, S4 y S7
consumen.

La promesa es DX: un comando, una URL, cero pasos manuales. Docker pasa a ser requisito duro.

## Decisión

1. **Unidad de distribución:** un `compose.yml` en la raíz con dos servicios, `mailpit` y
   `workbench`. `docker compose up` es el único comando de arranque. No hay binario único en v1.
2. **Puertos:** solo `127.0.0.1:8080` para HTTP (configurable con `MPW_HTTP_HOST_PORT`) y
   `127.0.0.1:1025` para SMTP (`MPW_SMTP_HOST_PORT`). `8025` no se publica por defecto.
3. **Una sola URL:** el navegador solo habla con el workbench. Preview, adjuntos y headers se
   proxean server-side; el HTML no enlaza a `8025` y el CSP usa `frame-src 'self'`. La UI de
   Mailpit queda detrás del perfil opcional `inspector`, que publica `8025` solo bajo demanda.
4. **Chaos activo en el bundle:** Mailpit arranca con `MP_ENABLE_CHAOS=1`. Es una instancia
   propia, single-operator, y el workbench lo usará con lease, snapshot y restore (S7). El
   perfil queda como capacidad disponible, no como algo que el usuario deba habilitar a mano.
5. **Ingesta:** polling por defecto cada 5–15 s con `after:` y deduplicación por `mailpit_id`.
   El bundle habilita webhook **cuando S3 entregue** `POST /api/v1/ingest/mailpit`; el polling
   sigue siendo la reconciliación porque el webhook de Mailpit limita a 1 req/s, no reintenta y
   no encola. Fuera del bundle, polling por defecto (ADR-0004 y `docs/architecture.md` §8).
6. **Release deshabilitado:** el bundle no configura relay. La UI muestra la capacidad como no
   disponible con la acción concreta para habilitarla; el estado máximo sigue siendo `accepted`,
   nunca `delivered`.
7. **Frontera con Mailpit:** el workbench no gestiona su ciclo de vida. No usa socket de Docker,
   no reinicia ni reconfigura Mailpit; eso es responsabilidad de compose. Adjuntarse a un Mailpit
   externo —como el de `dotfiles`— sigue soportado.
8. **Estado local:** el workspace se monta desde `./workspace` y el workbench lo crea si falta.
   La UI escribe los YAML; editar archivos a mano es opcional, nunca un requisito para empezar.
   Base de datos y artefactos viven en un volumen del workbench.
9. **Arranque:** healthcheck contra `/readyz` de Mailpit, espera activa y banner con la URL HTTP
   y la dirección SMTP. Sin pasos manuales ni documentación para el primer uso.
10. **Versiones:** Mailpit pinneado a `v1.34.1` con digest; la política de versiones es la de S2.

## Alternativas consideradas

| Alternativa | Por qué se rechaza |
|---|---|
| Publicar `8025` | Dos URLs, el dev usa la UI equivocada y se salta el proxy |
| Webhook como única vía | El límite de 1 req/s y la ausencia de retry pierden ráfagas |
| Polling únicamente en el bundle | Latencia perceptible; el webhook es barato dentro del compose |
| Binario único sin Docker | Exigiría embeber Mailpit o forkearlo; fuera de alcance v1 |
| Gestionar Mailpit por socket de Docker | Rompe la frontera de `AGENTS.md` y el modelo de amenaza |
| Embeber el workbench en la imagen de Mailpit | Es un fork encubierto; prohibido |

## Consecuencias

- **S1:** `compose.yml` de producto con la imagen construida, `pnpm dev` en host para
  desarrollo, perfil `inspector`,
  banner, chaos activo y health. Sin webhook: el endpoint de ingesta aún no existe.
- **S3:** webhook habilitado en el bundle, reconciliación por polling y prueba de ráfaga de 50
  mensajes. Crear un proyecto desde la UI escribe `project.yaml` sin editarlo a mano.
- **S4:** crear una plantilla y ver el primer preview no exige tocar YAML.
- **S7:** el chaos ya está activo; el gate real es el lease y el restore.
- **S9:** imagen base de producción y endurecimiento. Docker sigue siendo requisito.
- Docker es una fricción aceptada: sin Docker no hay producto en v1.
- El compose de `spikes/` no se reutiliza tal cual; S1 escribe el de producto.

## Validación

```bash
docker compose up
docker compose config --quiet
docker compose --profile inspector config --quiet
```

- Solo `8080` y `1025` publicados en loopback; `8025` ausente salvo con el perfil `inspector`.
- El banner imprime URL y SMTP; el primer arranque no pide credenciales ni configuración.
- `/readyz` reporta Mailpit y el workbench no arranca en verde si Mailpit no responde.
- S3: una ráfaga de 50 mensajes termina con 50 indexados aunque el webhook descarte avisos.
- S7: `451` aplicado y restaurado con estado before/after idéntico.

## Referencias

- `docs/decisions/ADR-0001-stack.md`.
- `docs/decisions/ADR-0004-workspace-format.md`.
- `ROADMAP.md` S1, S3, S4, S7 y S9.
- `docs/architecture.md` §8.
- `spikes/compose.yml` y `spikes/README.md` (medición del bundle).
