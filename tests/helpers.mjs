/** Lets node run the TypeScript sources as written: "@/..." paths and imports without extensions. */
import { existsSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { registerHooks } from "node:module";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/server") return next("next/server.js", context);
    let base = null;
    if (specifier.startsWith("@/")) base = path.join(root, specifier.slice(2));
    else if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts")) {
      base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (base && existsSync(`${base}.ts`)) return next(pathToFileURL(`${base}.ts`).href, context);
    return next(specifier, context);
  },
});

export const load = (file) => import(pathToFileURL(path.join(root, file)).href);

/** An empty working folder, so the file store never touches the real .data/. */
export async function scratchFolder() {
  const folder = await mkdtemp(path.join(os.tmpdir(), "portfolio-test-"));
  process.chdir(folder);
  return folder;
}

export function cleanEnv() {
  for (const name of [
    "DATABASE_URL", "VISITOR_SALT", "ADMIN_SECRET",
    "NEXT_PUBLIC_EMAILJS_SERVICE_ID", "NEXT_PUBLIC_EMAILJS_TEMPLATE_ID", "NEXT_PUBLIC_EMAILJS_PUBLIC_KEY",
    "VERCEL", "VERCEL_ENV", "VERCEL_REGION",
  ]) delete process.env[name];
}

const choices = process.platform === "win32" ? [["python"], ["py", "-3"]] : [["python3"], ["python"]];
export const pythonCommand = choices.find(([command, ...args]) => spawnSync(command, [...args, "-c", ""]).status === 0);

/** Runs a Python snippet with api/pixel_art importable, and returns what it printed. */
export function python(code, input = "") {
  const [command, ...args] = pythonCommand;
  const prelude = `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(root, "api"))}); import pixel_art as art\n`;
  const result = spawnSync(command, [...args, "-B", "-c", prelude + code], {
    input,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(result.stderr || "Python failed");
  return result.stdout;
}
