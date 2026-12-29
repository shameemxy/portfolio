/** Runs the drawing server (Python) and the site (Next) together: node scripts/local.mjs dev|start */
import { spawn, spawnSync } from "node:child_process";
import { connect, createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_PORT = 3017;
const DRAWING_PORT = 5317;
const windows = process.platform === "win32";

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const [mode, ...rest] = process.argv.slice(2);
if (mode !== "dev" && mode !== "start") fail("Use: node scripts/local.mjs dev|start");

function findPython() {
  const choices = windows ? [["python"], ["py", "-3"], ["python3"]] : [["python3"], ["python"]];
  // The Windows Store stand-in exists on PATH but exits with an error, so run each one.
  return choices.find(
    ([command, ...args]) =>
      spawnSync(command, [...args, "-c", "import sys; sys.exit(sys.version_info < (3, 8))"]).status === 0,
  );
}

const answers = (port, host) =>
  new Promise((resolve) => {
    const socket = connect({ port, host });
    socket.setTimeout(1000, () => socket.destroy());
    socket.once("connect", () => resolve(!!socket.destroy()));
    socket.once("error", () => resolve(false));
    socket.once("close", () => resolve(false));
  });

const bindable = (port) =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(false));
    probe.listen({ port, host: "127.0.0.1", exclusive: true }, () => probe.close(() => resolve(true)));
  });

// Binding alone is not enough: Windows allows 127.0.0.1 beside a server listening on every address.
const free = async (port) =>
  !(await answers(port, "127.0.0.1")) && !(await answers(port, "::1")) && (await bindable(port));

const python = findPython();
if (!python) fail("Python 3 was not found. Install it from python.org, then run this again.");
for (const port of [SITE_PORT, DRAWING_PORT]) {
  if (!(await free(port))) fail(`Port ${port} is already in use. Stop whatever is using it, then run this again.`);
}

const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null || child.pid === undefined) continue;
    // Next starts processes of its own, so on Windows the whole tree has to go.
    if (windows) spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    else child.kill("SIGTERM");
  }
  process.exitCode = code;
}

function run(name, command, args) {
  const child = spawn(command, args, { cwd: root, stdio: "inherit", env: process.env });
  children.push(child);
  child.on("error", (error) => {
    console.error(`${name} could not start: ${error.message}`);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) console.error(`${name} stopped, so the other one is being stopped too.`);
    stop(code ?? 1);
  });
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) process.on(signal, () => stop(0));
process.on("exit", () => stop(process.exitCode ?? 0));

const [command, ...args] = python;
run("The drawing server", command, [...args, "-B", "api/pixel_art.py"]);
const next = path.join(root, "node_modules", "next", "dist", "bin", "next");
// Listens on this computer only, unless a different -H is passed along.
run("The site", process.execPath, [next, mode, "-p", String(SITE_PORT), "-H", "127.0.0.1", ...rest]);
