"use client";

export type Need = "design" | "build" | "ai" | "hire";

export type IntakeRequest = { need?: Need; note?: string };

/** Contact listens for "sm:intake" and preselects from the event detail. */
export function openIntake(request: IntakeRequest = {}): void {
  const section = document.getElementById("contact");
  if (!section) {
    window.location.assign("/#contact");
    return;
  }
  window.dispatchEvent(new CustomEvent<IntakeRequest>("sm:intake", { detail: request }));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
}
