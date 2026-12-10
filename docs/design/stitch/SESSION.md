# Sesión de Stitch — Mailpit Workbench

## Brief

- **Nombre:** Mailpit Workbench
- **Tesis:** un plano de control local que convierte un Mailpit compartido en un banco de pruebas de correo por proyecto.
- **Usuario principal:** desarrollador que envía correo transaccional y trabaja en local.
- **Tres trabajos:** ver solo el correo del proyecto; probar plantillas con datos reales; demostrar que un flujo de correo sigue funcionando.

## Alcance

- Superficies de esta sesión: Inbox, mensaje abierto, command palette, estados vacío/error, proyectos, templates, fixtures, escenarios, runs, chaos y release.
- Fuera de alcance: implementar la UI en React/Tailwind; eso va en otro slice.
- Primer lote: ancla L1-1 más L1-2, L1-3, L1-4 y L1-5.

## Sistema de diseño

- Archivo: `docs/design/stitch/DESIGN.md`
- Lint: `npx -y @google/design.md lint docs/design/stitch/DESIGN.md` → **0 errores**.
- Warnings aceptados: 22 `orphaned-tokens` preexistentes.
- Fuente: derivado de `DESIGN.md` del repo; no sustituye el contrato normativo.

## Modo y proyecto

- Modo actual: manual.
- MCP de Stitch: configurado en `.opencode/opencode.jsonc`; servidor remoto `https://stitch.googleapis.com/mcp` con API key desde `STITCH_API_KEY`.
- Estado MCP: el JSON ya no contiene la clave; falta exportar `STITCH_API_KEY` en el host y reiniciar OpenCode. Mientras tanto, `list_projects` responde `Unauthorized`.
- Frame: 1440×1024 desktop. Móvil: proyecto App aparte, 390×844.
- Tema: dark. Idioma de UI: español neutro.

## Ancla

- Candidata: L1-1 · Inbox poblado.
- Por qué: define el shell de dos islas de altura completa (sidebar y main) con el header dentro del main, densidad, glass, luz y estados.
- Estado: generada y revisada; **no aprobada todavía**.
- Pendientes: responsive 1200–1439, inspector overlay hasta 1440 y estado del inspector al redimensionar.

## Decisiones de drift

| Token o regla | Esperado | Exportado | Decisión | Motivo |
| --- | --- | --- | --- | --- |
| `error` | `#dc2626` | `#dc2626` | corregido | El export ya usa el token correcto |
| Fila de mensaje | 40 px | 68 px | enmendar `DESIGN.md` | La lista necesita dos líneas; 40 px queda para tablas |
| Inspector inline | desde 1200 px | desde 1440 px | enmendar `DESIGN.md` | Con sidebar de 240 px, 1200 deja el preview en 262 px |
| Grid interno de metadatos | — | `96px` | aceptar | Es un grid de etiqueta, no una columna de layout |

## Artefactos

- Prompts: `prompts/`
- Exportaciones: `generated/`
- Manifiesto: `generated/MANIFEST.md`
- Handoff: pendiente.

## Preguntas abiertas

1. ¿El ancla se queda con 68 px de fila o se fuerza 40 px quitando snippet/tag?
2. ¿El inspector inline empieza a 1440 o se colapsa el sidebar a 56 px entre 1200 y 1439?
3. ¿OAuth de Stitch funciona con la cuenta actual o hace falta API key?

## Siguiente acción

Reautenticar el MCP, aplicar las correcciones responsive de L1-1/L1-2 y aprobar el ancla antes de generar L1-3.
