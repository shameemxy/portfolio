/** The words the prompt understands. Pure data in, lines and one action out. */
import { achievements } from "@/lib/achievements";
import { projects } from "@/lib/projects";
import { site } from "@/lib/site";
import type { Ticket } from "@/lib/visitor";

export type Line = { kind: "echo" | "out" | "error"; text: string; href?: string };

export type Action =
  | { type: "clear" }
  | { type: "draw" }
  | { type: "ticket" }
  | { type: "contact" }
  | { type: "resume" }
  | { type: "open"; slug: string };

export type Result = { lines: Line[]; action?: Action };

const COMMANDS: [string, string][] = [
  ["help", "this list"],
  ["projects", "the seven projects"],
  ["stack", "what I build with"],
  ["resume", "download the one-page PDF"],
  ["clear", "empty the screen"],
  ["open <project>", "go to one project"],
  ["awards", "prizes and papers"],
  ["contact", "the four-step form"],
  ["ticket", "ticket drawing mode"],
  ["draw", "draw from your ticket"],
];

const NAMES = COMMANDS.map(([name]) => name.split(" ")[0]);

const out = (text: string, href?: string): Line => ({ kind: "out", text, href });
const fail = (text: string): Line => ({ kind: "error", text });
const squash = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");

export function run(input: string, ticket: Ticket | null): Result {
  const [word = "", ...rest] = input.trim().split(/\s+/);
  const argument = rest.join(" ");
  switch (word.toLowerCase()) {
    case "help":
      return { lines: COMMANDS.map(([name, what]) => out(`${name.padEnd(16)}${what}`)) };
    case "stack":
      return {
        lines: [...new Set(projects.flatMap((p) => p.stack))].map((name) => out(name)),
      };
    case "projects":
    case "work":
      return {
        lines: [
          ...projects.map((p) => out(`${p.slug.padEnd(13)}${p.tag}`, `/work/${p.slug}`)),
          out("Type open and a name, for example: open dermaai"),
        ],
      };
    case "open": {
      const wanted = squash(argument);
      if (!wanted) return { lines: [fail("Which one? For example: open icelog")] };
      const project =
        projects.find((p) => squash(p.slug) === wanted) ?? projects.find((p) => squash(p.slug).startsWith(wanted));
      return project
        ? { lines: [out(`Opening ${project.name}.`)], action: { type: "open", slug: project.slug } }
        : { lines: [fail(`No project called "${argument}". Type work to see the names.`)] };
    }
    case "awards":
      return {
        lines: [
          ...achievements.map((a) => out(`${a.result}, ${a.event}${a.project ? ` (${a.project})` : ""}`)),
          out("Certificates are in the awards section.", "#awards"),
        ],
      };
    case "resume":
      return { lines: [out("Downloading the resume PDF.", site.resume)], action: { type: "resume" } };
    case "ticket":
      return ticket
        ? {
            action: { type: "ticket" },
            lines: [
              out(`ticket  ${ticket.id}`),
              out(`issued  ${ticket.issued}`),
              ...(ticket.place ? [out(`place   ${ticket.place}`)] : []),
              out("Tear it off in the ticket section, or type draw.", "#resources"),
            ],
          }
        : {
            lines: [out("No ticket for this visit. A downloaded ticket file still works here.")],
            action: { type: "ticket" },
          };
    case "draw":
      return { lines: [], action: { type: "draw" } };
    case "contact":
      return { lines: [out("Opening the four questions.")], action: { type: "contact" } };
    case "clear":
      return { lines: [], action: { type: "clear" } };
    default:
      return { lines: [fail(`"${word}" is not a command. Type help to see what works.`)] };
  }
}

/** Tab completion. Returns the new input and, when there is a choice, the choices. */
export function complete(input: string): { value: string; choices: string[] } {
  const open = /^open\s+(\S*)$/i.exec(input);
  const partial = (open ? open[1] : input).toLowerCase();
  if (!open && (!partial || /\s/.test(partial))) return { value: input, choices: [] };
  const pool = open ? projects.map((p) => p.slug as string) : NAMES;
  const choices = pool.filter((name) => name.startsWith(partial));
  if (!choices.length) return { value: input, choices: [] };
  let shared = choices[0];
  for (const name of choices) while (!name.startsWith(shared)) shared = shared.slice(0, -1);
  const done = choices.length === 1 && !open && shared === "open" ? "open " : shared;
  return { value: open ? `open ${done}` : done, choices: choices.length > 1 ? choices : [] };
}
