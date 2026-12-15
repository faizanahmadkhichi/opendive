import { redirect } from "next/navigation";
import { CHECKOUT } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";
import { currentAccount } from "@/server/session";
import { standing } from "@/server/settings";

/**
 * The way to the checkout. It goes through here so the payment names the account that pays: when the
 * buyer comes back (/paid), Dodo Payments tells us that name, and that is how the account gets its plan.
 */
export async function GET(request: Request, { params }: RouteContext<"/buy/[plan]">) {
  const { plan } = await params;
  if (!CHECKOUT || (plan !== "yearly" && plan !== "lifetime")) redirect("/#pricing");

  const account = await currentAccount();
  if (!account) redirect(`/sign-up?then=${plan}`);
  // Nothing more to sell to someone who has it for good.
  if ((await standing(account.id)).paid?.plan === "lifetime") redirect("/account");

  // While developing, come back to this computer and not to the real site.
  const home = process.env.NODE_ENV === "production" ? SITE_URL : new URL(request.url).origin;
  const checkout = new URL(CHECKOUT[plan]);
  checkout.searchParams.set("quantity", "1");
  checkout.searchParams.set("email", account.email);
  checkout.searchParams.set("disableEmail", "true");
  checkout.searchParams.set("metadata_account", account.id);
  // Dodo adds the payment's id to this address when it sends the buyer back.
  checkout.searchParams.set("redirect_url", `${home}/paid`);
  redirect(checkout.toString());
}
