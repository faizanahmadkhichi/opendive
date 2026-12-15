import "server-only";

const BREVO = "https://api.brevo.com/v3";

/** From the settings (web/.env.example), read when a mail is sent. */
const key = () => process.env.BREVO_API_KEY?.trim() ?? "";

/** Whether the site can send mail. */
export const mailReady = () => key() !== "";

/** Asks Brevo. A visitor is waiting: a server that does not answer is given up on in seconds. */
async function brevo(path: string, body?: unknown) {
  const response = await fetch(`${BREVO}${path}`, {
    method: body ? "POST" : "GET",
    headers: { "api-key": key(), accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Brevo answered ${response.status} to ${path}: ${await response.text()}`);
  return response.json();
}

interface Sender {
  name: string;
  email: string;
}

let sender: Promise<Sender> | undefined;

/**
 * Who the mail comes from: the address in the settings, which must be a verified sender of the account.
 * Without one, the account's first verified sender, asked for once. A failure is asked again.
 */
function from(): Promise<Sender> {
  const email = process.env.BREVO_SENDER?.trim();
  if (email) return Promise.resolve({ name: "opendive", email });
  sender ??= brevo("/senders")
    .then(({ senders }: { senders?: (Sender & { active: boolean })[] }) => {
      const first = senders?.find((one) => one.active);
      if (!first) throw new Error("The Brevo account has no verified sender");
      return { name: first.name, email: first.email };
    })
    .catch((error) => {
      sender = undefined;
      throw error;
    });
  return sender;
}

/** Sends one plain mail through Brevo. Throws when it is not taken, or when the key is missing. */
export async function sendMail(to: string, subject: string, text: string) {
  if (!mailReady()) throw new Error("BREVO_API_KEY is missing");
  await brevo("/smtp/email", { sender: await from(), to: [{ email: to }], subject, textContent: text });
}
