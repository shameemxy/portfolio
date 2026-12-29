/** Choices of the four-step contact card. The form and the server both read them from here. */

export const NEEDS = [
  { value: "design", label: "Design it", helper: "Screens and flows before any code." },
  { value: "build", label: "Build it", helper: "A website or web app, start to finish." },
  { value: "ai", label: "AI feature", helper: "Add a model or smart step to a product." },
  { value: "hire", label: "Hire for a role", helper: "An internship or a job on your team." },
] as const;

export type Need = (typeof NEEDS)[number]["value"];

export const PROJECT_STAGES = [
  "Just an idea",
  "I have designs",
  "It exists and needs work",
  "It's live and growing",
] as const;

export const HIRING_STAGES = ["Internship", "Part-time", "Full-time", "Freelance"] as const;

export const TIMINGS = [
  "As soon as possible",
  "Within a month",
  "In one to three months",
  "Just looking for now",
] as const;

/** Longest text the server accepts in each field. */
export const LIMITS = { name: 80, email: 254, details: 4000 } as const;

/** The stage answers that fit what was picked. Someone hiring is asked about the role. */
export function stagesFor(needs: readonly Need[]): readonly string[] {
  return needs.includes("hire") ? HIRING_STAGES : PROJECT_STAGES;
}
