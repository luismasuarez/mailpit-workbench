# Demo

![Workbench demo](workbench-demo-poster.jpg)

Vídeo corto del workbench funcionando contra un Mailpit real. Se usa como
material de presentación y para la propuesta upstream.

## Qué muestra

- Bandeja global con mensajes reales y proyectos en la barra lateral.
- Filtro por proyecto (`Demo Workbench`) y actualización de la lista.
- Apertura de un mensaje con cuerpo HTML, etiquetas y adjuntos.
- Pestaña **Headers** con las cabeceras MIME del mensaje.
- Pestaña **Attachments** con los archivos del mensaje.
- Composer de **New message**: se abre, se revisa el formulario y se cierra
  sin enviar nada.
- Pestaña **Checks** con el informe local de compatibilidad HTML.

El vídeo no lleva audio ni rótulos superpuestos: solo la interfaz y el cursor
del sistema. Para mantenerlo corto se omiten el buscador por asunto, la
inspección de etiquetas, los ajustes, la vista móvil y el envío real de correo.

## Archivos

| Archivo | Uso |
| --- | --- |
| `workbench-demo.mp4` | H.264, 1280×800, sin audio, `yuv420p`, `faststart`, CRF 28. |
| `workbench-demo-poster.jpg` | Fotograma representativo para el README. |

## Requisitos

- Node.js 20.19 o superior y las dependencias ya instaladas (`pnpm install`).
- Mailpit escuchando en `http://127.0.0.1:8025`:

  ```bash
  docker compose up -d mailpit
  ```

- La app Vite en `http://127.0.0.1:5173`:

  ```bash
  pnpm dev --host 127.0.0.1 --port 5173
  ```

- Google Chrome instalado en el sistema (`channel: 'chrome'`). Si el binario
  está en otra ruta, indícalo con `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.
- `ffmpeg` y `ffprobe` en el `PATH`.

No hace falta descargar navegadores de Playwright: el script usa Chrome del
sistema, igual que la suite E2E.

## Regenerar

```bash
pnpm demo:record
```

El script:

1. Comprueba que Mailpit y la app responden; si no, sale con un mensaje claro.
2. Borra restos anteriores del proyecto `wb.project.demo-workbench`.
3. Siembra cinco mensajes vía API con etiquetas `wb.project.demo-*` y etiquetas
   normales (`demo-design`, `demo-billing`, …). Uno incluye HTML y otro adjuntos.
4. Precalienta los chunks perezosos (composer y Checks) para que no aparezcan
   esqueletos de carga en la grabación.
5. Graba a 1280×800 con `locale: 'en-US'`, espera `document.fonts.ready` y
   recorre el flujo con pausas y movimiento de ratón.
6. Codifica el MP4 y convierte a JPEG la captura del mensaje HTML usada como poster.
7. Elimina los mensajes sembrados por etiqueta, incluso si algo falla.
8. Comprueba duración (15–40 s), resolución, códec, `yuv420p`, y que el MP4
   queda por debajo de 6 MB y el poster por debajo de 500 KB.

Variables opcionales:

| Variable | Valor por defecto | Uso |
| --- | --- | --- |
| `DEMO_APP_URL` | `http://127.0.0.1:5173` | URL de la app. |
| `DEMO_MAILPIT_URL` | `http://127.0.0.1:8025` | URL de Mailpit. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE` | — | Ruta explícita al navegador. |
| `DEMO_KEEP_RAW` | — | Con `1`, conserva el WebM original en `/tmp`. |

La grabación depende de Mailpit y de la app reales, así que los tiempos pueden
variar unas décimas entre ejecuciones. El poster se captura durante la misma
sesión, en el momento en que el mensaje HTML está visible. Si un tramo del vídeo
sale mal, ajusta las pausas del guion en `scripts/record-demo.mjs` y vuelve a
ejecutar.
