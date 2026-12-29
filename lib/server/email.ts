import { NEEDS } from "@/lib/intake-options";
import type { ContactMessage } from "./contact-schema";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => ENTITIES[character]);

export function composeEmail(message: ContactMessage) {
  const needs = message.needs.map((value) => NEEDS.find((need) => need.value === value)?.label ?? value).join(", ");
  const rows: [string, string][] = [
    ["Name", message.name],
    ["Email", message.email],
    ["Needs", needs],
    ["Stage", message.stage],
    ["Timing", message.timing],
  ];
  return {
    subject: `${needs}: ${message.name}`,
    text: `${rows.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\n${message.details}`,
    html:
      rows.map(([label, value]) => `<p><strong>${label}:</strong> ${escapeHtml(value)}</p>`).join("") +
      `<p style="white-space:pre-wrap">${escapeHtml(message.details)}</p>`,
  };
}

export async function emailMessage(id: string, message: ContactMessage): Promise<"sent" | "failed" | "off"> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.CONTACT_FROM?.trim();
  const to = process.env.CONTACT_TO?.trim();
  if (!key || !from || !to) return "off";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify({ from, to: [to], reply_to: message.email, ...composeEmail(message) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error(`Contact email was refused with status ${response.status}`);
    return response.ok ? "sent" : "failed";
  } catch {
    console.error("Contact email could not be sent");
    return "failed";
  }
}
