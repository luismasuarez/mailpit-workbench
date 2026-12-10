# Producto — Mailpit Workbench

## 1. Tesis

Mailpit captura correo, pero no organiza el trabajo de desarrollo alrededor de ese correo. El
workbench convierte un único Mailpit en un banco de pruebas reproducible por proyecto:
plantillas versionadas, fixtures, escenarios, assertions, caos y evidencia.

La unidad de valor no es “ver el correo”, sino **poder repetir un flujo de correo y demostrar
que sigue funcionando**.

## 2. Usuarios

### Primario

Desarrollador de una aplicación que envía correo transaccional y trabaja en local:

- Quiere ver el correo de su proyecto sin mezclarlo con otros.
- Quiere probar una plantilla con datos reales.
- Quiere saber si un cambio rompió el HTML, un enlace o un requisito.
- Quiere simular fallos SMTP y comprobar reintentos.

### Secundario

Equipo pequeño que versiona sus pruebas de correo en el repo de la aplicación:

- Revisa plantillas y fixtures en PR.
- Ejecuta escenarios en local o CI.
- Conserva evidencia de una corrida.

### No usuario (v1)

- Equipo de marketing.
- Operación de deliverability.
- Usuario final de correo.
- Administrador multi-tenant.

## 3. Jobs to be done

| Job | Resultado |
|---|---|
| “Quiero ver solo los correos de este proyecto” | Bandeja filtrada por tag, sin mezclar |
| “Quiero probar esta plantilla con un voucher real” | Preview con datos, checks y envío de prueba |
| “Quiero comprobar que el correo de bienvenida tiene el enlace correcto” | Assertion sobre HTML/enlaces |
| “Quiero simular que el SMTP falla y ver si mi app reintenta” | Perfil de chaos + evidencia |
| “Quiero comparar el correo de hoy con el de ayer” | Diff de versión, checks y snapshot |
| “Quiero enviar este correo a un buzón real sin equivocarme” | Release con allowlist y auditoría |
| “Quiero que otro pueda reproducir mi prueba” | Workspace versionado + reporte |

## 4. Conceptos

| Concepto | Definición |
|---|---|
| **Proyecto** | Agrupación lógica de plantillas, fixtures y mensajes; se mapea a un tag `wb.project.<slug>` |
| **Plantilla** | Contenido HTML/texto con variables tipadas |
| **Versión de plantilla** | Snapshot inmutable de una plantilla |
| **Fixture** | Mensaje `.eml` crudo o plantilla + datos de ejemplo |
| **Escenario** | Secuencia de pasos: enviar, esperar, verificar |
| **Run** | Ejecución de un escenario con estado durable |
| **Assertion** | Predicado verificable sobre un mensaje o check |
| **Check** | Resultado de HTML check, link check o spam check |
| **Artefacto** | Evidencia exportable de una corrida |
| **Capability** | Función de Mailpit disponible en la instancia (relay, spam, chaos) |

## 5. Principios de producto

1. El correo de la app no cambia de camino: sigue yendo a Mailpit.
2. El workbench no pide permisos especiales sobre Mailpit; usa su API.
3. Un proyecto no es una frontera de seguridad.
4. Las definiciones se versionan; los runs se conservan como evidencia.
5. Un resultado `skip` es visible; nunca se disfraza de `pass`.
6. Un release aceptado no es un release entregado.
7. La UI muestra las capacidades reales; no promete lo que Mailpit no tiene.
8. El flujo principal debe funcionar sin webhook, sin chaos y sin relay.

## 6. Flujos

### 6.1 Proyecto y bandeja

**Entrada:** nombre y slug del proyecto; una app que envía a Mailpit.

**Pasos:**

1. Crear el proyecto; se escribe `workspace/projects/<slug>/project.yaml`.
2. El workbench muestra el snippet de ingesta:
   `X-Tags: wb.project.<slug>` o la dirección plus equivalente.
3. La app envía a `127.0.0.1:1025`.
4. Mailpit aplica el tag; el workbench indexa por polling o webhook.
5. La bandeja del proyecto consulta `tag:wb.project.<slug>`.
6. Abrir un mensaje muestra headers, HTML, texto, adjuntos y checks.
7. “Abrir en Mailpit” usa un deep link.

**Salida:** bandeja filtrada, mensaje indexado una vez, deep link.

**Errores:** Mailpit caído; versión no soportada; tag ausente; webhook perdido; mensaje podado;
duplicado; proyecto archivado.

**Verificación:** el mensaje aparece en el proyecto correcto una sola vez; el tag existe; el
estado leído se refleja; un mensaje podado se marca `pruned_at`.

### 6.2 Template Lab

**Entrada:** HTML o MJML, asunto, texto, variables tipadas, datos de ejemplo, assets.

**Pasos:**

1. Crear plantilla y borrador; validar variables y assets.
2. Renderizar de forma determinista; el contexto inyecta `now`.
3. Enviar un preview a Mailpit con `wb.preview` y `wb.project.<slug>`.
4. Previsualizar con `/view/{id}.html?embed=1` en iframe sandbox.
5. Ejecutar HTML check, link check y spam check si están disponibles.
6. Publicar versión inmutable.
7. Comparar versiones: HTML, texto, asunto y checks.
8. Usar la versión en un fixture o escenario.

**Salida:** versión inmutable, mensaje de preview, snapshot de checks, diff.

**Errores:** variable faltante o tipo incorrecto; render falla; `POST /send` 413/503; HTML check
413; link check bloqueado o timeout; spam no habilitado; asset fuera del workspace.

**Verificación:** hash determinista; el preview es el render real de Mailpit; la versión no
cambia al editar; `<script>` no se ejecuta; imágenes remotas bloqueadas por defecto.

