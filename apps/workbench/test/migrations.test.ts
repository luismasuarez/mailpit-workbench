import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../src/server/db/index';
import { runMigrations } from '../src/server/db/migrate';

const cleanup: Array<() => void> = [];

afterEach(() => {
  while (cleanup.length > 0) {
    cleanup.pop()?.();
  }
});

function setup(): { dir: string; migrations: string; dbFile: string } {
  const dir = mkdtempSync(path.join(tmpdir(), 'mpw-migrations-'));
  const migrations = path.join(dir, 'migrations');
  const dbFile = path.join(dir, 'workbench.db');
  mkdirSync(migrations);
  cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, migrations, dbFile };
}

describe('runMigrations', () => {
  it('applies migrations once and records them', () => {
    const { migrations, dbFile } = setup();
    writeFileSync(
      path.join(migrations, '0001_init.sql'),
      'CREATE TABLE things (id INTEGER PRIMARY KEY);',
    );
    const db = openDatabase(dbFile);

    const first = runMigrations(db, migrations, dbFile);
    expect(first.applied).toEqual(['0001_init']);

    const rows = db.prepare('SELECT version FROM schema_migrations').all() as Array<{
      version: string;
    }>;
    expect(rows).toEqual([{ version: '0001_init' }]);

    const second = runMigrations(db, migrations, dbFile);
    expect(second.applied).toEqual([]);
    db.close();
  });

  it('backs up a populated database before a pending migration', () => {
    const { migrations, dbFile } = setup();
    writeFileSync(
      path.join(migrations, '0001_init.sql'),
      'CREATE TABLE things (id INTEGER PRIMARY KEY);',
    );
    const db = openDatabase(dbFile);
    runMigrations(db, migrations, dbFile);
    db.prepare('INSERT INTO things (id) VALUES (1)').run();

    writeFileSync(
      path.join(migrations, '0002_add_name.sql'),
      'ALTER TABLE things ADD COLUMN name TEXT;',
    );
    const result = runMigrations(db, migrations, dbFile);

    expect(result.applied).toEqual(['0002_add_name']);
    expect(result.backupPath).toBeDefined();
    expect(existsSync(result.backupPath ?? '')).toBe(true);
    expect(db.prepare('SELECT id FROM things').all()).toEqual([{ id: 1 }]);
    db.close();
  });

  it('rejects a changed migration', () => {
    const { migrations, dbFile } = setup();
    const file = path.join(migrations, '0001_init.sql');
    writeFileSync(file, 'CREATE TABLE things (id INTEGER PRIMARY KEY);');
    const db = openDatabase(dbFile);
    runMigrations(db, migrations, dbFile);

    writeFileSync(file, 'CREATE TABLE things (id INTEGER PRIMARY KEY, name TEXT);');
    expect(() => runMigrations(db, migrations, dbFile)).toThrow(/changed after being applied/);
    db.close();
  });
});
