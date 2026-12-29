import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mark } from "@/components/brand/Mark";
import { Button } from "@/components/ui/Button";
import { projectBySlug, projects } from "@/lib/projects";
import { site } from "@/lib/site";
import { Gallery } from "../Gallery";
import styles from "../case.module.css";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = projectBySlug((await params).slug);
  if (!project) return {};
  const url = `/work/${project.slug}`;
  return {
    title: project.name,
    description: project.summary,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: site.name,
      title: `${project.name}, ${site.name}`,
      description: project.summary,
      url,
      images: [{ url: project.workImage, width: 2200, height: 1467, alt: project.name }],
    },
  };
}

export default async function CasePage({ params }: Props) {
  const project = projectBySlug((await params).slug);
  if (!project) notFound();

  const at = projects.indexOf(project);
  const previous = projects[(at + projects.length - 1) % projects.length];
  const next = projects[(at + 1) % projects.length];
  // Without screenshots the page is set in type only.
  const typeOnly = project.shots.length === 0;
  const [stage, ...rest] = project.proof;

  return (
    <>
      <header className={styles.top} style={{ background: project.tint }}>
        <Link href="/" className={styles.home}>
          <Mark size={26} />
          <span>{site.name}</span>
        </Link>
        <Link href="/#work" className={styles.all}>
          All work
        </Link>
      </header>

      <main>
        <div className={styles.hero} style={{ background: project.tint }} data-type-only={typeOnly || undefined}>
          <div className={styles.intro}>
            <h1>{project.name}</h1>
            <p>{project.summary}</p>
            <div className={styles.links}>
              {project.live ? (
                <Button href={project.live} target="_blank" rel="noreferrer" arrow>
                  Open the live app
                </Button>
              ) : null}
              {project.code ? (
                <Button variant={project.live ? "white" : "primary"} href={project.code} target="_blank" rel="noreferrer">
                  Read the code
                </Button>
              ) : null}
              {project.site ? (
                <Button href={project.site.href} target="_blank" rel="noreferrer" arrow>
                  {project.site.label}
                </Button>
              ) : null}
            </div>
          </div>
          {typeOnly ? null : (
            <Image
              className={styles.cover}
              src={project.workImage}
              width={2200}
              height={1467}
              alt={`${project.name} screens`}
              sizes="(min-width: 1104px) 1040px, 100vw"
              quality={88}
              priority
            />
          )}
        </div>

        <section className={styles.block} aria-labelledby="proves">
          <h2 id="proves">What it proves</h2>
          <div className={styles.proof}>
            {typeOnly ? (
              <>
                <p className={styles.stage}>{stage}</p>
                {rest.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </>
            ) : (
              project.proof.map((line) => <p key={line}>{line}</p>)
            )}
          </div>
        </section>

        {typeOnly ? null : (
          <section className={`${styles.block} ${styles.gallery}`} aria-labelledby="screens">
            <h2 id="screens">Screens</h2>
            <Gallery shots={project.shots} />
          </section>
        )}

        <section className={styles.block} aria-labelledby="stack">
          <h2 id="stack">Stack</h2>
          <p className={styles.stack}>{project.stack.join(", ")}</p>
        </section>

        <nav className={styles.pager} aria-label="More projects">
          <Link href={`/work/${previous.slug}`} rel="prev" style={{ background: previous.tint }}>
            <small>Previous project</small>
            <span>{previous.name}</span>
          </Link>
          <Link href={`/work/${next.slug}`} rel="next" style={{ background: next.tint }}>
            <small>Next project</small>
            <span>{next.name}</span>
          </Link>
        </nav>

        <div className={styles.close}>
          <p>
            Need something built? <span>Tell me what it is.</span>
          </p>
          <Button href="/#contact" arrow>
            Start a build
          </Button>
        </div>
      </main>
    </>
  );
}
