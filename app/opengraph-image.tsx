import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { MARK_PATH } from "@/components/brand/Mark";
import { site } from "@/lib/site";

export const alt = `${site.name}: I design and build web apps and AI features, start to finish.`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (file: string) => readFile(join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans", file));

export default async function Image() {
  const [regular, medium] = await Promise.all([font("Geist-Regular.ttf"), font("Geist-Medium.ttf")]);
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: 80,
          color: "#fff",
          backgroundImage: "linear-gradient(#0f3fa6, #2a63d6 55%, #86aef2 85%, #e6effd)",
          fontFamily: "Geist",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 34, fontWeight: 500 }}>
          <svg width="56" height="56" viewBox="0 0 32 32" fill="#fff">
            <path d={MARK_PATH} />
            <path d={MARK_PATH} transform="rotate(180 16 16)" />
          </svg>
          {site.name}
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 68, lineHeight: 1.14, letterSpacing: -1.7, marginBottom: 90 }}>
          <div style={{ display: "flex" }}>I design and build web apps</div>
          <div style={{ display: "flex" }}>and AI features, start to finish.</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist", data: regular, weight: 400 },
        { name: "Geist", data: medium, weight: 500 },
      ],
    },
  );
}
