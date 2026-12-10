# Stitch generated — Mailpit Workbench

Artefactos visuales generados por Stitch. **No es código de producto**: no se importa desde
apps/ ni packages/ y no forma parte del bundle. Es evidencia de diseño para revisar, comparar e
implementar después.

El procedimiento diario para continuar los prompts está en
[`../COMO-CONTINUAR.md`](../COMO-CONTINUAR.md).

## Convención

Cada pantalla vive en su propia carpeta:

```text
docs/design/stitch/generated/<codigo>-<slug>/
  index.html        HTML exportado por Stitch
  screenshot.png    captura de la pantalla
  prompt.txt        prompt exacto usado (opcional, pero recomendado)
  notes.md          decisiones, cambios y pendientes (opcional)
```

El código y el slug salen de PROMPTS.md: L1-1, L1-2, L2-1, etc. El manifiesto de esta carpeta
tiene la ruta objetivo de cada pantalla.

## Cómo guardar una exportación

1. En Stitch, exporta la pantalla como HTML o ZIP.
2. Crea la carpeta con el código correspondiente.
3. Si Stitch entrega un ZIP, extráelo dentro de la carpeta.
4. Asegúrate de que el archivo principal se llame index.html.
5. Guarda una captura como screenshot.png.
6. Copia el prompt usado en prompt.txt.
7. Actualiza MANIFEST.md: estado, fecha y notas.

Ejemplo:

```bash
mkdir -p docs/design/stitch/generated/L1-1-inbox
# copia el HTML exportado a esa carpeta como index.html
```

## Reglas

- Conserva el HTML original de Stitch. Si necesitas corregirlo a mano, guarda una copia y deja el
  original intacto.
- Si hay varias iteraciones, usa v1/, v2/ o sufijos claros; no sobrescribas sin dejar rastro.
- No guardes secretos, tokens, correos reales ni datos personales.
- El HTML es una referencia visual. La implementación real se escribe en React/Tailwind y debe
  respetar DESIGN.md, no copiar el HTML generado.
- Si una pantalla no se va a usar, márcala como descartada en el manifiesto; no borres la evidencia
  sin anotar por qué.

## Estados del manifiesto

| Estado | Significado |
|---|---|
| pendiente | Aún no generada |
| generada | Stitch produjo una primera versión |
| refinada | Ya se aplicaron correcciones de glass, contraste o densidad |
| aprobada | Sirve como referencia para implementar |
| descartada | No se usará; queda la nota de por qué |
