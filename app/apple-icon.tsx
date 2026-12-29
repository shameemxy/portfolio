import { ImageResponse } from "next/og";
import { MARK_PATH } from "@/components/brand/Mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1f4fd8" }}>
        <svg width="124" height="124" viewBox="0 0 32 32" fill="#fff">
          <path d={MARK_PATH} />
          <path d={MARK_PATH} transform="rotate(180 16 16)" />
        </svg>
      </div>
    ),
    size,
  );
}
