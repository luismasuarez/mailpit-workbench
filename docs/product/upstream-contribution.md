# Contribución upstream — análisis y plan

Estado: decisiones tomadas y plan de ejecución. No se ha modificado Mailpit ni el código del workbench.
Fecha: 2026-12-11.
Alcance: cómo ofrecer el workbench a [`axllent/mailpit`](https://github.com/axllent/mailpit) sin romper su modelo de producto ni la relación con su mantenedor.

> Interpretación: aquí “panel” significa la interfaz completa del workbench. Si el objetivo fuera una
> superficie concreta (release, adjuntos, checks), el plan cambia a un PR pequeño sobre la UI Vue
> existente; ver §4.5.

### Decisiones tomadas (2026-12-11)

| # | Decisión | Consecuencia |
|---|---|---|
| 1 | El “panel” es la **UI completa** | La vía es un compañero independiente, no un PR de UI entera |
| 2 | Objetivo principal: **enlace en docs**; el valor no depende solo de eso | Producto independiente + artefactos reutilizables + PRs pequeños |
| 3 | **i18n aprobado** | Inglés + español, locale `system` por defecto, sin dependencia nueva |

---

## 0. Resumen ejecutivo

1. **El workbench no es “un panel nuevo” de Mailpit: es una segunda UI completa.** Añadirlo al repo
   original significa mantener dos frontends, dos toolchains y dos sistemas visuales. El mantenedor
   ya ha rechazado adiciones opt-in con coste de mantenimiento por esa misma razón.
2. **La vía con más probabilidad de aceptación es externa:** publicar el workbench como proyecto
   independiente, no oficial, y pedir un enlace en la documentación de Mailpit. No requiere cambios
   en Mailpit y no le crea obligaciones.
3. **No se debe abrir un PR con la UI entera.** La probabilidad de aceptación como variante integrada
   es muy baja y el coste de un rechazo es alto: se pierde la oportunidad de una colaboración futura.
4. **Si el objetivo es código aceptado en el repo**, la vía es una serie de PRs pequeños a la UI Vue
   existente, no portar el workbench completo.
5. **El valor no se agota en el enlace.** Aunque el mantenedor diga no, quedan un producto usable, un
   proxy reutilizable, una capa i18n, una suite E2E y un artículo técnico. Ver §10.
6. **Antes de proponer nada**, el workbench debe ser un producto estable y reproducible: licencia,
   despliegue same-origin, fuentes self-hosted, i18n, E2E contra Mailpit real y revisión de seguridad.

Recomendación: **Fase A (i18n) → Fase B (estabilidad) → Fase C (producto independiente) → Fase D
(señal y propuesta)**. La Fase E (PRs pequeños a la UI Vue) es complementaria y opcional.

---

## 1. Evidencia: qué acepta y qué rechaza el mantenedor

No es una cuestión de calidad del trabajo. Es una cuestión de **coste de mantenimiento a largo
plazo** y de **encaje en el propósito del producto**.

| Señal | Qué pasó | Lectura |
|---|---|---|
| [#728](https://github.com/axllent/mailpit/pull/728) | Tema “Deep dark”, AI-assisted, fusionado el 2026-08-11 | Un cambio visual acotado, con revisión, sí entra |
| [#782](https://github.com/axllent/mailpit/pull/782) | Fix de refresco WebSocket, fusionado el 2026-12-02 | Bug fix pequeño + test de regresión, sí entra |
| [#784](https://github.com/axllent/mailpit/issues/784) | Export Markdown de HTML Check, publicado en v1.35.0 el 2026-12-11 | Feature acotada, con caso de uso claro, sí entra |
| [#625](https://github.com/axllent/mailpit/pull/625) | Tabs de adjuntos y links, cerrado sin fusionar | El mantenedor cuestionó los hashes por seguridad (DoS) y por necesidad |
| [#770](https://github.com/axllent/mailpit/pull/770) | Multi-tenant por segmentos, cerrado sin fusionar | “~2000 líneas en 56 archivos”; toca casi todo; coste de revisión y mantenimiento |
| [#684](https://github.com/axllent/mailpit/pull/684) | OIDC para la UI, cerrado sin fusionar | Opt-in, pero añade superficie de seguridad y soporte que no puede asumir |

Citas relevantes del mantenedor:

> “Mailpit's main goal is to stay simple: a single binary that a developer starts and uses without
> thinking about users, ownership or access.” — #770

> “Every feature that ships becomes a long-term maintenance obligation - I can't support something I
> don't comprehend.” — #684

> “Around 2000 lines across 56 files, much of it generated, is a lot for one person to own long term.”
> — #770

`CONTRIBUTING.md` añade dos filtros:

- Tests, lint y `npm run package` deben pasar.
- La asistencia de IA es aceptable, pero **“vibe coded pull requests will most likely not be
  accepted”**. Hay una plantilla de divulgación de IA en los PRs.

La documentación de desarrollo del sitio también lo dice:

> “Each new feature adds complexity to the codebase, requiring ongoing maintenance and support in the
> future.”

Conclusión: el filtro real es **“¿puedo mantener esto yo solo dentro de cinco años?”**, no “¿es una
buena idea?”. Una segunda UI suspende ese filtro por definición.

---

## 2. Encaje técnico

### 2.1 Comparación de los dos frontends

| Dimensión | Mailpit upstream | Mailpit Workbench |
|---|---|---|
| Framework | Vue 3 + Bootstrap 5 | React 19 + Tailwind 4 + shadcn/Radix |
| Build | npm + esbuild | pnpm + Vite 8 |
| Lenguaje | JavaScript + SFC `.vue` | TypeScript estricto |
| Tamaño | ~54 archivos, ~10.6k líneas `.vue`/`.js` | ~17.7k líneas de producción + ~5.3k de tests |
| Tests | Node test runner + Playwright | Vitest + Testing Library, 229 tests |
| Empaquetado | `go:embed server/ui` | `dist/` estático |
| Plantilla | `index` generado en Go, nonce CSP | `index.html` de Vite |
| Webroot | Soportado (`--webroot`) | No soportado: rutas y assets absolutos |
| Auth | Basic auth integrada | No implementada; depende de un proxy |
| CSP | Nonce, `img-src *` (imágenes remotas permitidas) | Promete bloquear imágenes remotas por defecto |
| Idioma | Inglés | Español |
| Licencia | MIT | Sin `LICENSE` en el repo |

El workbench es, en la práctica, **otro producto** que consume la misma API. No es un panel que se
pueda insertar en la UI existente.

### 2.2 Brechas concretas antes de cualquier propuesta

1. **Webroot.** `src/app/router.tsx` usa rutas absolutas (`/`, `/ajustes/:section`), la capa
   `src/api/*` llama a `/api/v1/...`, el WebSocket usa `/api/events` y `dist/index.html` referencia
   `/assets/...`. Bajo `/workbench/` todo eso se rompe. Hay que introducir una base configurable
   (`base`, `basename`, URL builder) y probarlo.
2. **Auth.** No hay manejo explícito de Basic Auth. Un despliegue same-origin puede heredar el
   prompt del navegador, pero no está probado ni documentado; un despliegue cross-origin es peor.
3. **CSP del preview.** `vite.config.ts` reescribe la CSP de `/view/` solo en dev/preview. En
   producción esa protección desaparece si no hay un proxy que la aplique. Mailpit upstream usa
   `img-src *`; el workbench promete lo contrario. Es una decisión de seguridad, no un detalle.
4. **Fuentes.** `index.html` carga Outfit y JetBrains Mono desde Google Fonts; el README dice que son
   self-hosted. Además, la CSP de Mailpit bloquearía esas fuentes si el workbench se sirviera desde
   su origen. Hay que empaquetarlas y eliminar la dependencia externa.
5. **Idioma.** La UI está en español. Para una audiencia internacional o para el repo upstream, hace
   falta inglés o i18n. Es una decisión de producto, no solo de traducción.
6. **Licencia.** Sin `LICENSE`, un proyecto no se puede donar ni redistribuir con claridad. Mailpit
   es MIT; el workbench debería ser MIT (o compatible) y añadir avisos de terceros.
7. **API fijada.** Los tipos están generados desde OpenAPI v1.34.1; upstream publicó v1.35.0 el
   2026-12-11. Antes de proponer, actualizar el pin y ejecutar la matriz de compatibilidad.
8. **Bundle.** El build actual produce ~982 kB de JS inicial (~298 kB gzip) y avisa por chunks
   grandes. No es bloqueante, pero conviene lazy-loading antes de presentarlo como alternativa.
9. **E2E real.** Los 229 tests son unitarios/de componente. Falta una suite E2E contra un Mailpit
   real, detrás del proxy, con auth, webroot, WebSocket y preview.
10. **Marca.** “Mailpit Workbench” suena oficial. Para un proyecto no oficial, hay que añadir
    “unofficial/community” de forma visible y no usar el logo de Mailpit como propio.

---

## 3. Opciones

| Opción | Cambios en upstream | Esfuerzo en el workbench | Mantenimiento para el mantenedor | Probabilidad de aceptación | Veredicto |
|---|---|---|---|---|---|
| **A. Segunda UI integrada** (flag o ruta) | Alto: build, embed, tests, docs, seguridad | Alto | Alto: dos frontends para siempre | Muy baja (~5%) | No |
| **B. Seam mínimo** (`--ui-dir` / `--ui-url`) | Medio: servir estáticos, auth, CSP, webroot | Medio | Medio-alto: superficie de soporte y seguridad | Baja (~10–20%) | No como primera petición |
| **C. Compañero independiente + enlace en docs** | Cero | Medio | Cero | Media-alta (~50–70% para el enlace) | **Recomendada** |
| **D. PRs pequeños a la UI Vue** | Bajo por PR | Medio por PR | Bajo | Media-alta según el cambio | Complementaria |
| **E. Solo fork** | Cero | Cero | Cero | No aplica | Fallback |

Las probabilidades son una estimación de criterio, no una garantía. La opción C es la que mejor
respeta la restricción principal del mantenedor: **no crearle trabajo recurrente**.

---

## 4. Plan recomendado

### 4.1 Fase A — i18n (inglés + español)

Objetivo: una segunda locale real, sin convertir el copy en una capa pesada.

> Plan detallado del primer slice: [`i18n-slice-1-plan.md`](./i18n-slice-1-plan.md).
> Estado 2026-12-13: slices 1–8 implementados y verificados; la migración i18n está completa.

**Decisión:** capa propia, sin `i18next` ni `react-i18next`. Con dos locales, un catálogo plano y
tipado, la dependencia añadiría más configuración que valor. Si en el futuro hay tres o más locales
o un flujo de traducción externo, se revisa.

**Modelo propuesto:**

- `src/lib/i18n/locale.ts`: `Locale = 'en' | 'es'`, `resolveLocale()` e `isLocale()`.
- `src/lib/i18n/messages/en.ts` (fuente) y `src/lib/i18n/messages/es.ts`: claves planas con puntos,
  por ejemplo `shell.sidebar.inbox` o `mailbox.empty.title`.
- `src/app/i18n.tsx` e `useI18n()` (`src/app/i18n-context.ts`): `t(key, params?)`, `plural(key, count)`,
  interpolación y pluralización con `Intl.PluralRules` (`_one` / `_other`).
- Preferencia `locale: 'system' | 'en' | 'es'` en `wb.prefs`. `system` resuelve
  `navigator.languages` (cualquier `es-*` → `es`; el resto → `en`). El `lang` de `<html>` sigue la
  locale activa y se fija antes del paint desde el bootstrap de `index.html`.
- Sin parser de texto enriquecido: las frases con `<code>`, enlaces o énfasis se componen en JSX.
- No se traducen el HTML del correo, los headers, los tags, los IDs ni el copy que devuelve Mailpit.

**Migración por superficies:**

1. Fundación, shell, sidebar, topbar, preferencias y tests.
2. Bandeja: lista, búsqueda, filtros, vacíos y errores.
3. Mensaje: header, preview, fuente, headers, adjuntos e inspector.
4. Checks.
5. Composer.
6. Tags y taxonomía.
7. Ajustes.
8. Toasts, diálogos y `aria-label` restantes.

**Archivos que se tocan:** `src/lib/prefs.ts` y sus tests, `src/app/preferences*`, `src/lib/format.ts`
(eliminar los `'es'` fijos), `src/features/mailbox/lib/checks.ts` (formatters), comparaciones
`localeCompare`, `index.html`, `src/app/AppShell.tsx`, `src/components/app-sidebar.tsx`, ajustes de
Apariencia, y cada superficie de la lista anterior.

**Verificación:**

- Test de paridad de catálogos: mismas claves y mismos placeholders en `en` y `es`.
- Test de interpolación, plurales y resolución `system` → `en`/`es`.
- Test de persistencia y de `document.documentElement.lang`.
- Fechas, números y ordenación cambian con la locale; no queda ningún `'es'` fijo en formatters.
- `pnpm test` y `pnpm check` verdes.

**Coste estimado:** 0,5 día de fundación + 3–4 días de migración y tests. Es el slice más grande
antes del packaging; se hace por incrementos, no en un solo commit.

### 4.2 Fase B — Cerrar la estabilidad del workbench

Objetivo: que “estable” signifique algo verificable, no solo “compila”.

- Cerrar o descartar explícitamente S8–S11 (composer, tags, release, chaos, hardening).
- `pnpm check` verde (lint, typecheck, build) y `pnpm test` verde.
- Añadir E2E con Mailpit real + proxy: bandeja, búsqueda, tags, mensaje, preview, adjuntos, checks,
  release, composer, eventos live y auth.
- Revisión de seguridad: sandbox del iframe, CSP, imágenes remotas, XSS en HTML de correo, CSRF,
  origen del WebSocket, dependencias.
- Revisión de accesibilidad: teclado, foco, contraste, movimiento reducido, `lang`.
- Rendimiento: lazy-loading de Checks/Composer/Ajustes, memoria con 500+ mensajes.
- `LICENSE` MIT + avisos de terceros.
- Fuentes self-hosted (Outfit, JetBrains Mono; licencias OFL).
- Actualizar OpenAPI a v1.35.x y documentar la matriz de compatibilidad.
- Branding: “unofficial”, sin logo oficial, con disclaimer visible.
- Release v1.0.0 con changelog y artefactos reproducibles.

### 4.3 Fase C — Convertirlo en producto independiente

Objetivo: que cualquiera pueda probarlo sin montar un entorno de desarrollo.

- **Proxy same-origin**: servir `dist/` y reenviar `/api`, `/view` y `/api/events` a Mailpit.
  Opciones: Caddy/nginx en Docker Compose, o un binario Go pequeño que embeba `dist/`. El proxy
  debe:
  - reescribir `Origin` o configurar `--api-cors`;
  - aplicar la CSP estricta de `/view/` (con `allowremote=1` como excepción explícita);
  - pasar Basic Auth y TLS;
  - soportar WebSocket;
  - servir la SPA con fallback a `index.html`.
- **Docker Compose** con Mailpit + workbench + proxy, healthcheck y un comando de arranque.
- **Documentación de despliegue**: variables, auth, TLS, límites, solución de problemas.
- **Demo**: URL pública o vídeo/GIF corto; capturas reales, no mockups.
- **Compatibilidad**: tabla Mailpit v1.34/v1.35, endpoints usados, WebSocket no documentado.
- **Seguridad**: modelo de amenazas y límites conocidos (es una herramienta local, no un servicio
  multiinquilino).

Nota: para el compañero independiente, el proxy sirve el workbench en la raíz; no hace falta que
Mailpit use `--webroot`. El soporte de subpath queda como opción de despliegue, no como bloqueante.

### 4.4 Fase D — Señal temprana y propuesta

1. **Señal temprana (v0.1 pública).** Con demo, Docker y README en inglés, abrir una Discussion
   corta: “¿Tendría cabida un enlace a una UI comunitaria cuando esté estable?”. No es la petición
   formal; sirve para no construir meses a ciegas.
2. **Propuesta formal (v1.0).** Abrir una **GitHub Discussion o issue**, no un PR. Título y cuerpo
   cortos; enlaces a demo, capturas, repo, licencia y tests.
3. Pedir una sola cosa: **un enlace como UI no oficial en la documentación**. No pedir que lo
   empaquete ni que lo mantenga.
4. Si el mantenedor propone integrarlo, responder con límites: opt-in, mismo origen, sin duplicar
   el frontend oficial, auth/CSP reutilizados, el workbench sigue siendo el repo fuente. Ofrecer un
   RFC antes que código.
5. Si acepta el enlace: PR a [`axllent/mailpit-website`](https://github.com/axllent/mailpit-website)
   añadiendo una sección “Community UIs” con disclaimer.
6. Si dice no: agradecer, publicar el workbench igualmente y no insistir. Revisitar solo si hay
   adopción real o si él abre la puerta.

### 4.5 Fase E — PRs pequeños a la UI Vue (opcional, en paralelo)

Si el objetivo es dejar código en el repo original, elegir 3–5 mejoras acotadas y portarlas a Vue,
cada una en su PR:

- Release: resumen de “qué cambia” (fecha, `Bcc`, `Message-ID`, `Return-Path`, `From`) antes de
  confirmar.
- Inspector de `List-Unsubscribe` con validación y enlace a documentación.
- Navegación por teclado y foco en la bandeja.
- Etiquetas de procedencia en Ajustes (local vs Mailpit solo lectura) si encaja con su UI.
- Mejoras de accesibilidad o copy detectadas al construir el workbench.

Reglas: un PR por tema, sin refactors mezclados, con test de regresión, `npm test`, `npm run lint` y
`npm run package`, y divulgación de IA. No copiar React; reimplementar la idea en Vue/Bootstrap.

---

## 5. Checklist de “estable” y “listo para proponer”

> Estado 2026-12-14: `LICENSE` MIT, aviso de terceros, marca “no oficial”, CI de `pnpm check` +
> `pnpm test`, OpenAPI v1.35.1, fuentes self-hosted, Docker/proxy, marcar como no leído, E2E del
> camino crítico y de release real, README en inglés, demo y **v1.0.0** publicados. Auth y webroot
> quedan documentados como limitaciones opcionales del compañero. Siguiente: Discussion de señal
> temprana y propuesta formal.

| Área | Criterio | Cómo se verifica |
|---|---|---|
| Alcance | S8–S11 cerrados o descartados; sin features a medias | README + issues |
| Build | Lint, typecheck y build verdes | `pnpm check` |
| Tests | Unitarios verdes y E2E real | `pnpm test` + Playwright |
| API | Pin actualizado y matriz probada | `pnpm gen:api`, E2E v1.34/v1.35 |
| Auth | Basic Auth y sesión probadas | E2E con `--ui-auth-file` |
| Webroot | Opcional para el compañero; probado si se publica bajo subpath | E2E con `--webroot` |
| Preview | CSP estricta aplicada en producción | Test de cabeceras + caso remoto |
| Seguridad | Sin P0/P1; modelo de amenazas documentado | Revisión + checklist |
| A11y | Teclado, foco, contraste, reduced motion, `lang` | Revisión manual + axe |
| Rendimiento | Bundle inicial razonable; lazy chunks | Build + medición |
| Licencia | `LICENSE` MIT + avisos | Archivos presentes |
| Fuentes | Self-hosted, sin Google Fonts | `index.html` + build |
| i18n | `en` + `es`, locale `system`, catálogos sin claves huérfanas | Tests de paridad + cambio manual |
| Marca | “Unofficial” visible; sin logo oficial | Revisión |
| Despliegue | Docker/Compose + proxy + docs | `docker compose up` |
| Release | v1.0.0, changelog, artefactos | Tag + notas |

---

## 6. Borradores

Versiones listas para pegar, con datos reales y sin publicar, en [`docs/outreach/`](../../docs/outreach/README.md).
Los textos originales de este apartado se conservan como referencia histórica.

> Enviar estos textos solo cuando la checklist de §5 esté completa. Si se copian antes, hay que
> quitar las promesas que todavía no sean ciertas (E2E, licencia, demo, release).

### 6.1 Discussion/issue para Mailpit

Título propuesto: **“Proposal: link to an unofficial alternative UI (Mailpit Workbench)”**

```markdown
Hi axllent,

I built Mailpit Workbench, a separate web UI for Mailpit that uses the public API and the
`/view` preview. It is not a fork and requires no changes to Mailpit.

What it is:
- A project-oriented inbox on top of `wb.project.*` tags, with a dense desktop layout.
- Message tabs for preview, headers, attachments, HTML/link/spam checks and source.
- A release dialog that shows what will change before sending.
- Settings with local preferences and read-only Mailpit configuration.

How it runs:
- Static assets served by a small same-origin proxy in front of Mailpit.
- `/api`, `/view` and `/api/events` are proxied; Mailpit stays untouched.
- MIT licensed, with unit tests and an E2E suite.

I am not asking you to bundle or maintain it. I know a second UI would add a toolchain and a
maintenance burden you do not need. My question is narrower: would you be open to listing it as an
unofficial/community UI in the Mailpit documentation, with a clear disclaimer that it is not
maintained or supported by Mailpit?

Demo: <url>
Repo: <url>
Screenshots: <url>

If this does not fit the project, no problem at all — I will keep it as a separate community project.
```

Notas:

- No prometer “reemplazo”, “mejor UI” ni “drop-in”.
- No pedir que lo pruebe a fondo; ofrecer un vídeo de 2 minutos.
- No abrir un PR de código en el mismo mensaje.

### 6.2 PR a `mailpit-website` (si acepta el enlace)

Añadir una página o sección “Community UIs”, con este tono:

```markdown
## Community UIs

These are third-party projects. They are not maintained or supported by Mailpit, and they may not
support every Mailpit feature. Use them at your own risk.

- **Mailpit Workbench** — an unofficial project-oriented UI for Mailpit. Separate frontend, same
  public API. MIT licensed. <url>
```

Ubicación sugerida: `content/docs/usage/community-ui.md` o una sección en `content/docs/usage/_index.md`.
Mantener el texto en inglés y el disclaimer visible.

### 6.3 Respuesta si propone integrarlo en el repo

```markdown
Thanks for considering it. I deliberately kept it outside Mailpit because integrating it would mean
a second frontend toolchain and a permanent maintenance cost for you. I do not want to ask you to
own that.

If you ever want a minimal integration seam, I can write an RFC first — for example, serving an
external UI directory behind the existing auth/CSP/webroot rules — but I would not send a large PR
without your explicit agreement. In the meantime, the companion can stay external and keep Mailpit's
single-binary model intact.
```

---

## 7. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Rechazo o cierre del PR | Alto | No enviar la UI completa; pedir feedback antes; aceptar el no |
| Percepción de “AI slop” | Alto | Divulgación honesta, tests, demo, revisión manual, entender el código |
| Marca confundida con oficial | Medio | “Unofficial”, sin logo, disclaimer en README y docs |
| Superficie de seguridad | Alto | Modelo de amenazas, CSP, sandbox, auth, revisión de dependencias |
| Deriva de la API | Medio | Pin, CI contra versiones, capability detection, tests |
| Mantenimiento futuro | Medio | Semver, changelog, CI, issues, bus factor documentado |
| UI solo en español | Medio | i18n o inglés antes de la difusión internacional |
| Webroot/auth rotos en producción | Alto | E2E con `--webroot` y `--ui-auth-file` |
| Licencia ambigua | Alto | MIT + avisos de terceros antes de publicar |
| Bundles grandes | Bajo/Medio | Lazy chunks, medición, presupuesto de rendimiento |

---

## 8. Decisiones

Resueltas el 2026-12-11:

1. **Panel = UI completa.**
2. **Objetivo principal = enlace en docs**; el proyecto conserva valor aunque no lo haya.
3. **i18n sí**: inglés + español, `system` por defecto, sin dependencia nueva.

Pendientes de confirmar al arrancar la implementación:

4. ¿Se publica el workbench con licencia **MIT**? Es la opción coherente con Mailpit y con una
   contribución abierta.
5. ¿El primer release público es **v0.1 en inglés** y el español se mantiene como traducción, o se
   espera a tener las dos locales completas?
6. ¿Se hace un **proxy Caddy** (solo configuración) o un **binario Go** que embeba `dist/`? La
   recomendación es Caddy para v0.1 y evaluar el binario si hay adopción.
7. ¿Se abre la **señal temprana** en GitHub Discussions al publicar v0.1, o se espera a v1.0?

---

## 9. Valor aunque no haya enlace

El enlace es el objetivo, no la única salida. En orden de valor:

1. **Producto usable**: Docker Compose + demo + README en inglés. Cualquiera puede probarlo y usarlo
   mañana; el trabajo no depende de una decisión ajena.
2. **Proxy y modelo de despliegue reutilizables**: la pieza que falta en muchas alternativas de UI
   (same-origin, CSP, auth, WebSocket) queda documentada y se puede reutilizar.
3. **Capa i18n y sistema de diseño**: activos reutilizables en otros proyectos, y una historia
   técnica concreta que contar.
4. **PRs pequeños aceptados**: aunque la UI completa no entre, tres o cuatro mejoras en la Vue UI
   quedan en el repo y demuestran colaboración real.
5. **Artículo técnico**: “Qué aprendí construyendo una UI alternativa para Mailpit” con decisiones,
   números y capturas. Sirve como portfolio, como documentación del proyecto y como evidencia para
   el mantenedor.
6. **Enlace en docs**: si llega, es la guinda; no el único retorno.

---

## 10. Fuentes

- Repo upstream: <https://github.com/axllent/mailpit> (develop, v1.35.0, 2026-12-11).
- `CONTRIBUTING.md`: <https://github.com/axllent/mailpit/blob/develop/CONTRIBUTING.md>.
- UI upstream: `server/ui-src`, `server/embed.go`, `server/server.go` (plantilla `index`, `go:embed`).
- Configuración HTTP/CORS/CSP: `server/cors.go`, `config/config.go`, docs `configuration/http.md` y
  `configuration/ui-security-policies.md`.
- PRs: [#728](https://github.com/axllent/mailpit/pull/728), [#782](https://github.com/axllent/mailpit/pull/782),
  [#625](https://github.com/axllent/mailpit/pull/625), [#770](https://github.com/axllent/mailpit/pull/770),
  [#684](https://github.com/axllent/mailpit/pull/684).
- Issue/feature: [#784](https://github.com/axllent/mailpit/issues/784).
- Docs de desarrollo: <https://github.com/axllent/mailpit-website/blob/develop/content/docs/development/_index.md>.
- Workbench: `README.md`, `src/app/router.tsx`, `src/api/urls.ts`, `src/api/http.ts`,
  `src/lib/mailpitEvents.ts`, `vite.config.ts`, `index.html`.
- i18n existente a reemplazar: `src/lib/format.ts` (`'es'` fijo), `src/features/mailbox/lib/checks.ts`
  (formatters), comparaciones `localeCompare('es')` en bandeja, tags y ajustes.
- Verificación local: `pnpm test` (229 tests), `pnpm check` (lint + typecheck + build).
