import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/account/account-form";
import { CardPage } from "@/components/account/card-page";
import { currentAccount } from "@/server/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ then?: string }> }) {
  const { then } = await searchParams;
  const plan = then === "yearly" || then === "lifetime" ? then : "";
  // Already signed in: on to the account, or to paying for the plan they chose.
  if (await currentAccount()) redirect(plan ? `/buy/${plan}` : "/account");
  return (
    <CardPage first="Welcome back." second="Sign in.">
      <AccountForm mode="sign-in" then={plan} />
    </CardPage>
  );
}
