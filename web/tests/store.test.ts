import { beforeEach, expect, test } from "vitest";
import { openStore, SESSION_MS, type Store } from "../src/server/store";

let store: Store;
beforeEach(() => {
  store = openStore(":memory:");
});

const YEAR = 365 * 24 * 60 * 60 * 1000;

test("an address has one account, however it is written", () => {
  const account = store.createAccount(" Ada@Example.com ", "kept", 0);
  expect(account?.email).toBe("ada@example.com");
  expect(store.createAccount("ada@example.com", "other", 0)).toBeNull();
  expect(store.accountByEmail("ADA@example.com")).toMatchObject({ id: account?.id, password: "kept" });
});

test("a session signs its account in until its time is over or it is ended", () => {
  const { id } = store.createAccount("ada@example.com", "kept", 0)!;
  const token = store.startSession(id, 1000);
  expect(store.accountOfSession(token, 2000)?.id).toBe(id);
  expect(store.accountOfSession("not a token", 2000)).toBeUndefined();
  expect(store.accountOfSession(token, 1000 + SESSION_MS)).toBeUndefined();

  const other = store.startSession(id, 1000);
  store.endSession(other);
  expect(store.accountOfSession(other, 2000)).toBeUndefined();
  expect(store.accountOfSession(token, 2000)?.id).toBe(id);
});

test("an account has paid for nothing until a purchase is written down", () => {
  const { id } = store.createAccount("ada@example.com", "kept", 0)!;
  expect(store.paid(id, 0)).toBeNull();
  store.recordPurchase({ id: "pay_1", accountId: id, plan: "lifetime", until: null });
  expect(store.paid(id, 50 * YEAR)).toEqual({ plan: "lifetime", until: null });
});

test("a yearly plan lasts until its date, and a renewal moves the date on", () => {
  const { id } = store.createAccount("ada@example.com", "kept", 0)!;
  store.recordPurchase({ id: "sub_1", accountId: id, plan: "yearly", until: YEAR });
  expect(store.paid(id, YEAR - 1)).toEqual({ plan: "yearly", until: YEAR });
  expect(store.paid(id, YEAR)).toBeNull();
  expect(store.lapsed(id, YEAR)).toEqual({ id: "sub_1", until: YEAR });

  store.recordPurchase({ id: "sub_1", accountId: id, plan: "yearly", until: 2 * YEAR });
  expect(store.paid(id, YEAR)).toEqual({ plan: "yearly", until: 2 * YEAR });
  expect(store.lapsed(id, YEAR)).toBeNull();
});

test("the lifetime plan is the one shown beside a yearly one", () => {
  const { id } = store.createAccount("ada@example.com", "kept", 0)!;
  store.recordPurchase({ id: "sub_1", accountId: id, plan: "yearly", until: YEAR });
  store.recordPurchase({ id: "pay_1", accountId: id, plan: "lifetime", until: null });
  expect(store.paid(id, 0)?.plan).toBe("lifetime");
});
