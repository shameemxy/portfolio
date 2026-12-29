import type { Metadata } from "next";
import Link from "next/link";
import { Mark } from "@/components/brand/Mark";
import { projects, type ProjectSlug } from "@/lib/projects";
import { site } from "@/lib/site";
import PrintButton from "./PrintButton";
import styles from "./highlights.module.css";

export const metadata: Metadata = {
  title: "Case notes",
  description: "Seven projects on one page: what each one does and the decisions that matter most.",
  alternates: { canonical: "/highlights" },
};

/** Which lines of each project's proof go on the page, quoted as written. */
const picks: Record<ProjectSlug, number[]> = {
  dermaai: [0, 2],
  icelog: [0, 2],
  pulsetrack: [0, 1],
  civictrack: [0, 1],
  phishreflex: [0, 1],
  classtrack: [0, 1],
  "beary-ai": [0, 2],
};

const bare = (href: string) => href.replace(/^https:\/\//, "").replace(/\/$/, "");

export default function Highlights() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.home}>
          <Mark size={28} />
          <span>{site.name}</span>
        </Link>
        <PrintButton className={styles.print} />
        <p className={styles.contact}>
          {site.email}, {bare(site.github)}
        </p>
      </header>

      <h1 className={styles.title}>Case notes</h1>
      <p className={styles.lead}>Seven projects. What each one does, and the decisions that matter most.</p>

      {projects.map((project) => {
        const links = [
          project.live && { href: project.live, label: "Live site" },
          project.code && { href: project.code, label: "Code" },
          project.site,
        ].filter((link) => !!link);
        return (
          <article key={project.slug} className={styles.project}>
            <h2 className={styles.name}>{project.name}</h2>
            <div>
              <p className={styles.summary}>{project.summary}</p>
              <ul className={styles.proof}>
                {picks[project.slug].map((index) => (
                  <li key={index}>{project.proof[index]}</li>
                ))}
              </ul>
              <p className={styles.links}>
                {links.map((link) => (
                  <a key={link.href} href={link.href}>
                    {link.label}
                    <span className={styles.url}>: {bare(link.href)}</span>
                  </a>
                ))}
              </p>
            </div>
          </article>
        );
      })}
    </main>
  );
}
