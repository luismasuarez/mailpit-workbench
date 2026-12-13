# Contribuir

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
4. El deploy es manual y no forma parte del workflow.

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
