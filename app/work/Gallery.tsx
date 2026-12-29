"use client";

import Image from "next/image";
import { useState } from "react";
import { Lightbox, type LightboxImage } from "@/components/work/Lightbox";
import type { Shot } from "@/lib/projects";
import styles from "./case.module.css";

export function Gallery({ shots }: { shots: Shot[] }) {
  const [open, setOpen] = useState<LightboxImage | null>(null);
  const tall = (s: Shot) => s.height > s.width;

  const figure = (shot: Shot, sizes: string) => (
    <figure key={shot.src}>
      <button type="button" onClick={() => setOpen(shot)} aria-label={`Open full size: ${shot.caption ?? shot.alt}`}>
        <Image src={shot.src} width={shot.width} height={shot.height} alt={shot.alt} sizes={sizes} quality={88} />
      </button>
      {shot.caption ? <figcaption>{shot.caption}</figcaption> : null}
    </figure>
  );

  const wide = shots.filter((s) => !tall(s));
  const phone = shots.filter(tall);

  return (
    <>
      {wide.length ? (
        <div className={styles.wide}>{wide.map((s) => figure(s, "(min-width: 1104px) 1040px, 100vw"))}</div>
      ) : null}
      {phone.length ? (
        <div className={styles.phones} data-count={phone.length}>
          {phone.map((s) => figure(s, "(min-width: 768px) 300px, 50vw"))}
        </div>
      ) : null}
      <Lightbox image={open} onClose={() => setOpen(null)} />
    </>
  );
}
