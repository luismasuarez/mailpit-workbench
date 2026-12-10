import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const screensDir = join(root, 'screens');
const outDir = join(root, 'prompts');

const names = [
  ['00-master.txt', 'M-00-master-mapeo.txt'],
  ['01-inbox.txt', 'M-01-inbox.txt'],
  ['02-busqueda.txt', 'M-02-busqueda-filtros.txt'],
  ['03-mensaje.txt', 'M-03-mensaje-abierto.txt'],
  ['04-fuente-headers.txt', 'M-04-fuente-headers.txt'],
  ['05-checks.txt', 'M-05-checks.txt'],
  ['06-acciones.txt', 'M-06-acciones-confirmaciones.txt'],
  ['07-ajustes.txt', 'M-07-ajustes-estado.txt'],
  ['08-vacio.txt', 'M-08-inbox-vacia.txt'],
  ['09-offline.txt', 'M-09-offline-readonly-podado.txt'],
  ['10-movil-inbox.txt', 'M-10-inbox-movil.txt'],
  ['11-movil-mensaje.txt', 'M-11-mensaje-movil.txt'],
  ['12-chaos.txt', 'M-12-chaos.txt'],
  ['13-reasignar-proyecto.txt', 'M-13-reasignar-proyecto.txt'],
];

const preamble = await readFile(join(root, 'preamble.txt'), 'utf8');
const negative = await readFile(join(root, 'negative.txt'), 'utf8');

await mkdir(outDir, { recursive: true });

for (const [source, target] of names) {
  const screen = await readFile(join(screensDir, source), 'utf8');
  const body = `${preamble.trimEnd()}\n\n${screen.trimEnd()}\n\n${negative.trimEnd()}\n`;
  await writeFile(join(outDir, target), body, 'utf8');
  console.log(`wrote prompts/${target}`);
}
