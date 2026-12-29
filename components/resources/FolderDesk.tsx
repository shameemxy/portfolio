"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { site } from "@/lib/site";
import FolderStage from "./FolderStage";
import styles from "./resources.module.css";

// The folder paints these onto a canvas, which keeps flat colours, text and images only.
const items = [
  {
    title: "Case notes",
    content: (
      <div className={styles.notes}>
        <span className={styles.paperTitle}>Case notes</span>
        <span className={styles.rule} style={{ width: "88%" }} />
        <span className={styles.rule} style={{ width: "72%" }} />
        <span className={styles.rule} style={{ width: "82%" }} />
        <span className={styles.block} />
        <span className={styles.rule} style={{ width: "66%" }} />
        <span className={styles.rule} style={{ width: "78%" }} />
      </div>
    ),
  },
  {
    title: "Resume",
    image: "/images/resources/resume-page-1.webp",
    alt: "First page of the resume",
  },
  {
    title: "Visitor ticket",
    content: (
      <div className={styles.pass}>
        <span className={styles.passTitle}>Visitor</span>
        <span className={styles.passTitle}>ticket</span>
        <span className={styles.passTear} />
        <span className={styles.passBar} style={{ width: "82%" }} />
        <span className={styles.passBar} style={{ width: "56%" }} />
      </div>
    ),
  },
];

function downloadResume() {
  const link = document.createElement("a");
  link.href = site.resume;
  link.download = site.resume.slice(1);
  document.body.append(link);
  link.click();
  link.remove();
}

function goToTicket() {
  const ticket = document.getElementById("ticket-card");
  if (!ticket) return;
  ticket.focus({ preventScroll: true });
  ticket.scrollIntoView({ block: "center" });
}

export default function FolderDesk() {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ size: 1.5, touch: false });

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    // Three open sheets are about 370px wide at size 1.
    const measure = () => setFit({ size: Math.min(1.5, Math.max(0.78, node.clientWidth / 380)), touch });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, []);

  const onItemClick = (_: unknown, index: number) => {
    if (index === 0) router.push("/highlights");
    else if (index === 1) downloadResume();
    else goToTicket();
  };

  return (
    <div>
      <div ref={ref} className={styles.stage}>
        <FolderStage
          items={items}
          size={fit.size}
          draggable={!fit.touch}
          onItemClick={onItemClick}
        />
      </div>
      <p className={styles.hint}>Open the folder and pick a sheet, or use these.</p>
      <div className={styles.links}>
        <Button variant="quiet" href={site.resume} download>
          Download resume
        </Button>
        <Button variant="quiet" href="/highlights" arrow>
          Read the case notes
        </Button>
        <Button variant="quiet" onClick={goToTicket}>
          Go to your ticket
        </Button>
      </div>
    </div>
  );
}
