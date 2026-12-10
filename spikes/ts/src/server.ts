import { buildServer } from "./serve";
import { sendRaw } from "./lib/smtp";

const port = Number(process.env.PORT ?? "8080");
const mailpitApi = process.env.MAILPIT_API ?? "http://mailpit:8025";
const seedEnabled = process.env.MPW_SEED !== "0";

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

async function waitForMailpit(): Promise<boolean> {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${mailpitApi}/readyz`);
      if (response.ok) return true;
    } catch {
      // Mailpit is still starting.
    }
    await sleep(500);
  }
  return false;
}

function seedMessage(): Buffer {
  const messageId = `seed-${Date.now()}@workbench.local`;
  return Buffer.from(
    [
      "From: Spike Bundle <spike@workbench.local>",
      "To: Inbox <inbox@workbench.local>",
      "Subject: Spike bundle ready",
      `Message-ID: <${messageId}>`,
      "X-Tags: wb.project.spike, wb.spike.bundle",
      "MIME-Version: 1.0",
      'Content-Type: multipart/mixed; boundary="spike-boundary"',
      "",
      "--spike-boundary",
      "Content-Type: text/html; charset=utf-8",
      "",
      "<p>Spike bundle ready. This is the local walking skeleton.</p>",
      "<p>El preview y los adjuntos se sirven a través de http://127.0.0.1:8080.</p>",
      "",
      "--spike-boundary",
      "Content-Type: text/plain; charset=utf-8",
      'Content-Disposition: attachment; filename="spike.txt"',
      "",
      "attachment-ok",
      "--spike-boundary--",
      "",
    ].join("\r\n"),
  );
}

async function seed(): Promise<void> {
  if (!seedEnabled) return;
  if (!(await waitForMailpit())) {
    console.error("seed skipped: Mailpit is not ready");
    return;
  }
  const raw = seedMessage();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      await sendRaw(raw, "spike@workbench.local", ["inbox@workbench.local"]);
      console.log("seed message sent");
      return;
    } catch (error) {
      console.error(`seed attempt ${attempt + 1} failed: ${String(error)}`);
      await sleep(500);
    }
  }
  console.error("seed failed after 20 attempts");
}

const app = buildServer();

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await app.close();
    process.exit(0);
  });
}

await app.listen({ host: "0.0.0.0", port });
console.log(`spike listening on 0.0.0.0:${port}, upstream ${mailpitApi}`);
void seed();
