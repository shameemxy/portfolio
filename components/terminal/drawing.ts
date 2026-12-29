/** The drawing reply, how to fetch it, and how to paint it. */

export type Drawing = {
  ticket: string;
  title: string;
  cols: number;
  rows: number;
  palette: string[];
  cells: number[][];
  ascii: string[];
  facts: [string, string][];
};

export class DrawingError extends Error {}

const ASLEEP = "The drawing server is asleep or out of reach. Wait a few seconds, then feed the ticket again.";

function isDrawing(value: unknown): value is Drawing {
  const d = value as Drawing;
  return (
    !!d &&
    typeof d.ticket === "string" &&
    typeof d.title === "string" &&
    Number.isInteger(d.cols) &&
    Number.isInteger(d.rows) &&
    d.cols > 0 &&
    d.cols <= 160 &&
    d.rows > 0 &&
    d.rows <= 120 &&
    Array.isArray(d.palette) &&
    d.palette.every((c) => /^#[0-9a-f]{6}$/i.test(c)) &&
    Array.isArray(d.cells) &&
    d.cells.length === d.rows &&
    d.cells.every((row) => Array.isArray(row) && row.length === d.cols && row.every((n) => !!d.palette[n])) &&
    Array.isArray(d.ascii) &&
    d.ascii.every((line) => typeof line === "string") &&
    Array.isArray(d.facts) &&
    d.facts.every((f) => Array.isArray(f) && typeof f[0] === "string" && typeof f[1] === "string")
  );
}

export async function requestDrawing(artifact: string): Promise<Drawing> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch("/api/pixel_art", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artifact }),
      signal: AbortSignal.timeout(20_000),
    });
    body = await response.json();
  } catch {
    throw new DrawingError(ASLEEP);
  }
  if (response.ok && isDrawing(body)) return body;
  const reason = (body as { error?: unknown } | null)?.error;
  if (response.status >= 400 && response.status < 500 && typeof reason === "string") throw new DrawingError(reason);
  throw new DrawingError(ASLEEP);
}

const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 299 * (n >> 16) + 587 * ((n >> 8) & 255) + 114 * (n & 255) > 140_000;
};

/**
 * Paints the first `shown` rows as square cells of `cell` device pixels: the colour,
 * its ascii character pressed faintly into it, and a hairline gap between cells.
 */
export function paintDrawing(
  ctx: CanvasRenderingContext2D,
  d: Drawing,
  cell: number,
  font: string,
  shown = d.rows,
) {
  ctx.clearRect(0, 0, d.cols * cell, d.rows * cell);
  ctx.font = `600 ${Math.round(cell * 1.05)}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const gap = cell >= 6 ? Math.max(1, Math.round(cell / 14)) : 0;
  for (let y = 0; y < Math.min(shown, d.rows); y++) {
    for (let x = 0; x < d.cols; x++) {
      const colour = d.palette[d.cells[y][x]];
      ctx.fillStyle = colour;
      ctx.fillRect(x * cell, y * cell, cell, cell);
      const glyph = d.ascii[y]?.[x];
      if (glyph && glyph !== " " && cell >= 7) {
        ctx.fillStyle = isLight(colour) ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.3)";
        ctx.fillText(glyph, x * cell + cell / 2, y * cell + cell / 2 + cell * 0.04);
      }
      if (gap) {
        ctx.fillStyle = "rgba(3,14,16,0.28)";
        ctx.fillRect(x * cell + cell - gap, y * cell, gap, cell);
        ctx.fillRect(x * cell, y * cell + cell - gap, cell, gap);
      }
    }
  }
}

/** A sharp PNG, 1280 px wide for a 64 column drawing, with the ticket and title underneath. */
export async function downloadDrawing(d: Drawing, font: string): Promise<void> {
  const cell = Math.max(1, Math.floor(1280 / d.cols));
  const art = document.createElement("canvas");
  art.width = d.cols * cell;
  art.height = d.rows * cell;
  const footer = 112;
  const page = document.createElement("canvas");
  page.width = art.width;
  page.height = art.height + footer;
  const artCtx = art.getContext("2d");
  const ctx = page.getContext("2d");
  if (!artCtx || !ctx) return;
  await document.fonts.load(`600 20px ${font}`).catch(() => {});
  paintDrawing(artCtx, d, cell, font);
  ctx.fillStyle = "#07171a";
  ctx.fillRect(0, 0, page.width, page.height);
  ctx.drawImage(art, 0, 0);
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e4fbf2";
  ctx.font = `500 30px ${font}`;
  ctx.fillText(d.title, 32, art.height + 40, page.width - 64);
  ctx.fillStyle = "#86bdb2";
  ctx.font = `400 22px ${font}`;
  ctx.fillText(d.ticket, 32, art.height + 80);
  ctx.textAlign = "right";
  ctx.fillText("Shameem Muhammed", page.width - 32, art.height + 80);
  const blob = await new Promise<Blob | null>((done) => page.toBlob(done, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `shameem-drawing-${d.ticket}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
