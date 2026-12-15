import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { standing } from "@/lib/plan";
import { CHECKOUT, FREE_FOR_NOW } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";

/**
 * The way to the checkout. It goes through here so the payment names the account that pays: when the
 * buyer comes back (/paid), Dodo Payments tells us that name, and that is how the account gets its plan.
 */
export async function GET(request: Request, { params }: { params: Promise<{ plan: string }> }) {
  // Nothing is sold while it is free: the account page has the download.
  if (FREE_FOR_NOW) redirect("/account");

  const { plan } = await params;
  if (!CHECKOUT || (plan !== "yearly" && plan !== "lifetime")) redirect("/#pricing");

  // Signed out: sign in first, and choose the plan on the account page.
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  // Nothing more to sell to someone who has it for good.
  if ((await standing(user.id)).paid?.plan === "lifetime") redirect("/account");

  // While developing, come back to this computer and not to the real site.
  const home = process.env.NODE_ENV === "production" ? SITE_URL : new URL(request.url).origin;
  const checkout = new URL(CHECKOUT[plan]);
  checkout.searchParams.set("quantity", "1");
  checkout.searchParams.set("email", user.email);
  checkout.searchParams.set("disableEmail", "true");
  checkout.searchParams.set("metadata_account", String(user.id));
  // Dodo adds the payment's id to this address when it sends the buyer back.
  checkout.searchParams.set("redirect_url", `${home}/paid`);
  redirect(checkout.toString());
}
