import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { captchaSiteKey, checkCaptcha } from "../src/lib/captcha";

beforeEach(() => {
  vi.stubEnv("RECAPTCHA_SITE_KEY", "site-key");
  vi.stubEnv("RECAPTCHA_SECRET_KEY", "secret-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Google, answering every check with this. */
const google = (answer: object) => vi.fn(async () => Response.json(answer)) as unknown as typeof fetch;
const nobody = vi.fn(async () => {
  throw new Error("Google was asked");
}) as unknown as typeof fetch;

test("without both keys there is no checkbox, and nothing is asked of Google", async () => {
  vi.stubEnv("RECAPTCHA_SECRET_KEY", "");
  expect(captchaSiteKey()).toBe("");
  expect(await checkCaptcha("", nobody)).toBeNull();
});

test("with both keys the page gets the site key, never the secret", () => {
  expect(captchaSiteKey()).toBe("site-key");
});

test("a box left unticked is turned away without asking Google", async () => {
  expect(await checkCaptcha("", nobody)).toMatch(/Tick the box/);
});

test("a ticked box passes, and Google is sent the secret with the token", async () => {
  const ask = google({ success: true });
  expect(await checkCaptcha("token", ask)).toBeNull();
  const [url, sent] = vi.mocked(ask).mock.calls[0];
  expect(url).toBe("https://www.google.com/recaptcha/api/siteverify");
  expect(String(sent?.body)).toBe("secret=secret-key&response=token");
});

test("a token Google does not accept is turned away", async () => {
  expect(await checkCaptcha("token", google({ success: false, "error-codes": ["timeout-or-duplicate"] }))).toMatch(/did not pass/);
});

test("nobody gets in while Google cannot be reached", async () => {
  const down = vi.fn(async () => {
    throw new Error("down");
  }) as unknown as typeof fetch;
  expect(await checkCaptcha("token", down)).toMatch(/could not check/);
});
