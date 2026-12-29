/** What happens on Vercel while variables are missing, and what the deploy relies on. */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { neonConfig } from "@neondatabase/serverless";
import { cleanEnv, load, python, root } from "./helpers.mjs";

const { NextRequest } = await import("next/server.js");
const visitRoute = await load("app/api/visit/route.ts");
const contactRoute = await load("app/api/contact/route.ts");
const sessionRoute = await load("app/api/admin/session/route.ts");
const { adminView } = await load("lib/server/admin-view.ts");
const { visitorSalt } = await load("lib/server/env.ts");
const { getStore } = await load("lib/server/store.ts");
const { site } = await load("lib/site.ts");

const SECRET = "test-only-secret-0123456789";
const BROWSER = "Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537.36";

let emails = [];
let logs = [];
let address = 0;
// Stand-ins for Resend and for Neon: nothing here leaves the machine.
globalThis.fetch = async (url, init) => {
  assert.equal(String(url), "https://api.resend.com/emails");
  emails.push(JSON.parse(init.body));
  return new Response("{}", { status: 200 });
};
neonConfig.fetchFunction = async () =>
  new Response(JSON.stringify({ message: 'relation "site_visitors" does not exist', code: "42P01" }), { status: 400 });
console.error = (...parts) => logs.push(parts.join(" "));

beforeEach(() => {
  cleanEnv();
  process.env.VERCEL = "1";
  emails = [];
  logs = [];
  address += 1;
});

const headers = (extra) => ({
  origin: "https://site.example",
  host: "site.example",
  "user-agent": BROWSER,
  "x-real-ip": `198.51.100.${address}`,
  ...extra,
});
const visit = async () =>
  (await visitRoute.POST(new NextRequest("https://site.example/api/visit", { method: "POST", headers: headers() }))).json();
const contact = () =>
  contactRoute.POST(
    new Request("https://site.example/api/contact", {
      method: "POST",
      headers: headers({ "content-type": "application/json" }),
      body: JSON.stringify({
        needs: ["build"], stage: "Just an idea", timing: "Within a month",
        name: "Asha", email: "asha@example.com", details: "",
      }),
    }),
  );
const signIn = () =>
  sessionRoute.POST(
    new Request("https://site.example/api/admin/session", {
      method: "POST",
      headers: headers({ "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ password: SECRET }).toString(),
    }),
  );

test("the salt is derived from the admin secret and is not the secret", () => {
  assert.equal(visitorSalt(), null);
  process.env.ADMIN_SECRET = "too-short";
  assert.equal(visitorSalt(), null);
  process.env.ADMIN_SECRET = SECRET;
  assert.equal(visitorSalt(), createHmac("sha256", SECRET).update("visitor-salt:v1").digest("hex"));
  assert.ok(!visitorSalt().includes(SECRET));
  process.env.VISITOR_SALT = "chosen";
  assert.equal(visitorSalt(), "chosen");
});

test("no variables: tickets off, contact refuses and offers email, admin is closed", async () => {
  assert.deepEqual(await visit(), { status: "unavailable" });
  const response = await contact();
  assert.equal(response.status, 503);
  const reply = await response.json();
  assert.equal(reply.status, "error");
  assert.match(reply.message, /not sent/);
  // The form prints the address after whatever the server says.
  const form = await readFile(path.join(root, "components", "contact", "IntakeCard.tsx"), "utf8");
  assert.match(form, /\{failure\} You can also email <a href=\{`mailto:\$\{site\.email\}`\}>/);
  assert.deepEqual(await adminView(undefined), { state: "closed" });
  assert.equal((await signIn()).status, 404);
  assert.equal(emails.length, 0);
});

test("Resend key and admin secret only: contact goes by email", async () => {
  process.env.ADMIN_SECRET = SECRET;
  process.env.RESEND_API_KEY = "test-key";
  assert.equal(await getStore(), null);
  assert.deepEqual(await visit(), { status: "unavailable" });
  assert.deepEqual(await (await contact()).json(), { status: "ok", delivery: "sent" });
  assert.equal(emails.length, 1);
  assert.deepEqual(emails[0].to, [site.email]);
  assert.equal(emails[0].from, "Portfolio <onboarding@resend.dev>");
  assert.equal(emails[0].reply_to, "asha@example.com");
  process.env.CONTACT_FROM = "Me <me@example.org>";
  process.env.CONTACT_TO = "inbox@example.org";
  await contact();
  assert.deepEqual([emails[1].from, emails[1].to], ["Me <me@example.org>", ["inbox@example.org"]]);
});

test("database without tables: visits off, email still goes, one log line names the schema", async () => {
  process.env.ADMIN_SECRET = SECRET;
  process.env.RESEND_API_KEY = "test-key";
  process.env.DATABASE_URL = "postgresql://owner:hidden-password@ep-hidden.invalid/main";
  assert.deepEqual(await visit(), { status: "unavailable" });
  assert.deepEqual(await (await contact()).json(), { status: "ok", delivery: "sent" });
  assert.equal(emails.length, 1);
  const cookie = (await signIn()).headers.get("set-cookie");
  const view = await adminView(cookie.match(/sm_admin=([^;]+)/)[1]);
  assert.deepEqual(view, { state: "signed-in", stats: null, problem: "no-tables" });
  assert.equal(logs.length, 1, logs.join("\n"));
  assert.match(logs[0], /db\/schema\.sql/);
  assert.ok(!/hidden|postgres|invalid/.test(logs[0]));

  // Without email there is nowhere left for the message, and the reply says so.
  delete process.env.RESEND_API_KEY;
  assert.equal((await contact()).status, 503);

  // A malformed connection string must not reach the log either.
  logs = [];
  process.env.DATABASE_URL = "hidden-password-not-a-url";
  assert.deepEqual(await visit(), { status: "unavailable" });
  assert.ok(logs.length > 0 && !logs.join().includes("hidden"));
});

test("old links redirect, and Vercel gets no local rewrite", async () => {
  globalThis.__dirname = root;
  const { default: config } = await load("next.config.ts");
  const redirects = await config.redirects();
  assert.deepEqual(redirects.map((r) => [r.source, r.destination, r.permanent]), [
    ["/achievements", "/#awards", true],
    ["/work", "/#work", true],
    ["/work/pulsesafe", "/work/pulsetrack", true],
    ["/resume/Shameem_Muhammed_Resume.pdf", "/Shameem_Muhammed_Resume.pdf", true],
  ]);
  assert.deepEqual(await config.rewrites(), []);
  delete process.env.VERCEL;
  assert.equal((await config.rewrites()).length, 1);
});

test("the drawing function parses as Python 3.12 and imports the standard library only", () => {
  const file = JSON.stringify(path.join(root, "api", "pixel_art.py"));
  const out = python(`
import ast
tree = ast.parse(open(${file}, encoding="utf-8").read(), feature_version=(3, 12))
names = {a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
names |= {n.module for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)}
assert all(name.split(".")[0] in sys.stdlib_module_names for name in names), names
assert art.handler.__mro__[1].__name__ == "BaseHTTPRequestHandler"
print("ok")
`);
  assert.equal(out.trim(), "ok");
});
