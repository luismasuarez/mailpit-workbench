import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";

const MAILPIT_API =
  process.env.MAILPIT_API ??
  process.env.MPW_MAILPIT_API_CHAOS ??
  "http://127.0.0.1:8125";

const CSP = [
  "default-src 'self'",
  "frame-src 'self'",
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
      src="/preview/latest.html?query=tag%3Awb.project.spike"
      sandbox=""
      referrerpolicy="no-referrer"
      title="Mailpit preview"
      width="100%"
      height="480"></iframe>
  </main>
  <footer>Mailpit v1.34.1 · polling · chaos off · relay off</footer>
</body>
</html>`;

const HOP_BY_HOP = new Set([
  "connection",
  "content-encoding",
  "content-length",
  "content-security-policy",
  "host",
  "transfer-encoding",
  "x-frame-options",
]);

function forwardedHeaders(request: FastifyRequest): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(request.headers)) {
    if (!value || HOP_BY_HOP.has(key)) continue;
    headers[key] = Array.isArray(value) ? value.join(", ") : value;
  }
  return headers;
}

function responseHeaders(headers: Headers): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of headers.entries()) {
    if (HOP_BY_HOP.has(key)) continue;
    result[key] = value;
  }
  return result;
}

async function proxy(request: FastifyRequest, reply: FastifyReply, target: string) {
  const headers = forwardedHeaders(request);
  let body: string | Buffer | undefined;
  if (request.body !== undefined) {
    if (Buffer.isBuffer(request.body)) {
      body = request.body;
    } else if (typeof request.body === "string") {
      body = request.body;
    } else {
      body = JSON.stringify(request.body);
      headers["content-type"] ??= "application/json";
    }
  }

  const response = await fetch(target, {
    method: request.method,
    headers,
    body,
  });
  const payload = Buffer.from(await response.arrayBuffer());
  reply.status(response.status);
  reply.headers(responseHeaders(response.headers));
  return reply.send(payload);
}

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
    upstream: MAILPIT_API,
    mode: "spike",
  }));

  app.all("/preview/*", async (request, reply) => {
    const target = `${MAILPIT_API}${request.url.replace(/^\/preview/, "/view")}`;
    return proxy(request, reply, target);
  });

  // The browser only talks to the spike. This proxy covers the preview's
  // relative part URLs, attachments and the chaos API used by the bundle test.
  app.all("/api/v1/*", async (request, reply) => {
    return proxy(request, reply, `${MAILPIT_API}${request.url}`);
  });

  return app;
}
