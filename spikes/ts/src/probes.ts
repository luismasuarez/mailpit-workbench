import Database from "better-sqlite3";
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, rmSync, statSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { simpleParser } from "mailparser";
import { API, API_CHAOS, getJson, mailpitClient } from "./lib/mailpit";
import { claimExpiredJob, migrate, openDb } from "./lib/db";
import { renderTemplate, sha256 } from "./lib/render";
import { InfraError, Skip, probe, summarize, type ProbeResult, type SpikeResult } from "./lib/result";
import { sendRaw } from "./lib/smtp";

const HERE = dirname(fileURLToPath(import.meta.url));
const TS_ROOT = resolve(HERE, "..");
const REPO_ROOT = resolve(HERE, "../../..");
const SPIKES = resolve(REPO_ROOT, "spikes");
const FIXTURES = resolve(SPIKES, "fixtures");
const RESULTS_DIR = resolve(SPIKES, "results/2026-12-10");
const STATE_FILE = process.env.MPW_STATE_FILE ?? "/tmp/opencode/mpw-spike-state.json";
const RUN_ID =
  process.env.MPW_RUN_ID ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

interface State {
  messageId?: string;
  mailpitId?: string;
  renderId?: string;
}

const state: State = {};

async function saveState(): Promise<void> {
  await mkdir(dirname(STATE_FILE), { recursive: true });
  await writeFile(STATE_FILE, JSON.stringify(state));
}

async function loadState(): Promise<void> {
  if (state.messageId) return;
  try {
    Object.assign(state, JSON.parse(await readFile(STATE_FILE, "utf8")));
  } catch {
    // A missing state file is expected on a standalone poll.
  }
}

type ProbeFn = () => Promise<Record<string, unknown> | void>;

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

function envNumber(name: string, fallback = 0): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw.replace(",", "."));
  return Number.isFinite(value) ? value : fallback;
}

