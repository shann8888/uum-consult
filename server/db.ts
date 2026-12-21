import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DEMO_FILE = resolve('data/demo.sqlite');
export function openDatabase(file = process.env.DATA_FILE || DEMO_FILE) {
  if (file !== ':memory:') mkdirSync(dirname(resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
  try {
    migrate(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function atomic<T>(db: DatabaseSync, work: () => T) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = work();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function migrate(db: DatabaseSync) {
  const folder = resolve('database/migrations');
  const migrations = readdirSync(folder).filter((file) => /^\d{3}-[a-z-]+\.sql$/.test(file)).sort();
  if (!migrations.length) throw new Error('No migrations found. Start from the project root.');
  db.exec('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY) STRICT');
  for (const name of migrations) {
    atomic(db, () => {
      if (db.prepare('SELECT 1 FROM migrations WHERE name = ?').get(name)) return;
      db.exec(readFileSync(resolve(folder, name), 'utf8'));
      db.prepare('INSERT INTO migrations VALUES (?)').run(name);
    });
  }
}

export function isBusy(error: unknown) {
  return error instanceof Error && 'errcode' in error && typeof error.errcode === 'number' && (error.errcode & 255) === 5;
}