### 6.3 Fixtures y escenarios

**Entrada:** `.eml` crudo o plantilla + datos; `fixture.yaml`; `scenario.yaml`; contexto.

**Pasos:**

1. Validar MIME, envelope, tamaño y rutas.
2. Crear `run` con contexto (git sha, branch, env, actor) y tag `wb.run.<ulid>`.
3. Tomar lease; si hay otra corrida, encolar o rechazar con `RUN_LEASE_BUSY`.
4. Enviar cada fixture por SMTP crudo o por `POST /send`.
5. Esperar y matchear por tag de corrida + `Message-ID`/subject/recipient.
6. Ejecutar checks y assertions.
7. Escribir `run_steps`, `assertions`, `message_checks`, `run_events`.
8. Generar reporte; liberar lease.

**Salida:** reporte `passed|failed|error|canceled`, IDs, checks, assertions, timings y artefactos.

**Errores:** MIME inválido; SMTP rechaza; timeout; mensaje no encontrado; mensaje podado;
duplicado; lease ocupado; crash a mitad de corrida.

**Verificación:** número exacto de mensajes; tags correctos; mapeo fixture→mensaje; reintento
sin duplicar; reanudación tras crash; fallo de infraestructura como `error`, no `failed`.

### 6.4 Assertions

**Entrada:** lista de assertions declarativas.

**Pasos:**

1. Evaluar contra el mensaje o check correspondiente.
2. Guardar esperado, actual, evidencia y estado.
3. Distinguir `pass`, `fail`, `skip`, `error`.
4. Aplicar `stopOnFailure` si el escenario lo define.
5. Generar matriz y reporte.
6. Permitir re-ejecutar solo las fallidas.

**Salida:** matriz de resultados y evidencia.

**Errores:** check deshabilitado; timeout; mensaje ausente o podado; regex inválida; tipo
incorrecto; campo inexistente.

**Verificación:** no hay `pass` sin mensaje; `skip` no cuenta como `pass`; un `error` de
infraestructura no se disfraza de `fail`; la evidencia permite reproducir.

### 6.5 Chaos

**Entrada:** perfil con trigger (`Sender`, `Recipient`, `Authentication`), código 400–599 y
probabilidad 0–100.

**Pasos:**

1. Verificar `ChaosEnabled`.
2. Tomar lease exclusivo; mostrar banner “Chaos activo”.
3. Snapshot del estado actual.
4. Aplicar el perfil.
5. Ejecutar pasos; la app bajo prueba observa el error SMTP esperado.
6. Restaurar el snapshot en `finally`.
7. Auditar before/after.

**Salida:** snapshot before/after, evidencia del error, estado de la corrida.

**Errores:** chaos deshabilitado; código/probabilidad inválidos; trigger `Authentication` sin
auth; lease ocupado; restauración falla; Mailpit reiniciado.

**Verificación:** before/after iguales; el error observado coincide con el código; no queda
chaos activo; otras apps fueron advertidas.

### 6.6 Release y comparación

**Entrada:** mensaje o corrida; destinatarios; baseline de checks y versión.

**Pasos:**

1. Verificar `MessageRelay.Enabled`.
2. Evaluar readiness: assertions, links, HTML check, spam, versión pineada.
3. Confirmar destinatarios; validar allowlist.
4. `POST /api/v1/message/{id}/release`.
5. Registrar `requested → accepted|failed`.
6. Comparar checks/versiones antes y después.
7. Mostrar regresiones.

**Salida:** auditoría de release, comparación, estado `accepted` o `failed`.

**Errores:** relay deshabilitado; destinatario bloqueado; fallo SMTP; mensaje 404; timeout;
ausencia de confirmación de entrega.

**Verificación:** no se llama a release si está deshabilitado; un destinatario bloqueado se
rechaza; el estado nunca dice `delivered`; la comparación muestra solo diferencias reales.

## 7. Métricas de éxito iniciales

- Crear un proyecto y ver el primer mensaje en menos de 2 minutos.
- Ejecutar un escenario de 3 fixtures en menos de 30 segundos.
- 100 % de las corridas producen un bundle de evidencia exportable.
- Cero escrituras en SQLite de Mailpit.
- Funciona con webhook apagado y con chaos/relay deshabilitados, mostrando el estado degradado
  con una acción concreta.

## 8. No objetivos

- Reemplazar la UI de Mailpit.
- Gestionar campañas o contactos.
- Garantizar entrega real.
- Ser un proveedor de correo.
- Multi-tenant real.
- Backup permanente de correo.

## 9. Preguntas abiertas

1. ¿El workbench se adjunta siempre al Mailpit de dotfiles o también puede levantar uno propio?
   Resuelto en ADR-0006: el bundle levanta su propio Mailpit y adjuntarse a uno externo sigue
   soportado.
2. ¿Quién configura `MP_WEBHOOK_URL` y `MP_ENABLE_CHAOS`? ¿El workbench solo muestra el snippet?
   El bundle configura chaos; el webhook se habilita en S3.
3. ¿Se archivan cuerpos de mensajes o solo metadatos, checks y evidencia? Resuelto en D-009:
   metadatos y checks; artefactos opcionales y configurables.
4. ¿El release puede enviar a correo real o solo a un segundo Mailpit/relay de pruebas?
   Pendiente para S8 (D-010).
5. ¿Plantillas en HTML puro, MJML o ambos? ¿Quién hace el CSS inline? Pendiente para S4
   (D-007).
6. ¿Un solo operador o varios? Si varios, ¿cada uno con su Mailpit? Resuelto en D-008:
   single-operator en v1; sin RBAC.
7. ¿Licencia del workbench: open source o privado? Pendiente de decisión antes de publicar.
