# Borrador: respuesta si propone integrarlo (no publicado)

Usar si el mantenedor responde que podría integrarlo en el repo de Mailpit.

## Cuerpo

```markdown
Thanks for considering it. I deliberately kept it outside Mailpit because integrating it would mean
a second frontend toolchain and a permanent maintenance cost for you. I do not want to ask you to
own that.

If you ever want a minimal integration seam, I can write an RFC first. For example, serving an
external UI directory behind the existing auth/CSP/webroot rules. I would not send a large PR
without your explicit agreement. In the meantime, the companion can stay external and keep Mailpit's
single-binary model intact.
```

## Notas antes de publicar

- No aceptar una integración grande sin un RFC aprobado.
- Si pide un RFC, abrirlo como Discussion antes que como PR de código.
