import "server-only";
import { createReadStream, statSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { currentUser } from "@/lib/auth";
import { bucket, remembered } from "@/lib/bucket";
import { db } from "@/lib/db";
import { installersIn, newest } from "@/lib/installers";
import { apiOf, dodo, productOf, renew, type Dodo, type Products } from "@/lib/payments";
import { CHECKOUT, FREE_FOR_NOW } from "@/lib/pricing";
import { lapsed, paid } from "@/lib/purchases";

/** The selling of the installer, joined to this server's settings (web/.env.example) and its database. */

const setting = (name: string) => process.env[name]?.trim() ?? "";

/** How long the list of installers is remembered: a new version is on the site within this time. */
const LIST_KEPT_MS = 5 * 60 * 1000;

const r2 = { endpoint: setting("S3_ENDPOINT_URL"), name: setting("STORAGE_BUCKET"), id: setting("S3_ACCESS_KEY_ID"), secret: setting("S3_SECRET_ACCESS_KEY") };
/** The bucket the installers are in. Null unless all four settings are there: then they are in the folder. */
const store = Object.values(r2).every(Boolean) ? remembered(bucket(r2.endpoint, r2.name, r2), LIST_KEPT_MS) : null;

/** The folder the installers are in when there is no bucket. */
const installersDir = () => setting("INSTALLERS_DIR") || "data/installers";

/** The newest installer for each system. */
export const installers = async () => (store ? newest(await store.list()) : installersIn(installersDir()));

/** Where to send a visitor who may not have the installer. Null when they may: they have paid, or it is free. */
export async function turnedAway(): Promise<string | null> {
  if (FREE_FOR_NOW) return null;
  const user = await currentUser();
  if (!user) return "/sign-in";
  return (await standing(user.id)).paid ? null : "/account";
}

/** An installer's contents, and how many bytes they are when that is known. */
export async function openInstaller(file: string): Promise<{ body: ReadableStream; size: string | null }> {
  if (store) return store.open(file);
  // The folder is a setting, known only while running: the build is told not to look for the files.
  const path = join(/*turbopackIgnore: true*/ installersDir(), file);
  return { size: String(statSync(/*turbopackIgnore: true*/ path).size), body: Readable.toWeb(createReadStream(/*turbopackIgnore: true*/ path)) as ReadableStream };
}

/** The product of each plan, from its payment link. Null when the installer is not on sale. */
export const products = (): Products | null => (CHECKOUT ? { yearly: productOf(CHECKOUT.yearly), lifetime: productOf(CHECKOUT.lifetime) } : null);

/** Dodo Payments, asked with our API key: its test server when the payment links are test ones. Null when the installer is not on sale. */
export const payments = (): Dodo | null => (CHECKOUT ? dodo(apiOf(CHECKOUT.yearly), process.env.DODO_API_KEY?.trim() ?? "") : null);

/**
 * What the account has paid for today, and when its last yearly plan ran out if one did. A plan that
 * ran out is asked about at Dodo first, in case it was renewed.
 */
export async function standing(userId: number) {
  const now = Date.now();
  const [asked, plans] = [payments(), products()];
  if (asked && plans && !paid(db(), userId, now)) await renew(db(), asked, userId, now, plans);
  return { paid: paid(db(), userId, now), lapsed: lapsed(db(), userId, now)?.until ?? null };
}
