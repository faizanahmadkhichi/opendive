import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { SESSION_COOKIE, SIGNED_IN_COOKIE } from "@/lib/cookies";
import { db } from "@/lib/db";
import { mailReady, sendMail } from "@/lib/mail";
import { notify } from "@/lib/notify";

/**
 * Sign-in without a password: a code is mailed to the address, and the right code starts a session.
 * The account is made the first time an address signs in.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const CODE_LIFE = 10 * MINUTE;
/** How many times one code may be tried, right or wrong. */
const CODE_TRIES = 5;
/** How many codes are sent in an hour. */
const CODES_PER_EMAIL = 5;
const CODES_PER_IP = 20;
const SESSION_LIFE = 30 * 24 * HOUR;

export interface User {
  id: number;
  email: string;
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

/** The same address, however it was typed. */
export const cleanEmail = (email: string) => email.trim().toLowerCase();

const isEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** In production, a site without the mail settings cannot sign anyone in. In development the code is printed instead. */
export const signInAvailable = () => mailReady() || process.env.NODE_ENV !== "production";

/** Who asks. Cloudflare, which the site sits behind, names the visitor in its own header. */
async function clientIp() {
  const sent = await headers();
  return sent.get("cf-connecting-ip") ?? sent.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

/** Mails a code to the address. Returns what went wrong, in words for the visitor, or null when it is sent. */
export async function sendCode(email: string): Promise<string | null> {
  if (!signInAvailable()) return "Sign-in is not available right now.";
  if (!isEmail(email)) return "Enter your email address.";

  const now = Date.now();
  const ip = await clientIp();
  const store = db();
  // What is past its use goes. Codes stay an hour, to count them below.
  store.prepare("DELETE FROM sign_in_codes WHERE created_at < ?").run(now - HOUR);
  store.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);

  const sent = store.prepare("SELECT COALESCE(SUM(email = ?), 0) AS toEmail, COALESCE(SUM(ip = ?), 0) AS fromIp FROM sign_in_codes").get(email, ip);
  if (Number(sent?.toEmail) >= CODES_PER_EMAIL || Number(sent?.fromIp) >= CODES_PER_IP) return "Too many codes. Try again in an hour.";

  const code = String(randomInt(1_000_000)).padStart(6, "0");
  store.prepare("INSERT INTO sign_in_codes (email, code_hash, ip, created_at, expires_at) VALUES (?, ?, ?, ?, ?)").run(email, hash(`${email}:${code}`), ip, now, now + CODE_LIFE);

  if (!mailReady()) {
    // Development only: production without the settings was turned away above.
    console.log(`Sign-in code for ${email}: ${code}`);
    return null;
  }
  try {
    await sendMail(email, `${code} is your opendive sign-in code`, `Your opendive sign-in code is ${code}\n\nIt works once, for 10 minutes. If you did not ask for it, ignore this email.\n`);
    return null;
  } catch (error) {
    console.error("The sign-in code was not sent:", error);
    return "We could not send the email. Try again.";
  }
}

/**
 * Signs the visitor in if the code is the last one sent to the address, unused and not expired.
 * Returns what went wrong, in words for the visitor, or null when they are signed in.
 */
export async function checkCode(email: string, code: string): Promise<string | null> {
  const now = Date.now();
  const store = db();
  const sent = store.prepare("SELECT id, code_hash, tries, expires_at, used_at FROM sign_in_codes WHERE email = ? ORDER BY id DESC LIMIT 1").get(email);
  if (!sent || sent.used_at !== null || Number(sent.expires_at) <= now) return "That code is wrong or has expired.";
  if (Number(sent.tries) >= CODE_TRIES) return "Too many tries. Start again for a new code.";

  // Counted before it is compared, so no try is free.
  store.prepare("UPDATE sign_in_codes SET tries = tries + 1 WHERE id = ?").run(sent.id);
  if (!timingSafeEqual(Buffer.from(hash(`${email}:${code.trim()}`)), Buffer.from(String(sent.code_hash)))) return "That code is wrong or has expired.";
  store.prepare("UPDATE sign_in_codes SET used_at = ? WHERE id = ?").run(now, sent.id);

  const made = store.prepare("INSERT INTO users (email, created_at) VALUES (?, ?) ON CONFLICT (email) DO NOTHING").run(email, now);
  if (made.changes) notify(`New account: ${email}`);
  const user = store.prepare("SELECT id FROM users WHERE email = ?").get(email);

  const token = randomBytes(32).toString("base64url");
  const expires = now + SESSION_LIFE;
  store.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(hash(token), user!.id, now, expires);

  const jar = await cookies();
  const both = { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production", expires: new Date(expires) } as const;
  jar.set(SESSION_COOKIE, token, { ...both, httpOnly: true });
  jar.set(SIGNED_IN_COOKIE, "1", both);
  return null;
}

/** The signed-in visitor, or null. Asked once per page, however many parts of the page ask. */
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const found = db().prepare("SELECT users.id, users.email FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?").get(hash(token), Date.now());
  return found ? { id: Number(found.id), email: String(found.email) } : null;
});

/** Ends the session, here and on the server. */
export async function signOut() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash(token));
  jar.delete(SESSION_COOKIE);
  jar.delete(SIGNED_IN_COOKIE);
}
