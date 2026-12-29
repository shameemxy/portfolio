import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import FolderDesk from "./FolderDesk";
import styles from "./resources.module.css";

export default function Resources() {
  return (
    <Section id="resources" aria-labelledby="resources-title" className={styles.section}>
      <SectionHeading
        id="resources-title"
        title="Take something with you."
        lead="A one-page resume, the case notes, and a ticket that's only yours."
      />
      <FolderDesk />
    </Section>
  );
}
