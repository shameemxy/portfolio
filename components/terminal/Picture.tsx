"use client";

import { useEffect, useRef } from "react";
import { paintDrawing, type Drawing } from "./drawing";
import styles from "./terminal.module.css";

/** The Mark sampled onto a 26 by 26 grid. */
const MARK = [
  "......##################..",
  "....####################..",
  "...#####################..",
  "..######################..",
  "..######################..",
  ".#######################..",
  ".#######..................",
  ".######...................",
  ".######...................",
  ".#######..................",
  ".############...####......",
  "..###########..#######....",
  "..##########...########...",
  "...########...##########..",
  "....#######..###########..",
  "......####...############.",
  "..................#######.",
  "...................######.",
  "...................######.",
  "..................#######.",
  "..#######################.",
  "..######################..",
  "..######################..",
  "..#####################...",
  "..####################....",
  "..##################......",
];

export function IdlePicture({ waiting }: { waiting: boolean }) {
  return (
    <div className={styles.idle}>
      <svg viewBox="0 0 26 26" className={styles.idleMark} aria-hidden="true">
        {MARK.flatMap((row, y) =>
          [...row].map((c, x) =>
            c === "#" ? <rect key={`${x}-${y}`} x={x + 0.08} y={y + 0.08} width="0.84" height="0.84" /> : null,
          ),
        )}
      </svg>
      <p className={styles.idleText}>{waiting ? "Reading ticket" : "Insert ticket"}</p>
    </div>
  );
}

/** Crisp cells, printed row by row in about a second. */
export function DrawingCanvas({ drawing, font, onPrinted }: { drawing: Drawing; font: () => string; onPrinted: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef(0);
  const printed = useRef(onPrinted);
  printed.current = onPrinted;

  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    let cell = 0;
    let frame = 0;
    shown.current = 0;

    const fit = () => {
      const box = node.parentElement!.getBoundingClientRect();
      const next = Math.max(1, Math.floor((box.width * window.devicePixelRatio) / drawing.cols));
      if (next === cell) return;
      cell = next;
      node.width = drawing.cols * cell;
      node.height = drawing.rows * cell;
      paintDrawing(ctx, drawing, cell, font(), shown.current);
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(node.parentElement!);

    const finish = () => {
      shown.current = drawing.rows;
      paintDrawing(ctx, drawing, cell, font());
      printed.current();
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
    else {
      let start = 0;
      const step = (now: number) => {
        start ||= now;
        const rows = Math.ceil(((now - start) / 1000) * drawing.rows);
        if (rows >= drawing.rows) return finish();
        shown.current = rows;
        paintDrawing(ctx, drawing, cell, font(), rows);
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [drawing, font]);

  return (
    <>
      <canvas ref={canvas} className={styles.canvas} role="img" aria-label={`Pixel drawing: ${drawing.title}`} />
      <pre className="sr-only">{drawing.ascii.join("\n")}</pre>
    </>
  );
}
