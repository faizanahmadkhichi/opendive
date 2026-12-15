import { redirect } from "next/navigation";
import { claim } from "@/server/payments";
import { payments, products, store } from "@/server/settings";

/**
 * Where the checkout sends a buyer back to, with the id of their payment in the address. Anyone can
 * open this address with any id, so Dodo Payments is asked whether it was paid, and the plan goes to
 * the account the payment itself names.
 */
export async function GET(request: Request) {
  const paymentId = new URL(request.url).searchParams.get("payment_id") ?? "";
  const [dodo, plans] = [payments(), products()];
  if (!paymentId || !dodo || !plans) redirect("/account");

  const account = await claim(store(), dodo, paymentId, plans);
  console.log(`payments: ${paymentId} ${account ? `gave ${account.email} a plan` : "is not confirmed"}`);
  redirect(account ? "/account" : `/account?unconfirmed=${encodeURIComponent(paymentId)}`);
}
