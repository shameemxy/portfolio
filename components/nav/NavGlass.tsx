"use client";

import { useEffect } from "react";
import GlassSurface, { GlassLens } from "@/components/reactbits/GlassSurface/GlassSurface";
import type { NavBox } from ".";

/**
 * The glass treats any canvas on the page as moving picture and redraws for ever while one is near.
 * Marking them as glass furniture leaves them out of the refraction, so the engine can rest.
 */
function leaveOutCanvases() {
  for (const canvas of document.getElementsByTagName("canvas")) {
    if (!canvas.closest("[data-glass-stage]")) canvas.setAttribute("data-glass-stage", "");
  }
}

type Props = { boxes: NavBox[]; lit: number; tone: "blue" | "light" };

/**
 * Decoration behind the real links: a glass pill, and a lens that slides to the lit item.
 * The spans only give the lens the same positions as the links.
 */
export default function NavGlass({ boxes, lit, tone }: Props) {
  const blue = tone === "blue";

  useEffect(() => {
    leaveOutCanvases();
    const added = new MutationObserver(leaveOutCanvases);
    added.observe(document.body, { childList: true, subtree: true });
    return () => added.disconnect();
  }, []);

  return (
    <div className="nav-glass" aria-hidden="true" inert>
      <GlassSurface
        width="100%"
        height="100%"
        borderRadius={999}
        tint={blue ? "#0c328c" : "#ffffff"}
        tintOpacity={blue ? 0.45 : 0.84}
        frost={14}
        depth={14}
        shadow={0.25}
        interactive={false}
        elasticity={0}
        adaptive={false}
        intro={false}
      >
        <div className="nav-glass-items">
          {boxes.map((box, index) => (
            <span key={index} role="tab" style={{ left: box.left, width: box.width }} />
          ))}
        </div>
        {lit >= 0 ? (
          <GlassLens control="tabs" value={lit} height={36} tint={blue ? "rgb(255 255 255 / 0.18)" : "rgb(16 19 26 / 0.08)"} />
        ) : null}
      </GlassSurface>
    </div>
  );
}
