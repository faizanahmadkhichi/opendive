import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** Passwords are never kept: only what scrypt makes of them, with a salt of their own. */

/** The shortest and longest password taken. The longest keeps a huge one from tying up the server. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

const KEY_BYTES = 64;

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, KEY_BYTES, (error, key) => (error ? reject(error) : resolve(key))));

/** What is kept in place of the password: `scrypt$salt$key`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await derive(password, salt)).toString("base64")}`;
}

/** Whether `password` is the one `kept` was made from. */
export async function checkPassword(password: string, kept: string): Promise<boolean> {
  const [kind, salt, key] = kept.split("$");
  if (kind !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64");
  const given = await derive(password, Buffer.from(salt, "base64"));
  return expected.length === given.length && timingSafeEqual(expected, given);
}
