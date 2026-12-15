import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { claim } from "@/lib/payments";
import { payments, products } from "@/lib/plan";
import { INSTALLER_PRICE } from "@/lib/pricing";

/**
 * Where the checkout sends a buyer back to, with the id of their payment in the address. Anyone can
 * open this address with any id, so Dodo Payments is asked whether it was paid, and the plan goes to
 * the account the payment itself names.
 */
export async function GET(request: Request) {
  const paymentId = new URL(request.url).searchParams.get("payment_id") ?? "";
  const [dodo, plans] = [payments(), products()];
  if (!paymentId || !dodo || !plans) redirect("/account");

  const claimed = await claim(db(), dodo, paymentId, plans);
  // Once for each payment: opening this address again says nothing more.
  if (claimed?.fresh) notify(`Payment: ${claimed.email} bought the ${claimed.plan} plan ($${INSTALLER_PRICE[claimed.plan]})`);
  redirect(claimed ? "/account" : `/account?unconfirmed=${encodeURIComponent(paymentId)}`);
}
