import type { DatabaseSync } from "node:sqlite";
import type { System } from "./installers";

/**
 * How many times the installers were downloaded, in the same SQLite file as the accounts (src/lib/db.ts).
 * Nothing about who downloaded is kept. Every function is given the database, so a test can hand it one of its own.
 */

/** One row for each download. `told` is 1 once Slack has been told of it. */
export const DOWNLOADS_SCHEMA = `
  CREATE TABLE IF NOT EXISTS downloads (
    id INTEGER PRIMARY KEY,
    system TEXT NOT NULL,
    version TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    told INTEGER NOT NULL DEFAULT 0
  );
`;

/** How long downloads are gathered, from the first one, before one message tells of them all. */
export const GATHER_MS = 10 * 60 * 1000;

export function recordDownload(db: DatabaseSync, system: System, version: string, now: number) {
  db.prepare("INSERT INTO downloads (system, version, created_at) VALUES (?, ?, ?)").run(system, version, now);
}

/** The total so far, in words, and the last download it covers. Null when Slack has been told of them all. */
export function news(db: DatabaseSync): { text: string; last: number } | null {
  const { total, fresh, last } = db.prepare("SELECT COUNT(*) AS total, SUM(told = 0) AS fresh, MAX(id) AS last FROM downloads").get()!;
  return fresh ? { text: `Total downloads: ${total}`, last: Number(last) } : null;
}

/**
 * Gives back a function to call after each download. The first call starts the wait, and those during
 * it join the same message. Downloads that `tell` could not pass on, or that a restart of the server
 * cut off, stay in the database and go with the next message.
 */
export function gathered(db: () => DatabaseSync, tell: (text: string) => Promise<boolean>) {
  let waiting = false;
  return () => {
    if (waiting) return;
    waiting = true;
    setTimeout(async () => {
      waiting = false;
      try {
        const found = news(db());
        if (found && (await tell(found.text))) db().prepare("UPDATE downloads SET told = 1 WHERE id <= ?").run(found.last);
      } catch (error) {
        console.error("The downloads were not told of:", error);
      }
    }, GATHER_MS);
  };
}
