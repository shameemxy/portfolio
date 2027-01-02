import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { load, root, scratchFolder } from "./helpers.mjs";

const { sqlStore } = await load("lib/server/sql-store.ts");
const { fileStore } = await load("lib/server/file-store.ts");

const schema = await readFile(path.join(root, "db", "schema.sql"), "utf8");
await scratchFolder();

async function pgliteStore() {
  const pg = new PGlite();
  await pg.exec(schema);
  const db = {
    query: async (text, params = []) => (await pg.query(text, params)).rows,
    transaction: (statements) =>
      pg.transaction(async (tx) => {
        const results = [];
        for (const [text, params = []] of statements) results.push((await tx.query(text, params)).rows);
        return results;
      }),
  };
  return { pg, store: sqlStore(db) };
}

const hash = (letter) => letter.repeat(64);
const at = (iso) => new Date(iso);
const visit = (store, time, addressHash, cookieId = null, city = null, country = null) =>
  store.recordVisit({ cookieId, addressHash, city, country, now: at(time) });

async function story(store) {
  // 20:00 UTC on the 27th is already 01:30 on the 28th in India.
  const a = await visit(store, "2026-12-27T20:00:00Z", hash("a"), null, "Mangaluru", "IN");
  assert.equal(a.issued, "2026-12-28");
  assert.equal(a.city, "Mangaluru");

  // Cookie wins, even from another network, and the stored place stays.
  assert.equal((await visit(store, "2026-12-28T05:00:00Z", hash("b"), a.id, "Udupi", "IN")).id, a.id);
  // No cookie, same address, seen within a day.
  const again = await visit(store, "2026-12-28T06:00:00Z", hash("b"));
  assert.deepEqual([again.id, again.city, again.issued], [a.id, "Mangaluru", "2026-12-28"]);
  // Same hour again adds no row.
  await visit(store, "2026-12-28T06:10:00Z", hash("b"), a.id);
  // The same address more than 24 hours later is someone else.
  const b = await visit(store, "2026-12-29T07:00:00Z", hash("b"), null, "Dubai", "AE");
  assert.notEqual(b.id, a.id);
  // A cookie nobody knows falls back to the address.
  assert.equal((await visit(store, "2026-12-29T07:30:00Z", hash("b"), randomUUID())).id, b.id);
  // The first visitor comes back on another day.
  await visit(store, "2026-12-29T08:00:00Z", hash("c"), a.id);

  const stats = await store.stats(at("2026-12-29T08:45:00Z"));
  assert.deepEqual([stats.total, stats.newToday, stats.returning], [2, 1, 1]);
  assert.deepEqual(stats.countries, [{ name: "AE", visitors: 1 }, { name: "IN", visitors: 1 }]);
  assert.deepEqual(stats.cities, [{ name: "Dubai, AE", visitors: 1 }, { name: "Mangaluru, IN", visitors: 1 }]);
  assert.equal(stats.daily.length, 30);
  assert.deepEqual(stats.daily.slice(-3), [
    { label: "27 Dec", value: 0 },
    { label: "28 Dec", value: 1 },
    { label: "29 Dec", value: 2 },
  ]);
  assert.equal(stats.daily.reduce((sum, p) => sum + p.value, 0), 3);
  assert.equal(stats.hourly.length, 24);
  // 08:45 UTC is 14:15 in India.
  assert.deepEqual(stats.hourly.at(-1), { label: "14:00", value: 0 });
  assert.deepEqual(stats.hourly.filter((p) => p.value), [
    // 07:00 and 07:30 UTC are 12:30 and 13:00 in India; 08:00 UTC is 13:30.
    { label: "12:00", value: 1 },
    { label: "13:00", value: 2 },
  ]);
  return stats;
}

test("the schema is safe to run twice and drops nothing", async () => {
  const { pg, store } = await pgliteStore();
  await visit(store, "2026-12-29T08:00:00Z", hash("a"));
  await pg.exec(schema);
  assert.equal((await pg.query("select count(*)::int as n from site_visitors")).rows[0].n, 1);
  const statements = schema.replace(/--.*$/gm, "");
  assert.ok(!/\b(drop|truncate|alter|update|delete\s+from)\b/i.test(statements));
});

test("visits and totals on Postgres", async () => {
  const { pg, store } = await pgliteStore();
  await story(store);
  assert.equal((await pg.query("select count(*)::int as n from visits")).rows[0].n, 6);
});

test("the local file store behaves the same way", async () => {
  const { store } = await pgliteStore();
  assert.deepEqual(await story(fileStore), await story(store));
});

test("parallel first visits create one visitor", async () => {
  const { pg, store } = await pgliteStore();
  for (const target of [store, fileStore]) {
    const results = await Promise.all(Array.from({ length: 12 }, () => visit(target, "2027-03-01T08:00:00Z", hash("f"))));
    assert.equal(new Set(results.map((r) => r.id)).size, 1);
  }
  assert.equal((await pg.query("select count(*)::int as n from site_visitors")).rows[0].n, 1);
});

test("an empty store gives zero-filled figures", async () => {
  const { store } = await pgliteStore();
  const stats = await store.stats(at("2026-12-29T08:00:00Z"));
  assert.deepEqual([stats.total, stats.returning, stats.countries.length], [0, 0, 0]);
  assert.ok(stats.daily.length === 30 && stats.hourly.length === 24 && stats.daily.every((p) => p.value === 0));
});

test("message and sign-in limits", async () => {
  const { store } = await pgliteStore();
  for (const target of [store, fileStore]) {
    const message = () => ({
      id: randomUUID(), name: "Asha", email: "asha@example.com", needs: "build", stage: "Just an idea",
      timing: "Within a month", details: "", senderHash: hash("d"),
    });
    const now = at("2027-04-01T08:00:00Z");
    for (let i = 0; i < 5; i++) assert.equal(await target.saveMessage(message(), 5, now), "saved");
    assert.equal(await target.saveMessage(message(), 5, now), "limited");
    assert.equal(await target.saveMessage(message(), 5, at("2027-04-01T09:01:00Z")), "saved");

    const window = 15 * 60 * 1000;
    for (let i = 0; i < 5; i++) assert.equal(await target.takeAdminTry(hash("e"), 5, window, now), true);
    assert.equal(await target.takeAdminTry(hash("e"), 5, window, now), false);
    assert.equal(await target.takeAdminTry(hash("9"), 5, window, now), true);
    assert.equal(await target.takeAdminTry(hash("e"), 5, window, at("2027-04-01T08:16:00Z")), true);
  }
});

test("saved messages come back newest first, without the sender hash", async () => {
  const { store } = await pgliteStore();
  await scratchFolder();
  for (const target of [store, fileStore]) {
    for (const [name, time] of [["First", "2027-05-01T08:00:00Z"], ["Second", "2027-05-01T20:00:00Z"]]) {
      await target.saveMessage(
        { id: randomUUID(), name, email: "a@example.com", needs: "build", stage: "Just an idea",
          timing: "Within a month", details: "", senderHash: hash("c") },
        5,
        at(time),
      );
    }
    const rows = await target.messages(10);
    assert.deepEqual(rows.map((r) => [r.name, r.received]), [["Second", "2027-05-02 01:30"], ["First", "2027-05-01 13:30"]]);
    assert.ok(rows.every((r) => !("senderHash" in r) && !("sender_hash" in r)));
    assert.equal((await target.messages(1)).length, 1);
  }
});
