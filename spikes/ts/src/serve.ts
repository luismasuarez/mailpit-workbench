import Fastify from "fastify";

const CSP = [
  "default-src 'self'",
  "frame-src http://127.0.0.1:8125",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
].join("; ");

const PAGE = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mailpit Workbench spike</title>
</head>
<body>
  <header>Mailpit Workbench · spike</header>
  <nav>Proyectos · Inbox · Templates · Runs</nav>
  <main>
    <h1>Preview</h1>
    <iframe
      src="http://127.0.0.1:8125/view/latest.html?query=tag%3Awb.spike.render"
      sandbox=""
      referrerpolicy="no-referrer"
      title="Mailpit preview"
      width="100%"
      height="480"></iframe>
  </main>
  <footer>Mailpit v1.34.1 · polling · chaos off · relay off</footer>
</body>
</html>`;

export function buildServer() {
  const app = Fastify({ logger: false });

  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("content-security-policy", CSP);
    reply.header("x-content-type-options", "nosniff");
    return payload;
  });

  app.get("/", async (_request, reply) => {
    return reply.type("text/html; charset=utf-8").send(PAGE);
  });

  app.get("/healthz", async () => ({
    status: "ok",
    mailpit: "v1.34.1",
    mode: "spike",
  }));

  return app;
}
