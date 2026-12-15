import { createHash, randomBytes, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

/**
 * Everything the site remembers, in one SQLite file: the accounts, who is signed in, and what was paid
 * for. Times are milliseconds since 1970. Nothing here knows of the network or of the framework.
 */

export type Plan = "yearly" | "lifetime";

export interface Account {
  id: string;
  email: string;
}

/** What an account has paid for. `until` is null when it lasts for good. */
export interface Paid {
  plan: Plan;
  until: number | null;
}

/** How long someone stays signed in. */
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  -- One row for each thing paid for. Its id is the payment's for the lifetime plan, and the
  -- subscription's for the yearly plan, which each renewal moves on.
  CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    plan TEXT NOT NULL,
    until INTEGER
  );
`;

/** Only the hash of a session's token is kept, so a copy of the file signs nobody in. */
const hashed = (token: string) => createHash("sha256").update(token).digest("hex");

/** An email address as it is kept and compared: without spaces around it, in small letters. */
export const tidyEmail = (email: string) => email.trim().toLowerCase();

export type Store = ReturnType<typeof openStore>;

/** Opens the file at `path`, making it and its tables when they are not there. ":memory:" keeps nothing. */
export function openStore(path: string) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);

  return {
    /** Null when the address already has an account. */
    createAccount(email: string, password: string, now: number): Account | null {
      const account = { id: randomUUID(), email: tidyEmail(email) };
      const { changes } = db.prepare("INSERT OR IGNORE INTO accounts (id, email, password, created_at) VALUES (?, ?, ?, ?)").run(account.id, account.email, password, now);
      return changes ? account : null;
    },

    /** The account and its hashed password, to check a sign-in against. */
    accountByEmail(email: string): (Account & { password: string }) | undefined {
      return db.prepare("SELECT id, email, password FROM accounts WHERE email = ?").get(tidyEmail(email)) as (Account & { password: string }) | undefined;
    },

    account(id: string): Account | undefined {
      return db.prepare("SELECT id, email FROM accounts WHERE id = ?").get(id) as Account | undefined;
    },

    /** Signs the account in, and gives the token its browser keeps. */
    startSession(accountId: string, now: number): string {
      const token = randomBytes(32).toString("base64url");
      db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
      db.prepare("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)").run(hashed(token), accountId, now + SESSION_MS);
      return token;
    },

    /** Who the token signs in, unless its time is over. */
    accountOfSession(token: string, now: number): Account | undefined {
      return db
        .prepare("SELECT a.id, a.email FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?")
        .get(hashed(token), now) as Account | undefined;
    },

    endSession(token: string): void {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashed(token));
    },

    /** Writes down a purchase, or moves on the one with the same id. Told twice, it changes nothing. */
    recordPurchase(purchase: { id: string; accountId: string; plan: Plan; until: number | null }): void {
      db.prepare(
        "INSERT INTO purchases (id, account_id, plan, until) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET account_id = excluded.account_id, plan = excluded.plan, until = excluded.until",
      ).run(purchase.id, purchase.accountId, purchase.plan, purchase.until);
    },

    /** What the account has paid for and can still use: the lifetime plan before a yearly one. */
    paid(accountId: string, now: number): Paid | null {
      const row = db
        .prepare("SELECT plan, until FROM purchases WHERE account_id = ? AND (until IS NULL OR until > ?) ORDER BY until IS NULL DESC, until DESC LIMIT 1")
        .get(accountId, now) as Paid | undefined;
      return row ?? null;
    },

    /** The account's last yearly plan that ran out, if it has one that did: its subscription, and when. */
    lapsed(accountId: string, now: number): { id: string; until: number } | null {
      const row = db.prepare("SELECT id, until FROM purchases WHERE account_id = ? AND until <= ? ORDER BY until DESC LIMIT 1").get(accountId, now) as { id: string; until: number } | undefined;
      return row ?? null;
    },

    close(): void {
      db.close();
    },
  };
}