function utcDateSlash(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}/${month}/${day}`;
}

async function findMessage(
  baseUrl: string,
  messageId: string,
  timeoutMs = 15_000,
): Promise<any | undefined> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const params = new URLSearchParams({
      query: `message-id:${messageId}`,
      limit: "5",
      tz: "UTC",
    });
    const response = await fetch(`${baseUrl}/api/v1/search?${params}`);
    if (response.ok) {
      const data = (await response.json()) as any;
      if ((data.messages_count ?? 0) > 0 && data.messages?.length) {
        return data.messages[0];
      }
    }
    await sleep(250);
  }
  return undefined;
}

async function countMessages(baseUrl: string, messageId: string): Promise<number> {
  const params = new URLSearchParams({
    query: `message-id:${messageId}`,
    limit: "5",
    tz: "UTC",
  });
  const response = await fetch(`${baseUrl}/api/v1/search?${params}`);
  if (!response.ok) return 0;
  const data = (await response.json()) as any;
  return Number(data.messages_count ?? 0);
}

async function findLatestByTag(tag: string): Promise<any | undefined> {
  const params = new URLSearchParams({ query: `tag:${tag}`, limit: "5", tz: "UTC" });
  const response = await fetch(`${API_CHAOS}/api/v1/search?${params}`);
  if (!response.ok) return undefined;
  const data = (await response.json()) as any;
  return data.messages?.[0];
}

async function waitForFile(path: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      statSync(path);
      return true;
    } catch {
      await sleep(100);
    }
  }
  return false;
}

function rawFixture(messageId: string): Buffer {
  const source = readFileSync(resolve(FIXTURES, "raw-probe.eml"), "utf8");
  const text = source
    .replaceAll("{{RUN_ID}}", RUN_ID)
    .replaceAll("{{MESSAGE_ID}}", messageId);
  return Buffer.from(text, "utf8");
}

async function probeInfo(): Promise<Record<string, unknown>> {
  const client = mailpitClient();
  const { data, error, response } = await client.GET("/api/v1/info");
  if (error) throw new Error(`info: ${response.status} ${JSON.stringify(error)}`);
  const spec = await getJson<any>(`${API}/api/v1/openapi.json`);
  if (data?.Version !== "v1.34.1") {
    throw new Error(`expected Mailpit v1.34.1, got ${String(data?.Version)}`);
  }
  return {
    version: data.Version,
    latest_version: data.LatestVersion,
    messages: data.Messages,
    unread: data.Unread,
    openapi: spec.openapi,
    api_version: spec.info?.version,
  };
}

async function probeList(): Promise<Record<string, unknown>> {
  const client = mailpitClient();
  const page1 = await client.GET("/api/v1/messages", {
    params: { query: { start: 0, limit: 2 } },
  });
  if (page1.error) {
    throw new Error(`messages page 1: ${page1.response.status} ${JSON.stringify(page1.error)}`);
  }
  const page2 = await client.GET("/api/v1/messages", {
    params: { query: { start: 2, limit: 2 } },
  });
  if (page2.error) {
    throw new Error(`messages page 2: ${page2.response.status} ${JSON.stringify(page2.error)}`);
  }
  if (typeof page1.data?.messages_count !== "number") {
    throw new Error("messages_count is not a number");
  }
  const ids1 = (page1.data?.messages ?? []).map((message) => message.ID).filter(Boolean);
  const ids2 = (page2.data?.messages ?? []).map((message) => message.ID).filter(Boolean);
  const overlap = ids1.filter((id) => ids2.includes(id));
  if (overlap.length > 0) {
    throw new Error(`pagination overlap: ${overlap.join(", ")}`);
  }
  const raw = await getJson<any>(`${API}/api/v1/messages?limit=1`);
  return {
    total: page1.data.total,
    messages_count: page1.data.messages_count,
    count_extra: raw.count,
    page1: ids1,
    page2: ids2,
    overlap: overlap.length,
  };
}

async function probeSendRaw(): Promise<Record<string, unknown>> {
  const messageId = `raw-${RUN_ID}@workbench.local`;
  const raw = rawFixture(messageId);
  const info = await sendRaw(raw, "spike@workbench.local", ["inbox@workbench.local"]);
  state.messageId = messageId;
  const found = await findMessage(API_CHAOS, messageId);
  if (!found) {
    throw new Error(`raw message ${messageId} was not indexed by Mailpit`);
  }
  state.mailpitId = found.ID;
  await saveState();
  if (!found.Tags?.includes("wb.project.spike")) {
    throw new Error(`X-Tags was not applied: ${JSON.stringify(found.Tags)}`);
  }
  return {
    message_id: messageId,
    mailpit_id: found.ID,
    accepted: info.accepted,
    rejected: info.rejected,
    response: info.response,
    tags: found.Tags,
  };
}

async function probePoll(): Promise<Record<string, unknown>> {
  await loadState();
  if (!state.messageId) {
    throw new Error("poll requires send_raw to run first");
  }
  const started = Date.now();
  const found = await findMessage(API_CHAOS, state.messageId);
  const latency = Date.now() - started;
  if (!found) {
    throw new Error(`message ${state.messageId} was not found by polling`);
  }
  if (!found.Tags?.includes("wb.project.spike")) {
    throw new Error(`project tag missing: ${JSON.stringify(found.Tags)}`);
  }

  const headers = await getJson<Record<string, string[]>>(
    `${API_CHAOS}/api/v1/message/${found.ID}/headers`,
  );
  const messageIdHeader = headers["Message-Id"]?.[0] ?? headers["Message-ID"]?.[0] ?? "";
  if (!messageIdHeader.includes(state.messageId)) {
    throw new Error(`Message-ID header mismatch: ${messageIdHeader}`);
  }
  const marker = headers["X-Spike-Marker"]?.[0] ?? "";
  if (!marker.includes("raw-mime-probe-")) {
    throw new Error(`custom header missing: ${marker}`);
  }

  const rawResponse = await fetch(`${API_CHAOS}/api/v1/message/${found.ID}/raw`);
  if (!rawResponse.ok) {
    throw new Error(`raw message: ${rawResponse.status}`);
  }
  const raw = Buffer.from(await rawResponse.arrayBuffer());
  const parsed = await simpleParser(raw);
  const text = parsed.text ?? "";
  if (!text.includes("acentos")) {
    throw new Error(`decoded body lost accents: ${JSON.stringify(text.slice(0, 120))}`);
  }
  if (!text.includes("después de un punto solo")) {
    throw new Error(`decoded body lost the dot line: ${JSON.stringify(text.slice(0, 160))}`);
  }

  const afterParams = new URLSearchParams({
    query: `after:${utcDateSlash(new Date(Date.now() - 300_000))}`,
    limit: "50",
    tz: "UTC",
  });
  const after = await getJson<any>(`${API_CHAOS}/api/v1/search?${afterParams}`);

  return {
    message_id: state.messageId,
    mailpit_id: found.ID,
    latency_ms: latency,
    tags: found.Tags,
    marker,
    raw_sha256: sha256(raw),
    normalized_text_sha256: sha256(text),
    after_count: after.messages_count,
  };
}

async function probeChaos(): Promise<Record<string, unknown>> {
  const client = mailpitClient(API_CHAOS);
  const before = await client.GET("/api/v1/chaos");
  if (before.error) {
    throw new InfraError(
      `chaos is not enabled on ${API_CHAOS}: ${before.response.status} ${JSON.stringify(before.error)}`,
    );
  }
  const applied = await client.PUT("/api/v1/chaos", {
    body: { Sender: { ErrorCode: 451, Probability: 100 } },
  });
  if (applied.error) {
    throw new Error(`set chaos: ${applied.response.status} ${JSON.stringify(applied.error)}`);
  }

  let observed: number | undefined;
  let sendError: string | undefined;
  try {
    const raw = Buffer.from(
      [
        "From: spike@workbench.local",
        "To: inbox@workbench.local",
        `Subject: chaos ${RUN_ID}`,
        `Message-ID: <chaos-${RUN_ID}@workbench.local>`,
        "",
        "chaos probe",
      ].join("\r\n"),
    );
    await sendRaw(raw, "spike@workbench.local", ["inbox@workbench.local"]);
  } catch (error) {
    const typed = error as { responseCode?: number; message?: string };
    observed = typed.responseCode;
    sendError = typed.message ?? String(error);
  }

  const cleared = await client.PUT("/api/v1/chaos", { body: {} });
  if (cleared.error) {
    throw new Error(`clear chaos: ${cleared.response.status} ${JSON.stringify(cleared.error)}`);
  }
  const after = await client.GET("/api/v1/chaos");
  if (after.error) {
    throw new Error(`read chaos after restore: ${after.response.status}`);
  }
  const active = Object.values(after.data ?? {}).some(
    (trigger: any) => trigger && Number(trigger.Probability) > 0,
  );
  if (observed !== 451) {
    throw new Error(`expected SMTP 451, got ${String(observed)} (${sendError ?? "no error"})`);
  }
  if (active) {
    throw new Error(`chaos was not restored: ${JSON.stringify(after.data)}`);
  }
  return {
    before: before.data,
    applied: applied.data,
    observed_code: observed,
    send_error: sendError,
    after: after.data,
    restored: true,
  };
}

async function probeRender(): Promise<Record<string, unknown>> {
  const htmlSource = await readFile(resolve(FIXTURES, "template.html"), "utf8");
  const textSource = await readFile(resolve(FIXTURES, "template.txt"), "utf8");
  const data = JSON.parse(await readFile(resolve(FIXTURES, "data.json"), "utf8"));
  const context = { ...data, now: "2026-12-10T00:00:00Z" };
  const html1 = renderTemplate(htmlSource, context);
  const html2 = renderTemplate(htmlSource, context);
  const text1 = renderTemplate(textSource, context);
  if (html1 !== html2) {
    throw new Error("render is not deterministic");
  }
  if (html1.includes("<script>")) {
    throw new Error("variable was not HTML-escaped");
  }
  if (!html1.includes("&lt;script&gt;")) {
    throw new Error("escaped marker is missing from the render");
  }

  const client = mailpitClient(API_CHAOS);
  const subject = `Spike render ${RUN_ID}`;
  const sent = await client.POST("/api/v1/send", {
    body: {
      From: { Email: "spike@workbench.local" },
      To: [{ Email: "inbox@workbench.local" }],
      Subject: subject,
      HTML: html1,
      Text: text1,
      Tags: ["wb.project.spike", "wb.spike.render"],
      Headers: { "X-Spike-Marker": `render-${RUN_ID}` },
      Attachments: [
        {
          Filename: "spike.txt",
          ContentType: "text/plain",
          Content: Buffer.from("attachment-ok").toString("base64"),
        },
      ],
    },
  });
  if (sent.error) {
    throw new Error(`send render: ${sent.response.status} ${JSON.stringify(sent.error)}`);
  }
  let mailpitId = sent.data?.ID;
  if (!mailpitId) {
    const found = await findLatestByTag("wb.spike.render");
    mailpitId = found?.ID;
  }
  if (!mailpitId) {
    throw new Error("render message was not indexed");
  }
  state.renderId = mailpitId;
  await saveState();
  const view = await fetch(`${API_CHAOS}/view/${mailpitId}.html?embed=1`);
  const viewBody = await view.text();
  if (!view.ok) {
    throw new Error(`view: ${view.status}`);
  }
  return {
    html_sha256: sha256(html1),
    text_sha256: sha256(text1),
    deterministic: true,
    escaped: true,
    mailpit_id: mailpitId,
    view_status: view.status,
    view_bytes: viewBody.length,
  };
}

async function probePersist(): Promise<Record<string, unknown>> {
  const dbPath = process.env.MPW_DB ?? "/tmp/opencode/spike-ts.db";
  await mkdir(dirname(dbPath), { recursive: true });
  const db = openDb(dbPath);
  migrate(db);

  const rows: Array<[string, string]> = Array.from({ length: 10_000 }, (_, index) => [
    `mp_${index}`,
    `2026-12-10T00:${String(Math.floor(index / 60)).padStart(2, "0")}:${String(
      index % 60,
    ).padStart(2, "0")}Z`,
  ]);
  const insert = db.prepare("INSERT INTO messages (mailpit_id, created_at) VALUES (?, ?)");
  const transaction = db.transaction((values: Array<[string, string]>) => {
    for (const value of values) insert.run(value[0], value[1]);
  });
  const insertStarted = performance.now();
  transaction.immediate(rows);
  const insertMs = performance.now() - insertStarted;

  const pageStarted = performance.now();
  const page = db
    .prepare("SELECT * FROM messages ORDER BY created_at DESC LIMIT 50 OFFSET 0")
    .all();
  const pageMs = performance.now() - pageStarted;

  const deepStarted = performance.now();
  const deep = db
    .prepare("SELECT * FROM messages ORDER BY created_at DESC LIMIT 50 OFFSET 9000")
    .all();
  const deepMs = performance.now() - deepStarted;

  const backupPath = `${dbPath}.backup`;
  rmSync(backupPath, { force: true });
  db.exec(`VACUUM INTO '${backupPath.replaceAll("'", "''")}'`);
  const backup = new Database(backupPath, { readonly: true });
  const restored = (
    backup.prepare("SELECT count(*) AS count FROM messages").get() as { count: number }
  ).count;
  backup.close();

  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO runs (id, status, created_at, updated_at) VALUES (?, ?, ?, ?)",
  ).run("run-lease", "queued", now, now);
  db.prepare(
    `INSERT INTO jobs (id, run_id, status, run_after, attempts, lease_expires_at)
     VALUES (?, ?, 'running', ?, 0, ?)`,
  ).run("job-lease", "run-lease", now, new Date(Date.now() - 1_000).toISOString());
  const claimed = claimExpiredJob(db, "persist-probe");
  db.close();

  if (!claimed) {
    throw new Error("could not claim an expired job lease");
  }
  if (restored !== 10_000) {
    throw new Error(`backup restored ${restored} rows, expected 10000`);
  }
  return {
    insert_ms: Math.round(insertMs * 100) / 100,
    page_ms: Math.round(pageMs * 100) / 100,
    deep_ms: Math.round(deepMs * 100) / 100,
    db_bytes: statSync(dbPath).size,
    backup_bytes: statSync(backupPath).size,
    restored_count: restored,
    page_rows: page.length,
    deep_rows: deep.length,
    lease_claimed: Boolean(claimed),
  };
}

