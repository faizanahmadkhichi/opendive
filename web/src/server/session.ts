import { cookies } from "next/headers";
import { store } from "./settings";
import { SESSION_MS, type Account } from "./store";

/** Who is signed in: a cookie holds a random token, and the store knows whose it is. */

const COOKIE = "session";

/** The account this browser is signed in to, if any. */
export async function currentAccount(): Promise<Account | undefined> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? store().accountOfSession(token, Date.now()) : undefined;
}

/** Only in a form's action or a route: a page being drawn cannot set a cookie. */
export async function signInAs(accountId: string): Promise<void> {
  const token = store().startSession(accountId, Date.now());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    // Scripts never read it, other sites never send it with a form, and it only travels over https.
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MS / 1000,
    path: "/",
  });
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) store().endSession(token);
  jar.delete(COOKIE);
}
