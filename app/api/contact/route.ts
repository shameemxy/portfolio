import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { contactSchema } from "@/lib/server/contact-schema";
import { emailMessage } from "@/lib/server/email";
import { underLimit } from "@/lib/server/rate-limit";
import { originMatches, readJson, senderHashes } from "@/lib/server/request";
import { getStore } from "@/lib/server/store";
import { logStoreError } from "@/lib/server/store-errors";

const MAX_BYTES = 16 * 1024;
const PER_SENDER = 5;
const PER_ADDRESS = 20;
const FIELDS = ["needs", "stage", "timing", "name", "email", "details"];

function refuse(status: number, message: string, fields?: Record<string, string>) {
  return NextResponse.json({ status: "error", message, fields }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (originMatches(request.headers) !== "same") return refuse(403, "This form only works from the site itself.");
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return refuse(415, "The message was sent in a format this form doesn't accept.");
  }

  const body = await readJson(request, MAX_BYTES);
  if (!body.ok) {
    return body.reason === "too-large"
      ? refuse(413, "That message is too long to send here.")
      : refuse(400, "The message could not be read.");
  }

  const parsed = contactSchema.safeParse(body.value);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const name = String(issue.path[0] ?? "");
      if (FIELDS.includes(name)) fields[name] ??= issue.message;
    }
    return refuse(400, "The message was not accepted. Check the details and try again.", fields);
  }

  const hashes = senderHashes(request.headers);
  if (!hashes) {
    console.error("Contact is off: set ADMIN_SECRET (16 characters or more) or VISITOR_SALT");
    return refuse(503, "The message was not sent because this form is not available right now.");
  }
  const tooMany = "That's several messages in the last hour, so this one was not sent.";
  if (!underLimit(hashes.device, PER_SENDER) || !underLimit(hashes.address, PER_ADDRESS)) return refuse(429, tooMany);

  const { website: _unused, ...message } = parsed.data;
  const id = randomUUID();
  let saved = false;
  const store = await getStore().catch((error) => {
    logStoreError("The database could not be opened", error);
    return null;
  });
  if (store) {
    try {
      const row = { id, ...message, needs: message.needs.join(", "), senderHash: hashes.device };
      if ((await store.saveMessage(row, PER_SENDER, new Date())) === "limited") return refuse(429, tooMany);
      saved = true;
    } catch (error) {
      logStoreError("Contact message could not be saved", error);
    }
  }

  const email = await emailMessage(id, message);
  if (email === "sent" && saved) await store?.markEmailed(id).catch(() => undefined);
  if (!saved && email !== "sent") {
    return refuse(503, "The message was not sent because this form is not working right now.");
  }
  return NextResponse.json(
    { status: "ok", delivery: email === "sent" ? "sent" : "saved" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
