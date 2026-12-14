# Borrador: PR a `mailpit-website` (no publicado)

Solo si el mantenedor acepta el enlace.
Repo destino: `axllent/mailpit-website`.
Ubicación sugerida: `content/docs/usage/community-ui.md` o una sección en `content/docs/usage/_index.md`.

## Título del PR

docs: add community UI link for Mailpit Workbench

## Cuerpo

```markdown
Adds a short "Community UIs" section with a single entry, as agreed in <discussion URL>.

The entry links to [Mailpit Workbench](https://github.com/luismasuarez/mailpit-workbench), an
unofficial project-oriented UI that uses Mailpit's public API. The disclaimer makes it explicit
that it is a third-party project, not maintained or supported by Mailpit.

Nothing else in the docs is changed.
```

## Contenido a añadir

```markdown
## Community UIs

These are third-party projects. They are not maintained or supported by Mailpit, and they may not
support every Mailpit feature. Use them at your own risk.

- **Mailpit Workbench**, an unofficial project-oriented UI for Mailpit. Separate frontend, same
  public API. MIT licensed. <https://github.com/luismasuarez/mailpit-workbench>
```

## Notas antes de publicar

- Rellenar `<discussion URL>` con el enlace real.
- Mantener el disclaimer visible y el texto en inglés.
- No añadir capturas ni badges en la página: el enlace al repo ya incluye demo y documentación.
