# Paridad funcional con Mailpit — análisis y mapa de superficies

Estado: análisis de producto. El plan S0–S11 está implementado. Este documento conserva el análisis de
alcance, endpoints y relaciones; la representación visual se resolvió en `component-mapping.md` y las
decisiones cruzadas en `decision-log.md`.
Fecha: 2026-12-10.
Referencia: Mailpit v1.34.1 (OpenAPI y código fuente).
Alcance: todo lo que Mailpit expone y el workbench todavía no aprovecha, más la representación
de cada capacidad en la interfaz.

> Reconciliación: este documento define alcance, endpoints y límites. La representación visual se
> resuelve en [`component-mapping.md`](./component-mapping.md) y las decisiones cruzadas en
> [`decision-log.md`](./decision-log.md). Donde haya conflicto, prevalece el registro de decisiones.

---

## 0. Resumen ejecutivo

Mailpit expone 20 rutas HTTP y un WebSocket de eventos. El workbench ya cubre el núcleo de
lectura y las acciones básicas de bandeja. El resto se agrupa en **13 capacidades nuevas**.

- **1 pantalla nueva:** Ajustes, con 8 secciones internas.
- **1 tab nueva:** Checks, dentro del mensaje.
- **7 flujos derivados:** crear mensaje, reenviar (release), reasignar proyecto, editar tags,
  previsualizar adjunto, selección múltiple y ayuda de búsqueda.
- **4 estados transversales:** chaos activo, offline o solo lectura, capacidad no disponible y
  actualización disponible.
- **5 afinamientos invisibles:** contexto único de capacidades, tipos generados desde OpenAPI,
  paginación con guarda, zona horaria y parcheo por eventos live.

Cuatro hallazgos condicionan todo el diseño:

1. **No toda la configuración es escribible.** El relay SMTP, SpamAssassin, Rspamd y los flags de
   instancia se configuran al arrancar Mailpit (YAML o variables `MP_*`). La API solo los publica.
   Por eso Ajustes debe distinguir **Local**, **Mailpit (solo lectura)** y **Mailpit (en vivo)** en
   cada control. Prometer edición donde no la hay produce botones muertos.
2. **Crear un mensaje no prueba el envío.** `POST /api/v1/send` guarda el mensaje directamente en la
   base de Mailpit. No pasa por el servidor SMTP ni por chaos. La UI debe llamarlo "Crear mensaje" y
   explicar que es un generador de fixtures, no un cliente de correo.
3. **Reenviar sí sale a un SMTP real.** `POST /api/v1/message/{id}/release` reescribe `Date`, elimina
   `Bcc`, puede reescribir `Message-ID` y solo devuelve `ok`. El estado máximo verificable es
   **accepted**, nunca "delivered". No hay undo.
4. **Chaos no deja rastro en la bandeja.** Los mensajes rechazados nunca llegan. Su efecto solo se ve
   en `RuntimeStats.SMTPRejected`. No existe endpoint de auditoría ni auto-desactivación; cualquier
   promesa de ese tipo sería inventada por el workbench.

---

## 1. Principios de colocación

1. **Una capacidad no crea una pantalla; crea una ubicación en el objeto al que pertenece.** El
   mensaje aloja sus checks y sus tags. La instancia aloja chaos y diagnóstico. La bandeja aloja
   búsqueda y creación.
2. **Lo global vive en Ajustes; su estado persistente vive en el shell.** Chaos se edita en Ajustes y
   se anuncia con un banner permanente. La conexión se diagnostica en Ajustes y se resume en la
   sidebar.
3. **Cada ajuste declara su origen.** Local, Mailpit solo lectura o Mailpit en vivo. Sin excepciones.
4. **Las acciones con consecuencia no viven en el inspector.** El inspector describe identidad y
   metadatos. Reenviar, borrar o cambiar de proyecto abren un diálogo explícito.
5. **La bandeja no crece en toolbar.** Crece en tabs del mensaje, en el menú de acciones y en modos
   temporales. Nunca en una segunda fila de controles.
6. **Un dato de calidad no se muestra en la fila.** Score HTML, spam y estado de enlaces pertenecen
   al objeto, no a la lista. La fila ya carga remitente, asunto, snippet, tag, adjunto, tamaño y hora.
7. **Reutilizar antes de añadir.** Ninguna librería de gráficos. Las primitivas nuevas son Radix ya
   presente en el proyecto; el resto se compone con lo instalado.
8. **Una capacidad ausente se explica con razón y enlace a Ajustes.** Nunca se muestra como PASS ni
   como botón muerto.

---

## 2. Modelo de clasificación

| Tipo | Definición | Cuándo se usa | Ejemplos |
|---|---|---|---|
| **T1. Pantalla nueva** | Ruta propia, ciclo de vida propio, enlace directo | La tarea ocupa toda la atención y no depende de un objeto abierto | Ajustes |
| **T2. Sección o tab nueva** | Espacio nuevo dentro de una superficie existente | La capacidad pertenece a un objeto ya visible | Checks, Adjuntos enriquecidos, secciones de Ajustes |
| **T3. Flujo derivado** | Diálogo, sheet o modo que nace de un elemento existente | Es una acción sobre un objeto o un modo temporal | Crear mensaje, reenviar, reasignar, editar tags, preview de adjunto |
| **T4. Afinamiento invisible** | Cambio de comportamiento sin superficie nueva | Corrige alcance, precisión o rendimiento | Paginación con guarda, zona horaria, tipos OpenAPI, parcheo por eventos |
| **T5. Estado transversal** | Aviso o chip presente en toda la shell | Una condición global cambia la confianza del dato | Chaos activo, offline, solo lectura, capacidad no disponible |

Regla de adjudicación: si la capacidad **describe** un objeto, va en su tab o inspector. Si la
capacidad **modifica** el objeto, va en sus acciones con confirmación. Si la capacidad **modifica la
instancia**, va en Ajustes. Si la capacidad **solo informa** una condición global, va en la shell.

---

## 3. Mapa de superficies

