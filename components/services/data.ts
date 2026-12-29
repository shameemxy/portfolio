import type { Need } from "@/lib/intake";
import { projectBySlug } from "@/lib/projects";

const live = (slug: "dermaai" | "icelog") => {
  const href = projectBySlug(slug)!.live!;
  return { name: projectBySlug(slug)!.name, href, address: new URL(href).host };
};

export const launched = [live("dermaai"), live("icelog")];

export type Service = { id: string; title: string; text: string; need: Need };

export const services: Service[] = [
  {
    id: "design",
    title: "Design it",
    text: "Screens people can follow, including the way in. DermaAI opens a guided demo with no login.",
    need: "design",
  },
  {
    id: "audit",
    title: "Audit it",
    text: "I look for what breaks or leaks, then fix it. In ClassTrack, students and parents now reach only their own records.",
    need: "design",
  },
  {
    id: "build",
    title: "Build it",
    text: "Rules live on the server, where they can be tested. CivicTrack ranks complaints with plain Python rules and 14 tests on them.",
    need: "build",
  },
  { id: "launch", title: "Launch it", text: "I put it on a real address. These two are live now.", need: "build" },
];

export const checks = [
  { project: "ClassTrack", text: "Data routes check roles" },
  { project: "ClassTrack", text: "Parents are matched by guardian email" },
  { project: "ClassTrack", text: "IDs must be plain hex, so query objects can't be injected" },
  { project: "PhishReflex", text: "Two reports at once score only once" },
];
