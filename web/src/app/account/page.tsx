import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { leave } from "@/app/sign-in/actions";
import { TextPage } from "@/components/text-page";
import { currentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

/** For the signed-in visitor only: who they are, and what they have bought. */
export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  return (
    <TextPage title="Account" intro={user.email}>
      <h2>Plan</h2>
      <p>No plan yet</p>
      <form action={leave} className="pt-4">
        <button type="submit" className="btn btn-plain">
          Sign out
        </button>
      </form>
    </TextPage>
  );
}