| Superficie | Tipo | Ubicación | Qué aloja | Por qué ahí |
|---|---|---|---|---|
| **Ajustes** | T1 | Ruta `/ajustes`, entrada en el footer de la sidebar | Apariencia, Bandeja, Mailpit, Entrega, Checks, Tags, Chaos, Acerca de | Es la única tarea administrativa con ciclo propio; no compite con la lectura |
| **Tab Checks** | T2 | Mensaje, junto a Vista previa, Headers y Adjuntos | HTML check, link check, spam | La calidad pertenece al mensaje concreto |
| **Adjuntos enriquecidos** | T2 | Tab Adjuntos + sheet de preview | Miniaturas, checksums, preview, descarga | El adjunto ya vive ahí; no requiere otra pantalla |
| **Fuente ampliada** | T2 | Selector de fuente del mensaje | Renderizado, HTML, Texto, Raw | El master brief ya reserva el selector para estas vistas |
| **Inspector ampliado** | T2 | Sheet lateral existente | Tags editables, entrega, suscripción, checksums | Es el rail de metadatos del mensaje |
| **Crear mensaje** | T3 | Sheet global, acción primaria de la bandeja | Formulario de fixture | No necesita ruta; el objeto creado aparece en la bandeja |
| **Reenviar (release)** | T3 | Diálogo desde Más acciones | Destinatarios y resumen de relay | Acción con consecuencia, no un panel permanente |
| **Reasignar proyecto** | T3 | Diálogo desde el tag del mensaje | Reparar o mover `wb.project.*` | Es la única vía permitida para tocar un tag de proyecto |
| **Editor de tags** | T3 | Inline en el inspector | Tags no gestionados | Bajo costo, alta frecuencia, sin salir del mensaje |
| **Preview de adjunto** | T3 | Sheet desde la fila del adjunto | Imagen, texto, PDF | Evita descargar para inspeccionar |
| **Selección múltiple** | T3 | Modo temporal en la lista + BulkActionBar | Marcar leído, eliminar | No justifica checkboxes permanentes en el MVP |
| **Ayuda de búsqueda** | T3 | Popover desde la toolbar | Sintaxis y operadores | La búsqueda sigue siendo un solo input |
| **Banner de chaos** | T5 | Shell, bajo el topbar | Estado y desactivación | Condición global que no debe olvidarse |
| **Banner offline / read-only** | T5 | Shell | Confianza del dato y bloqueo de escritura | Afecta a todas las pantallas |
| **Badge de capacidad** | T5 | Donde la capacidad se necesita | Razón + enlace a Ajustes | Evita botones muertos |
| **Command palette** | Opcional | Overlay global | Navegación y acciones | No es paridad de Mailpit; se decide después |

---

## 4. Inventario y prioridad

| ID | Capacidad | Endpoint | Valor | Coste | Tipo | Destino | Fase |
|---|---|---|---|---|---|---|---|
| F1 | Crear mensaje | `POST /send` | Alto | Alto | T3 | Sheet global | 5 |
| F2 | Reenviar a SMTP real | `POST /release` | Alto | Medio | T3 | Diálogo del mensaje | 6 |
| F3 | HTML check | `GET /html-check` | Alto | Medio | T2 | Tab Checks | 3 |
| F4 | Link check | `GET /link-check` | Alto | Bajo | T2 | Tab Checks | 3 |
| F5 | Spam (SA/Rspamd) | `GET /sa-check`, `/rspamd-check` | Medio | Bajo | T2 | Tab Checks (condicional) | 3 |
| F6 | Tags por mensaje | `PUT /tags` | Alto | Medio | T2/T3 | Inspector | 4 |
| F7 | Tags globales | `GET/PUT/DELETE /tags` | Medio | Bajo | T2 | Ajustes › Tags | 4 |
| F8 | Chaos SMTP | `GET/PUT /chaos` | Medio | Medio | T2/T5 | Ajustes › Chaos + banner | 7 |
| F9 | Diagnóstico y configuración efectiva | `GET /info`, `GET /webui` | Alto | Bajo | T1 | Ajustes › Mailpit y Entrega | 1 |
| F10 | Adjuntos enriquecidos | `GET /thumb`, `GET /part` | Medio | Bajo | T2/T3 | Tab Adjuntos | 2 |
| F11 | Fuente y fidelidad | `GET /raw`, `GET /view.txt` | Medio | Bajo | T2 | Selector de fuente + inspector | 2 |
| F12 | Bandeja avanzada | `GET /search`, `GET /messages` | Medio | Medio | T4/T3 | Toolbar, footer, modo selección | 1 y 6 |
| F13 | Preferencias locales | ninguno | Medio | Bajo | T1 | Ajustes › Apariencia y Bandeja | 1 |

La fase es una sugerencia de secuencia, no un compromiso de entrega. Se explica en la sección 12.

---

## 5. Análisis por capacidad

### F1. Crear mensaje (Send API)

**Qué expone.** `POST /api/v1/send` acepta `From` (obligatorio), `To`, `Cc`, `Bcc`, `ReplyTo`,
`Subject`, `Text`, `HTML`, `Tags`, `Headers` y adjuntos en base64. Los adjuntos con `ContentID` se
insertan inline (`cid:`). Los tags viajan como `X-Tags`.

**Valor.** Permite fabricar fixtures sin depender de la aplicación que se está probando: un correo
con un tag de proyecto, un HTML concreto, un adjunto o un header raro. Es la entrada natural para
probar checks, preview y release.

**Límites técnicos que la UI debe reflejar.**
- Guarda el mensaje directamente en la base. **No usa el servidor SMTP ni chaos.**
- No permite fijar `Date` ni sobrescribir headers restringidos: `To`, `From`, `Cc`, `Bcc`,
  `Reply-To`, `Date`, `Subject`, `Content-Type`, `Mime-Version` y `X-Tags`.
- Solo `From` es obligatorio; `To` puede quedar vacío, aunque para un fixture realista conviene
  exigir al menos un destinatario.
- Límite de tamaño con `413` y saturación con `503`; hay que mostrar ambos con copy propio.
- Un mensaje puede tener como máximo 100 tags.
- El tag de proyecto debe preseleccionarse desde la bandeja activa, no escribirse libremente.

**Superficie y forma.** Sheet lateral de 720 px, a pantalla completa por debajo de 900 px. Se abre
desde la acción primaria del header de la bandeja, desde el estado vacío y con `⌘N`. Secciones:
Destinatarios, Contenido, Metadatos, Adjuntos. Footer fijo con Cancelar y Crear mensaje. Sin preview
en vivo: el preview real existe después de crear y evita un renderizador paralelo. Al crear, toast
con "Ver mensaje" que selecciona el `ID` devuelto.

**Relaciones.** Depende de tags y proyectos. Alimenta bandeja, checks y release. Dispara el evento
`new` del WebSocket. Comparte el editor de tags con el inspector. No debe confundirse con release:
son direcciones opuestas del mismo dominio.

---

### F2. Reenviar a SMTP real (release)

**Qué expone.** `POST /api/v1/message/{id}/release` con un array `To`. Requiere relay configurado.
Valida allowlist y blocklist por regex, reescribe `Date` con la hora actual, elimina `Bcc`, conserva
o reescribe `Message-ID` según `PreserveMessageIDs`, aplica `OverrideFrom` y `Return-Path` si están
configurados, y devuelve `ok` en texto plano.

**Valor.** Probar el correo real en un buzón externo sin reenviarlo a mano. Es la única capacidad del
workbench que produce egress real.

**Límites.**
- Sin relay configurado no hay acción posible; el botón se deshabilita con razón y enlace a Ajustes ›
  Entrega.
- Solo hay confirmación de aceptación del SMTP. No hay estado por destinatario ni "delivered".
- No se guarda copia local del reenvío.
- Mailpit puede tener **auto-relay** activo (`--smtp-relay-all` o `--smtp-relay-matching`). El
  workbench no puede verlo desde la API. La UI no debe afirmar "este mensaje no ha salido".
