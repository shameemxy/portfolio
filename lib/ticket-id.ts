/** Server side only. The same visitor always gets the same ticket number. */
import { createHash } from "node:crypto";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const sha256 = (text: string) => createHash("sha256").update(text).digest();

export function ticketId(visitorId: string): string {
  const body = Array.from(sha256(`ticket:v1:${visitorId}`).subarray(0, 11), (byte) => ALPHABET[byte % 32]).join("");
  const code = body + ALPHABET[sha256(`check:v1:${body}`)[0] % 32];
  return `SM-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`;
}
