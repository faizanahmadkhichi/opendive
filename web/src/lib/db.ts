import "server-only";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DOWNLOADS_SCHEMA } from "@/lib/downloads";

/** The downloads (src/lib/downloads.ts) are counted in one SQLite file on the server (DATABASE_PATH in web/.env.example). */
const held = globalThis as typeof globalThis & { opendiveDb?: DatabaseSync };

/** The database, opened on first use. Kept across the reloads of `next dev`, so the file is opened once. */
export function db(): DatabaseSync {
  if (!held.opendiveDb) {
    // The path is a setting, known only while running: the build is told not to look for the file.
    const path = resolve(/*turbopackIgnore: true*/ process.env.DATABASE_PATH?.trim() || "data/opendive.db");
    mkdirSync(dirname(path), { recursive: true });
    const opened = new DatabaseSync(path);
    opened.exec("PRAGMA journal_mode = WAL");
    opened.exec(DOWNLOADS_SCHEMA);
    held.opendiveDb = opened;
  }
  return held.opendiveDb;
}
