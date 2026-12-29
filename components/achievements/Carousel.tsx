"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { NearView } from "@/components/ui/NearView";
import { Lightbox, type LightboxImage } from "@/components/work/Lightbox";
import styles from "./achievements.module.css";

const CircularCarousel = dynamic(() => import("@/components/reactbits/CircularCarousel/CircularCarousel"), {
  ssr: false,
});

export type Slide = LightboxImage & { title: string; subtitle: string };

export function Carousel({ slides }: { slides: Slide[] }) {
  const [open, setOpen] = useState<LightboxImage | null>(null);
  const [narrow, setNarrow] = useState(false);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(true);
  // The component keeps drawing for ever if it may snap while nothing moves, so snapping is on only around a gesture.
  const [snap, setSnap] = useState(false);
  const [held, setHeld] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const playing = inView && !paused && !held && !open && !still;

  const release = () => {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => setSnap(false), 2000);
  };

  // Step with our own timer through the carousel's arrow key handling: nothing runs between steps.
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      box.current
        ?.querySelector(".circular-carousel")
        ?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    }, 4500);
    return () => clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    const width = window.matchMedia("(max-width: 699px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setNarrow(width.matches);
      setStill(motion.matches);
    };
    update();
    width.addEventListener("change", update);
    motion.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), {
      threshold: 0.35,
    });
    if (box.current) observer.observe(box.current);
    return () => {
      width.removeEventListener("change", update);
      motion.removeEventListener("change", update);
      observer.disconnect();
      clearTimeout(settle.current);
    };
  }, []);

  return (
    <>
      <div
        ref={box}
        className={styles.stage}
        onPointerEnter={(event) => event.pointerType === "mouse" && setHeld(true)}
        onPointerLeave={(event) => event.pointerType === "mouse" && setHeld(false)}
        onFocus={(event) => setHeld(event.target.matches(":focus-visible"))}
        onBlur={() => setHeld(false)}
        onPointerDownCapture={() => {
          clearTimeout(settle.current);
          setSnap(true);
        }}
        onPointerUpCapture={release}
        onPointerCancelCapture={release}
      >
        <NearView minHeight="100%" className={styles.fill}>
          <CircularCarousel
            items={slides.map(({ src, alt, title, subtitle }) => ({ src, alt, title, subtitle }))}
            preset="cylinder"
            captions
            cardWidth={narrow ? 300 : 460}
            aspectRatio={4 / 3}
            gap={narrow ? 24 : 56}
            tilt={-4}
            intro="none"
            autoplay="off"
            snap={snap}
            parallax={0}
            stretch={0}
            depthFade={0.85}
            fadeColor="#ffffff"
            innerShade={1}
            cornerRadius={14}
            onItemClick={(_, index) => setOpen(slides[index])}
          />
        </NearView>
      </div>
      <p className={styles.hint}>
        <span>Select a picture to read it large.</span>
        {still ? null : (
          <button type="button" className="btn btn-quiet" aria-pressed={paused} onClick={() => setPaused((v) => !v)}>
            {paused ? "Play" : "Pause"}
          </button>
        )}
      </p>
      <Lightbox image={open} onClose={() => setOpen(null)} />
    </>
  );
}
