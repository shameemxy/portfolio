import { SectionHeading } from "@/components/ui/SectionHeading";
import { Section } from "@/components/ui/Section";
import ServicesBoard from "./ServicesBoard";
import "./services.css";

export default function Services() {
  return (
    <Section id="services" width="wide" aria-labelledby="services-title">
      <SectionHeading
        id="services-title"
        title="From the first screen to a live site."
        lead="All of it, or just the part you need."
      />
      <ServicesBoard />
    </Section>
  );
}