- En modo demo, Mailpit deshabilita la operación.

**Superficie y forma.** Diálogo de 520 px desde "Más acciones". Contiene destinatarios, resumen de la
configuración efectiva y un bloque **"Qué cambia"**: fecha reescrita, `Bcc` eliminado, `Message-ID`
conservado o nuevo, `Return-Path` forzado, `From` sustituido si aplica. El CTA es primario, no
destructivo, pero la consecuencia exige confirmación explícita. Resultado: toast "Aceptado por
`host:puerto`" y banner de error legible si falla.

**Relaciones.** Comparte con Ajustes › Entrega la fuente de verdad de la configuración. Comparte con
F1 el vocabulario de entrega, pero no el flujo. No produce evento `new` ni cambia la bandeja.

---

### F3. HTML check

**Qué expone.** `GET /api/v1/message/{id}/html-check` devuelve score total (soportado, parcial, no
soportado), número de nodos y tests, plataformas agrupadas y una lista de warnings con resultados por
plataforma, notas y enlace a caniemail.com.

**Valor.** Detecta CSS o HTML que se rompe en Outlook, Gmail o clientes móviles antes de enviar. Es
revisión de calidad con evidencia, no una opinión.

**Límites.** `413` en mensajes demasiado grandes. El resultado no se persiste. Las plataformas activas
se recalculan en cliente a partir de los resultados; el score cambia según la selección.

**Superficie y forma.** Primera pestaña dentro de Checks. Score con desglose textual y visual, switches
de plataforma, acordeón de warnings con evidencia y enlace externo. La visualización recomendada es
una **barra apilada horizontal** con etiquetas y números, no un donut: ocupa menos, escala en paneles
estrechos y no sugiere precisión decorativa. El donut solo tendría sentido en el ancho completo de
1440 px; no es la mejor correspondencia por defecto.

**Relaciones.** Depende del HTML del mensaje (F11) y de la disponibilidad de la instancia (F9). No se
relaciona con spam ni con links. Si el mensaje no tiene HTML, el estado es SKIP con razón, nunca PASS.

---

### F4. Link check

**Qué expone.** `GET /api/v1/message/{id}/link-check?follow=true|false`. Devuelve cada URL con código
y estado, más el total de errores. Incluye imágenes y CSS remoto.

**Valor.** Detecta enlaces roto, redirecciones y dominios caídos antes de entregar. Es el check más
barato y el más accionable.

**Límites.** Lo ejecuta el servidor de Mailpit, no el navegador. Puede tardar; no debe lanzarse
automáticamente al abrir el mensaje. Seguir redirecciones es opt-in. Bloquea direcciones privadas o
reservadas (por ejemplo `localhost` o `127.0.0.1`) con un `451`, así que un enlace local aparece como
FAIL bloqueado, no como comprobado; conviene explicarlo en la tabla. Un timeout no es FAIL del
mensaje: es evidencia.

