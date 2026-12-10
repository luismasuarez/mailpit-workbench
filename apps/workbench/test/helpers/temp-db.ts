import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDatabase, type WorkbenchDatabase } from '../../src/server/db/index';

export interface TempDatabase {
  db: WorkbenchDatabase;
  file: string;
  dir: string;
  cleanup: () => void;
}

export function createTempDatabase(): TempDatabase {
  const dir = mkdtempSync(path.join(tmpdir(), 'mpw-db-'));
  const file = path.join(dir, 'workbench.db');
  const db = openDatabase(file);

  return {
    db,
    file,
    dir,
    cleanup: () => {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
