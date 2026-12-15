"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp } from "@/app/account/actions";

const MODES = {
  "sign-in": { action: signIn, button: "Sign in", password: "current-password", other: { href: "/sign-up", ask: "No account yet?", label: "Create one" } },
  "sign-up": { action: signUp, button: "Create account", password: "new-password", other: { href: "/sign-in", ask: "Have an account?", label: "Sign in" } },
} as const;

/** An email address and a password: to sign in, or to make the account. `then` is the plan being bought, if one is. */
export function AccountForm({ mode, then = "" }: { mode: keyof typeof MODES; then?: string }) {
  const { action, button, password, other } = MODES[mode];
  const [state, submit, pending] = useActionState(action, undefined);

  return (
    <form action={submit} className="space-y-4">
      <input type="hidden" name="then" value={then} />
      <label className="block text-sm font-medium">
        Email
        <input className="field mt-1.5" type="email" name="email" autoComplete="email" required autoFocus />
      </label>
      <label className="block text-sm font-medium">
        Password
        <input className="field mt-1.5" type="password" name="password" autoComplete={password} required minLength={mode === "sign-up" ? 8 : undefined} />
      </label>
      {state && (
        <p role="alert" className="arrive rounded-lg bg-danger-soft px-3 py-2 text-[13px] text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-ink w-full">
        {button}
      </button>
      <p className="text-center text-[13px] text-muted-foreground">
        {other.ask}{" "}
        <Link href={then ? `${other.href}?then=${then}` : other.href} className="text-foreground underline underline-offset-3">
          {other.label}
        </Link>
      </p>
    </form>
  );
}
