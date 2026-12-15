import { beforeEach, expect, test } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { apiOf, claim, dodo, productOf, renew, type Dodo } from "../src/lib/payments";
import { lapsed, paid, PURCHASES_SCHEMA, recordPurchase } from "../src/lib/purchases";

const PRODUCTS = { yearly: "pdt_year", lifetime: "pdt_life" };
const NOW = Date.parse("2026-12-15T10:00:00Z");
const NEXT_YEAR = "2027-12-15T10:00:00Z";

let store: DatabaseSync;
let ada: number;
beforeEach(() => {
  // The accounts table as src/lib/db.ts makes it, with one account in it.
  store = new DatabaseSync(":memory:");
  store.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL); ${PURCHASES_SCHEMA}`);
  ada = Number(store.prepare("INSERT INTO users (email, created_at) VALUES ('ada@example.com', 0)").run().lastInsertRowid);
});

/** Dodo, knowing only the payments and subscriptions it is given. */
const knowing = (payments: Record<string, object> = {}, subscriptions: Record<string, object> = {}): Dodo => ({
  payment: async (id) => payments[id] ?? null,
  subscription: async (id) => subscriptions[id] ?? null,
});

const lifetimePaid = (extra: object = {}) => ({
  status: "succeeded",
  refund_status: null,
  subscription_id: null,
  product_cart: [{ product_id: "pdt_life", quantity: 1 }],
  metadata: { account: String(ada) },
  customer: { email: "someone@else.com" },
  ...extra,
});
const yearPaid = (extra: object = {}) => lifetimePaid({ subscription_id: "sub_1", product_cart: null, ...extra });
const running = (extra: object = {}) => ({ status: "active", product_id: "pdt_year", next_billing_date: NEXT_YEAR, ...extra });

test("a payment link says which product it sells and which of Dodo's servers knows of it", () => {
  expect(productOf("https://checkout.dodopayments.com/buy/pdt_life?quantity=1")).toBe("pdt_life");
  expect(apiOf("https://checkout.dodopayments.com/buy/pdt_life")).toBe("https://live.dodopayments.com");
  expect(apiOf("https://test.checkout.dodopayments.com/buy/pdt_life")).toBe("https://test.dodopayments.com");
});

test("Dodo is asked with our key, and an answer that is not a yes is no answer", async () => {
  const asked: [string, string][] = [];
  const send = (async (url: string, init: RequestInit) => {
    asked.push([url, new Headers(init.headers).get("Authorization") ?? ""]);
    return url.endsWith("pay_1") ? Response.json({ status: "succeeded" }) : new Response("no such payment", { status: 404 });
  }) as typeof fetch;
  const real = dodo("https://test.dodopayments.com", "our key", send);

  expect(await real.payment("pay_1")).toEqual({ status: "succeeded" });
  expect(await real.payment("pay_2")).toBeNull();
  expect(asked[0]).toEqual(["https://test.dodopayments.com/payments/pay_1", "Bearer our key"]);

  const down = dodo("https://test.dodopayments.com", "our key", (async () => Promise.reject(new Error("no network"))) as typeof fetch);
  expect(await down.subscription("sub_1")).toBeNull();
});

test("a payment Dodo says was made for the lifetime product gives the account it names the lifetime plan", async () => {
  expect(await claim(store, knowing({ pay_1: lifetimePaid() }), "pay_1", PRODUCTS)).toEqual({ email: "ada@example.com", plan: "lifetime", fresh: true });
  expect(paid(store, ada, NOW)).toEqual({ plan: "lifetime", until: null });
});

test("a payment that names no account goes to the one with the payer's address", async () => {
  await claim(store, knowing({ pay_1: lifetimePaid({ metadata: {}, customer: { email: "Ada@example.com" } }) }), "pay_1", PRODUCTS);
  expect(paid(store, ada, NOW)?.plan).toBe("lifetime");
});

test("nothing is given for a payment Dodo does not know, has not seen through, or gave the money back for", async () => {
  const payments = {
    pay_waiting: lifetimePaid({ status: "processing" }),
    pay_failed: lifetimePaid({ status: "failed" }),
    pay_back: lifetimePaid({ refund_status: "full" }),
    pay_other: lifetimePaid({ product_cart: [{ product_id: "pdt_other", quantity: 1 }] }),
    pay_nobody: lifetimePaid({ metadata: { account: "999" } }),
  };
  for (const id of ["pay_made_up", ...Object.keys(payments)]) expect(await claim(store, knowing(payments), id, PRODUCTS)).toBeNull();
  expect(paid(store, ada, NOW)).toBeNull();
});

test("part of the money back still leaves the plan", async () => {
  await claim(store, knowing({ pay_1: lifetimePaid({ refund_status: "partial" }) }), "pay_1", PRODUCTS);
  expect(paid(store, ada, NOW)?.plan).toBe("lifetime");
});

test("a payment for a year gives the yearly plan until the subscription's next billing date", async () => {
  await claim(store, knowing({ pay_1: yearPaid() }, { sub_1: running() }), "pay_1", PRODUCTS);
  expect(paid(store, ada, NOW)).toEqual({ plan: "yearly", until: Date.parse(NEXT_YEAR) });
});

test("a subscription to another product, or one that is not running, gives nothing", async () => {
  expect(await claim(store, knowing({ pay_1: yearPaid() }, { sub_1: running({ product_id: "pdt_other" }) }), "pay_1", PRODUCTS)).toBeNull();
  expect(await claim(store, knowing({ pay_1: yearPaid() }, { sub_1: running({ status: "cancelled" }) }), "pay_1", PRODUCTS)).toBeNull();
  expect(await claim(store, knowing({ pay_1: yearPaid() }), "pay_1", PRODUCTS)).toBeNull();
  expect(paid(store, ada, NOW)).toBeNull();
});

test("the same payment claimed twice changes nothing, and is fresh only once", async () => {
  const known = knowing({ pay_1: lifetimePaid() });
  expect((await claim(store, known, "pay_1", PRODUCTS))?.fresh).toBe(true);
  expect((await claim(store, known, "pay_1", PRODUCTS))?.fresh).toBe(false);
  expect(paid(store, ada, NOW)).toEqual({ plan: "lifetime", until: null });
});

test("a year that ran out and was paid for again goes on to the new date", async () => {
  const ended = Date.parse(NEXT_YEAR);
  recordPurchase(store, { id: "sub_1", userId: ada, plan: "yearly", until: ended });
  const later = "2028-12-15T10:00:00Z";

  await renew(store, knowing({}, { sub_1: running({ next_billing_date: later }) }), ada, ended + 1, PRODUCTS);
  expect(paid(store, ada, ended + 1)).toEqual({ plan: "yearly", until: Date.parse(later) });
});

test("a year that ran out and was not paid for again stays over", async () => {
  const ended = Date.parse(NEXT_YEAR);
  recordPurchase(store, { id: "sub_1", userId: ada, plan: "yearly", until: ended });

  await renew(store, knowing({}, { sub_1: running({ status: "cancelled" }) }), ada, ended + 1, PRODUCTS);
  await renew(store, knowing(), ada, ended + 1, PRODUCTS);
  expect(paid(store, ada, ended + 1)).toBeNull();
  expect(lapsed(store, ada, ended + 1)).toEqual({ id: "sub_1", until: ended });
});

test("the lifetime plan is the one shown beside a yearly one", () => {
  recordPurchase(store, { id: "sub_1", userId: ada, plan: "yearly", until: Date.parse(NEXT_YEAR) });
  recordPurchase(store, { id: "pay_1", userId: ada, plan: "lifetime", until: null });
  expect(paid(store, ada, NOW)?.plan).toBe("lifetime");
});
