# Contribuir

Gracias por contribuir a Mailpit Workbench. Esta guía cubre el entorno local, los chequeos, los
commits, las releases y el escaneo de secretos/identificadores privados con gitleaks.

## Entorno local

Requisitos: Node.js 20.19+ (recomendado 22), pnpm 12, Git y Docker para Mailpit. Guía completa de
variables, envío de correos y troubleshooting en [`docs/getting-started.md`](docs/getting-started.md).

```bash
git clone https://github.com/<owner>/mailpit-workbench.git
cd mailpit-workbench
pnpm install                  # ejecuta prepare y configura core.hooksPath=.githooks
docker compose up -d mailpit  # Mailpit v1.35.1 en 127.0.0.1:8025 (API/UI) y 1025 (SMTP)
pnpm dev                      # http://127.0.0.1:5173
```

Si clonas sin ejecutar `pnpm install`, o si el hook no queda activo, actívalo manualmente:

```bash
git config core.hooksPath .githooks
```

El hook de pre-commit (`.githooks/pre-commit`) requiere el binario `gitleaks` en el `PATH`. Si no
está instalado, el commit se bloquea con un mensaje; instálalo antes de commitear (o usa
`git commit --no-verify` solo de forma excepcional: CI escanea igualmente).

## Chequeos

```bash
pnpm check        # lint (oxlint) + typecheck (tsc -b) + build (vite build)
pnpm test         # Vitest + Testing Library
pnpm test:watch   # Vitest en modo watch
pnpm lint
pnpm typecheck
pnpm build
```

Para la suite E2E (requiere Mailpit en marcha y Chrome/Chromium; ver
[`e2e/README.md`](e2e/README.md)):

```bash
pnpm test:e2e
pnpm test:e2e:ui
```

Los tipos de Mailpit se generan desde `src/api/mailpit-openapi.json` con
`pnpm gen:api` (determinista, no necesita Mailpit en marcha). `src/api/types.gen.ts` está
versionado: no lo edites a mano. Si actualizas el pin de OpenAPI, sigue el procedimiento de
[`docs/product/mailpit-compatibility.md`](docs/product/mailpit-compatibility.md) y actualiza ese
documento y la línea del pin del README.

CI ejecuta `pnpm check`, `pnpm test`, Commitlint, Gitleaks, E2E y E2E relay en los workflows de
`.github/workflows/`.

## Convenciones de documentación y sanitización

- La documentación y los textos de UI en español usan español neutro; el código, identificadores,
  comentarios y mensajes de commit van en inglés.
- **Nunca** incluyas secretos, tokens, contraseñas, nombres reales de proyectos o clientes,
  dominios de despliegue reales, IPs reales ni rutas locales del desarrollador (`/home/...`) en
  código, docs, ejemplos, issues o commits.
- Usa placeholders neutros: `mi-proyecto`, tags `wb.project.mi-proyecto`, dominios
  `app.example.com` / `mailpit.example.com`, correos `no-reply@example.test` e imagen
  `ghcr.io/<owner>/mailpit-workbench:<tag>`.
- No edites `.gitleaks.local.toml` ni lo añadas al repositorio: es configuración local ignorada
  por Git.

## Commits

