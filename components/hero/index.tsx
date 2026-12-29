import { Button } from "@/components/ui/Button";
import { projectBySlug, type ProjectSlug } from "@/lib/projects";
import { site } from "@/lib/site";
import HeroCards from "./HeroCards";
import StartButton from "./StartButton";
import "./hero.css";

const slugs: ProjectSlug[] = ["dermaai", "icelog", "pulsetrack", "civictrack", "phishreflex"];

const cards = slugs.map((slug) => {
  const project = projectBySlug(slug)!;
  return {
    slug,
    name: project.name,
    src: `/images/hero/${slug}.webp`,
    alt: `${project.name}: ${project.tag.toLowerCase()}`,
  };
});

export default function Hero() {
  return (
    <section id="top" className="hero on-blue" aria-labelledby="top-title">
      <div className="hero-sky" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="hero-copy">
        <h1 id="top-title">I design and build web apps and AI features, start to finish.</h1>
        <p>
          I&apos;m Shameem Muhammed, a computer science student in Mangaluru, India. Open to internships and client
          projects.
        </p>
        <div className="hero-actions">
          <StartButton />
          <Button href="#work" variant="glass">
            See the work
          </Button>
          <Button href={site.resume} variant="glass" download>
            Resume PDF
          </Button>
        </div>
      </div>
      <HeroCards cards={cards} />
    </section>
  );
}
