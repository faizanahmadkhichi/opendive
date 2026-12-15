import "server-only";
import { db } from "@/lib/db";
import { apiOf, dodo, productOf, renew, type Dodo, type Products } from "@/lib/payments";
import { CHECKOUT } from "@/lib/pricing";
import { lapsed, paid } from "@/lib/purchases";

/** The selling of the installer, joined to this server's settings (web/.env.example) and its database. */

/** The folder the installers are in. */
export const installersDir = () => process.env.INSTALLERS_DIR?.trim() || "data/installers";

/** The product of each plan, from its payment link. Null when the installer is not on sale. */
export const products = (): Products | null => (CHECKOUT ? { yearly: productOf(CHECKOUT.yearly), lifetime: productOf(CHECKOUT.lifetime) } : null);

/** Dodo Payments, asked with our API key: its test server when the payment links are test ones. Null when the installer is not on sale. */
export const payments = (): Dodo | null => (CHECKOUT ? dodo(apiOf(CHECKOUT.yearly), process.env.DODO_API_KEY?.trim() ?? "") : null);

/**
 * What the account has paid for today, and when its last yearly plan ran out if one did. A plan that
 * ran out is asked about at Dodo first, in case it was renewed.
 */
export async function standing(userId: number) {
  const now = Date.now();
  const [asked, plans] = [payments(), products()];
  if (asked && plans && !paid(db(), userId, now)) await renew(db(), asked, userId, now, plans);
  return { paid: paid(db(), userId, now), lapsed: lapsed(db(), userId, now)?.until ?? null };
}
