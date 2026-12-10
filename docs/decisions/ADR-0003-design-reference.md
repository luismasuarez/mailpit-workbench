# ADR-0003 — Referencia de diseño

- **Status:** accepted
- **Date:** 2026-12-09
- **Supersedes:** —
- **Superseded by:** —

## Contexto

El usuario pidió usar “el Design de mi-consola con su shell UI, pero con colores propios para
Mailpit Workbench”. En los repositorios locales hay tres referencias distintas:

1. `mi-consola/DESIGN.md` raíz: “Editorial Glass”, una landing clara con serif, papel frío y hero de
   100 svh.
2. `mi-consola/apps/console/DESIGN.md`: el shell real del console, con tres islas flotantes, topbar de
   56 px, sidebar floating y PageField.
3. `mi-proyecto/DESIGN.md`: una consola dark-first más completa, con tokens semánticos, tablas
   sólidas, estados y accesibilidad.

Usar la referencia equivocada produciría una landing de marketing o un clon visual de mi-consola, en
lugar de una herramienta de correo densa.

## Decisión

**Decisión:** usar la **geometría del shell de `mi-consola/apps/console`** y los **tokens
semánticos de `mi-proyecto`**, con una paleta propia de Mailpit Workbench. **No** usar
`mi-consola/DESIGN.md` raíz como dirección visual de la app. Aceptada en S1 con el shell
implementado.

Prioridad:

1. `DESIGN.md` de Mailpit Workbench (normativo).
2. `mi-consola/apps/console/DESIGN.md` para estructura e interacción.
3. `mi-proyecto/DESIGN.md` para roles semánticos, tablas y accesibilidad.
4. `mi-consola/DESIGN.md` raíz solo como disciplina de “valores exactos, no teoría”.

## Qué se toma

- Contenedor `h-svh`; solo el `main` scrollea.
- Tres islas flotantes: topbar 56 px, sidebar floating de 240/56 px, main glass.
- PageField con rejilla de 64 px y dos blobs.
- Glass solo en el chrome; nunca en tablas, formularios o previews.
- Outfit + JetBrains Mono; densidad de herramienta.
- Componentes de estado, tablas y accesibilidad de `mi-proyecto`.

## Qué no se toma

- `PortalLogo`, mascota, “Mi Proyecto”, `TeamSwitcher`, `BranchedMenu` ornamental.
- El cyan `rgb(19 200 236)` como acento.
- Hero, serif editorial, secciones de 90–130 px, gradientes de marketing.
- El layout de dashboard de cards; el workbench es lista/detalle/timeline.

## Paleta propia

- Acento borrador: violeta/indigo `oklch(0.63 0.17 288)`.
- Se valida con contraste real en S1; no se fijan hex definitivos en este ADR.
- El canvas del correo es blanco y queda fuera del tema del shell.
- Los estados usan roles semánticos (`success`, `warning`, `destructive`, `info`) y nunca solo
  color.

## Alternativas consideradas

| Alternativa | Por qué se rechaza |
|---|---|
| Copiar mi-consola console con cyan | Sería un clon visual; el usuario pidió colores propios |
| Usar `mi-consola/DESIGN.md` raíz | Es una landing editorial, no una herramienta densa |
| Usar solo `mi-proyecto` | Su shell posterior no usa las islas flotantes que el usuario nombró |
| Inventar un design system desde cero | Pierde la familiaridad y la accesibilidad ya resueltas |

## Consecuencias

- El workbench se parece a mi-consola en estructura, no en marca.
- Hay que validar tokens, densidad y contraste en S1.
- El shell debe soportar 320 px, teclado y `prefers-reduced-motion`.
- Cualquier activo de marca de mi-consola queda fuera.

## Validación

- Página de muestra con tokens dark/light.
- Contraste de `--wb-accent` y `--wb-accent-text`.
- Revisión de que no se lea como clon de mi-consola.
- Prueba de iframe de correo a 320 px y 200 % zoom.

## Referencias

- `~/dev/hobbies/mi-consola/apps/console/DESIGN.md`
- `~/dev/hobbies/mi-consola/apps/console/src/index.css`
- `~/dev/mi-proyecto/DESIGN.md`
- `DESIGN.md` de este repo.
