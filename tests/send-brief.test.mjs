/** What the browser does with a brief: save a copy, email it, fall back to a mail link. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { cleanEnv, load } from "./helpers.mjs";

const { sendBrief, mailtoHref, sentLine } = await load("lib/send-brief.ts");
const { run } = await load("components/terminal/commands.ts");

const params = {
  from_name: "Asha",
  from_email: "asha@example.com",
  project_type: "Custom CRM",
  scope_summary: "Stack: a & b",
  message: "Hello?",
};

let reply;
globalThis.fetch = async (url) => {
  assert.equal(url, "/api/contact");
  if (reply instanceof Error) throw reply;
  return Response.json(reply.body, { status: reply.status });
};
beforeEach(() => {
  cleanEnv();
  reply = { status: 200, body: { status: "ok", delivery: "saved" } };
});

const delivery = (result) => {
  const calls = [];
  const deliver = async (sent) => (calls.push(sent), result);
  return { calls, deliver };
};

test("sent only when the email service accepted it, with the five template names", async () => {
  const email = delivery(true);
  assert.deepEqual(await sendBrief({}, params, email.deliver), { status: "sent" });
  assert.deepEqual(Object.keys(email.calls[0]), ["from_name", "from_email", "project_type", "scope_summary", "message"]);
});

test("a server or network failure does not block the email", async () => {
  for (const broken of [{ status: 503, body: { status: "error" } }, new Error("offline")]) {
    reply = broken;
    assert.deepEqual(await sendBrief({}, params, delivery(true).deliver), { status: "sent" });
  }
});

test("a failed email keeps the saved copy and offers a mail link", async () => {
  const outcome = await sendBrief({}, params, delivery(false).deliver);
  assert.deepEqual(outcome, { status: "fallback", saved: true, href: mailtoHref(params) });
  reply = new Error("offline");
  assert.equal((await sendBrief({}, params, delivery(false).deliver)).saved, false);
});

test("without the EmailJS values the real sender goes straight to the mail link", async () => {
  const outcome = await sendBrief({}, params);
  assert.equal(outcome.status, "fallback");
  assert.match(outcome.href, /^mailto:shameem\.ixe@gmail\.com\?subject=Custom%20CRM%3A%20Asha&body=Hello%3F/);
  assert.ok(outcome.href.includes("a%20%26%20b"));
});

test("a refusal by the server stops the email", async () => {
  reply = { status: 429, body: { status: "error", message: "Too many." } };
  const email = delivery(true);
  assert.deepEqual(await sendBrief({}, params, email.deliver), { status: "refused", message: "Too many.", fields: {} });
  assert.equal(email.calls.length, 0);
});

test("a long message still makes a usable mail link, and the confirmation names the address", () => {
  assert.ok(mailtoHref({ ...params, message: "x".repeat(4000) }).length < 2000);
  assert.equal(sentLine("a@b.co"), "Brief sent — I'll reply to a@b.co within 24–48 hours");
});

test("the classic commands answer, and ticket opens its own mode", () => {
  for (const word of ["help", "projects", "stack", "resume", "clear"]) {
    assert.ok(run(word, null).lines.every((line) => line.kind !== "error"), word);
  }
  assert.equal(run("ticket", null).action.type, "ticket");
});
