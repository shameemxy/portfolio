import { Section } from "@/components/ui/Section";
import { IntakeCard } from "./IntakeCard";
import styles from "./contact.module.css";

export default function Contact() {
  return (
    <Section id="contact" className={styles.section} aria-labelledby="contact-title">
      <div className={styles.sky} aria-hidden="true" />
      <IntakeCard />
    </Section>
  );
}
