/** The five presets of the build scoper. The terminal and the server both read them from here. */

export type Preset = {
  id: "web-app" | "crm" | "ai-workflow" | "website-seo" | "hiring";
  label: string;
  stack: string[];
  /** A starting estimate for a first version, agreed properly after a call. */
  timeline: string;
  deliverables: string[];
};

export const PRESETS: readonly Preset[] = [
  {
    id: "web-app",
    label: "Custom Web App",
    stack: ["Next.js", "TypeScript", "Tailwind CSS", "Neon Postgres", "Neon Auth"],
    timeline: "3 to 6 weeks",
    deliverables: [
      "Screens and flows agreed before code",
      "Sign-in, roles and rules enforced on the server",
      "Tests on the core rules",
      "Deployed to a real address, code handed over",
    ],
  },
  {
    id: "crm",
    label: "Custom CRM",
    stack: ["Next.js", "TypeScript", "Neon Postgres", "Neon Auth"],
    timeline: "4 to 8 weeks",
    deliverables: [
      "Contacts, deals and follow-ups shaped to your process",
      "Each role sees only its own records",
      "A pipeline view and search",
      "Deployed, code and database handed over",
    ],
  },
  {
    id: "ai-workflow",
    label: "AI Workflow",
    stack: ["Gemini API", "Next.js or FastAPI", "TypeScript or Python", "Neon Postgres"],
    timeline: "2 to 5 weeks",
    deliverables: [
      "One workflow mapped from input to result",
      "Model output checked before it is shown or stored",
      "Usage limits counted on the server",
      "A working screen or API you can try",
    ],
  },
  {
    id: "website-seo",
    label: "Website + SEO",
    stack: ["Next.js", "TypeScript", "Tailwind CSS"],
    timeline: "1 to 3 weeks",
    deliverables: [
      "A fast site that works on phones",
      "Page titles, descriptions and share images",
      "Sitemap, robots file and structured data",
      "Deployed to your domain",
    ],
  },
  {
    id: "hiring",
    label: "Hiring / Role",
    stack: ["Next.js", "React", "TypeScript", "Node.js", "Python", "Neon Postgres", "Gemini API"],
    timeline: "Start date and weekly hours to be agreed around my computer science degree",
    deliverables: [
      "Resume, GitHub and seven project write-ups to review",
      "Features built end to end, from screen to database",
      "Code you can read, with tests on the rules",
      "A look through what breaks or leaks, then fixes",
    ],
  },
];

export const presetById = (id: string) => PRESETS.find((preset) => preset.id === id);

/** A candidate is not a client project, so the headings differ. */
export const headings = (preset: Preset) =>
  preset.id === "hiring"
    ? { stack: "Stack I work in", timeline: "Typical Timeline", deliverables: "What you get from me" }
    : { stack: "Recommended Stack", timeline: "Typical Timeline", deliverables: "Core Deliverables" };

export function scopeSummary(preset: Preset): string {
  const h = headings(preset);
  return [
    `${h.stack}: ${preset.stack.join(", ")}`,
    `${h.timeline}: ${preset.timeline}`,
    `${h.deliverables}: ${preset.deliverables.join("; ")}`,
  ].join("\n");
}
