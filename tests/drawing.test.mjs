import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { after, before, test } from "node:test";
import { load, python, pythonCommand, root } from "./helpers.mjs";

const { ticketId } = await load("lib/ticket-id.ts");
const { ticketSvg, readTicket } = await load("lib/ticket-file.ts");

const FIXTURES = ["00000000-0000-4000-8000-000000000000", "3f2b8c1e-9a47-4d2b-b1c5-7e6f0a9d4c21", "visitor"];
const EXPECTED = FIXTURES.map((visitor) => ticketId(visitor));
const svg = (id) => ticketSvg({ id, issued: "2026-12-29", place: "Mangaluru, IN" });

let server;
let url;

before(async () => {
  const [command, ...args] = pythonCommand;
  const code = `import sys; sys.path.insert(0, ${JSON.stringify(path.join(root, "api"))})
import pixel_art as art
server = art.LocalServer(("127.0.0.1", 0), art.handler)
print(server.server_address[1], flush=True)
server.serve_forever()`;
  server = spawn(command, [...args, "-B", "-c", code], { stdio: ["ignore", "pipe", "ignore"] });
  const port = await new Promise((resolve, reject) => {
    server.stdout.once("data", (data) => resolve(Number(String(data).trim())));
    server.once("exit", () => reject(new Error("The drawing server did not start")));
  });
  url = `http://127.0.0.1:${port}/api/pixel_art`;
});
after(() => server?.kill());

const post = (body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body });
const send = (artifact) => post(JSON.stringify({ artifact }));

test("TypeScript and Python agree on ticket ids", () => {
  assert.equal(new Set(EXPECTED).size, FIXTURES.length);
  const derived = python(`
import hashlib
for visitor in json.loads(sys.stdin.read()):
    digest = hashlib.sha256(("ticket:v1:" + visitor).encode()).digest()
    body = "".join(art.ALPHABET[byte % 32] for byte in digest[:11])
    code = body + art.check_character(body)
    ticket = f"SM-{code[:4]}-{code[4:8]}-{code[8:]}"
    assert art.payload_of(ticket) == body
    print(ticket)
`, JSON.stringify(FIXTURES));
  assert.deepEqual(derived.trim().split(/\r?\n/), EXPECTED);
  for (const id of EXPECTED) assert.match(id, /^SM-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
});

test("the ticket file from the site is read and drawn", async () => {
  assert.equal(readTicket(svg(EXPECTED[0])).id, EXPECTED[0]);
  const response = await send(svg(EXPECTED[0]));
  assert.equal(response.status, 200);
  const drawing = await response.json();
  assert.deepEqual(Object.keys(drawing), ["ticket", "title", "cols", "rows", "palette", "cells", "ascii", "facts"]);
  assert.equal(drawing.ticket, EXPECTED[0]);
  assert.ok(drawing.title.length > 5);
  assert.deepEqual([drawing.cols, drawing.rows], [64, 40]);
  assert.ok(drawing.palette.length >= 8 && drawing.palette.length <= 12);
  assert.ok(drawing.palette.every((colour) => /^#[0-9a-f]{6}$/.test(colour)));
  assert.equal(drawing.cells.length, 40);
  assert.ok(drawing.cells.every((row) => row.length === 64 && row.every((c) => Number.isInteger(c) && c >= 0 && c < drawing.palette.length)));
  assert.equal(drawing.ascii.length, 40);
  assert.ok(drawing.ascii.every((row) => /^[ -~]{64}$/.test(row)));
  assert.ok(drawing.facts.length >= 4 && drawing.facts.length <= 6);
  assert.ok(drawing.facts.every((fact) => fact.length === 2 && fact.every((part) => typeof part === "string" && part)));
});

test("the same ticket gives the same bytes from separate processes", () => {
  const code = `sys.stdout.write(json.dumps(art.answer(sys.stdin.buffer.read())[1]))`;
  const body = JSON.stringify({ artifact: svg(EXPECTED[1]) });
  const first = python(code, body);
  // A different hash seed would show up any reliance on set order or hash().
  process.env.PYTHONHASHSEED = "12345";
  assert.equal(python(code, body), first);
  delete process.env.PYTHONHASHSEED;
});

test("5,000 tickets give 5,000 pictures, and the surf line spells each id", () => {
  const out = python(`
import hashlib
pictures = set()
for n in range(5000):
    digest = hashlib.sha256(str(n).encode()).digest()
    body = "".join(art.ALPHABET[byte % 32] for byte in digest[:11])
    code = body + art.check_character(body)
    drawing = art.draw(f"SM-{code[:4]}-{code[4:8]}-{code[8:]}")
    pictures.add(bytes(cell for row in drawing["cells"] for cell in row))
    bits = [1 if cell == art.WHITE else 0 for cell in drawing["cells"][32] if cell in (art.WHITE, art.GLINT)]
    assert len(bits) == 55, (n, len(bits))
    number = int("".join(map(str, bits)), 2)
    assert "".join(art.ALPHABET[number >> (50 - 5 * i) & 31] for i in range(11)) == body, n
print(len(pictures))
`);
  assert.equal(out.trim(), "5000");
});

async function refused(response, status) {
  assert.equal(response.status, status);
  const reply = await response.json();
  assert.deepEqual(Object.keys(reply), ["error"]);
  assert.match(reply.error, /\.$/);
  return reply.error;
}

test("tampered ids, junk and oversized uploads are refused without being echoed", async () => {
  const good = svg(EXPECTED[0]);
  const last = EXPECTED[0].at(-1) === "0" ? "1" : "0";
  const tampered = good.replaceAll(EXPECTED[0], EXPECTED[0].slice(0, -1) + last);
  await refused(await send(tampered), 400);
  const block = good.match(/<metadata id="sm-ticket">.*?<\/metadata>/)[0];
  for (const artifact of [
    "zebra-secret-text",
    good + block,
    '<metadata id="sm-ticket">{"v":1,"id":"<script>"}</metadata>',
    '<metadata id="sm-ticket">not json</metadata>',
    '<metadata id="sm-ticket">[1]</metadata>',
    `<metadata id="sm-ticket">${"[".repeat(500)}</metadata>`,
    '<metadata id="sm-ticket">{"v":1,',
    good.replace('"v":1', '"v":2'),
  ]) {
    const message = await refused(await send(artifact), 400);
    assert.ok(!message.includes("zebra") && !message.includes("script>"));
  }
  for (const body of ["", "not json", "[]", "{}", '{"artifact":5}', "[".repeat(5000)]) await refused(await post(body), 400);
  await refused(await send("x".repeat(70 * 1024)), 413);
});

test("only POST is accepted", async () => {
  for (const method of ["GET", "PUT", "DELETE", "PATCH", "OPTIONS"]) {
    const response = await fetch(url, { method });
    assert.equal(response.headers.get("allow"), "POST");
    await refused(response, 405);
  }
});