El changelog y la versión se derivan de los commits. Usa el formato de
[Conventional Commits](https://www.conventionalcommits.org/):

```text
<tipo>(<ámbito opcional>): <resumen en imperativo>
```

| Tipo | Sección del changelog |
|---|---|
| `feat` | Added |
| `fix` | Fixed |
| `perf` | Changed |
| `revert` | Fixed |
| `refactor` | Oculto |
| `docs` | Oculto |
| `chore` | Oculto |
| `test` | Oculto |
| `ci` | Oculto |
| `build` | Oculto |

Un cambio incompatible usa `feat!:` o `fix!:`, y añade un pie explícito:

```text
feat(api)!: cambia el contrato de envío

BREAKING CHANGE: explica qué se rompe y cómo migrar.
```

Commitlint valida el rango de commits en CI (`Commitlint`) y en local con
`pnpm exec commitlint --edit`.

## Releases

1. Un push a `main` ejecuta `Release`.
2. release-please abre o actualiza un PR `chore(main): release x.y.z` que toca
   `CHANGELOG.md`, `package.json` y `.release-please-manifest.json`.
3. Al mergear ese PR se crea el tag `vX.Y.Z` y la GitHub Release.
4. El deploy es manual y no forma parte del workflow. La publicación de la imagen todo-en-uno a
   GHCR se dispara con el tag `v*` (o manualmente con **Actions → Publish image → Run workflow**)
   mediante `.github/workflows/publish-image.yml`; el despliegue en Dokploy u otro entorno lo hace
   una persona.

`CHANGELOG.md`, la versión de `package.json` y `.release-please-manifest.json`
los mantiene release-please. **No se editan a mano.**

Si una release incluye una migración o una variable de entorno nueva, añade una
sección `### Migrations` al cuerpo del PR de release.

Para forzar una versión concreta:

```bash
git commit --allow-empty -m "chore: release 0.2.0" -m "Release-As: 0.2.0"
```

La configuración vive en `release-please-config.json` y
`.release-please-manifest.json`.

## Gitleaks: secretos e identificadores privados

El repositorio usa [gitleaks](https://github.com/gitleaks/gitleaks) para bloquear secretos y
datos privados antes de que lleguen al historial público.

### Configuración

- `.gitleaks.toml` es la configuración versionada: extiende las reglas por defecto (`useDefault =
  true`) y añade reglas propias:
  - `google-api-key-header`: detecta literales de API key de Google en cabeceras de configuración.
  - `local-developer-home-path`: detecta rutas absolutas de home de desarrollador (`/home/.../dev`,
    `projects`, `src`, `work`).
  - Allowlists: el digest SHA-256 público del OpenAPI de Mailpit (no es un secreto) y los propios
    ficheros de configuración del escáner.
- `.gitleaks.local.toml` es local, está en `.gitignore` y no se versiona. Puede contener reglas
  privadas de tu entorno (nombres de proyectos/clientes, dominios o IPs internas). No lo edites en
  el repo ni lo commitees; si lo tienes, el hook de pre-commit combina ambos ficheros en un
  temporal.
- El hook `.githooks/pre-commit` ejecuta `gitleaks git --staged --pre-commit` combinando
  `.gitleaks.toml` + `.gitleaks.local.toml` si existe, con `--redact --verbose`. Se activa con
  `pnpm install` (`prepare`) o `git config core.hooksPath .githooks`.

### Escaneo local

```bash
# Historial Git con la configuración versionada
pnpm secrets:scan

# Archivos del directorio de trabajo con la configuración versionada
pnpm secrets:scan:files
```

Si tienes `.gitleaks.local.toml`, ejecuta el mismo escaneo combinado que el hook (sustituye
`/tmp/...` por la ruta temporal que prefieras):

```bash
{ cat .gitleaks.toml; [ -f .gitleaks.local.toml ] && cat .gitleaks.local.toml; } \
  > /tmp/gitleaks-combined.toml
gitleaks dir --config /tmp/gitleaks-combined.toml --redact --verbose .
```

Para escanear el historial con la configuración combinada:

```bash
gitleaks git --config /tmp/gitleaks-combined.toml --redact --verbose .
```

Instalación de gitleaks (misma versión y binario que CI, Linux x64):

```bash
curl -fsSL -o gitleaks.tar.gz \
  https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz
echo "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb  gitleaks.tar.gz" | sha256sum -c -
tar -xzf gitleaks.tar.gz gitleaks
sudo mv gitleaks /usr/local/bin/gitleaks
gitleaks version
```

En macOS u otros sistemas descarga el binario de la release v8.30.1 correspondiente a tu
plataforma y comprueba su checksum publicado.

### GitHub Actions y `GITLEAKS_FORBIDDEN_PATTERNS`

El workflow `.github/workflows/gitleaks.yml` se ejecuta en push a `main`, pull requests y
manualmente. Instala gitleaks v8.30.1, copia `.gitleaks.toml` a `/tmp/gitleaks.toml` y, si el
repositorio tiene configurado el secreto `GITLEAKS_FORBIDDEN_PATTERNS`, añade una regla
`forbidden-private-identifier` con el regex de ese secreto y escanea todo el historial Git
(`fetch-depth: 0`).

Para configurarlo:

1. Ve a GitHub → **Settings → Secrets and variables → Actions → New repository secret**.
2. Nombre: `GITLEAKS_FORBIDDEN_PATTERNS`.
3. Valor: un fragmento de regex de una sola línea con los identificadores privados que quieras
   bloquear, por ejemplo `(?i)(nombre-cliente-a|nombre-cliente-b|deploy\.interno\.example)`
   usando nombres ficticios o patrones genéricos; no pongas datos reales en la documentación.
   El workflow lo inserta dentro de un literal TOML `'''...'''`: evita comillas simples triples y
   saltos de línea.
4. El workflow escanea el historial y falla si aparece una coincidencia. Si cambias el secreto,
   vuelve a ejecutar el workflow manualmente o abre un push/PR.

El secreto solo se usa en CI; en local puedes poner tus propios patrones en
`.gitleaks.local.toml` (ignorado) para obtener el mismo comportamiento en el hook.

### Cómo reportar o corregir una fuga

Si detectas un secreto (clave, token, contraseña) o un identificador privado en el historial:

1. **Contén y rota primero.** Considera el secreto comprometido: revócalo y genera uno nuevo en
   el proveedor antes de tocar la historia. Cambiar el historial no invalida un secreto que ya
   estuvo expuesto. Si es un identificador privado (nombre de cliente, dominio interno, IP), avisa
   a los mantenedores y decide si hay que hacer el repositorio privado o reescribir la historia.
2. **Corrige el árbol de trabajo.** Reemplaza el valor por un placeholder seguro (`mi-proyecto`,
   `mailpit.example.com`, `no-reply@example.test`, `ghcr.io/<owner>/mailpit-workbench:<tag>`) y
   elimina `.gitleaks.local.toml` del índice si se añadió por error:

   ```bash
   git rm --cached .gitleaks.local.toml 2>/dev/null || true
   ```

3. **Reescribe el historial si el dato ya está en commits publicados.** Coordina antes con los
   mantenedores y colaboradores porque cambia todos los SHA y requiere fuerza en el push. Con
   `git-filter-repo` (instálalo con tu gestor de paquetes):

   ```bash
   # Sustituye la cadena privada por un placeholder en todo el historial
   printf 'cadena-privada==>mi-proyecto\n' > replacements.txt
   git filter-repo --replace-text replacements.txt
   # git-filter-repo elimina origin por seguridad: vuelve a añadirlo antes de publicar
   git remote add origin https://github.com/<owner>/mailpit-workbench.git
   git fetch origin
   # Sincroniza con el remoto; --force-with-lease evita pisar trabajo ajeno no visto
   git push --force-with-lease origin <rama>
   ```

   Alternativas: `BFG Repo-Cleaner` o `git filter-branch` para casos puntuales. Tras reescribir,
   los colaboradores deben re-clonar o hacer rebase de sus ramas; los PR abiertos pueden necesitar
   reapertura. Si el dato quedó en cachés de GitHub (por ejemplo, vistas de commits), contacta con
   el soporte de GitHub para purgarlas.

4. **Verifica.** Ejecuta de nuevo el escaneo local (incluida la configuración combinada si tienes
   `.gitleaks.local.toml`) y comprueba que el workflow de Gitleaks pasa en el PR. Confirma también
   que no quedan referencias en tags, releases ni ramas remotas.

5. **Evita que se repita.** Añade un patrón a `.gitleaks.local.toml` localmente y, si es un
   identificador privado compartido por el proyecto, propón al mantenedor configurar
   `GITLEAKS_FORBIDDEN_PATTERNS` en el repositorio. No desactives el hook ni el workflow como
   solución permanente.
