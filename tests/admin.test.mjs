import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { cleanEnv, load, scratchFolder } from "./helpers.mjs";

const route = await load("app/api/admin/session/route.ts");
const auth = await load("lib/server/admin-auth.ts");
const { adminView } = await load("lib/server/admin-view.ts");

await scratchFolder();
const SECRET = "test-only-secret-0123456789";
let address = 0;
beforeEach(() => {
  cleanEnv();
  address += 1;
});

const post = (fields, headers = {}) =>
  route.POST(
    new Request("http://localhost:3017/api/admin/session", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: "http://localhost:3017",
        host: "localhost:3017",
        "x-forwarded-for": `192.0.2.${address}`,
        ...headers,
      },
      body: new URLSearchParams(fields).toString(),
    }),
  );

test("closed without a secret or with a short one", async () => {
  for (const secret of [undefined, "", "fifteen-chars-x"]) {
    if (secret !== undefined) process.env.ADMIN_SECRET = secret;
    const response = await post({ password: secret ?? "" });
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("set-cookie"), null);
    assert.deepEqual(await adminView(auth.makeSession(secret || "x")), { state: "closed" });
  }
});

test("wrong password, then the right one, then sign out", async () => {
  process.env.ADMIN_SECRET = SECRET;
  const wrong = await post({ password: "nope" });
  assert.equal(wrong.headers.get("location"), "/admin?notice=wrong");
  assert.equal(wrong.headers.get("set-cookie"), null);

  const right = await post({ password: SECRET });
  assert.equal(right.status, 303);
  assert.equal(right.headers.get("location"), "/admin");
  const cookie = right.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=strict/i);
  assert.match(cookie, /Max-Age=28800/);
  assert.ok(!cookie.includes(SECRET));
  const view = await adminView(cookie.match(/sm_admin=([^;]+)/)[1]);
  assert.equal(view.state, "signed-in");
  assert.equal(view.stats.daily.length, 30);

  const out = await post({ action: "signout" });
  assert.match(out.headers.get("set-cookie"), /sm_admin=;.*Max-Age=0/);
});

test("forged, altered, expired and foreign sessions see no figures", async () => {
  process.env.ADMIN_SECRET = SECRET;
  const good = auth.makeSession(SECRET);
  const [expiry, mac] = good.split(".");
  for (const value of [
    undefined,
    "",
    "1",
    `${expiry}.${"0".repeat(64)}`,
    `${Number(expiry) + 1}.${mac}`,
    auth.makeSession("another-secret-0123456789"),
    auth.makeSession(SECRET, Date.now() - 9 * 60 * 60 * 1000),
  ]) {
    assert.deepEqual(await adminView(value), { state: "signed-out" });
  }
});

test("five tries, then wait, even with the right password", async () => {
  process.env.ADMIN_SECRET = SECRET;
  for (let i = 0; i < 5; i++) assert.equal((await post({ password: "nope" })).headers.get("location"), "/admin?notice=wrong");
  const sixth = await post({ password: SECRET });
  assert.equal(sixth.headers.get("location"), "/admin?notice=wait");
  assert.equal(sixth.headers.get("set-cookie"), null);
});

test("sign-in from another site is refused", async () => {
  process.env.ADMIN_SECRET = SECRET;
  assert.equal((await post({ password: SECRET }, { origin: "https://elsewhere.example" })).status, 403);
  assert.equal((await post({ password: SECRET }, { origin: "" })).status, 403);
  assert.equal((await post({ password: "x".repeat(5000) })).status, 413);
});
