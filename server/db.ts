import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const dataDir = path.resolve(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'deluxecare.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('client', 'admin')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY,
    case_code TEXT UNIQUE NOT NULL,
    client_id TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    urgency TEXT NOT NULL CHECK(urgency IN ('Standard', 'Priority', 'Critical')),
    callback_phone TEXT NOT NULL,
    description TEXT NOT NULL,
    desired_outcome TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Submitted', 'Under Review', 'Active Resolution', 'Awaiting Client', 'Resolved')),
    team_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(client_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS case_messages (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_role TEXT NOT NULL CHECK(sender_role IN ('client', 'admin')),
    sender_name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(case_id) REFERENCES cases(id) ON DELETE CASCADE,
    FOREIGN KEY(sender_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS callback_requests (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    summary TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Contacted', 'Closed')),
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_cases_client_id ON cases(client_id);
  CREATE INDEX IF NOT EXISTS idx_case_messages_case_id ON case_messages(case_id);
`);

const defaultSettings: Array<[string, string]> = [
  ['hotline_phone', '+91 80 3588 9513'],
  ['hotline_hours', '24/7 Urgent Dispatch · Mon–Sun'],
  ['support_email', 'deluxecare047@gmail.com'],
  ['gate_version', '1'],
];

const insertDefaultSetting = db.prepare(
  'INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)'
);
const nowIso = new Date().toISOString();
for (const [key, value] of defaultSettings) {
  insertDefaultSetting.run(key, value, nowIso);
}

db.prepare(
  "UPDATE settings SET value = ?, updated_at = ? WHERE key = 'hotline_phone' AND value = ?"
).run('+91 80 3588 9513', nowIso, '+1 (800) 555-0194');

export function getSetting(key: string): string | null {
  const row = db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    `INSERT INTO settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, new Date().toISOString());
}
