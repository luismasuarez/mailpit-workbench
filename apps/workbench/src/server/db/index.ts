import { mkdirSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type WorkbenchDatabase = Database.Database;

export function openDatabase(file: string): WorkbenchDatabase {
  const directory = path.dirname(file);
  mkdirSync(directory, { recursive: true });

  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');

  return db;
}
