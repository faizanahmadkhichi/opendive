import type { DatabaseSync } from "node:sqlite";
import { lapsed, recordPurchase, type Plan } from "./purchases";

/**
 * Whether a payment was made is asked of Dodo Payments itself. The checkout sends the buyer back with
 * the payment's id, which anyone could make up, so nothing is given until Dodo says it was paid.
 */

/** The product of each plan at Dodo. Nothing else sold from the same Dodo account counts. */
export type Products = Record<Plan, string>;

/** The product a payment link is for: the last part of `https://…/buy/<product id>`. */
export const productOf = (checkoutUrl: string) => new URL(checkoutUrl).pathname.split("/").filter(Boolean).pop() ?? "";

/** Where Dodo answers questions about payments made through this payment link: its test server, or the real one. */
export const apiOf = (checkoutUrl: string) => (new URL(checkoutUrl).hostname.startsWith("test.") ? "https://test.dodopayments.com" : "https://live.dodopayments.com");

/** The parts of Dodo's answers that are read. They came over the network, so nothing in them is taken for granted. */
interface Payment {
  status?: unknown;
  refund_status?: unknown;
  subscription_id?: unknown;
  product_cart?: unknown;
  metadata?: { account?: unknown } | null;
  customer?: { email?: unknown } | null;
}
interface Subscription {
  status?: unknown;
  product_id?: unknown;
  next_billing_date?: unknown;
}

/** What is asked of Dodo. Each answer is null when Dodo knows no such thing or could not be asked. */
export interface Dodo {
  payment(id: string): Promise<Payment | null>;
  subscription(id: string): Promise<Subscription | null>;
}

/** Dodo over the network, with the account's API key. `send` is the way out, so a test can stand in for it. */
export function dodo(api: string, key: string, send: typeof fetch = fetch): Dodo {
  async function ask(path: string, id: string) {
    try {
      const response = await send(`${api}/${path}/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
      return response.ok ? ((await response.json()) as object | null) : null;
    } catch {
      return null;
    }
  }
  return { payment: (id) => ask("payments", id), subscription: (id) => ask("subscriptions", id) };
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Until when a subscription to the yearly product is paid, or null when it is not one, or not running. */
function paidUntil(subscription: Subscription | null, products: Products): number | null {
  const until = Date.parse(text(subscription?.next_billing_date));
  return subscription?.status === "active" && subscription.product_id === products.yearly && !Number.isNaN(until) ? until : null;
}

/** What a claimed payment gave, and to whom. `fresh` is false when it had been claimed before. */
export interface Claimed {
  email: string;
  plan: Plan;
  fresh: boolean;
}

/**
 * Gives an account the plan a payment bought, once Dodo says it was paid and not given back. The
 * account is the one our link to the checkout named, or else the one with the payer's address, so it
 * does not matter who is signed in, or whether anyone is. Asked twice, it changes nothing.
 */
export async function claim(db: DatabaseSync, dodo: Dodo, paymentId: string, products: Products): Promise<Claimed | null> {
  const payment = await dodo.payment(paymentId);
  if (payment?.status !== "succeeded" || payment.refund_status === "full") return null;
  const user =
    db.prepare("SELECT id, email FROM users WHERE id = ?").get(Number(text(payment.metadata?.account)) || 0) ??
    db.prepare("SELECT id, email FROM users WHERE email = ?").get(text(payment.customer?.email).trim().toLowerCase());
  if (!user) return null;
  const [userId, email] = [Number(user.id), String(user.email)];

  const subscriptionId = text(payment.subscription_id);
  if (subscriptionId) {
    const until = paidUntil(await dodo.subscription(subscriptionId), products);
    if (until === null) return null;
    return { email, plan: "yearly", fresh: recordPurchase(db, { id: subscriptionId, userId, plan: "yearly", until }) };
  }

  const cart = Array.isArray(payment.product_cart) ? payment.product_cart : [];
  if (!cart.some((item) => text(item?.product_id) === products.lifetime)) return null;
  return { email, plan: "lifetime", fresh: recordPurchase(db, { id: paymentId, userId, plan: "lifetime", until: null }) };
}

/**
 * A yearly plan that has run out may have been paid for again since: Dodo renews it without telling
 * us. Asks about the account's last one, and moves its date on when it was.
 */
export async function renew(db: DatabaseSync, dodo: Dodo, userId: number, now: number, products: Products): Promise<void> {
  const over = lapsed(db, userId, now);
  if (!over) return;
  const until = paidUntil(await dodo.subscription(over.id), products);
  if (until !== null && until > over.until) recordPurchase(db, { id: over.id, userId, plan: "yearly", until });
}
