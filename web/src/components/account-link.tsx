"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { SIGNED_IN_COOKIE } from "@/lib/cookies";

/** The cookie changes only when a page is opened, and then this is drawn again: there is nothing to listen to. */
const never = () => () => undefined;
const signedIn = () => document.cookie.split("; ").includes(`${SIGNED_IN_COOKIE}=1`);

/**
 * "Sign in", or "Account" for a signed-in visitor. The browser decides, from a cookie the page can
 * read, so the pages themselves stay the same for everyone and are built once.
 */
export function AccountLink({ className }: { className: string }) {
  const account = useSyncExternalStore(never, signedIn, () => false);
  return (
    <Link href={account ? "/account" : "/sign-in"} className={className}>
      {account ? "Account" : "Sign in"}
    </Link>
  );
}
