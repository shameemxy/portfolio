import { z } from "zod";
import { PRESETS, type Preset } from "@/lib/scoper";
import { HIRING_STAGES, LIMITS, NEEDS, PROJECT_STAGES, TIMINGS, type Need } from "@/lib/intake-options";

const needValues = NEEDS.map((need) => need.value) as [Need, ...Need[]];

/** Control characters have no place in a message, and Postgres cannot store the zero byte. */
const clean = (text: string) => text.replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n\t]/gu, "").trim();

/** Who is writing: the same rules for the four-step card and the build scoper. */
const person = {
  name: z
    .string("Add your name.")
    .transform((text) => clean(text).replace(/\s+/g, " "))
    .pipe(z.string().min(1, "Add your name.").max(LIMITS.name, "That name is too long.")),
  email: z
    .string("Add your email address.")
    .trim()
    .max(LIMITS.email, "That email address is too long.")
    .pipe(z.email("That email address doesn't look complete.")),
  details: z
    .string("The details could not be read.")
    .max(LIMITS.details, "Keep the details under 4,000 characters.")
    .transform(clean)
    .default(""),
  // Hidden from people. Anything typed here came from a script.
  website: z.literal("").optional(),
};

export const contactSchema = z
  .object({
    needs: z
      .array(z.enum(needValues), "Pick what you need.")
      .min(1, "Pick what you need.")
      .max(4, "Pick up to four.")
      .transform((needs) => [...new Set(needs)]),
    stage: z.string("Pick where things stand."),
    timing: z.enum(TIMINGS, "Pick a timing."),
    ...person,
  })
  .superRefine(({ needs, stage }, context) => {
    const allowed: string[] = [
      ...(needs.includes("hire") ? HIRING_STAGES : []),
      ...(needs.some((need) => need !== "hire") ? PROJECT_STAGES : []),
    ];
    if (!allowed.includes(stage)) {
      context.addIssue({ code: "custom", path: ["stage"], message: "Pick where things stand." });
    }
  });

/** A scoper brief. Only the preset's id is taken; its label and timeline are the server's own. */
export const scoperSchema = z.object({
  preset: z.enum(PRESETS.map((preset) => preset.id) as [Preset["id"], ...Preset["id"][]], "Pick a build."),
  ...person,
});
