import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./lib/db";
import { sendRaw } from "./lib/smtp";

const dbPath = process.env.MPW_DB;
const messageId = process.env.MPW_MESSAGE_ID;
const runId = process.env.MPW_RUN_ID;
const marker = process.env.MPW_MARKER;

if (!dbPath || !messageId || !runId || !marker) {
  throw new Error("crash-child requires MPW_DB, MPW_MESSAGE_ID, MPW_RUN_ID and MPW_MARKER");
}

const fixture = resolve(dirname(fileURLToPath(import.meta.url)), "../../fixtures/raw-probe.eml");
const raw = Buffer.from(
  readFileSync(fixture, "utf8")
    .replaceAll("{{RUN_ID}}", runId)
    .replaceAll("{{MESSAGE_ID}}", messageId),
  "utf8",
);

const db = openDb(dbPath, false);
const now = new Date();
const leaseExpiresAt = new Date(now.getTime() + 2_000).toISOString();
const claimed = db
  .prepare(
    `UPDATE jobs
        SET status = 'running',
            lease_owner = ?,
            lease_expires_at = ?
      WHERE id = (
        SELECT id FROM jobs WHERE status = 'pending' ORDER BY run_after LIMIT 1
      )
      RETURNING id`,
  )
  .get("crash-child", leaseExpiresAt) as { id: string } | undefined;

if (!claimed) {
  throw new Error("crash-child found no pending job");
}

db.prepare("UPDATE runs SET status = 'running', updated_at = ? WHERE id = ?").run(
  now.toISOString(),
  runId,
);
db.close();

await sendRaw(raw, "spike@workbench.local", ["inbox@workbench.local"]);
writeFileSync(marker, new Date().toISOString());

// Stay alive until the parent sends SIGKILL.
setInterval(() => {}, 1_000);
