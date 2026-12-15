"use server";

import { redirect } from "next/navigation";
import { checkPassword, hashPassword, PASSWORD_MAX, PASSWORD_MIN } from "@/server/password";
import { signInAs, signOut } from "@/server/session";
import { signInAttempts, store } from "@/server/settings";
import { tidyEmail } from "@/server/store";

/** What a form is told when it could not do what was asked. */
export type FormState = { error: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fields(form: FormData) {
  const email = tidyEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  // Where to go once signed in: on to paying for a plan, if that is what they were doing.
  const then = String(form.get("then") ?? "");
  return { email, password, next: then === "yearly" || then === "lifetime" ? `/buy/${then}` : "/account" };
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const { email, password, next } = fields(form);
  if (!EMAIL.test(email) || email.length > 254) return { error: "That does not look like an email address." };
  if (password.length < PASSWORD_MIN) return { error: `Use at least ${PASSWORD_MIN} characters for the password.` };
  if (password.length > PASSWORD_MAX) return { error: `Use at most ${PASSWORD_MAX} characters for the password.` };

  const account = store().createAccount(email, await hashPassword(password), Date.now());
  if (!account) return { error: "That address already has an account. Sign in instead." };
  await signInAs(account.id);
  redirect(next);
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const { email, password, next } = fields(form);
  const tries = signInAttempts();
  if (!tries.allowed(email, Date.now())) return { error: "Too many wrong passwords. Try again in 15 minutes." };

  const account = store().accountByEmail(email);
  if (!account || password.length > PASSWORD_MAX || !(await checkPassword(password, account.password))) {
    tries.failed(email, Date.now());
    return { error: "Wrong email address or password." };
  }
  tries.succeeded(email);
  await signInAs(account.id);
  redirect(next);
}

export async function leave(): Promise<void> {
  await signOut();
  redirect("/");
}
