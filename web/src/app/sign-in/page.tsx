import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TextPage } from "@/components/text-page";
import { currentUser, signInAvailable } from "@/lib/auth";
import { captchaSiteKey } from "@/lib/captcha";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in", alternates: { canonical: "/sign-in" } };

/** No password: a code by email. The first sign-in makes the account. */
export default async function SignInPage() {
  if (await currentUser()) redirect("/account");
  return (
    <TextPage title="Sign in" intro="We email you a code. No password.">
      {signInAvailable() ? <SignInForm captchaKey={captchaSiteKey()} /> : <p>Sign-in is not available right now.</p>}
    </TextPage>
  );
}