async function probeCrash(): Promise<Record<string, unknown>> {
  const baseDb = process.env.MPW_DB ?? "/tmp/opencode/spike-ts.db";
  const iterations: Array<Record<string, unknown>> = [];

  for (let index = 0; index < 3; index += 1) {
    const runId = `${RUN_ID}-crash-${index}`;
    const messageId = `crash-${runId}@workbench.local`;
    const dbPath = `${baseDb}.crash-${index}`;
    const marker = `${dbPath}.sent`;
    rmSync(dbPath, { force: true });
    rmSync(`${dbPath}-wal`, { force: true });
    rmSync(`${dbPath}-shm`, { force: true });
    rmSync(marker, { force: true });

    const db = openDb(dbPath);
    migrate(db);
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO runs (id, status, created_at, updated_at) VALUES (?, 'queued', ?, ?)",
    ).run(runId, now, now);
    db.prepare(
      "INSERT INTO jobs (id, run_id, status, run_after, attempts) VALUES (?, ?, 'pending', ?, 0)",
    ).run(`job-${runId}`, runId, now);
    db.close();

    const child = spawn(process.execPath, ["--import", "tsx", resolve(HERE, "crash-child.ts")], {
      cwd: TS_ROOT,
      env: {
        ...process.env,
        MPW_DB: dbPath,
        MPW_MESSAGE_ID: messageId,
        MPW_RUN_ID: runId,
        MPW_MARKER: marker,
      },
      stdio: "inherit",
    });

    const sent = await waitForFile(marker, 15_000);
    if (!sent) {
      child.kill("SIGKILL");
      throw new Error(`crash child ${index} never confirmed the SMTP 250`);
    }
    child.kill("SIGKILL");
    await new Promise<void>((done) => {
      if (child.exitCode !== null) return done();
      child.once("exit", () => done());
    });

    // The child wrote a 2s lease; wait for it to expire before resuming.
    await sleep(2_500);

    const resumed = openDb(dbPath, false);
    const claimed = claimExpiredJob(resumed, "resume");
    if (!claimed) {
      resumed.close();
      throw new Error(`crash ${index}: resume could not claim the expired job`);
    }
    const found = await findMessage(API_CHAOS, messageId, 10_000);
    const count = await countMessages(API_CHAOS, messageId);
    if (!found) {
      resumed.close();
      throw new Error(`crash ${index}: message ${messageId} was not found on resume`);
    }
    resumed
      .prepare("UPDATE jobs SET status = 'done' WHERE id = ?")
      .run(claimed.id);
    resumed
      .prepare("UPDATE runs SET status = 'passed', updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), runId);
    resumed.close();

    iterations.push({
      run_id: runId,
      sent: true,
      killed: true,
      found: true,
      resent: false,
      count,
    });
    if (count !== 1) {
      throw new Error(`crash ${index}: expected exactly 1 message, got ${count}`);
    }
  }

  return { iterations, exactly_once: true };
}

