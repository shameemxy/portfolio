import { createHmac } from "node:crypto";
import { adminSecret } from "./admin-auth";

const DEV_ONLY_SALT = "local-development-only";

export function onVercel(): boolean {
  return Boolean(process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_REGION);
}

/**
 * VISITOR_SALT if set, otherwise a value derived from ADMIN_SECRET, so the secret itself is never the salt.
 * Null means neither is available on Vercel, where hashing without a secret salt is not allowed.
 */
export function visitorSalt(): string | null {
  const salt = process.env.VISITOR_SALT?.trim();
  if (salt) return salt;
  const secret = adminSecret();
  if (secret) return createHmac("sha256", secret).update("visitor-salt:v1").digest("hex");
  return onVercel() ? null : DEV_ONLY_SALT;
}
