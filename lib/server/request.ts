import { createHmac } from "node:crypto";
import { onVercel, visitorSalt } from "./env";

const LOOPBACK = new Set(["::1", "127.0.0.1", "::ffff:127.0.0.1"]);

const BOT =
  /(?<!cu)bot(?:\b|[/;_-])|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|scrap|monitor|uptime|facebookexternalhit|whatsapp\/|embedly|curl\/|wget\/|python-|axios\/|node-fetch|undici|go-http-client|okhttp|java\/|libwww|phantomjs/i;

/** The caller's address, only ever used as hash input. */
export function clientAddress(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  // Vercel sets x-real-ip itself, so a caller can't choose it there.
  const address = (onVercel() ? headers.get("x-real-ip")?.trim() : null) || forwarded || null;
  return address && LOOPBACK.has(address) ? "loopback" : address;
}

function digest(salt: string, purpose: string, ...parts: string[]): string {
  return createHmac("sha256", salt).update([purpose, ...parts].join("\0")).digest("hex");
}

/** Null when there is no address or no salt: guessing would merge unrelated people into one. */
export function deviceHash(headers: Headers): string | null {
  const salt = visitorSalt();
  const address = clientAddress(headers);
  if (!salt || !address) return null;
  return digest(salt, "visit", address, headers.get("user-agent") ?? "");
}

/** Separate purposes give separate hashes, so a message can't be joined to a visitor row. */
export function senderHashes(headers: Headers): { device: string; address: string } | null {
  const salt = visitorSalt();
  if (!salt) return null;
  const address = clientAddress(headers) ?? "unknown";
  return {
    device: digest(salt, "contact", address, headers.get("user-agent") ?? ""),
    address: digest(salt, "contact-address", address),
  };
}

export function isAutomated(headers: Headers): boolean {
  const agent = headers.get("user-agent")?.trim();
  return !agent || BOT.test(agent);
}

export function isPrefetch(headers: Headers): boolean {
  const purpose = [headers.get("sec-purpose"), headers.get("purpose"), headers.get("x-moz")].join(" ");
  return /prefetch|prerender/i.test(purpose) || headers.has("next-router-prefetch");
}

export function originMatches(headers: Headers): "same" | "missing" | "different" {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return "different";
  const origin = headers.get("origin");
  if (!origin) return "missing";
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  try {
    return new URL(origin).host === host ? "same" : "different";
  } catch {
    return "different";
  }
}

/** City and country as Vercel reports them. Locally there is nothing to report. */
export function requestPlace(headers: Headers): { city: string | null; country: string | null } {
  if (!onVercel()) return { city: null, country: null };
  const country = headers.get("x-vercel-ip-country")?.trim().toUpperCase() ?? "";
  let city = headers.get("x-vercel-ip-city") ?? "";
  try {
    city = decodeURIComponent(city);
  } catch {
    city = "";
  }
  city = city.replace(/[\p{Cc}<>]/gu, "").trim().slice(0, 80);
  return { city: city || null, country: /^[A-Z]{2}$/.test(country) ? country : null };
}

export type TextBody = { ok: true; text: string } | { ok: false; reason: "too-large" | "empty" };
export type JsonBody = { ok: true; value: unknown } | { ok: false; reason: "too-large" | "not-json" };

/** Counts bytes as they arrive, so a missing or false Content-Length can't get past the limit. */
export async function readText(request: Request, maxBytes: number): Promise<TextBody> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return { ok: false, reason: "too-large" };
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, reason: "empty" };

  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return { ok: false, reason: "too-large" };
    }
    chunks.push(value);
  }
  return { ok: true, text: Buffer.concat(chunks).toString("utf8") };
}

export async function readJson(request: Request, maxBytes: number): Promise<JsonBody> {
  const body = await readText(request, maxBytes);
  if (!body.ok) return { ok: false, reason: body.reason === "too-large" ? "too-large" : "not-json" };
  try {
    return { ok: true, value: JSON.parse(body.text) };
  } catch {
    return { ok: false, reason: "not-json" };
  }
}
