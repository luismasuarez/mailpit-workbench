# ADR-0004 — Formato del workspace

- **Status:** accepted
- **Date:** 2026-12-09
- **Supersedes:** —
- **Superseded by:** —

## Contexto

Las definiciones de proyectos, plantillas, fixtures y escenarios deben sobrevivir a cambios de
stack, revisarse en PR y poder ejecutarse en otra máquina. Guardarlas solo en una base haría que
el trabajo no fuese diffable y que el workbench dependiera de su propio esquema para leer lo que
el usuario ya escribió.

Al mismo tiempo, los runs, assertions, checks y evidencia necesitan consultas, índices y
transacciones, que no encajan bien en archivos sueltos.

## Decisión

**Decisión:** workspace **file-first** para definiciones y base de datos para estado de
ejecución. Aceptada en S1 (D-005).

```text
workspace/
  projects/
    <slug>/
      project.yaml
      templates/<slug>/{template.yaml,body.html,body.txt,data.sample.json}
      fixtures/<slug>/{fixture.yaml,message.eml}
      scenarios/<slug>/scenario.yaml
      assets/
  .workbench/
    workbench.db
    artifacts/<run_id>/
```

- `project.yaml`, `template.yaml`, `fixture.yaml` y `scenario.yaml` son la fuente de verdad.
- La base indexa el workspace y guarda runs/assertions/checks/auditoría.
- Si se pierde la base, las definiciones se reconstruyen desde archivos.
- El workspace se monta como volumen; no se mete en la imagen.
- El repo de la app puede versionar su workspace; el workbench no impone una ubicación.

## Esquemas

Todos los YAML llevan `schema_version: 1` y se validan antes de ejecutar. Los esquemas completos
viven en `packages/contracts` cuando exista stack; este ADR fija su forma.

### `project.yaml`

```yaml
schema_version: 1
slug: mi-proyecto
name: Mi Proyecto
description: Correo transaccional de la agencia
color: project-3
default_from: no-reply@mi-proyecto.local
tags:
  project: wb.project.mi-proyecto
  environment: wb.env.dev
```

### `template.yaml`

```yaml
schema_version: 1
slug: welcome
name: Bienvenida
subject: "Bienvenido a {{product}}"
format: html
variables:
  product:
    type: string
    required: true
files:
  html: body.html
  text: body.txt
sample: data.sample.json
```

### `fixture.yaml`

```yaml
schema_version: 1
slug: invoice-paid
name: Factura pagada
kind: eml
file: message.eml
tags: [fixture]
```

### `scenario.yaml`

```yaml
schema_version: 1
slug: checkout
name: Checkout completo
project: mi-proyecto
steps:
  - id: pay
    action: send
    fixture: invoice-paid
  - id: voucher
    action: wait
    tag: wb.project.mi-proyecto
    timeout_seconds: 15
  - id: check
    action: assert
    target: voucher
    assertions:
      - subject_contains: "Voucher"
      - link_status: 200
```

## Reglas

- `slug` es inmutable; renombrar el proyecto no cambia el tag.
- Las rutas se resuelven dentro del workspace; se rechazan `..` y symlinks externos.
- Los assets tienen límite de tamaño y tipo.
- Los YAML se leen con parser seguro; no se ejecuta código.
- Una versión de plantilla publicada es inmutable; editar crea una versión nueva.
- La base puede reconstruir el índice desde el workspace.
- Los runs no se guardan en el workspace; van a la base y a artefactos opcionales.

## Alternativas consideradas

| Alternativa | Por qué se rechaza |
|---|---|
| Todo en base de datos | Pierde diff/PR, portabilidad y revisión; migrar definiciones es caro |
| Todo en archivos, incluidos runs | Consultas, índices y transacciones manuales; difícil de escalar |
| Un solo JSON por proyecto | Peor revisión de cambios y mezcla definiciones con estado |
| Guardar el workspace dentro de la imagen | Impide editarlo sin rebuild y mezcla dato con código |

## Consecuencias

- El workbench necesita un validador de workspace y una migración de `schema_version`.
- La UI debe mostrar errores de validación con ruta y campo.
- El backup incluye workspace + base + artefactos opcionales.
- El repo de la app puede versionar sus pruebas de correo.
- Cambiar a DB-only en el futuro requeriría una migración explícita y una ADR nueva.

## Validación

- Validar un workspace de ejemplo y rechazar uno inválido.
- Reconstruir el índice desde archivos con la base vacía.
- Probar path traversal, symlinks y YAML malformado.
- Versionar un cambio de plantilla y comprobar que la versión anterior no cambia.

## Referencias

- `docs/domain-model.md` §5.
- `docs/architecture.md` §6.
- `ROADMAP.md` S1 y S3.
