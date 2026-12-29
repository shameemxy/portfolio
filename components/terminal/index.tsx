import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Computer } from "./Computer";

export default function Terminal() {
  return (
    <Section id="terminal" width="wide" aria-labelledby="terminal-title">
      <SectionHeading
        id="terminal-title"
        title="Feed your ticket to an old computer."
        lead="It draws the same picture for you every time."
      />
      <Computer />
    </Section>
  );
}