**Superficie y forma.** Segunda pestaña de Checks, con estado inicial vacío ("Aún no se han comprobado
los enlaces"), botón "Comprobar enlaces", switch "Seguir redirecciones" y tabla de 40 px con URL,
código, resultado y acciones. Códigos 2xx en success, 3xx en info, 4xx/5xx en error, timeout en
warning. El resultado se muestra con icono + texto + color.

**Relaciones.** Alimenta el diagnóstico del mismo mensaje. Un enlace roto puede justificar un cambio
en el HTML y un nuevo fixture (F1). No comparte estado con HTML check más allá de la tab.

---

### F5. Spam (SpamAssassin y Rspamd)

**Qué expone.** `GET /sa-check` y `GET /rspamd-check` con score, threshold, veredicto y reglas
disparadas. Rspamd añade acción recomendada. La disponibilidad se publica en `/webui` como
`SpamAssassin` y `Rspamd`.

**Valor.** Ver por qué un correo se marca como spam sin salir del workbench. Útil para transaccional
y para ajustar asuntos, HTML y enlaces.

**Límites.** Solo existe si el servidor tiene el servicio configurado. No hay endpoint para configurar
reglas ni thresholds. Un error del servicio no es FAIL del mensaje.

**Superficie y forma.** Tercera pestaña de Checks, visible solo si alguna de las dos capacidades está
activa. Si ambas lo están, un selector interno "SpamAssassin · Rspamd". Score contra threshold en una
barra horizontal con marca de umbral, tabla de reglas con puntos y descripción. Si no está activo, la
tab no aparece; en Ajustes › Checks se explica por qué.

**Relaciones.** Es un check de contenido, igual que F3 y F4, pero su disponibilidad depende de F9.
No debe mostrarse en la lista ni en el inspector como badge permanente.

---

### F6. Tags por mensaje

**Qué expone.** `GET /api/v1/tags` devuelve el catálogo. `PUT /api/v1/tags` **reemplaza** la lista
completa de tags de los IDs indicados. `PUT /api/v1/tags/{tag}` renombra y `DELETE /api/v1/tags/{tag}`
elimina la etiqueta sin borrar mensajes.

**Valor.** Corregir la clasificación de un correo, añadir un tag de prueba o limpiar ruido. Es la
operación más frecuente después de leer.

**Límites y reglas de producto.**
- `PUT` reemplaza, no añade. El cliente debe enviar la lista completa y refrescar después.
- Los tags `wb.project.*` no se editan como texto libre. Solo se cambian con el flujo de reasignación
  (F6b) y con confirmación.
- El máximo es 100 tags por mensaje.
- Un tag desconocido `wb.project.*` es un estado de primera clase: se muestra como "Tag desconocido" y
  ofrece reparación.

**Superficie y forma.** En el inspector, sección Tags: chips con el tag de proyecto como gestionado
(sin `x`) y los demás como chips removibles; input con sugerencias del catálogo. Guardado inmediato
con toast y Deshacer. La reasignación de proyecto es un diálogo aparte con radio cards: crear el
proyecto implícito, mover a uno existente o dejar en Unassigned. El diff se muestra en mono, con `-` y
`+`, no solo con color.

**Relaciones.** Es la bisagra entre la bandeja y Ajustes › Tags. Cambia la sidebar, los filtros, los
contadores y la búsqueda. Un rename de tag puede invalidar el filtro activo; hay que navegar al nuevo
tag o a Todos.

---

### F7. Tags globales

**Qué expone.** Listado de tags con conteo en `/info`, catálogo en `/tags`, rename y delete por tag.

**Valor.** Mantener la taxonomía limpia cuando se acumulan tags de prueba.

**Límites y reglas.**
- Renombrar un tag de proyecto equivale a mover todos sus mensajes a otro proyecto. No se permite
  desde la administración global: solo el flujo por mensaje, auditado por el propio diálogo.
- Borrar un tag no borra mensajes; quita la etiqueta. Aun así se confirma con el conteo afectado.
- Renombrar un tag no gestionado es seguro y útil (`test` → `prueba`).

**Superficie y forma.** Ajustes › Tags: tabla de 40 px con tag, tipo (Proyecto / Otro), mensajes y
acciones. Rename en diálogo de 440 px con el impacto ("12 mensajes"); delete con confirmación
tipada solo cuando el tag es de proyecto. Los tags de proyecto muestran un candado con explicación y
un enlace a "Cómo se reasigna" en lugar del botón de rename.

**Relaciones.** Depende de F9 para el conteo y de F6 para el resultado por mensaje. Es la única
sección de Ajustes que escribe datos de correo.

---

### F8. Chaos SMTP

**Qué expone.** `GET/PUT /api/v1/chaos` con tres triggers: Sender, Recipient y Authentication. Cada
uno tiene `ErrorCode` (400–599) y `Probability` (0–100). La capacidad debe estar habilitada al
arrancar Mailpit (`ChaosEnabled` en `/webui`); si no, la API responde error.

**Valor.** Probar la resiliencia de la aplicación ante rechazos SMTP sin tocar el servidor.

**Límites.**
- No hay switch global en la API. La activación es la probabilidad; el "switch maestro" de la UI es
  una abstracción que pone los tres triggers a 0 %.
- No hay auditoría, ni historial, ni auto-desactivación. Eso no se implementa.
- No hay evento WebSocket para chaos. El estado se refresca al entrar, al guardar y por polling
  explícito.
- Afecta solo la transacción SMTP (ingesta y auth). **No afecta al Send API ni a release.**
- El estado es global para toda la instancia, no por usuario del workbench.

**Superficie y forma.** Ajustes › Chaos: banner de estado, explicación breve, tres formularios con
código numérico, probabilidad con slider y valor mono, y una línea de efecto ("con 50 %, 1 de cada 2
correos recibirá un 451"). Banner ámbar persistente en la shell cuando algún trigger está activo, con
acción "Desactivar todo". El patrón rayado vive solo en el banner.

**Relaciones.** Su resultado se verifica en Ajustes › Mailpit › Runtime (`SMTPRejected`), no en la
bandeja. Se relaciona con F1 solo en el discurso: crear un fixture no pasa por chaos. Forma parte del
mismo cluster de egress que release, pero por la puerta de entrada.

---

### F9. Diagnóstico y configuración efectiva

**Qué expone.** `/info` publica versión, última versión, ruta y tamaño de base, mensajes, no leídos,
tags con conteo y `RuntimeStats` (uptime, memoria, eliminados, aceptados, tamaño aceptado, rechazados,
ignorados). `/webui` publica `Label`, relay (servidor, Return-Path, allow/block, override From,
preserve IDs), SpamAssassin, Rspamd, chaos, duplicados ignorados y ocultar "Eliminar todo".

**Valor.** Es la fuente de verdad de capacidades y el diagnóstico cuando algo no llega o no se puede
reenviar.

**Límites.** Todo es de solo lectura. El relay se configura en un YAML o variables de entorno al
arrancar; `/webui` solo publica un subconjunto (no publica auth, STARTTLS, subject prefix ni auto-relay).
Los contadores son acumulados de la sesión, no históricos.

**Superficie y forma.** Ajustes › Mailpit: conexión, versión, última versión, `Label`, runtime, base,
flags. Ajustes › Entrega: configuración efectiva del relay, con chips de procedencia y un bloque
"cómo se cambia" que remite a la configuración de arranque. Sin gráficos: números tabulares, labels
mono, tablas de definición. En la shell solo queda el chip de versión y el estado; no se duplican
métricas.

**Relaciones.** Es la capa que **habilita o deshabilita** Checks, Chaos, Release y "Eliminar todo".
Debe existir un único contexto de capacidades; ninguna pantalla debe adivinar. También explica por qué
un fixture no aparece dos veces (`DuplicatesIgnored`).

---

### F10. Adjuntos enriquecidos

**Qué expone.** `GET /part/{partID}` para descarga o preview, `GET /part/{partID}/thumb` para miniatura
JPEG, y checksums MD5/SHA1/SHA256 dentro de cada adjunto del detalle.

**Valor.** Verificar integridad y revisar una imagen o un PDF sin descargarlo. Ahorra el viaje al
sistema de archivos.

**Límites.** La miniatura solo tiene sentido para imágenes. Los checksums vienen en el detalle, pero
el tipo actual del workbench no los modela. El preview de PDF y texto debe usar un iframe sandbox o un
render de solo lectura; nunca ejecutar el archivo.

**Superficie y forma.** En la tab Adjuntos, la lista existente gana una miniatura de 40 px para
`image/*` y un menú por fila con "Previsualizar", "Copiar checksum" y "Descargar". El preview abre un
Sheet de 640 px con la imagen o el visor de solo lectura. La densidad de la lista no cambia.

**Relaciones.** Consume el mismo `part` que la descarga y el preview del correo. Los checksums son
evidencia para soporte, no un check de calidad. No se muestran en la fila de la bandeja.

---

### F11. Fuente y fidelidad

**Qué expone.** `GET /message/{id}/raw` para el `.eml` completo, `GET /view/{id}.txt` para el texto
renderizado por Mailpit, headers ya consumidos, `ListUnsubscribe` en el detalle y el HTML renderizado
en `/view/{id}.html`.

**Valor.** Depurar el mensaje real: fuente, headers, texto, política de baja y fidelidad del render.

**Límites.** El preview actual bloquea recursos remotos por CSP. Mailpit sí los permite. Esa diferencia
debe ser explícita, no silenciosa.

**Superficie y forma.**
- Selector de fuente: Renderizado, HTML fuente, Texto, Raw. Raw usa `SourcePanel` con resaltado de
  texto y descarga.
- Texto usa `/view/{id}.txt` para fidelidad, no `detail.Text`.
- `List-Unsubscribe`: sección "Suscripción" en el inspector con header, enlaces y errores de
  validación; badge discreto en la cabecera solo cuando hay error.
- Imágenes remotas: banner en la toolbar del preview ("Imágenes remotas bloqueadas") con acción
  "Cargar imágenes" y "Abrir en Mailpit". Técnicamente exige relajar la CSP solo para esa respuesta
  mediante un flag explícito en la URL; nunca de forma global.

**Relaciones.** Es la base de F3 y F4 (HTML y enlaces) y de F2 (el raw es lo que se reenvía). El
inspector y la tab de preview comparten el mismo detalle; no se duplican fetches.

---

### F12. Bandeja avanzada

**Qué expone.** `GET /search` con sintaxis de Mailpit, `start`, `limit` y `tz`; `GET /messages` con
paginación; borrado por búsqueda; marcado por búsqueda. La UI ya usa `tag:` para el alcance por
proyecto.

**Valor.** Búsquedas precisas, fechas correctas y alcance de acciones sin cargar todo.

**Límites y decisiones.**
- El workbench carga una ventana de 500 y pagina en cliente. Mailpit almacena 500 por defecto, pero
  puede configurarse con más. La guarda correcta es: si `total > 500`, mostrar "Viendo los últimos 500
  de N" y ofrecer paginación de servidor; no fingir que la ventana es todo el buzón.
- La zona horaria debe salir de Ajustes y aplicarse a `before`/`after` y a la visualización; hoy está
  fija en UTC.
- La sintaxis no se debe memorizar: un popover de ayuda con operadores (`tag:`, `from:`, `to:`,
  `subject:`, `before:`, `after:`) y clic para insertar. Sin constructor de filtros en el MVP.
- La selección múltiple es un modo temporal, no una columna permanente. La BulkActionBar ofrece
  marcar leído y eliminar. "Marcar no leído" sigue bloqueado por la restricción observada en v1.34.1;
  conviene reproducir el fallo y documentar la causa antes de mantenerlo deshabilitado, porque el
  código actual del servidor sí implementa `MarkUnread`.

**Relaciones.** Es la base de todas las acciones de alcance. Un borrado por tag usa la misma query que
el filtro; por eso el alcance debe mostrarse siempre antes de confirmar. La zona horaria afecta a
checks solo en la fecha mostrada, no en el análisis.

---

### F13. Preferencias locales

**Qué expone.** Nada de Mailpit: son preferencias del workbench.

**Valor.** Hacer que la herramienta se comporte como el desarrollador espera: tema, densidad, tamaño de
página, zona horaria, marcar leído al abrir, movimiento reducido, imágenes remotas.

**Límites.** Se guardan en `localStorage`. No hay backend ni sincronización entre navegadores. No se
deben mezclar con la configuración de Mailpit.

**Superficie y forma.** Ajustes › Apariencia y Ajustes › Bandeja. Persistencia inmediata con toast, sin
botón "Guardar" (divergencia deliberada del prompt M-07: no hay backend que justifique un guardado
diferido). Cada control declara "Local". La confirmación de borrado no se puede desactivar: es una
regla del producto, no una preferencia.

**Relaciones.** Afecta a todas las superficies. La zona horaria y el tamaño de página cambian la
bandeja; la densidad y el movimiento cambian el shell; las imágenes remotas cambian el preview.

---

## 6. Superficies complejas

### 6.1 Ajustes

Ruta `/ajustes`, entrada en el footer de la sidebar. Page header de 20 px, sub-navegación vertical de
220 px y contenido máximo de 760 px. Por debajo de 1024 px, la sub-navegación pasa a tabs
horizontales con scroll. Sin glass en las cards: superficie sólida, borde de 1 px, radio 12 px.

| Sección | Contenido | Origen | Escritura | Componentes |
|---|---|---|---|---|
| Apariencia | Tema, densidad, movimiento reducido, muestra de tokens | Local | Inmediata | ToggleGroup, Switch |
| Bandeja | Filas por página, marcar leído al abrir, zona horaria, sugerencias, imágenes remotas | Local | Inmediata | Select, Combobox, Switch |
| Mailpit | Conexión, versión/latest, Label, base, runtime, flags | API | Solo lectura | Tabla de definición, Badge, Alert |
| Entrega | Relay, SMTP, Return-Path, allow/block, override From, Message-ID | API | Solo lectura | Definición, CodeBlock, copia |
| Checks | Disponibilidad SA/Rspamd, link check, plataformas por defecto | API + Local | Mixta | Switch, StatusBadge |
| Tags | Catálogo, conteo, tipo, rename/delete | API | Escritura | Table, Dialog, AlertDialog |
| Chaos | Tres triggers, código, probabilidad, banner | API | Escritura | Slider, Input, Switch |
| Acerca de | Versiones, docs, OpenAPI, licencias | API + build | Lectura | Collapsible |

Reglas de la pantalla:

- **Procedencia visible.** Cada bloque lleva un chip mono: `Local`, `Mailpit · solo lectura` o
  `Mailpit · en vivo`. El usuario sabe de antemano si puede guardar.
- **Sin duplicar la shell.** La sidebar conserva estado, SMTP y "Abrir Mailpit". Ajustes profundiza,
  no repite.
- **Estados.** Offline: conexión en ámbar, runtime stale con timestamp, resto navegable. Solo lectura:
  banner y controles de escritura deshabilitados con razón. Guardado local: toast inmediato.
- **Sin botón Guardar global.** Cada sección local persiste al cambiar. Chaos y Tags tienen su propio
  CTA porque escriben en Mailpit.
- **Sin gráficos.** Números tabulares, labels mono, tablas. Nada de sparklines.

### 6.2 Tab Checks

Cuarta tab del mensaje: Vista previa · Headers · Checks · Adjuntos. Dentro, un segmented control:
HTML · Enlaces · Spam (condicional). La tab no aparece si no hay HTML ni enlaces; en su lugar, un
estado SKIP con razón y enlace a Ajustes. El resultado es efímero: se calcula al entrar o al pulsar
"Recalcular"; no se cachea entre mensajes.

- **HTML.** Barra apilada de soportado, parcial y no soportado; cifra grande y desglose textual;
  switches de plataforma en dos filas; acordeón de warnings con `aria-expanded`; enlace a la
  documentación. El score se recalcula al cambiar plataformas.
- **Enlaces.** Estado vacío, botón de comprobación, switch de redirecciones y tabla de 40 px. Nunca
  se ejecuta automáticamente en el MVP.
- **Spam.** Barra con umbral, cifra, veredicto y tabla de reglas. Si el servicio no está configurado,
  la tab no se muestra.
- **Estados.** Sin HTML: SKIP con razón. Error: banner ámbar con "Reintentar" y último snapshot
  marcado como anterior. En curso: barra indeterminada con `role="status"` y conteo.

### 6.3 Crear mensaje

Sheet de 720 px, secciones apiladas y footer fijo. No es una ruta: no tiene deep link ni estado
propio que sobreviva al cierre.

- **Destinatarios.** From obligatorio; To, Cc, Bcc y Reply-To con chips y validación al salir del
  campo. El proyecto activo se propone como tag, no se impone.
- **Contenido.** Tabs Texto / HTML. Al menos uno. Fuente mono para HTML, tamaño contenido. Sin editor
  enriquecido.
- **Metadatos.** Tags con sugerencias del catálogo; headers clave/valor con los restringidos
  bloqueados y explicados; límite de 100 tags visible.
- **Adjuntos.** Dropzone, lista con tamaño, opción "inline" que pide `ContentID`.
- **Estados.** Validación inline, `413` con tamaño máximo, `503` con reintento, creación en curso con
  spinner en el CTA.
- **Copy.** "Crear mensaje" y subtítulo "Se guarda directamente en Mailpit; no pasa por SMTP ni por
  chaos". Evita la expectativa falsa de un envío real.

### 6.4 Reenviar (release)

Diálogo de 520 px. Destinatarios con chips, resumen de configuración efectiva y bloque "Qué cambia".
Si el relay está deshabilitado, el diálogo no se abre y la acción aparece deshabilitada con razón y
enlace a Ajustes › Entrega. Si el mensaje ya no existe (podado), error 404 con estado vacío. La
respuesta `ok` se traduce a "Aceptado"; nunca "Entregado". Un fallo del SMTP se muestra con el texto
real de Mailpit y la acción "Reintentar". No hay Deshacer.

### 6.5 Tags por mensaje y reasignación

El inspector muestra el tag de proyecto como chip gestionado con un icono de lápiz que abre el diálogo
de reasignación; los demás tags se editan inline. El diálogo de reasignación tiene tres radio cards:
crear el proyecto implícito, mover a uno existente o dejar en Unassigned. El diff usa mono con `-` y
`+`; el color no es el único portador. Guardado con toast y Deshacer de 5 s. Un tag de proyecto
desconocido se marca como warning, no como error.

### 6.6 Chaos

Tres formularios, no tres cards de marketing. Cada trigger: código (400–599), probabilidad con slider
y valor mono, línea de efecto. El banner de la shell es la única superficie con patrón rayado. El
switch maestro pide confirmación y, al desactivar, pone todo a 0 %. No hay auditoría ni temporizador
automático: si se añade un temporizador, es local, no sobrevive al cierre y debe decirlo.

### 6.7 Adjuntos

La lista mantiene 40 px de miniatura, nombre, tipo y tamaño. El menú por fila ofrece previsualizar,
copiar checksum y descargar. El Sheet de preview usa fondo oscuro para imágenes y un iframe sandbox
para PDF o texto. Nunca se ejecuta contenido.

---

## 7. Relaciones entre capacidades

### 7.1 Seis clusters

| Cluster | Capacidades | Rol |
|---|---|---|
| **C1. Taxonomía** | Tags por mensaje, tags globales, proyectos | Identidad del correo y alcance de la bandeja |
| **C2. Contenido** | Detalle, headers, raw, texto, adjuntos, preview, unsubscribe | Materia prima de todo lo demás |
| **C3. Calidad** | HTML check, link check, spam | Diagnóstico sobre C2 |
| **C4. Egress** | Crear mensaje, release | Entrada y salida del sistema |
| **C5. Instancia** | Info, webui, runtime, entrega, chaos | Fuente de verdad y capacidades |
| **C6. Presentación** | Preferencias, tema, densidad, zona horaria | Cómo se ve, nunca qué se puede hacer |

Dependencias principales:

- **C5 habilita C3, C4 y parte de C1.** Sin `webui`, Checks y Release no saben si existen. Sin
  `info`, la sidebar no tiene conteos.
- **C1 define el alcance de C2.** Un filtro por tag es la query que usan búsqueda, borrado y "marcar
  todo leído".
- **C2 alimenta C3 y C4.** Sin mensaje no hay check ni release. El raw es la entrada de release.
- **C4 alimenta C2.** Crear un mensaje produce un evento `new` que refresca la bandeja.
- **C6 atraviesa todo.** No escribe en Mailpit; solo cambia la representación y los valores por
  defecto de búsqueda.

### 7.2 Grafo de dependencias

```
                         ┌──────────────────────┐
                         │ C5 Instancia         │
                         │ info · webui · chaos │
                         └──────────┬───────────┘
                                    │ habilita / explica
             ┌──────────────────────┼──────────────────────┐
             ▼                      ▼                      ▼
      ┌────────────┐        ┌──────────────┐       ┌─────────────┐
      │ C3 Checks  │        │ C4 Egress    │       │ C1 Taxonomía│
      │ HTML/Links │        │ Crear/Reenviar│      │ Tags/Proyecto│
      └──────┬─────┘        └──────┬───────┘       └──────┬──────┘
             │ lee                  │ crea / lee          │ filtra
             └──────────────┬───────┴──────────┬──────────┘
                            ▼                  ▼
                     ┌────────────────────────────┐
                     │ C2 Contenido               │
                     │ mensaje · raw · adjuntos   │
                     └────────────────────────────┘
                            ▲
                     ┌──────┴──────┐
                     │ C6 Preferencias │
                     └─────────────┘
```

### 7.3 Flujos de segundo orden

| Acción | Efecto inmediato | Propagación | Riesgo de incoherencia |
|---|---|---|---|
| Crear mensaje | `POST /send` devuelve ID | Evento `new` → lista y contadores; toast "Ver mensaje" | El mensaje puede no aparecer si el filtro activo no coincide con su tag |
| Reenviar | SMTP externo responde `ok` | Toast "Aceptado"; no cambia la bandeja | El buzón externo puede rechazar después; no hay estado final |
| HTML check | Resultado local | Solo la tab; se pierde al cambiar de mensaje | No persistir el score evita mostrarlo como verdad histórica |
| Link check | Resultado local | Solo la tab | Un timeout no debe convertirse en FAIL permanente |
| Editar tags | `PUT /tags` reemplaza la lista | Evento `update` → header, inspector, sidebar | Enviar una lista parcial borra tags existentes |
| Renombrar tag | `PUT /tags/{tag}` | Sidebar y filtros; el filtro activo puede quedar huérfano | Navegar al nuevo tag o a Todos |
| Guardar chaos | `PUT /chaos` | Banner de la shell; estado global | Otro cliente puede cambiarlo; no hay evento en vivo |
| Cambiar capacidad | No se puede desde la UI | Ajustes explica; los controles se deshabilitan | Si se asume disponibilidad, aparecen botones muertos |

### 7.4 Solapamientos que hay que evitar

- **Crear vs reenviar.** Son direcciones opuestas. Compartir el diálogo confunde "generar un fixture"
  con "sacar un correo real". Deben ser dos flujos.
- **Checks vs inspector.** El inspector describe identidad; los checks describen calidad. No se
  duplica el score en el inspector.
- **Tags por mensaje vs tags globales.** El primero corrige un correo; el segundo corrige la
  taxonomía. Renombrar un tag de proyecto desde la administración global es otra forma de mover
  mensajes y queda prohibido.
- **Borrar mensajes vs borrar un tag.** El primero destruye datos; el segundo solo quita la etiqueta.
  Las confirmaciones y el copy deben ser distintos.
- **Diagnóstico en Ajustes vs chip de la shell.** La shell resume; Ajustes detalla. No se repiten
  métricas.

---

## 8. Componentes

### 8.1 Correspondencia funcionalidad → componentes

| Funcionalidad | Patrón | Componentes existentes | Primitivas nuevas | Por qué |
|---|---|---|---|---|
| Crear mensaje | Sheet con secciones y footer | Sheet, Tabs, Input, Select, Badge, Button | Textarea, Checkbox, Label | Formulario largo que no debe perder la bandeja de fondo |
| Reenviar | Diálogo de confirmación enriquecido | AlertDialog o Dialog, Input, Badge, Alert | Label, Popover | Consecuencia real; el resumen evita sorpresas |
| HTML check | Tab con métricas y acordeón | Tabs, ToggleGroup, Badge, Table, Collapsible | Progress o barra propia | Dato técnico denso, sin librería de gráficos |
| Link check | Tab con acción y tabla | Tabs, ToggleGroup, Table, Button, Alert | Progress indeterminada | La tabla es la representación natural del resultado |
| Spam | Tab con umbral y reglas | Tabs, ToggleGroup, Table | — | Mismo patrón que los otros checks |
| Tags por mensaje | Chips editables inline | Badge, Input, Button, Popover | Popover, Label | Edición rápida sin abrir un formulario |
| Reasignar proyecto | Diálogo con radio cards y diff | Dialog, Input, Select, Badge | RadioGroup, Checkbox, Label | Decisión con consecuencias y preview textual |
| Tags globales | Tabla administrativa | Table, DropdownMenu, AlertDialog | — | Denso y accionable, sin cards |
| Chaos | Formularios con sliders | Input, Switch, Alert, Badge | Slider, Label | Proporción 0–100 con lectura exacta |
| Diagnóstico | Definiciones y tabla | Table, Badge, Alert, Button | — | Números, no gráficos |
| Adjuntos | Lista + sheet de preview | Sheet, Button, DropdownMenu | — | Extiende lo que ya existe |
| Fuente | Selector + panel | Select, Tabs, SourcePanel | — | Ya existe; solo se añade Raw |
| Búsqueda | Input + popover de ayuda | Input, Popover | Popover | Un solo input, ayuda contextual |
| Selección múltiple | Modo + barra flotante | Button, AlertDialog, Badge | Checkbox | No contamina la lista en reposo |
| Ajustes | Sub-navegación + formularios | Sidebar/Tabs, Table, Badge, Select | Switch, Slider, Label | Administración densa y persistente |

### 8.2 Primitivas que faltan en el kit actual

El proyecto tiene `sidebar`, `resizable`, `tabs`, `table`, `empty`, `alert-dialog`, `sheet`, `sonner`,
`button`, `input`, `badge`, `dropdown-menu`, `scroll-area`, `skeleton`, `tooltip`, `breadcrumb`,
`avatar`, `collapsible`, `toggle-group` y `select`. Para este plan faltan:

- `textarea` (composer, headers personalizados).
- `switch` (preferencias, chaos, checks).
- `slider` (probabilidad de chaos).
- `checkbox` (confirmación de borrado, selección).
- `radio-group` (reasignación de proyecto).
- `label` (formularios accesibles).
- `popover` (ayuda de búsqueda, sugerencias de tags).
- `progress` indeterminada (link check).
- Opcional: `command` con `cmdk` para la paleta; no entra en el MVP.

Todas las anteriores son primitivas estándar de shadcn/Radix. No se añade ninguna librería de gráficos
ni de formularios.

### 8.3 Reglas de composición

- Un panel de datos no se convierte en una cuadrícula de cards. Ajustes usa secciones con labels, no
  cards flotantes dentro de cards.
- Los formularios usan label arriba, ayuda y error asociados; los campos técnicos en mono.
- Los diálogos destructivos usan CTA rojo; los de configuración, violeta; los de salida externa
  (release) usan primario con texto de advertencia.
- Los estados usan icono + texto + color. Los checks no usan solo color.
- Las tablas de checks, tags y links mantienen 40 px de fila y cabecera mono sticky.

---

## 9. Color, estado y movimiento

### 9.1 Color por superficie

| Superficie | Acento | Estados | Regla |
|---|---|---|---|
| Checks HTML | Violeta solo en la tab activa | Success, warning, error | El score nunca es un solo color; lleva cifra y desglose |
| Link check | Neutro | 2xx success, 3xx info, 4xx/5xx error, timeout warning | El código HTTP manda; no se inventa un estado |
| Spam | Neutro | Bajo umbral success, sobre umbral error | La marca de umbral es parte del dato |
| Release | Info para configuración; success solo en "aceptado" | Warning si no hay relay; error si falla | Nunca "delivered" ni verde de entrega final |
| Crear mensaje | Violeta en el CTA | Success al crear | No usar verde de "enviado" |
| Tags | Paleta de proyecto solo en punto de 6 px | Warning en tag desconocido | El color no es el único portador |
| Chaos | Ámbar + rayas solo en el banner | Activo, inactivo | No se usa el patrón en cards ni tablas |
| Diagnóstico | Neutro | Success, warning, error en dots | Números tabulares, sin decoración |

No se introducen colores nuevos. La paleta de proyecto sigue limitada a punto, barra o borde.

### 9.2 Movimiento

| Interacción | Duración | Movimiento | Nota |
|---|---|---|---|
| Sheet de crear o preview | 180 ms | Slide horizontal + fade | Igual que el inspector |
| Diálogo de release o reasignación | 180 ms | Fade + 4 px | Sin escala llamativa |
| Cambio de tab Checks | 180 ms | Fade + 4 px | Solo contenido |
| Acordeón de warnings | 180 ms | Altura + opacidad | `prefers-reduced-motion` a 0 |
| Barra de score | 220 ms, una vez | Ancho | No se repite al volver a la tab |
| Link check en curso | 1,4 s | Barra indeterminada | `role="status"`; no bloquea la pantalla |
| Punto de check en curso | 1,6 s | Pulso solo en el dot | Nunca en toda la fila |
| Chip de tag al añadir o quitar | 100 ms | Fade + escala mínima | Sin rebote |
| BulkActionBar | 180 ms | Slide up | No tapa el footer |
| Banner de chaos | 0 ms | Estático | El patrón rayado es textura, no animación |
| Thumbnail de adjunto | 100 ms | Borde y elevación mínima | Sin zoom agresivo |
| Toast | 4 s | Entrada estándar | Con acción si aplica |

La escala existente (fast 120, row 100, overlay 180, screen 220, page 240) se respeta. No se añaden
easings ni animaciones ornamentales.

### 9.3 Accesibilidad

- Foco de 2 px con offset y halo; nunca `outline: none` sin reemplazo.
- Sliders con `aria-valuetext` ("50 por ciento"); inputs numéricos con rango y error asociado.
- Tablas con headers reales; acordeones con `aria-expanded`; tabs con teclado.
- Banner de chaos con `role="status"`; no desaparece al navegar.
- Diálogos con focus trap, Escape y retorno al disparador.
- El preview de adjunto y el iframe del correo llevan título descriptivo.
- `prefers-reduced-motion` desactiva desplazamientos, pulsos y barridos.

---

## 10. Inventario de endpoints y destino

| Endpoint | Destino en la UI |
|---|---|
| `GET /api/v1/info` | Shell (versión, estado) y Ajustes › Mailpit |
| `GET /api/v1/webui` | Ajustes › Mailpit, Entrega, Checks; gates globales |
| `GET /api/v1/messages` | Bandeja y paginación |
| `GET /api/v1/search` | Búsqueda y alcance por tag |
| `PUT /api/v1/messages` | Marcar leído; marcar todo |
| `DELETE /api/v1/messages` | Borrado por IDs o total |
| `DELETE /api/v1/search` | Borrado por alcance |
| `GET /api/v1/message/{id}` | Detalle e inspector |
| `GET /api/v1/message/{id}/headers` | Tab Headers |
| `GET /api/v1/message/{id}/raw` | Fuente › Raw y descarga `.eml` |
| `GET /api/v1/message/{id}/part/{partID}` | Descarga y preview de adjunto |
| `GET /api/v1/message/{id}/part/{partID}/thumb` | Miniatura en Adjuntos |
| `GET /api/v1/message/{id}/html-check` | Checks › HTML |
| `GET /api/v1/message/{id}/link-check` | Checks › Enlaces |
| `GET /api/v1/message/{id}/sa-check` | Checks › Spam |
| `GET /api/v1/message/{id}/rspamd-check` | Checks › Spam |
| `POST /api/v1/message/{id}/release` | Diálogo Reenviar |
| `POST /api/v1/send` | Sheet Crear mensaje |
| `GET /api/v1/tags` | Ajustes › Tags y sugerencias |
| `PUT /api/v1/tags` | Editor de tags del mensaje |
| `PUT /api/v1/tags/{tag}` | Ajustes › Tags (solo tags no gestionados) |
| `DELETE /api/v1/tags/{tag}` | Ajustes › Tags |
| `GET /api/v1/chaos` | Ajustes › Chaos y banner |
| `PUT /api/v1/chaos` | Ajustes › Chaos |
| `GET /view/{id}.html` | Vista previa del mensaje |
| `GET /view/{id}.txt` | Fuente › Texto |
| `WS /api/events` | Refresco live (no documentado) |

---

## 11. Riesgos, límites y decisiones abiertas

### 11.1 Límites duros de Mailpit

- No hay API para editar relay, spam, auth, TLS ni flags de arranque. Solo lectura.
- No hay auditoría de chaos ni de release.
- No hay estado por destinatario en release; el máximo es "aceptado".
- El Send API no permite fijar `Date` ni sobrescribir headers restringidos.
- Chaos no afecta al Send API ni a release; solo a SMTP.
- El auto-relay (`--smtp-relay-all`, `--smtp-relay-matching`) no se publica en `/webui`; el
  workbench no puede saber si está activo.
- `PUT /tags` reemplaza la lista completa; no existe "añadir tag" atómico.
- La restricción de "no leído" de v1.34.1 debe verificarse: el código actual de Mailpit sí implementa
  `MarkUnread`. Si el fallo se reproduce en la versión fijada, se mantiene el SKIP con razón; si era
  del cliente, el botón podría habilitarse.

### 11.2 Decisiones que conviene confirmar

1. **Score HTML: barra apilada o donut.** Recomendación: barra apilada por densidad y legibilidad;
   donut solo si se quiere una pieza visual en el ancho completo.
2. **Nombre del compositor.** Recomendación: "Crear mensaje", no "Enviar", para no sugerir egress
   SMTP.
3. **Imágenes remotas.** Recomendación: bloqueadas por defecto y carga explícita por respuesta,
   relajando la CSP solo con un flag; nunca de forma global.
4. **Paginación.** Recomendación: mantener la ventana de 500 en el MVP con guarda visible cuando
   `total > 500`; migrar a paginación de servidor solo si el buzón crece.
5. **Rename de tags de proyecto.** Recomendación: prohibido en la administración global; solo por
   mensaje, con diff y confirmación.
6. **Persistencia de preferencias.** Recomendación: inmediata en `localStorage`, sin botón Guardar.
7. **Chaos con temporizador.** Recomendación: no prometer auto-desactivación; si se añade, es local y
   se declara.
8. **Command palette.** Recomendación: fuera del alcance de paridad; evaluar después.
9. **Actualizar el contrato visual.** Este plan introduce la entrada Ajustes, la tab Checks y las
   primitivas Switch, Slider, Popover, RadioGroup y Progress. `DESIGN.md` debe reflejarlas al aprobarse
   el plan; no se modifica todavía para no alterar el contrato vigente.

### 11.3 Riesgos de implementación

- **Deriva de tipos.** El cliente actual está escrito a mano y no modela checksums, chaos, checks ni
  send. Conviene generar tipos desde el OpenAPI fijado a v1.34.1 y contrastar con el contrato.
- **Doble fuente de capacidades.** Si cada pantalla consulta `/webui`, aparecen incoherencias. Debe
  existir un contexto único.
- **Eventos no documentados.** `/api/events` no es API estable; hay que ignorar tipos desconocidos y
  refrescar tras reconectar.
- **Acciones concurrentes.** Otro cliente puede borrar, renombrar o cambiar chaos entre el fetch y el
  submit. Toda escritura debe refrescar y manejar 404/409 con copy claro.
- **Alcance de borrado.** Un borrado "todo" sin query borra el buzón completo. La UI debe mostrar
  siempre el alcance y nunca ampliarlo por defecto.
- **Sin autenticación.** El workbench no soporta Mailpit protegido; si se despliega detrás de un
  proxy, queda fuera de alcance.

---

## 12. Secuencia recomendada

| Fase | Contenido | Razón |
|---|---|---|
| **P0. Cimientos invisibles** | Contexto de capacidades, tipos OpenAPI, zona horaria, guarda de paginación, errores HTTP | Todo lo demás depende de saber qué se puede hacer y con qué datos |
| **P1. Ajustes y diagnóstico** | Ajustes, preferencias, Mailpit, Entrega, Acerca de | Solo lectura, bajo riesgo, desbloquea la explicación de capacidades |
| **P2. Fidelidad del mensaje** | Raw, texto, adjuntos, checksums, unsubscribe, decisión de imágenes remotas | Alto valor y bajo coste; mejora la lectura sin tocar egress |
| **P3. Checks** | HTML, enlaces, spam condicional | Convierte el workbench en herramienta de calidad |
| **P4. Taxonomía** | Tags por mensaje, tags globales, reasignación | Corrige la clasificación antes de automatizar fixtures |
| **P5. Crear mensaje** | Composer completo | Genera la materia prima para checks y release |
| **P6. Release** | Diálogo y configuración efectiva | Egress real; se hace después de que la lectura y los checks estén maduros |
| **P7. Chaos** | Triggers y banner | Riesgo global; el último, con la shell y el diagnóstico ya estables |
| **P8. Opcional** | Selección múltiple, paginación de servidor completa, autocompletado, command palette | Mejoras de escala y navegación, no de paridad |

La secuencia prioriza **leer y explicar antes de escribir**, y **escribir en local antes de escribir en
la instancia**. Release y chaos son las únicas capacidades con efectos fuera del workbench; por eso
van al final.

---

## Apéndice. Fuera de alcance y por qué

- **Configuración de relay, spam, auth y TLS desde la UI:** Mailpit no expone escritura.
- **Auditoría de chaos y release:** no existe endpoint ni almacenamiento.
- **Templates, fixtures persistentes, escenarios y runs:** son producto del workbench, no paridad de
  Mailpit; requieren backend y no están en este corte.
- **CRUD de proyectos:** los proyectos son tags `wb.project.*`; no hay registro paralelo.
- **Autenticación, CORS y TLS:** fuera del alcance declarado del workbench.
- **"Delivered":** el máximo verificable es "accepted". No se usa el término.
- **PASS inventado:** una capacidad ausente es SKIP con razón, nunca PASS.
