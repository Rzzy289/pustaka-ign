import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const SERVER_DIR = __dirname;
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(__dirname, 'data');
export const UPLOAD_DIR = path.join(__dirname, 'uploads');
export const COVER_DIR = path.join(UPLOAD_DIR, 'covers');
export const REPORT_DIR = path.join(UPLOAD_DIR, 'reports');
export const BACKUP_DIR = path.join(__dirname, 'backups');
export const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(DATA_DIR, 'perpustakaan.db');

for (const dir of [DATA_DIR, UPLOAD_DIR, COVER_DIR, REPORT_DIR, BACKUP_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

export function all(sql, ...params) {
  return db.prepare(sql).all(...params);
}

export function get(sql, ...params) {
  return db.prepare(sql).get(...params);
}

export function run(sql, ...params) {
  return db.prepare(sql).run(...params);
}

export function transaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identity_number TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'guru', 'siswa')),
      class_major TEXT,
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_code TEXT NOT NULL UNIQUE,
      isbn TEXT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      publisher TEXT,
      publish_year INTEGER,
      category TEXT NOT NULL,
      shelf_location TEXT,
      total_stock INTEGER NOT NULL DEFAULT 0,
      available_stock INTEGER NOT NULL DEFAULT 0,
      cover_path TEXT,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS borrowings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
      requested_at TEXT,
      borrow_date TEXT,
      due_date TEXT,
      return_date TEXT,
      loan_days INTEGER,
      status TEXT NOT NULL DEFAULT 'Menunggu Pengambilan',
      fine_amount INTEGER NOT NULL DEFAULT 0,
      fine_paid INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS queues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      loan_days INTEGER,
      status TEXT NOT NULL DEFAULT 'Menunggu',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS pkl_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author_name TEXT NOT NULL,
      graduation_year INTEGER NOT NULL,
      major TEXT NOT NULL,
      company_name TEXT NOT NULL,
      company_field TEXT,
      supervisor_name TEXT,
      abstract TEXT,
      file_path TEXT NOT NULL,
      views INTEGER NOT NULL DEFAULT 0,
      uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS free_letters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      letter_number TEXT NOT NULL UNIQUE,
      verification_code TEXT NOT NULL UNIQUE,
      purpose TEXT NOT NULL DEFAULT 'Pengambilan ijazah',
      snapshot TEXT NOT NULL,
      issued_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      issued_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_borrowings_user ON borrowings(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_borrowings_book ON borrowings(book_id, status);
    CREATE INDEX IF NOT EXISTS idx_borrowings_due ON borrowings(due_date, status);
    CREATE INDEX IF NOT EXISTS idx_reports_major ON pkl_reports(major);
    CREATE INDEX IF NOT EXISTS idx_reports_company ON pkl_reports(company_name);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_queue_unique
      ON queues(book_id, user_id) WHERE status = 'Menunggu';
  `);

  const borrowingColumns = all('PRAGMA table_info(borrowings)').map((column) => column.name);
  if (!borrowingColumns.includes('loan_days')) {
    db.exec('ALTER TABLE borrowings ADD COLUMN loan_days INTEGER;');
  }

  const queueColumns = all('PRAGMA table_info(queues)').map((column) => column.name);
  if (!queueColumns.includes('loan_days')) {
    db.exec('ALTER TABLE queues ADD COLUMN loan_days INTEGER;');
  }
}

export function getSettings() {
  const rows = all('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export function getSetting(key, fallback = null) {
  const row = get('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : fallback;
}

export function setSettings(values) {
  const stmt = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );
  for (const [key, value] of Object.entries(values)) {
    stmt.run(String(key), String(value));
  }
}

export function markOverdueBorrowings() {
  run(
    `UPDATE borrowings
        SET status = 'Terlambat'
      WHERE status = 'Dipinjam'
        AND due_date IS NOT NULL
        AND date(due_date) < date('now', 'localtime')`,
  );
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    identity_number: user.identity_number,
    full_name: user.full_name,
    role: user.role,
    class_major: user.class_major,
    is_active: Boolean(user.is_active),
    created_at: user.created_at,
  };
}

export function createBackup() {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  const stamp = new Date()
    .toLocaleString('sv-SE', { hour12: false })
    .replace(/[: ]/g, '-')
    .replace(',', '');
  const filename = `perpustakaan-${stamp}.db`;
  const destination = path.join(BACKUP_DIR, filename);
  fs.copyFileSync(DB_PATH, destination);
  return {
    filename,
    path: destination,
    size: fs.statSync(destination).size,
  };
}
