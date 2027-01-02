import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Computer } from "./Computer";
import styles from "./terminal.module.css";

export default function Terminal() {
  return (
    <Section id="terminal" width="wide" className={styles.section} aria-labelledby="terminal-title">
      <SectionHeading
        id="terminal-title"
        title="Scope your build on an old computer."
        lead="Pick what you need, read the plan, send it to me."
      />
      <Computer />
    </Section>
  );
}