async function probeServe(): Promise<Record<string, unknown>> {
  await loadState();
  if (!state.renderId) {
    throw new Error("serve requires render to run first");
  }
  const { buildServer } = await import("./serve");
  const app = buildServer();
  const port = Number(process.env.MPW_PORT ?? "9101");
  await app.listen({ host: "127.0.0.1", port });
  const base = `http://127.0.0.1:${port}`;
  try {
    const page = await fetch(`${base}/`);
    const html = await page.text();
    const health = await fetch(`${base}/healthz`);
    const csp = page.headers.get("content-security-policy") ?? "";
    if (!page.ok) throw new Error(`page: ${page.status}`);
    if (!health.ok) throw new Error(`health: ${health.status}`);
    if (!csp.includes("frame-src 'self'")) {
      throw new Error("CSP must allow same-origin frames");
    }
    if (!html.includes("sandbox=")) throw new Error("iframe sandbox is missing");
    if (!html.includes("/preview/latest.html")) {
      throw new Error("iframe preview proxy is missing");
    }
    if (html.includes("127.0.0.1:8125")) {
      throw new Error("iframe must not link Mailpit directly");
    }

    const preview = await fetch(`${base}/preview/${state.renderId}.html?embed=1`);
    const previewBody = await preview.text();
    if (!preview.ok) throw new Error(`preview proxy: ${preview.status}`);

    const detail = await getJson<any>(
      `${API_CHAOS}/api/v1/message/${state.renderId}`,
    );
    const partId = detail.Attachments?.[0]?.PartID;
    if (!partId) throw new Error("render message has no attachment");
    const attachment = await fetch(
      `${base}/api/v1/message/${state.renderId}/part/${partId}`,
    );
    const attachmentBody = await attachment.text();
    if (!attachment.ok || !attachmentBody.includes("attachment-ok")) {
      throw new Error(`attachment proxy failed: ${attachment.status}`);
    }

    return {
      page_status: page.status,
      health_status: health.status,
      csp,
      iframe_sandbox: true,
      iframe_src: "/preview/latest.html",
      preview_status: preview.status,
      preview_bytes: previewBody.length,
      attachment_status: attachment.status,
      attachment_bytes: attachmentBody.length,
      rss_kb: Math.round(process.memoryUsage().rss / 1024),
    };
  } finally {
    await app.close();
  }
}

