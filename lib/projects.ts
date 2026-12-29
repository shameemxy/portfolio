import { shots } from "./shots";

export type Shot = {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
};

export type ProjectSlug =
  | "dermaai"
  | "icelog"
  | "pulsetrack"
  | "civictrack"
  | "phishreflex"
  | "classtrack"
  | "beary-ai";

export type Project = {
  slug: ProjectSlug;
  name: string;
  /** Three or four words for the index and the hero markers. */
  tag: string;
  summary: string;
  stack: string[];
  proof: string[];
  live?: string;
  code?: string;
  /** Extra link that is neither a live app nor source code. */
  site?: { href: string; label: string };
  /** Soft page colour behind the project. Ink text stays above 4.5:1 on each. */
  tint: string;
  /** Transparent 2200x1467 product composite in public/images/work. */
  workImage: string;
  /** The first two shots are the primary pair. */
  shots: Shot[];
};

export const projects: Project[] = [
  {
    slug: "dermaai",
    tint: "#f7e5d8",
    workImage: "/images/work/dermaai.webp",
    name: "DermaAI",
    tag: "Skincare label reader",
    summary:
      "Reads a skincare label and tells you, in plain words and a score out of 100, how well the product suits your skin.",
    stack: ["Next.js", "TypeScript", "Neon Postgres", "Neon Auth", "Gemini API", "Turnstile"],
    proof: [
      "Gemini reads the label and gives a verdict; fixed rules in code turn that into a score out of 100.",
      "Model output is checked against a schema before it is shown or stored.",
      "One SQL statement reserves the daily quota of five scans, so parallel requests can't beat it. A failed scan is refunded.",
      "The guided demo opens with no login. Its products are fictional and its results are hand-written.",
    ],
    live: "https://dermaaiapp.vercel.app",
    code: "https://github.com/shameemxy/DermaAI",
    shots: shots.dermaai,
  },
  {
    slug: "icelog",
    tint: "#e8e4fa",
    workImage: "/images/work/icelog.webp",
    name: "Icelog",
    tag: "Training and diet log",
    summary: "A training and diet log that estimates a meal from a short description, so logging takes seconds.",
    stack: ["React", "Vite", "JavaScript", "Node.js", "Neon Postgres", "Gemini API"],
    proof: [
      "AI meal estimates pass a number check on the server before they reach the page.",
      "Each user has a daily AI limit, ten requests by default, counted in Postgres.",
      "The auth provider has a public URL, so bots can create accounts without the form. The AI and profile routes refuse any account that skipped the human check.",
    ],
    live: "https://icelog.vercel.app",
    code: "https://github.com/shameemxy/icelog",
    shots: shots.icelog,
  },
  {
    slug: "pulsetrack",
    tint: "#fbe1e5",
    workImage: "/images/work/pulsetrack.webp",
    name: "PulseTrack",
    tag: "Personal safety app",
    summary:
      "A phone app that notices a hard impact, counts down, and is built to message your contacts if you don't cancel. Made with a team of four.",
    stack: ["React Native", "Expo", "TypeScript", "Supabase", "Twilio", "OSRM"],
    proof: [
      "Impact detection waits for 2.5 seconds of stillness before it starts a countdown. It has been tested on simulated motion.",
      "The phone reports a pending incident when the countdown starts, so the server can still raise the alert if the phone is destroyed.",
      "A duress PIN looks like a cancel and keeps the alert going.",
      "The route watchdog measures how far you are from the planned road and checks in when you leave it.",
    ],
    code: "https://github.com/shameemxy/PulseTrack-App",
    shots: shots.pulsetrack,
  },
  {
    slug: "civictrack",
    tint: "#dcefe1",
    workImage: "/images/work/civictrack.webp",
    name: "CivicTrack",
    tag: "City complaint desk",
    summary:
      "A complaint desk for a demo city: residents report a problem, and each department works a queue with the most urgent first.",
    stack: ["React", "Vite", "FastAPI", "Python", "Neon Postgres"],
    proof: [
      "Priority comes from plain rules in Python, with no AI service involved.",
      "Text the rules don't recognise scores Medium, so an unusual emergency isn't buried, and the word \"minor\" can't soften a danger to life.",
      "Three roles and five departments, with the role always read from the database.",
      "23 Python tests: 14 on the priority rules, 9 on the API.",
    ],
    code: "https://github.com/shameemxy/CivicTrack",
    shots: shots.civictrack,
  },
  {
    slug: "phishreflex",
    tint: "#fbefc4",
    workImage: "/images/work/phishreflex.webp",
    name: "PhishReflex",
    tag: "Phishing practice inbox",
    summary:
      "A practice inbox for spotting phishing: report the message or click it, then see the red flags you missed.",
    stack: ["React", "Vite", "FastAPI", "Python", "Neon Postgres", "Gemini API"],
    proof: [
      "Claiming, scoring and logging share one transaction with a row lock, so two simultaneous reports score once.",
      "Scoring happens on the server, and the red flags stay hidden until you answer.",
      "Passwords are hashed with Argon2id.",
      "The guest demo runs without a database or an AI key. 56 API test cases.",
    ],
    code: "https://github.com/shameemxy/PhishReflex",
    shots: shots.phishreflex,
  },
  {
    slug: "classtrack",
    tint: "#dbe8fd",
    workImage: "/images/work/classtrack.webp",
    name: "ClassTrack",
    tag: "School portal",
    summary:
      "A school portal for four roles, where students and parents reach only their own grades, attendance and submissions.",
    stack: ["React", "Vite", "Tailwind CSS", "Express", "MongoDB"],
    proof: [
      "Data routes check roles, and access is worked out from the signed-in user. Parents are matched by guardian email.",
      "IDs must be plain hex, which blocks query-object injection.",
      "34 server test cases.",
      "Built during a one-month internship at GD Edutech in August 2025. The access fixes and the redesign came later, in December 2026.",
    ],
    code: "https://github.com/shameemxy/classtrack",
    shots: shots.classtrack,
  },
  {
    slug: "beary-ai",
    tint: "#d8eeef",
    workImage: "/images/work/beary-ai.webp",
    name: "Beary AI",
    tag: "Language model, in progress",
    summary: "An in-progress low-resource language model for the Beary language of Coastal Karnataka.",
    stack: ["Python", "OCR repair", "Union-Find", "Dataset design"],
    proof: [
      "It is at the data-preparation stage. There is no finished model yet.",
      "Two published Beary lexical references are merged into one lexicon, and OCR errors in it are repaired.",
      "Entries are split by word family with Union-Find, so no word leaks between training and validation.",
      "Built by two student developers.",
    ],
    site: { href: "https://shameemxy.github.io/BearyAI_introductory/", label: "Project site" },
    shots: shots["beary-ai"],
  },
];

export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);
