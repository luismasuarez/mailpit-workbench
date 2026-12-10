import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, describe, it } from "vitest";
import { claimExpiredJob, migrate, openDb } from "../src/lib/db";
import { renderTemplate, sha256 } from "../src/lib/render";
import { summarize, type ProbeResult } from "../src/lib/result";

describe("render determinista", () => {
  it("escapa variables y produce el mismo hash en dos pasadas", () => {
    const template = "<p>{{message}}</p><span>{{now}}</span>";
    const context = {
      message: "<script>alert(1)</script>",
      now: "2026-12-10T00:00:00Z",
    };
    const first = renderTemplate(template, context);
    const second = renderTemplate(template, context);
    expect(first).toBe(second);
    expect(first).toContain("&lt;script&gt;");
    expect(first).not.toContain("<script>");
    expect(sha256(first)).toBe(sha256(second));
  });
});

describe("sqlite", () => {
  it("migra, inserta en una transacción y reclama un lease vencido", () => {
    const dir = mkdtempSync(join(tmpdir(), "mpw-spike-"));
    const dbPath = join(dir, "test.db");
    const db = openDb(dbPath);
    migrate(db);

    const insert = db.prepare("INSERT INTO messages (mailpit_id, created_at) VALUES (?, ?)");
    const transaction = db.transaction((rows: Array<[string, string]>) => {
      for (const row of rows) insert.run(row[0], row[1]);
    });
    transaction.immediate(
      Array.from({ length: 1_000 }, (_, index) => [
        `mp_${index}`,
        `2026-12-10T00:00:${String(index % 60).padStart(2, "0")}Z`,
      ]),
    );
    const count = (db.prepare("SELECT count(*) AS count FROM messages").get() as {
      count: number;
    }).count;
    expect(count).toBe(1_000);

    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO runs (id, status, created_at, updated_at) VALUES (?, ?, ?, ?)",
    ).run("run-1", "queued", now, now);
    db.prepare(
      `INSERT INTO jobs (id, run_id, status, run_after, attempts, lease_expires_at)
       VALUES (?, ?, 'running', ?, 0, ?)`,
    ).run("job-1", "run-1", now, new Date(Date.now() - 1_000).toISOString());
    const claimed = claimExpiredJob(db, "test");
    expect(claimed?.id).toBe("job-1");

    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("resultado", () => {
  it("cuenta pass, fail, skip y error por separado", () => {
    const probes: Record<string, ProbeResult> = {
      a: { status: "pass", duration_ms: 1 },
      b: { status: "skip", duration_ms: 0 },
      c: { status: "fail", duration_ms: 2 },
      d: { status: "error", duration_ms: 3 },
    };
    expect(summarize(probes)).toEqual({ pass: 1, fail: 1, skip: 1, error: 1 });
  });
});