async function probeContract(): Promise<Record<string, unknown>> {
  const specResponse = await fetch(`${API}/api/v1/openapi.json`);
  const specText = await specResponse.text();
  const liveHash = sha256(specText);
  const pinned = (await readFile(resolve(SPIKES, "contract/mailpit-v1.34.1.sha256"), "utf8")).trim();
  const spec = JSON.parse(specText) as any;
  if (spec.openapi !== "3.1.0") {
    throw new InfraError(`unexpected OpenAPI version: ${String(spec.openapi)}`);
  }
  if (liveHash !== pinned) {
    throw new InfraError(`OpenAPI drift: live ${liveHash} != pinned ${pinned}`);
  }

  const client = mailpitClient();
  const info = await client.GET("/api/v1/info");
  const webui = await client.GET("/api/v1/webui");
  const messages = await client.GET("/api/v1/messages", {
    params: { query: { limit: 5 } },
  });
  const search = await client.GET("/api/v1/search", {
    params: { query: { query: "tag:wb.project.spike", limit: "5", tz: "UTC" } },
  });
  if (info.error) throw new InfraError(`info: ${info.response.status}`);
  if (webui.error) throw new InfraError(`webui: ${webui.response.status}`);
  if (messages.error) throw new InfraError(`messages: ${messages.response.status}`);
  if (search.error) throw new InfraError(`search: ${search.response.status}`);
  if (typeof messages.data?.messages_count !== "number") {
    throw new Error("messages_count is not a number in /messages");
  }

  const rawSummary = await getJson<any>(`${API}/api/v1/messages?limit=1`);
  const isolatedSummary = await getJson<any>(`${API_CHAOS}/api/v1/messages?limit=1`);
  const firstId = isolatedSummary.messages?.[0]?.ID;
  let headersOk = false;
  if (firstId) {
    const headers = await getJson<Record<string, string[]>>(
      `${API_CHAOS}/api/v1/message/${firstId}/headers`,
    );
    headersOk = Boolean(headers["Message-Id"] || headers["Message-ID"]);
  }

  const chaosShared = await fetch(`${API}/api/v1/chaos`);
  const chaosIsolated = await fetch(`${API_CHAOS}/api/v1/chaos`);
  if (chaosShared.status !== 400) {
    throw new Error(`shared chaos expected 400, got ${chaosShared.status}`);
  }
  if (chaosIsolated.status !== 200) {
    throw new InfraError(`isolated chaos expected 200, got ${chaosIsolated.status}`);
  }

  return {
    hash_match: true,
    openapi: spec.openapi,
    api_version: spec.info?.version,
    mailpit_version: info.data?.Version,
    relay: webui.data?.MessageRelay?.Enabled,
    spam: webui.data?.SpamAssassin,
    rspamd: webui.data?.Rspamd,
    chaos: webui.data?.ChaosEnabled,
    messages_count: messages.data?.messages_count,
    count_extra: rawSummary.count,
    search_count: search.data?.messages_count,
    headers_ok: headersOk,
    chaos_shared_status: chaosShared.status,
    chaos_isolated_status: chaosIsolated.status,
  };
}

