import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { projects } from "@/lib/projects";
import { ProjectList } from "./ProjectList";
import { Showcase, type ShowcaseProject } from "./Showcase";
import styles from "./work.module.css";

export default function Work() {
  const items: ShowcaseProject[] = projects.map(
    ({ slug, name, tag, summary, stack, live, code, site, tint, workImage }) => ({
      slug,
      name,
      tag,
      summary,
      stack,
      live,
      code,
      site,
      tint,
      workImage,
    }),
  );

  return (
    <Section id="work" width="full" aria-labelledby="work-title">
      <SectionHeading
        id="work-title"
        title="Seven projects, and what each one proves."
        lead="Drag through them, or pick one below."
      />
      <noscript>
        <style>{`.${styles.js}{display:none}`}</style>
        <ProjectList projects={items} />
      </noscript>
      <Showcase projects={items} />
    </Section>
  );
}
