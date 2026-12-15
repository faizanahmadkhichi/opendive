import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/account/account-form";
import { CardPage } from "@/components/account/card-page";
import { currentAccount } from "@/server/session";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ then?: string }> }) {
  const { then } = await searchParams;
  const plan = then === "yearly" || then === "lifetime" ? then : "";
  // Already signed in: on to the account, or to paying for the plan they chose.
  if (await currentAccount()) redirect(plan ? `/buy/${plan}` : "/account");
  return (
    <CardPage first="One account." second="Every new version.">
      <AccountForm mode="sign-up" then={plan} />
    </CardPage>
  );
}
