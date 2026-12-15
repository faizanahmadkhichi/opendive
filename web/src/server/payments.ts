import type { Account, Plan, Store } from "./store";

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

/**
 * Gives an account the plan a payment bought, once Dodo says it was paid and not given back. The
 * account is the one our link to the checkout named, or else the one with the payer's address, so it
 * does not matter who is signed in, or whether anyone is. Asked twice, it changes nothing.
 */
export async function claim(store: Store, dodo: Dodo, paymentId: string, products: Products): Promise<Account | null> {
  const payment = await dodo.payment(paymentId);
  if (payment?.status !== "succeeded" || payment.refund_status === "full") return null;
  const account = store.account(text(payment.metadata?.account)) ?? store.accountByEmail(text(payment.customer?.email));
  if (!account) return null;

  const subscriptionId = text(payment.subscription_id);
  if (subscriptionId) {
    const until = paidUntil(await dodo.subscription(subscriptionId), products);
    if (until === null) return null;
    store.recordPurchase({ id: subscriptionId, accountId: account.id, plan: "yearly", until });
    return account;
  }

  const cart = Array.isArray(payment.product_cart) ? payment.product_cart : [];
  if (!cart.some((item) => text(item?.product_id) === products.lifetime)) return null;
  store.recordPurchase({ id: paymentId, accountId: account.id, plan: "lifetime", until: null });
  return account;
}

/**
 * A yearly plan that has run out may have been paid for again since: Dodo renews it without telling
 * us. Asks about the account's last one, and moves its date on when it was.
 */
export async function renew(store: Store, dodo: Dodo, accountId: string, now: number, products: Products): Promise<void> {
  const lapsed = store.lapsed(accountId, now);
  if (!lapsed) return;
  const until = paidUntil(await dodo.subscription(lapsed.id), products);
  if (until !== null && until > lapsed.until) store.recordPurchase({ id: lapsed.id, accountId, plan: "yearly", until });
}
