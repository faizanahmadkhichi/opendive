import type { DatabaseSync } from "node:sqlite";

/**
 * What each account has paid for, in the same SQLite file as the accounts (src/lib/db.ts). Times are
 * in milliseconds. Every function is given the database, so a test can hand it one of its own.
 */

export type Plan = "yearly" | "lifetime";

/** What an account has paid for. `until` is null when it lasts for good. */
export interface Paid {
  plan: Plan;
  until: number | null;
}

/**
 * One row for each thing paid for. Its id is the payment's for the lifetime plan, and the
 * subscription's for the yearly plan, whose date each renewal moves on.
 */
export const PURCHASES_SCHEMA = `
  CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    plan TEXT NOT NULL,
    until INTEGER
  );
`;

/** Writes down a purchase, or moves on the one with the same id. True when it was not known before. */
export function recordPurchase(db: DatabaseSync, purchase: { id: string; userId: number; plan: Plan; until: number | null }): boolean {
  const known = db.prepare("SELECT 1 FROM purchases WHERE id = ?").get(purchase.id);
  db.prepare("INSERT INTO purchases (id, user_id, plan, until) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET user_id = excluded.user_id, plan = excluded.plan, until = excluded.until").run(
    purchase.id,
    purchase.userId,
    purchase.plan,
    purchase.until,
  );
  return !known;
}

/** What the account has paid for and can still use: the lifetime plan before a yearly one. */
export function paid(db: DatabaseSync, userId: number, now: number): Paid | null {
  const row = db.prepare("SELECT plan, until FROM purchases WHERE user_id = ? AND (until IS NULL OR until > ?) ORDER BY until IS NULL DESC, until DESC LIMIT 1").get(userId, now);
  return row ? { plan: row.plan as Plan, until: row.until === null ? null : Number(row.until) } : null;
}

/** The account's last yearly plan that ran out, if it has one that did: its subscription, and when. */
export function lapsed(db: DatabaseSync, userId: number, now: number): { id: string; until: number } | null {
  const row = db.prepare("SELECT id, until FROM purchases WHERE user_id = ? AND until <= ? ORDER BY until DESC LIMIT 1").get(userId, now);
  return row ? { id: String(row.id), until: Number(row.until) } : null;
}
