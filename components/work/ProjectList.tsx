import Link from "next/link";
import type { ShowcaseProject } from "./Showcase";
import styles from "./work.module.css";

/** The same seven projects as plain HTML, for browsers without JavaScript or WebGL2. */
export function ProjectList({ projects }: { projects: ShowcaseProject[] }) {
  return (
    <ul className={styles.list}>
      {projects.map((p) => (
        <li key={p.slug} style={{ background: p.tint }}>
          <img src={p.workImage} width={2200} height={1467} alt="" loading="lazy" />
          <div>
            <h3>{p.name}</h3>
            <p>{p.summary}</p>
            <p className={styles.stack}>{p.stack.join(", ")}</p>
            <p className={styles.links}>
              <Link href={`/work/${p.slug}`} prefetch={false}>
                Open case<span className="sr-only">: {p.name}</span>
              </Link>
              {p.live ? <a href={p.live}>Live</a> : null}
              {p.code ? <a href={p.code}>Code</a> : null}
              {p.site ? <a href={p.site.href}>{p.site.label}</a> : null}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
