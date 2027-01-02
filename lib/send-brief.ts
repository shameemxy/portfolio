/** Sends a brief from the browser: a saved copy through /api/contact, then the email through EmailJS. */
import { site } from "@/lib/site";

/** The variable names the EmailJS template reads. */
export type TemplateParams = {
  from_name: string;
  from_email: string;
  project_type: string;
  scope_summary: string;
  message: string;
};

export type Outcome =
  /** EmailJS accepted the message. */
  | { status: "sent" }
  /** The email did not go. href opens it in the visitor's own mail app. */
  | { status: "fallback"; href: string; saved: boolean }
  /** The server turned the message down, so it was not emailed either. */
  | { status: "refused"; message: string; fields: Record<string, string> };

export const PRIVACY = "Sending saves a copy in my database and emails it to me through EmailJS.";

export const sentLine = (email: string) => `Brief sent — I'll reply to ${email} within 24–48 hours`;

/** Mail apps cut off or refuse very long links. */
const MAILTO_MESSAGE = 1200;

export function mailtoHref(p: TemplateParams): string {
  const characters = Array.from(p.message);
  const message =
    characters.length > MAILTO_MESSAGE ? `${characters.slice(0, MAILTO_MESSAGE).join("")} [shortened]` : p.message;
  const subject = `${p.project_type}: ${p.from_name}`;
  const body = `${message}\n\n${p.scope_summary}\n\n${p.from_name}\n${p.from_email}`;
  return `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

async function emailjsSend(params: TemplateParams): Promise<boolean> {
  // Written out in full so the build can put the values in.
  const serviceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID?.trim();
  const templateId = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY?.trim();
  if (!serviceId || !templateId || !publicKey) return false;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { send } = await import("@emailjs/browser");
    const reply = await Promise.race([
      send(serviceId, templateId, params, { publicKey }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), 15_000);
      }),
    ]);
    return reply.status === 200;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function sendBrief(
  record: Record<string, unknown>,
  params: TemplateParams,
  deliver: (params: TemplateParams) => Promise<boolean> = emailjsSend,
): Promise<Outcome> {
  let saved = false;
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(8000),
    });
    const body: { status?: string; message?: string; fields?: Record<string, string> } = await response.json();
    saved = response.ok && body.status === "ok";
    // A refusal (bad input, rate limit) stops here. A server that is broken does not.
    if (response.status >= 400 && response.status < 500) {
      return { status: "refused", message: body.message || "That didn't send.", fields: body.fields ?? {} };
    }
  } catch {
    // No saved copy. The email is still worth trying.
  }

  const sent = await deliver(params).catch(() => false);
  return sent ? { status: "sent" } : { status: "fallback", href: mailtoHref(params), saved };
}
