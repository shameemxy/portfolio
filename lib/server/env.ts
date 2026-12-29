const DEV_ONLY_SALT = "local-development-only";

export function onVercel(): boolean {
  return Boolean(process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_REGION);
}

/** Null means the salt is missing on Vercel, where hashing without a secret one is not allowed. */
export function visitorSalt(): string | null {
  const salt = process.env.VISITOR_SALT?.trim();
  if (salt) return salt;
  return onVercel() ? null : DEV_ONLY_SALT;
}
