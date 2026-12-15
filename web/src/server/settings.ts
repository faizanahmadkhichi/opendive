import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { CHECKOUT } from "@/lib/pricing";
import { attempts } from "./attempts";
import { apiOf, dodo, productOf, renew, type Dodo, type Products } from "./payments";
import { openStore, type Store } from "./store";

/** What the server is told when it starts (web/.env.example), and the one store and one count of wrong passwords it keeps. */

const read = (value: string | undefined) => value?.trim() ?? "";

/** The SQLite file with the accounts. */
export const accountsFile = () => read(process.env.ACCOUNTS_FILE) || "data/accounts.db";

/** The folder the installers are in. */
export const installersDir = () => read(process.env.INSTALLERS_DIR) || "data/installers";

/** Dodo Payments, asked with our API key: its test server when the payment links are test ones. Null when the installer is not on sale. */
export const payments = (): Dodo | null => (CHECKOUT ? dodo(apiOf(CHECKOUT.yearly), read(process.env.DODO_API_KEY)) : null);

/** The product of each plan, from its payment link. Null when the installer is not on sale. */
export const products = (): Products | null => (CHECKOUT ? { yearly: productOf(CHECKOUT.yearly), lifetime: productOf(CHECKOUT.lifetime) } : null);

// Kept on the process, not the module: while developing, a changed file is loaded again.
const kept = globalThis as { opendiveStore?: Store; opendiveAttempts?: ReturnType<typeof attempts> };

export function store(): Store {
  if (!kept.opendiveStore) {
    mkdirSync(dirname(accountsFile()), { recursive: true });
    kept.opendiveStore = openStore(accountsFile());
  }
  return kept.opendiveStore;
}

/**
 * What the account has paid for today, and when its last yearly plan ran out if one did. A plan that
 * ran out is asked about at Dodo first, in case it was renewed.
 */
export async function standing(accountId: string) {
  const now = Date.now();
  const [dodo, plans] = [payments(), products()];
  if (dodo && plans && !store().paid(accountId, now)) await renew(store(), dodo, accountId, now, plans);
  return { paid: store().paid(accountId, now), lapsed: store().lapsed(accountId, now)?.until ?? null };
}

export const signInAttempts = () => (kept.opendiveAttempts ??= attempts());
