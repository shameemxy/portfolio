import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "sm_admin";
export const SESSION_SECONDS = 8 * 60 * 60;

/** Null closes the admin page: there is no secret, or it is too short to be safe. */
export function adminSecret(): string | null {
  const secret = process.env.ADMIN_SECRET?.trim() ?? "";
  return secret.length >= 16 ? secret : null;
}

const sha256 = (text: string) => createHash("sha256").update(text).digest();
const sign = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");
/** Digests first, so the comparison takes the same time whatever was typed. */
const same = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));

export const passwordMatches = (secret: string, typed: string) => same(secret, typed.trim());

export const addressKey = (secret: string, address: string) => sign(secret, `admin-try:v1:${address}`);

export function makeSession(secret: string, now = Date.now()): string {
  const expiry = Math.floor(now / 1000) + SESSION_SECONDS;
  return `${expiry}.${sign(secret, `admin-session:v1:${expiry}`)}`;
}

export function validSession(secret: string, value: string | undefined, now = Date.now()): boolean {
  const match = /^(\d{1,12})\.([0-9a-f]{64})$/.exec(value ?? "");
  if (!match) return false;
  const expiry = Number(match[1]);
  return expiry > now / 1000 && same(match[2], sign(secret, `admin-session:v1:${match[1]}`));
}
