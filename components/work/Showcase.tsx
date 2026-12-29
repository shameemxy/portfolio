"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { NearView } from "@/components/ui/NearView";
import { Button } from "@/components/ui/Button";
import type { Project } from "@/lib/projects";
import { ProjectList } from "./ProjectList";
import styles from "./work.module.css";

const LiquidDrag = dynamic(() => import("@/components/reactbits/LiquidDrag/LiquidDrag"), { ssr: false });

export type ShowcaseProject = Pick<
  Project,
  "slug" | "name" | "tag" | "summary" | "stack" | "live" | "code" | "site" | "tint" | "workImage"
>;

/** Title and image are placed by the shader, so only their sizes change with the width. */
const SIZES = {
  narrow: { titleSize: 0.98, imageSize: 1.36 },
  medium: { titleSize: 0.64, imageSize: 1.14 },
  wide: { titleSize: 0.5, imageSize: 1.17 },
};

export function Showcase({ projects }: { projects: ShowcaseProject[] }) {
  const [index, setIndex] = useState(0);
  const [support, setSupport] = useState<"unknown" | "webgl" | "none">("unknown");
  const [size, setSize] = useState<keyof typeof SIZES>("wide");
  const [font, setFont] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const current = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    setSupport(gl ? "webgl" : "none");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();

    // Canvas text cannot read a CSS variable, so hand it the real family name.
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-sans").trim();
    const stack = family ? `${family}, system-ui, sans-serif` : "system-ui, sans-serif";
    document.fonts.load(`500 200px ${stack}`).finally(() => setFont(stack));

    const measure = () => setSize(window.innerWidth < 600 ? "narrow" : window.innerWidth < 1024 ? "medium" : "wide");
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      clearTimeout(timer.current);
    };
  }, []);

  const onIndexChange = useCallback((next: number) => {
    current.current = next;
    setIndex(next);
  }, []);

  /**
   * The carousel only exposes previous and next, so walk to the target with its own arrows.
   * It queues at most two slides ahead, hence the retry.
   */
  const show = useCallback(
    (goal: number, delay = 140) => {
      clearTimeout(timer.current);
      if (support !== "webgl") {
        onIndexChange(goal);
        return;
      }
      let tries = 0;
      const step = () => {
        const from = current.current;
        if (from === goal || tries++ > 30) return;
        const count = projects.length;
        const forward = (goal - from + count) % count <= count / 2;
        const arrow = stage.current?.querySelector<HTMLButtonElement>(
          forward ? ".liquid-drag__next" : ".liquid-drag__prev",
        );
        if (!arrow) {
          onIndexChange(goal);
          return;
        }
        arrow.click();
        timer.current = setTimeout(step, current.current === from ? 120 : 30);
      };
      timer.current = setTimeout(step, delay);
    },
    [onIndexChange, projects.length, support],
  );

  const cancel = () => clearTimeout(timer.current);

  const project = projects[index];
  // The carousel reads this once as a key for its textures, so keep the shape stable.
  const items = projects.map((p) => ({
    title: p.name,
    image: p.workImage,
    background: p.tint,
    color: "#10131a",
    alt: p.tag,
  }));

  if (support === "none") return <ProjectList projects={projects} />;

  return (
    <div className={styles.js}>
      <div ref={stage} className={styles.stage} style={{ background: project.tint }}>
        <NearView minHeight="100%" className={styles.fill}>
          {support === "webgl" && font ? (
            <LiquidDrag
              items={items}
              {...SIZES[size]}
              fontFamily={font}
              fontWeight={500}
              distortion={0.55}
              dispersion={0.35}
              shine={0.4}
              duration={0.8}
              onIndexChange={onIndexChange}
              ariaLabel="Projects. Drag, or use the left and right arrow keys."
            />
          ) : null}
        </NearView>
      </div>

      <nav className={styles.names} aria-label="All seven projects">
        <ul>
          {projects.map((p, i) => (
            <li key={p.slug}>
              <Link
                href={`/work/${p.slug}`}
                prefetch={false}
                className={styles.name}
                data-active={i === index || undefined}
                onPointerEnter={(event) => event.pointerType === "mouse" && show(i)}
                onPointerLeave={cancel}
                onFocus={(event) =>
                  event.currentTarget.matches(":focus-visible") && show(i, 0)
                }
                onClick={cancel}
              >
                <span className={styles.dot} style={{ background: p.tint }} aria-hidden="true" />
                {p.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className={styles.detail}>
        <div>
          <h3>{project.name}</h3>
          <p className={styles.summary}>{project.summary}</p>
        </div>
        <div>
          <p className={styles.stack}>{project.stack.join(", ")}</p>
          <div className={styles.actions}>
            <Button href={`/work/${project.slug}`} arrow>
              Open case
            </Button>
            {project.live ? (
              <Button variant="quiet" href={project.live} target="_blank" rel="noreferrer">
                Live
              </Button>
            ) : null}
            {project.code ? (
              <Button variant="quiet" href={project.code} target="_blank" rel="noreferrer">
                Code
              </Button>
            ) : null}
            {project.site ? (
              <Button variant="quiet" href={project.site.href} target="_blank" rel="noreferrer">
                {project.site.label}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
