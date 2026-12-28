import { connect } from "node:tls";
import { createTransport } from "nodemailer";

/** Both are secrets of the Cloudflare project. The password is an app password, which can only be made for this. */
type Env = { GMAIL_USER?: string; GMAIL_APP_PASSWORD?: string };

const GMAIL = { host: "smtp.gmail.com", port: 465, servername: "smtp.gmail.com" };

const answer = (status: number) => new Response(null, { status });

/**
 * Sends the feedback form to our own mailbox. Cloudflare Pages runs this file at /api/feedback.
 * shortcut: a robot that looks at the form closely can still fill the mailbox, add Cloudflare Turnstile when one does.
 */
export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return answer(403);
  const form = await request.formData().catch(() => null);
  const field = (name: string) => {
    const value = form?.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  // People do not see this field, so only a robot fills it in. It should think that it worked.
  if (field("website")) return answer(204);

  const message = field("message");
  const email = field("email");
  // Twice what the form allows, because a line break counts as two here.
  if (!message || message.length > 10_000) return answer(400);
  if (email && (email.length > 254 || !/^[^\s@,;:<>()"]+@[^\s@,;:<>()"]+$/.test(email))) return answer(400);

  const { GMAIL_USER: user, GMAIL_APP_PASSWORD: pass } = env;
  if (!user || !pass) {
    console.error("GMAIL_USER or GMAIL_APP_PASSWORD is not set.");
    return answer(503);
  }
  try {
    await createTransport({
      service: "gmail",
      auth: { user, pass },
      // Nodemailer looks up the address itself and connects to the bare IP, which fails on Cloudflare (ESOCKET).
      getSocket: (_options, callback) => callback(null, { connection: connect(GMAIL), secured: true }),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    }).sendMail({ from: user, to: user, replyTo: email || undefined, subject: "Vi-monkey feedback", text: message });
  } catch (error) {
    console.error("Gmail did not take the message.", error);
    // The reason in short, such as "EAUTH 535" for a wrong password.
    const { code, responseCode } = error as { code?: string; responseCode?: number };
    return new Response(`${code} ${responseCode}`, { status: 502 });
  }
  return answer(204);
}
