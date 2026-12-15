"use server";

import { redirect } from "next/navigation";
import { checkCode, cleanEmail, sendCode, signOut } from "@/lib/auth";
import { checkCaptcha } from "@/lib/captcha";

/** Where the sign-in form is: no address yet, or a code sent to one. */
export interface SignInState {
  email?: string;
  sent?: boolean;
  error?: string;
}

/** Both steps of the form. With a code it signs in and opens the account page; without one it mails a code, to a visitor who ticked the robot checkbox where there is one. */
export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const email = cleanEmail(String(form.get("email") ?? ""));
  const code = form.get("code");

  if (code === null) {
    // Google's checkbox puts its token in the form under this name.
    const error = (await checkCaptcha(String(form.get("g-recaptcha-response") ?? ""))) ?? (await sendCode(email));
    return error ? { email, error } : { email, sent: true };
  }
  const error = await checkCode(email, String(code));
  if (error) return { email, sent: true, error };
  redirect("/account");
}

export async function leave() {
  await signOut();
  redirect("/sign-in");
}
