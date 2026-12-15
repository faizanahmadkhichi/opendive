import type { Spent } from "@/lib/desktop";

export const NOTHING: Spent = { dollars: 0, tokens: 0 };

export function add(one: Spent, other: Spent): Spent {
  return { dollars: one.dollars + other.dollars, tokens: one.tokens + other.tokens };
}

/** One answer can cost a small part of a cent, so more than two decimals are shown where there are any. */
const MONEY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 6 });
const COUNT = new Intl.NumberFormat("en-US");

/** "$0.0213", "12,340 tokens" where the provider names no price, both for a mix, or "" for nothing. */
export function spentText({ dollars, tokens }: Spent): string {
  return [dollars > 0 && MONEY.format(dollars), tokens > 0 && `${COUNT.format(tokens)} tokens`].filter(Boolean).join(" and ");
}
