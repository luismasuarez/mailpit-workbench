# Cómo continuar el diseño en Stitch

Esta guía deja el estado de la sesión y el procedimiento para terminar los prompts que faltan.
El estado vivo está en `SESSION.md`, `generated/MANIFEST.md` y `PROMPTS.md`.

## 1. Estado actual

| Pantalla | Código | Estado | Pendiente |
|---|---|---|---|
| Inbox poblado (ancla) | L1-1 | Refinada, no aprobada | Responsive 1200–1439 y estado del inspector |
| Mensaje abierto | L1-2 | Refinada | Rail <1200 y header móvil |
| Command palette | L1-3 | Pendiente | Generar |
| Inbox vacío | L1-4 | Pendiente | Generar |
| Mailpit sin conexión | L1-5 | Pendiente | Generar |
| Proyectos → Release | L2-1…L5-5 | Pendientes | Generar por lotes |
| Móvil | L6-1…L6-3 | Pendientes | Proyecto App aparte |

La lista exacta de las 28 pantallas y sus archivos está en `generated/MANIFEST.md`.

## 2. Regla de oro

**No generes la siguiente pantalla hasta que el ancla L1-1 esté aprobada.**

El ancla define el shell, la densidad, el glass, la luz y los estados. Si el ancla está mal, las
demás pantallas repiten el error.

## 3. Loop por pantalla

1. Abre el prompt exacto:

```text
docs/design/stitch/prompts/L1-3-command-palette.txt
```

1. Pega **el archivo completo** en Stitch. No pegues `PROMPTS.md` ni el prompt de otra pantalla.
1. Genera en el proyecto Web de Stitch.
1. Guarda el HTML y la captura:

```text
docs/design/stitch/generated/L1-3-command-palette/
  code.html
  screenshot.png
  prompt.txt
  notes.md
```

1. Audita el export:

```bash
node ~/.config/opencode/skills/stitch-design/scripts/stitch-session.mjs audit \
  docs/design/stitch/generated/L1-3-command-palette/code.html \
  docs/design/stitch/DESIGN.md --check
```

1. Revisa el checklist visual:
   - dos islas glass de altura completa (sidebar y main) y ninguna en datos;
   - header de 56 px dentro del main, sin isla propia;
   - contraste y texto legible;
   - filas y densidad;
   - estados con icono + texto + color;
   - copy en español neutro.
1. Actualiza `generated/MANIFEST.md` y `notes.md`.
1. Si hay drift, elige una salida:
   - corregir con un prompt de un solo cambio;
   - enmendar `DESIGN.md`;
   - aceptar y registrar el motivo.

## 4. Correcciones pendientes del ancla y del detalle

Antes de L1-3, cierra estas tres correcciones:

1. **Inbox 900–1439 px:** inspector inline solo desde 1440; entre 1024 y 1439 lista + preview con
   inspector overlay; entre 900 y 1023 dos vistas. Elimina la variante compacta de 1200.
2. **Mensaje abierto:** 65/35 solo desde 1200; por debajo, una columna. En <640, acciones del header
   en un menú de overflow y breadcrumb sin el asunto completo.
3. **Estado del inspector/drawer:** al redimensionar no deben quedar clases `fixed` ni columnas
   residuales. Si el inspector se cierra a 1440 y bajas a 1024, debe quedar oculto.

Cuando estén, marca L1-1 como `aprobada` en el manifiesto y continúa.

## 5. MCP de Stitch

El MCP quedó configurado **solo en este proyecto**, no en la configuración global. El archivo no
contiene la clave: la resuelve desde la variable de entorno al arrancar OpenCode.

