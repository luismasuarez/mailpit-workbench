# Borrador: propuesta formal (no publicado)

Destino: GitHub Discussion o issue de `axllent/mailpit`.
Enviar solo después de la señal temprana, o directamente si el mantenedor abre la puerta.
Petición única: **un enlace como UI no oficial en la documentación**.

## Título

Proposal: link to an unofficial Mailpit companion UI

## Cuerpo

```markdown
Hi axllent,

I've been using Mailpit for local email work for a while, and along the way I ended up building a
separate UI on top of it called Mailpit Workbench. It's my own project, maintained outside Mailpit,
and it only talks to the public API and the preview endpoint — Mailpit itself doesn't need any
changes.

The reason I'm writing is quite small: would you be comfortable adding a one-line link in the docs,
under something like "Community UIs", clearly marked as unofficial and not supported by Mailpit?

A little context in case it helps you decide. The UI is built around `wb.project.*` tags, so messages
are grouped the way I tend to work on projects. It has the usual message tabs — preview, headers,
attachments, checks and source — and a release dialog that shows what is about to change before it
sends anything. It runs as a static bundle behind a small same-origin proxy; `docker compose up --build`
is enough to try it. The interface is in English and Spanish.

It's MIT licensed and currently at v1.0.0. There is a short demo, tests in CI, and the release path
is covered by an end-to-end test that uses a real SMTP relay. I should also say what it is not: a
local developer tool, with no login of its own and no subpath support — auth and TLS are expected to
be handled by a proxy in front of it.

I'm not asking you to bundle it, test it properly, or maintain a second frontend. I know that would
be a cost you don't need. Just the link, if it feels right for the project.

Demo: https://github.com/luismasuarez/mailpit-workbench/blob/main/docs/demo/workbench-demo.mp4
Release: https://github.com/luismasuarez/mailpit-workbench/releases/tag/v1.0.0
Repo: https://github.com/luismasuarez/mailpit-workbench

If the answer is no, that's completely fine — I'll keep it as an independent community tool. Either
way, thanks for Mailpit; it has been genuinely useful to me.

Best,
Luisma
```

## Notas antes de publicar

- Adjuntar el MP4 al Discussion si es posible; el enlace del repo es el respaldo.
- Si el mantenedor prefiere un issue antes que un Discussion, el cuerpo es idéntico.
- No incluir frases de divulgación sobre cómo se construyó el proyecto: el mensaje va de persona a
  persona y debe sonar así.
- No prometer soporte, integración ni sustitución de la UI oficial.
