import Database from "better-sqlite3";
import { rmSync } from "node:fs";

export type DB = Database.Database;

export function openDb(path: string, reset = true): DB {
  if (reset) {
    for (const suffix of ["", "-wal", "-shm"]) {
      rmSync(`${path}${suffix}`, { force: true });
    }
  }
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.pragma("foreign_keys = ON");
  return db;
}

export function migrate(db: DB): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      status TEXT NOT NULL,
      run_after TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      lease_owner TEXT,
      lease_expires_at TEXT
    );
    CREATE INDEX IF NOT EXISTS jobs_pending_idx ON jobs(status, run_after);
    CREATE TABLE IF NOT EXISTS assertions (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY,
      mailpit_id TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS messages_created_idx ON messages(created_at DESC);
    INSERT OR IGNORE INTO schema_migrations(version, applied_at)
      VALUES (1, datetime('now'));
  `);
}

export function claimExpiredJob(
  db: DB,
  owner: string,
  leaseMs = 30_000,
): { id: string } | undefined {
  const now = new Date();
  const statement = db.prepare(`
    UPDATE jobs
       SET status = 'running',
           lease_owner = ?,
           lease_expires_at = ?
     WHERE id = (
       SELECT id
         FROM jobs
        WHERE status IN ('pending', 'running')
          AND lease_expires_at IS NOT NULL
          AND lease_expires_at <= ?
        ORDER BY run_after
        LIMIT 1
     )
     RETURNING id
  `);
  return statement.get(
    owner,
    new Date(now.getTime() + leaseMs).toISOString(),
    now.toISOString(),
  ) as { id: string } | undefined;
}
