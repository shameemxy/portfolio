import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { cleanEnv, load, scratchFolder } from "./helpers.mjs";

const { NextRequest } = await import("next/server.js");
const visitRoute = await load("app/api/visit/route.ts");
const contactRoute = await load("app/api/contact/route.ts");
const { fileStore } = await load("lib/server/file-store.ts");
const { PRESETS } = await load("lib/scoper.ts");
const options = await load("lib/intake-options.ts");

const folder = await scratchFolder();
const BROWSER = "Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537.36";
// Nothing may leave the machine while testing.
globalThis.fetch = () => assert.fail("A network request was made");
beforeEach(cleanEnv);

const visit = (headers = {}) =>
  visitRoute.POST(
    new NextRequest("http://localhost:3017/api/visit", {
      method: "POST",
      headers: { "user-agent": BROWSER, "x-forwarded-for": "203.0.113.7", host: "localhost:3017", ...headers },
    }),
  );

test("the visit reply holds only the contract's keys and nothing raw is stored", async () => {
  const response = await visit();
  const body = await response.json();
  assert.deepEqual(Object.keys(body), ["status", "ticket"]);
  assert.deepEqual(Object.keys(body.ticket), ["id", "issued", "place"]);
  assert.equal(body.status, "ok");
  assert.match(body.ticket.issued, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(body.ticket.place, null);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /sm_visitor=[0-9a-f-]{36};/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=lax/i);
  assert.match(cookie, /Max-Age=31536000/);

  const returned = await (await visit({ cookie: cookie.split(";")[0], "x-forwarded-for": "198.51.100.2" })).json();
  assert.equal(returned.ticket.id, body.ticket.id);

  for (const name of await readdir(path.join(folder, ".data"))) {
    const text = await readFile(path.join(folder, ".data", name), "utf8");
    assert.ok(!text.includes("203.0.113.7") && !text.includes("Mozilla"), name);
  }
});

test("bots, prefetch, other origins and a missing database record nothing", async () => {
  const status = async (headers) => (await (await visit(headers)).json()).status;
  assert.equal(await status({ "user-agent": "Googlebot/2.1" }), "skipped");
  assert.equal(await status({ "sec-purpose": "prefetch" }), "skipped");
  assert.equal(await status({ origin: "https://elsewhere.example" }), "refused");
  process.env.VERCEL = "1";
  process.env.VISITOR_SALT = "test-salt";
  assert.deepEqual(await (await visit({ "x-real-ip": "203.0.113.7" })).json(), { status: "unavailable" });
});

const message = {
  needs: ["build", "ai"],
  stage: "Just an idea",
  timing: "Within a month",
  name: "Asha",
  email: "asha@example.com",
  details: "A small shop site.",
  website: "",
};
const contact = (body, headers = {}) =>
  contactRoute.POST(
    new Request("http://localhost:3017/api/contact", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3017",
        host: "localhost:3017",
        "user-agent": BROWSER,
        "x-forwarded-for": "192.0.2.1",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

test("the intake options are the ones agreed", () => {
  assert.deepEqual(options.NEEDS.map((n) => [n.value, n.label]), [
    ["design", "Design it"], ["build", "Build it"], ["ai", "AI feature"], ["hire", "Hire for a role"],
  ]);
  assert.equal(options.stagesFor(["hire"]), options.HIRING_STAGES);
  assert.equal(options.stagesFor(["build"]), options.PROJECT_STAGES);
});

test("contact refuses what it should", async () => {
  const cases = [
    [{ ...message, needs: [] }, "needs"],
    [{ ...message, needs: ["paint"] }, "needs"],
    [{ ...message, stage: "Internship" }, "stage"],
    [{ ...message, needs: ["hire"] }, "stage"],
    [{ ...message, timing: "Yesterday" }, "timing"],
    [{ ...message, name: "   " }, "name"],
    [{ ...message, name: "a".repeat(81) }, "name"],
    [{ ...message, email: "asha@" }, "email"],
    [{ ...message, details: "a".repeat(4001) }, "details"],
    [{ ...message, website: "https://spam.example" }, undefined],
  ];
  for (const [body, field] of cases) {
    const response = await contact(body);
    assert.equal(response.status, 400, JSON.stringify(body).slice(0, 80));
    const reply = await response.json();
    assert.equal(reply.status, "error");
    if (field) assert.ok(reply.fields[field], field);
  }
  assert.equal((await contact("{")).status, 400);
  assert.equal((await contact({ ...message, details: "a".repeat(20000) })).status, 413);
  assert.equal((await contact(message, { origin: "https://elsewhere.example" })).status, 403);
  assert.equal((await contact(message, { origin: "" })).status, 403);
  assert.equal((await contact(message, { "content-type": "text/plain" })).status, 415);
});

test("contact saves a copy, never claims an email, then limits the sender", async () => {
  for (let i = 0; i < 4; i++) {
    const hiring = i === 0 ? { needs: ["hire"], stage: "Internship" } : {};
    const response = await contact({ ...message, ...hiring });
    assert.deepEqual(await response.json(), { status: "ok", delivery: "saved" });
  }
  // A scoper brief shares the limit. The label and timeline come from the server, not the request.
  const brief = { preset: "crm", name: "Ravi", email: "ravi@example.com", details: "<b>hi</b>", timing: "1 day" };
  assert.deepEqual(await (await contact(brief)).json(), { status: "ok", delivery: "saved" });
  assert.equal((await contact(brief)).status, 429);

  const [lead] = await fileStore.messages(1);
  const crm = PRESETS.find((p) => p.id === "crm");
  assert.deepEqual(
    [lead.name, lead.email, lead.needs, lead.stage, lead.timing, lead.details],
    ["Ravi", "ravi@example.com", "Custom CRM", "Build scoper", crm.timeline, "<b>hi</b>"],
  );
  assert.match(lead.received, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.ok(!("senderHash" in lead));
});

test("a scoper brief is checked like any other message", async () => {
  const brief = { preset: "web-app", name: "Ravi", email: "ravi@example.com", details: "" };
  for (const [body, field] of [
    [{ ...brief, preset: "yacht" }, "preset"],
    [{ ...brief, name: " " }, "name"],
    [{ ...brief, email: "ravi@" }, "email"],
    [{ ...brief, website: "https://spam.example" }, undefined],
  ]) {
    const response = await contact(body, { "x-forwarded-for": "192.0.2.50" });
    assert.equal(response.status, 400);
    if (field) assert.ok((await response.json()).fields[field], field);
  }
});
