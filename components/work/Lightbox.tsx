"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./lightbox.module.css";

export type LightboxImage = { src: string; width: number; height: number; alt: string; caption?: string };

/** A native modal dialog: focus is trapped, Escape closes and focus goes back to the opener. */
export function Lightbox({ image, onClose }: { image: LightboxImage | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [actual, setActual] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !image) return;
    setActual(false);
    if (!dialog.open) dialog.showModal();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [image]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-label={image?.caption ?? image?.alt ?? "Image"}
      onClose={onClose}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target === ref.current || target.dataset.backdrop !== undefined) ref.current?.close();
      }}
    >
      {image ? (
        <div className={styles.frame}>
          <div className={styles.bar}>
            <p>{image.caption ?? ""}</p>
            <button type="button" className="btn btn-quiet" aria-pressed={actual} onClick={() => setActual((v) => !v)}>
              {actual ? "Fit to screen" : "Full size"}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => ref.current?.close()}>
              Close
            </button>
          </div>
          <div className={styles.view} data-actual={actual || undefined} data-backdrop="" tabIndex={actual ? 0 : -1}>
            {/* The file itself, so "Full size" shows every pixel. */}
            <img src={image.src} width={image.width} height={image.height} alt={image.alt} />
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
