import "server-only";
import { createTransport } from "nodemailer";

const read = (value: string | undefined) => value?.trim() ?? "";

/** From the settings (web/.env.example), read when a mail is sent. Null unless all five are there. */
function settings() {
  const host = read(process.env.SMTP_HOST);
  const port = Number(read(process.env.SMTP_PORT));
  const user = read(process.env.SMTP_USER);
  const pass = read(process.env.SMTP_PASSWORD);
  const from = read(process.env.SMTP_FROM);
  return host && port && user && pass && from ? { host, port, user, pass, from } : null;
}

/** Whether the site can send mail. */
export const mailReady = () => settings() !== null;

/** Sends one plain mail over SMTP. Throws when it is not taken, or when the settings are missing. */
export async function sendMail(to: string, subject: string, text: string) {
  const smtp = settings();
  if (!smtp) throw new Error("The SMTP settings are missing");
  // Port 465 is encrypted from the first byte. Any other port must switch to encryption before the password is sent.
  const secure = smtp.port === 465;
  // A visitor is waiting: a mail server that does not answer is given up on in seconds, not minutes.
  const patience = { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 };
  const transport = createTransport({ host: smtp.host, port: smtp.port, secure, requireTLS: !secure, auth: { user: smtp.user, pass: smtp.pass }, ...patience });
  await transport.sendMail({ from: smtp.from, to, subject, text });
}
