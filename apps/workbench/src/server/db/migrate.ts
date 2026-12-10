import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { WorkbenchDatabase } from './index.js';

interface AppliedMigration {
  version: string;
  checksum: string;
}

interface MigrationFile {
  version: string;
  checksum: string;
  sql: string;
}

export interface MigrationResult {
  applied: string[];
  backupPath?: string;
}

function checksum(sql: string): string {
  return createHash('sha256').update(sql).digest('hex');
}

function loadMigrations(migrationsDir: string): MigrationFile[] {
  if (!existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }

  return readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => {
      const sql = readFileSync(path.join(migrationsDir, file), 'utf8');
      return {
        version: file.slice(0, -'.sql'.length),
        checksum: checksum(sql),
        sql,
      };
    });
}

function hasUserTables(db: WorkbenchDatabase): boolean {
  const row = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'schema_migrations' LIMIT 1",
    )
    .get();

  return row !== undefined;
}

function backupDatabase(db: WorkbenchDatabase, dbPath: string): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = `${dbPath}.bak-${stamp}`;
  db.prepare('VACUUM INTO ?').run(backupPath);
  return backupPath;
}

export function runMigrations(
  db: WorkbenchDatabase,
  migrationsDir: string,
  dbPath: string,
): MigrationResult {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare('SELECT version, checksum FROM schema_migrations')
    .all() as AppliedMigration[];
  const applied = new Map(appliedRows.map((row) => [row.version, row.checksum]));
  const migrations = loadMigrations(migrationsDir);

  for (const migration of migrations) {
    const previous = applied.get(migration.version);
    if (previous !== undefined && previous !== migration.checksum) {
      throw new Error(
        `Migration ${migration.version} changed after being applied; create a new migration instead`,
      );
    }
  }

  const pending = migrations.filter((migration) => !applied.has(migration.version));
  if (pending.length === 0) {
    return { applied: [] };
  }

  const shouldBackup = dbPath !== ':memory:' && hasUserTables(db);
  const backupPath = shouldBackup ? backupDatabase(db, dbPath) : undefined;

  const insert = db.prepare(
    'INSERT INTO schema_migrations (version, checksum, applied_at) VALUES (?, ?, ?)',
  );
  const appliedAt = new Date().toISOString();

  for (const migration of pending) {
    const apply = db.transaction(() => {
      db.exec(migration.sql);
      insert.run(migration.version, migration.checksum, appliedAt);
    });
    apply();
  }

  return {
    applied: pending.map((migration) => migration.version),
    ...(backupPath === undefined ? {} : { backupPath }),
  };
}