async function probeTests(): Promise<Record<string, unknown>> {
  const typecheckAlready = process.env.MPW_TYPECHECK_OK === "1";
  const testsAlready = process.env.MPW_TESTS_OK === "1";
  if (!typecheckAlready) {
    execFileSync("pnpm", ["typecheck"], { cwd: TS_ROOT, stdio: "pipe", timeout: 120_000 });
  }
  if (!testsAlready) {
    execFileSync("pnpm", ["test"], { cwd: TS_ROOT, stdio: "pipe", timeout: 120_000 });
  }
  return { typecheck: true, tests: true };
}

const ORDER: Array<[string, ProbeFn]> = [
  ["info", probeInfo],
  ["list", probeList],
  ["send_raw", probeSendRaw],
  ["poll", probePoll],
  ["chaos", probeChaos],
  ["render", probeRender],
  ["persist", probePersist],
  ["crash", probeCrash],
  ["serve", probeServe],
  ["contract", probeContract],
  ["tests", probeTests],
];

const SINGLE: Record<string, ProbeFn> = {
  info: probeInfo,
  list: probeList,
  send_raw: probeSendRaw,
  poll: probePoll,
  chaos: probeChaos,
  render: probeRender,
  persist: probePersist,
  crash: probeCrash,
  serve: probeServe,
  contract: probeContract,
  tests: probeTests,
};

export async function runOne(command: string): Promise<ProbeResult> {
  const fn = SINGLE[command];
  if (!fn) throw new Error(`unknown probe: ${command}`);
  return probe(fn);
}

export async function runAll(): Promise<SpikeResult> {
  const probes: Record<string, ProbeResult> = {};
  for (const [name, fn] of ORDER) {
    probes[name] = await probe(fn);
  }
  probes.webhook = {
    status: "skip",
    duration_ms: 0,
    reason: "webhook no habilitado en esta corrida; polling es el gate",
    evidence: { enable: "MPW_WEBHOOK=1 bash spikes/run.sh" },
  };

  const metrics = {
    install_s: envNumber("MPW_INSTALL_S"),
    cold_start_ms: envNumber("MPW_COLD_START_MS"),
    rss_kb: Number(probes.serve?.evidence?.rss_kb ?? 0),
    loc: envNumber("MPW_LOC"),
  };

  return {
    candidate: "ts",
    runtime: `node ${process.version}`,
    probes,
    metrics,
    summary: summarize(probes),
  };
}

export { RESULTS_DIR, SPIKES, TS_ROOT, RUN_ID };
