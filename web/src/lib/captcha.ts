/**
 * Google's "I'm not a robot" checkbox (reCAPTCHA v2) in front of the form that mails a sign-in code
 * and of each download.
 * Only where both keys are set (RECAPTCHA_SITE_KEY and RECAPTCHA_SECRET_KEY in web/.env.example):
 * without them both work as if there were none.
 */

const VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";
/** The visitor waits for Google's answer, so not for long. */
const DEADLINE = 4000;

function keys() {
  const site = process.env.RECAPTCHA_SITE_KEY?.trim();
  const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();
  return site && secret ? { site, secret } : null;
}

/** What the page needs to show the checkbox. Empty: there is none. */
export const captchaSiteKey = () => keys()?.site ?? "";

/**
 * Asks Google whether the box was ticked by a person. Each token is good for one check. Returns what
 * went wrong, in words for the visitor, or null when it passed or there is no checkbox.
 */
export async function checkCaptcha(token: string, ask: typeof fetch = fetch): Promise<string | null> {
  const secret = keys()?.secret;
  if (!secret) return null;
  if (!token) return "Tick the box to show you're not a robot.";

  let answer: { success?: unknown; "error-codes"?: unknown };
  try {
    const got = await ask(VERIFY_URL, { method: "POST", body: new URLSearchParams({ secret, response: token }), signal: AbortSignal.timeout(DEADLINE) });
    answer = await got.json();
  } catch (error) {
    // Letting everyone in meanwhile would make it useless: a robot only has to wait.
    console.error("reCAPTCHA could not be checked:", error);
    return "We could not check that you're not a robot. Try again in a minute.";
  }
  if (answer?.success === true) return null;

  const problems = Array.isArray(answer?.["error-codes"]) ? answer["error-codes"].map(String) : [];
  if (problems.some((problem) => problem.includes("secret"))) console.error("Google refuses RECAPTCHA_SECRET_KEY:", problems);
  return "The robot check did not pass or has expired. Tick the box again.";
}
