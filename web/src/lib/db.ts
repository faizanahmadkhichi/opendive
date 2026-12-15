import "server-only";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DOWNLOADS_SCHEMA } from "@/lib/downloads";
import { PURCHASES_SCHEMA } from "@/lib/purchases";

/**
 * Accounts, what each has paid for (src/lib/purchases.ts) and the downloads (src/lib/downloads.ts) are kept in one SQLite file on the server (DATABASE_PATH in web/.env.example).
 * Every time is in milliseconds. A code and a session are stored as a hash, never as themselves.
 */
const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sign_in_codes (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    ip TEXT NOT NULL,
    tries INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS sign_in_codes_email ON sign_in_codes (email);

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
`;

const held = globalThis as typeof globalThis & { opendiveDb?: DatabaseSync };

/** The database, opened on first use. Kept across the reloads of `next dev`, so the file is opened once. */
export function db(): DatabaseSync {
  if (!held.opendiveDb) {
    // The path is a setting, known only while running: the build is told not to look for the file.
    const path = resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH?.trim() || "data/opendive.db");
    mkdirSync(dirname(path), { recursive: true });
    const opened = new DatabaseSync(path);
    opened.exec(SCHEMA);
    opened.exec(PURCHASES_SCHEMA);
    opened.exec(DOWNLOADS_SCHEMA);
    held.opendiveDb = opened;
  }
  return held.opendiveDb;
}
