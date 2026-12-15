import "server-only";
import { after } from "next/server";

/**
 * Tells the people who run the site, in Slack, that something happened: a new account, a payment or
 * downloads. Without the setting (SLACK_WEBHOOK_URL in web/.env.example) it does nothing. True when
 * Slack took the message. It never throws.
 */
export async function tellSlack(text: string): Promise<boolean> {
  const url = process.env.SLACK_WEBHOOK_URL?.trim();
  if (!url) return false;
  // The three characters Slack reads as its own, so an address cannot write a link or call a channel.
  const plain = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  try {
    const answer = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: plain }), signal: AbortSignal.timeout(5000) });
    if (!answer.ok) console.error(`Slack was not told: it answered ${answer.status}`);
    return answer.ok;
  } catch (error) {
    console.error("Slack was not told:", error);
    return false;
  }
}

/** The same, after the visitor has their answer, so they never wait for Slack. Only while answering a request. */
export function notify(text: string) {
  after(() => tellSlack(text));
}