Archivo: `.opencode/opencode.jsonc`.

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "stitch": {
        "type": "remote",
        "url": "https://stitch.googleapis.com/mcp",
        "oauth": false,
        "headers": {
          "X-Goog-Api-Key": "{env:STITCH_API_KEY}"
        }
      }
    }
  }
}
```

Si más adelante pegas el mismo bloque en la configuración global, evita dejar dos definiciones
con el mismo nombre: la configuración del proyecto tiene prioridad. Puedes borrar este archivo
local o mantenerlo como override consciente.

### Configurar la clave en el host

**No uses `set -Ux` en fish**: `~/.config/fish` está symlinkeado al repo de dotfiles y
`fish_variables` está trackeado. La clave terminaría en git. Usa un archivo fuera del repo.

Opción recomendada para el host (Linux + systemd):

```bash
umask 077
mkdir -p ~/.config/environment.d
printf 'STITCH_API_KEY=%s
' 'TU_CLAVE_DE_STITCH' > ~/.config/environment.d/90-stitch.conf
chmod 600 ~/.config/environment.d/90-stitch.conf
systemctl --user set-environment STITCH_API_KEY='TU_CLAVE_DE_STITCH'
```

`environment.d` aplica al siguiente login del usuario; `set-environment` aplica ya al gestor de
usuario. Después reinicia OpenCode o su servicio para que herede la variable.

Opción para lanzar OpenCode desde fish, sin tocar `fish_variables`:

```fish
# ~/.config/opencode/stitch.key debe existir fuera del repo y tener chmod 600
set -gx STITCH_API_KEY (cat ~/.config/opencode/stitch.key)
opencode
```

No pongas `set -Ux` en `config.fish` ni en `fish_variables`. Si quieres que fish lo cargue solo,
usa una función que lea el archivo externo; nunca escribas el valor en un archivo trackeado.

### Verificar

```bash
opencode mcp list
```

Debe mostrar `stitch connected`. Si usas el MCP desde otra sesión, cierra y vuelve a abrir
OpenCode para que el servicio herede `STITCH_API_KEY`. Si `list_projects` responde `Unauthorized`,
la variable no llegó al proceso o la clave es inválida.

### Rotar la clave

La clave estuvo escrita en el JSON local, así que lo más seguro es rotarla: Stitch Settings →
API Keys → revoca la anterior y crea una nueva. Guarda la nueva solo en el archivo de entorno y
nunca en el repo. El `.opencode/opencode.jsonc` ya quedó sin secretos.

Si prefieres OAuth en lugar de API key, quita `oauth: false` y `headers`, y completa el login con
`/mcps`. La configuración actual usa API key por entorno.

### Herramientas MCP disponibles

Cuando el MCP está autenticado, el agente puede usar:

- `stitch_list_projects` y `stitch_list_screens` para ubicar el proyecto.
- `stitch_generate_screen_from_text` con `{ projectId, prompt, deviceType: "DESKTOP" }`.
- `stitch_get_screen` para consultar el estado y los archivos de una pantalla.
- `stitch_download_file` para bajar HTML o captura.
- `stitch_edit_screens` para un refinamiento puntual.
- `stitch_upload_design_md` + `stitch_create_design_system_from_design_md` para sincronizar el sistema.
- `stitch_apply_design_system` para reaplicarlo a las pantallas.

Puedes pedirle al agente:

```text
Usa el MCP de Stitch para generar L1-3 con el prompt
docs/design/stitch/prompts/L1-3-command-palette.txt.
Guarda el HTML y la captura en generated/L1-3-command-palette/.
```

Si el MCP falla, el modo manual sigue siendo la vía principal: copia el `.txt`, genera en la web
y guarda los artefactos.

## 6. Orden de los lotes

1. Cerrar L1-1 y L1-2.
2. L1-3 command palette, L1-4 inbox vacío, L1-5 Mailpit sin conexión.
3. L2 proyectos y ajustes.
4. L3 Template Lab.
5. L4 fixtures, escenario y runs.
6. L5 reporte, comparación, chaos y release.
7. L6 móvil en un proyecto App aparte.

Genera 1–3 pantallas por lote. Después de cada lote, reaplica el design system y audita.

## 7. Cómo retomar

```text
@stitch-design Retomemos. Lee docs/design/stitch/SESSION.md,
generated/MANIFEST.md y dime el siguiente paso.
```

O simplemente:

```text
Sigue con el siguiente prompt pendiente del manifiesto.
```

## 8. Qué no hacer

- No pegues `PROMPTS.md` completo.
- No edites los `.txt` a mano; edita `PROMPTS.md` y ejecuta `render`.
- No generes todas las pantallas antes de aprobar el ancla.
- No pongas glass en tablas, formularios, código o previews.
- No uses `#7561d4` como texto sobre oscuro ni `#dc2626` como texto sobre oscuro.
- No trates el HTML de Stitch como código de producción.
- No commitees API keys ni tokens.
