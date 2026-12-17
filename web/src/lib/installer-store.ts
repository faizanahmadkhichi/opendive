import "server-only";
import { createReadStream, statSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { bucket, remembered } from "@/lib/bucket";
import { installersIn, newest } from "@/lib/installers";

/** Where the installers are, from this server's settings (web/.env.example). */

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

/** An installer's contents, and how many bytes they are when that is known. */
export async function openInstaller(file: string): Promise<{ body: ReadableStream; size: string | null }> {
  if (store) return store.open(file);
  // The folder is a setting, known only while running: the build is told not to look for the files.
  const path = join(/*turbopackIgnore: true*/ installersDir(), file);
  return { size: String(statSync(/*turbopackIgnore: true*/ path).size), body: Readable.toWeb(createReadStream(/*turbopackIgnore: true*/ path)) as ReadableStream };
}
