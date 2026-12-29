"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import type FolderType from "@/components/reactbits/Folder/Folder";
import styles from "./resources.module.css";

const Folder = dynamic(() => import("@/components/reactbits/Folder/Folder"), { ssr: false });

type Props = Pick<ComponentProps<typeof FolderType>, "items" | "size" | "draggable" | "onItemClick"> & { size: number };

/** Long enough for the opening drop or a closing flap to finish before the picture is taken. */
const SETTLE_MS = 2400;

function isBlank(canvas: HTMLCanvasElement) {
  const probe = document.createElement("canvas");
  probe.width = probe.height = 24;
  const context = probe.getContext("2d", { willReadFrequently: true });
  if (!context) return true;
  context.drawImage(canvas, 0, 0, 24, 24);
  return context.getImageData(0, 0, 24, 24).data.every((value) => value === 0);
}

/**
 * The closed folder keeps drawing frames for ever. Once it has settled, or left the screen,
 * a copy of what it last drew takes its place; a pointer, focus or tap brings the real one back.
 */
export default function FolderStage({ items, size, draggable, onItemClick }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const standRef = useRef<HTMLDivElement>(null);
  const played = useRef(false);
  const wanted = useRef({ open: false, focus: false });
  const movedAt = useRef(0);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [live, setLive] = useState(false);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const around = new IntersectionObserver(([entry]) => setNear(!!entry?.isIntersecting), { rootMargin: "120px 0px" });
    const inside = new IntersectionObserver(([entry]) => setSeen(!!entry?.isIntersecting), { threshold: 0.3 });
    around.observe(node);
    inside.observe(node);
    return () => {
      around.disconnect();
      inside.disconnect();
    };
  }, []);

  const clearCopy = useCallback(() => {
    copyRef.current?.replaceChildren();
    setCopied(false);
  }, []);

  /** A folder that has stopped drawing reads back empty; it needs no stand-in, so that is left alone. */
  const takeCopy = useCallback(() => {
    const source = liveRef.current;
    const holder = copyRef.current;
    if (!source?.querySelector(".folder-root") || !holder) return false;
    const copy = source.cloneNode(true) as HTMLElement;
    const drawn = source.querySelectorAll("canvas");
    copy.querySelectorAll("canvas").forEach((canvas, i) => canvas.getContext("2d")?.drawImage(drawn[i]!, 0, 0));
    if (Array.from(copy.querySelectorAll("canvas")).some(isBlank)) return false;
    holder.replaceChildren(copy);
    setCopied(true);
    return true;
  }, []);

  // Coming near: the first visit mounts the folder, and an open one comes straight back.
  useEffect(() => {
    if (near && !live && (!copied || open)) setLive(true);
  }, [near, live, copied, open]);

  // Gone from the screen: stop drawing, keep the space and a picture of the closed folder.
  useEffect(() => {
    if (near || !live) return;
    const frame = requestAnimationFrame(() => {
      const held = !!liveRef.current?.contains(document.activeElement);
      if (open || !played.current || !takeCopy()) clearCopy();
      setHover(false);
      setLive(false);
      if (held) requestAnimationFrame(() => standRef.current?.focus({ preventScroll: true }));
    });
    return () => cancelAnimationFrame(frame);
  }, [near, live, open, takeCopy, clearCopy]);

  // Closed and left alone in view. A keyboard user on the folder keeps the real one.
  useEffect(() => {
    if (!live || !seen || copied || open) return;
    let frame = 0;
    let timer = 0;
    const later = () => {
      timer = window.setTimeout(() => {
        const node = liveRef.current;
        const typing = !!node?.querySelector(":focus-visible");
        if (typing || performance.now() - movedAt.current < SETTLE_MS) return later();
        frame = requestAnimationFrame(() => {
          played.current = true;
          // A sheet dragged outside would jump back on return, so leave the folder running then.
          if (node?.querySelector('[data-folder-item][role="button"]')) return;
          if (takeCopy()) setLive(false);
        });
      }, SETTLE_MS);
    };
    later();
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    // hover: leaving the folder sets it drawing again, so it is worth another look.
  }, [live, seen, copied, open, hover, takeCopy]);

  // Back again: drop the picture once the real folder has drawn, then finish what was asked.
  useEffect(() => {
    if (!live || !copied) return;
    const timer = window.setTimeout(() => {
      clearCopy();
      if (wanted.current.focus) {
        liveRef.current?.querySelector<HTMLElement>(".folder-stage")?.focus({ preventScroll: true });
      }
      if (wanted.current.open) setOpen(true);
      wanted.current = { open: false, focus: false };
    }, 160);
    return () => window.clearTimeout(timer);
  }, [live, copied, clearCopy]);

  return (
    <div
      ref={rootRef}
      className={styles.holder}
      style={{ minHeight: Math.round(280 * size) }}
      // Movement, not entering: the folder only reacts to a pointer that moves, and a page
      // scrolled under a resting one must still settle.
      onPointerMove={(event) => {
        if (event.pointerType === "touch") return;
        movedAt.current = performance.now();
        setHover(true);
        setLive(true);
      }}
      onPointerLeave={() => setHover(false)}
    >
      {live ? (
        <div ref={liveRef} className={styles.live} data-waiting={copied || undefined}>
          <div style={{ paddingTop: Math.round(64 * size) }} className={styles.near}>
            <Folder
              items={items}
              variant="glass"
              theme="light"
              color="#1f4fd8"
              frost={0.55}
              size={size}
              draggable={draggable}
              zoomOnClick={false}
              onItemClick={onItemClick}
              intro={!played.current}
              open={open}
              onOpenChange={setOpen}
            />
          </div>
        </div>
      ) : null}
      <div ref={copyRef} className={styles.copy} aria-hidden="true" inert />
      {copied || !live ? (
        <div
          ref={standRef}
          className={styles.stand}
          style={{ top: Math.round(64 * size), width: Math.round(224 * size), height: Math.round(196 * size) }}
          role="button"
          tabIndex={0}
          aria-label="Folder"
          aria-expanded={false}
          onFocus={() => {
            if (!near) return;
            wanted.current.focus = true;
            setLive(true);
          }}
          onClick={() => {
            wanted.current.open = true;
            setLive(true);
          }}
        />
      ) : null}
    </div>
  );
}
