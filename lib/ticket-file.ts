import type { Ticket } from "./visitor";

const OPEN = '<metadata id="sm-ticket">';
const CLOSE = "</metadata>";
const ID = /^SM(-[0-9A-HJKMNP-TV-Z]{4}){3}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const escapeXml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** "2026-12-29" as "29 Dec 2026", without going through a time zone. */
export function ticketDate(issued: string): string {
  if (!DATE.test(issued)) return issued;
  const [year, month, day] = issued.split("-").map(Number);
  return `${day} ${MONTHS[month - 1] ?? ""} ${year}`;
}

/** Bars read from the id, five bits a character. Offsets and widths run from 0 to 1. */
export function ticketBars(id: string): { at: number; size: number }[] {
  const units: number[] = [];
  for (const char of id.replace(/^SM|-/g, "")) {
    const value = Math.max(0, ALPHABET.indexOf(char));
    units.push(1 + (value & 3), 1 + ((value >> 2) & 1), 1 + ((value >> 3) & 3));
  }
  // Even entries are bars, odd entries are gaps, and the pattern ends on a bar.
  if (units.length % 2 === 0) units.push(2);
  const total = units.reduce((sum, unit) => sum + unit, 0);
  const bars: { at: number; size: number }[] = [];
  let at = 0;
  units.forEach((unit, index) => {
    if (index % 2 === 0) bars.push({ at: at / total, size: unit / total });
    at += unit;
  });
  return bars;
}

export const PERFORATION = { corner: 20, notch: 13, hole: 5, pitch: 18 };

/** Centres of the holes along a tear line of the given height, top to bottom. */
export function tearHoles(height: number): number[] {
  const { notch, pitch } = PERFORATION;
  const room = height - notch * 2;
  const count = Math.max(1, Math.floor(room / pitch) - 1);
  const gap = room / (count + 1);
  return Array.from({ length: count }, (_, i) => notch + gap * (i + 1));
}

const n = (value: number) => Math.round(value * 100) / 100;

/** The main part of the ticket. The tear line is its right edge. */
export function mainPath(width: number, height: number): string {
  const { corner: c, notch: k, hole: r } = PERFORATION;
  const holes = tearHoles(height)
    .map((y) => `L${n(width)} ${n(y - r)}A${r} ${r} 0 0 0 ${n(width)} ${n(y + r)}`)
    .join("");
  return (
    `M${c} 0L${n(width - k)} 0A${k} ${k} 0 0 0 ${n(width)} ${k}${holes}` +
    `L${n(width)} ${n(height - k)}A${k} ${k} 0 0 0 ${n(width - k)} ${n(height)}` +
    `L${c} ${n(height)}A${c} ${c} 0 0 1 0 ${n(height - c)}L0 ${c}A${c} ${c} 0 0 1 ${c} 0Z`
  );
}

/**
 * The stub, with the tear line as its left edge (x = 0).
 * `strain(y)` is how far an unbroken bridge of paper at height y is still stretched
 * towards the main part; null means that bridge has given way.
 */
export function stubPath(width: number, height: number, strain?: (y: number) => number | null): string {
  const { corner: c, notch: k, hole: r } = PERFORATION;
  const holes = tearHoles(height);
  const edges = [k, ...holes.flatMap((y) => [y - r, y + r]), height - k];
  let tear = "";
  // Bottom to top: a bridge of paper, then the hole above it.
  for (let i = edges.length - 2; i >= 0; i -= 2) {
    const top = edges[i];
    const bottom = edges[i + 1];
    const middle = (top + bottom) / 2;
    const pull = strain?.(middle);
    if (pull === null) tear += `L1.2 ${n(middle)}`;
    else if (pull && pull > 0.2) {
      const neck = Math.min((bottom - top) * 0.3, pull * 0.45);
      tear += `L${n(-pull)} ${n(bottom - neck)}L${n(-pull)} ${n(top + neck)}`;
    }
    tear += `L0 ${n(top)}`;
    if (i > 0) tear += `A${r} ${r} 0 0 0 0 ${n(top - r * 2)}`;
  }
  return (
    `M${k} 0L${n(width - c)} 0A${c} ${c} 0 0 1 ${n(width)} ${c}L${n(width)} ${n(height - c)}` +
    `A${c} ${c} 0 0 1 ${n(width - c)} ${n(height)}L${k} ${n(height)}A${k} ${k} 0 0 0 0 ${n(height - k)}` +
    `${tear}A${k} ${k} 0 0 0 ${k} 0Z`
  );
}

// Same geometry as components/brand/Mark, repeated so this file has no component imports.
const MARK = "M27 3H12a8 8 0 0 0 0 16h.8l4-6H12a2 2 0 0 1 0-4h15z";
const mark = (x: number, y: number, size: number, extra = "") =>
  `<g transform="translate(${x} ${y}) scale(${size / 32})" ${extra}><path d="${MARK}"/><path d="${MARK}" transform="rotate(180 16 16)"/></g>`;

const FONT = "Geist, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** A printable vector ticket with no remote fonts or links. */
export function ticketSvg(t: Ticket): string {
  const data = JSON.stringify({ v: 1, id: t.id, issued: t.issued });
  const width = 880;
  const height = 340;
  const stub = 210;
  const main = width - stub;
  const id = escapeXml(t.id);
  const date = escapeXml(ticketDate(t.issued));
  const place = t.place ? escapeXml(t.place.slice(0, 40)) : "";
  const label = (x: number, y: number, text: string) =>
    `<text x="${x}" y="${y}" font-size="14" fill="#cfe0fb">${text}</text>`;
  const value = (x: number, y: number, text: string) =>
    `<text x="${x}" y="${y}" font-size="19" font-weight="500" fill="#ffffff">${text}</text>`;
  const bars = ticketBars(t.id)
    .map((bar) => `<rect x="42" y="${n(44 + bar.at * 252)}" width="50" height="${n(bar.size * 252)}"/>`)
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="420" viewBox="0 0 960 420" font-family="${FONT}" style="font-variant-numeric:tabular-nums">
<title>Visitor ticket ${id}</title>
${OPEN}${data}${CLOSE}
<defs>
<linearGradient id="blue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a63d6"/><stop offset="0.55" stop-color="#1f4fd8"/><stop offset="1" stop-color="#11358f"/></linearGradient>
<clipPath id="main"><path d="${mainPath(main, height)}"/></clipPath>
</defs>
<rect width="960" height="420" fill="#e9f0fc"/>
<g transform="translate(40 40)">
<g fill="#0a1c52" opacity="0.07" transform="translate(0 10)"><path d="${mainPath(main, height)}"/><path d="${stubPath(stub, height)}" transform="translate(${main} 0)"/></g>
<path d="${mainPath(main, height)}" fill="url(#blue)"/>
<g clip-path="url(#main)">${mark(main - 250, 30, 340, 'fill="#ffffff" opacity="0.08"')}</g>
${mark(44, 40, 30, 'fill="#ffffff"')}
<text x="86" y="62" font-size="20" font-weight="500" fill="#ffffff">Shameem Muhammed</text>
<text x="44" y="158" font-size="60" letter-spacing="-1.5" fill="#ffffff">Visitor ticket</text>
${place ? label(44, 208, "Place") + value(44, 234, place) + label(280, 208, "Issued") + value(280, 234, date) : label(44, 208, "Issued") + value(44, 234, date)}
<path d="M44 264H${main - 44}" stroke="#ffffff" stroke-opacity="0.28"/>
<text x="44" y="300" font-size="17" fill="#e6effd">Feed this file to the terminal below and it draws you a picture.</text>
<g transform="translate(${main} 0)">
<path d="${stubPath(stub, height)}" fill="#ffffff" stroke="#d5def0"/>
<g fill="#10131a">${bars}</g>
<text transform="translate(150 ${height / 2}) rotate(-90)" text-anchor="middle" font-size="23" font-weight="500" letter-spacing="1.5" fill="#11358f">${id}</text>
<text transform="translate(180 ${height / 2}) rotate(-90)" text-anchor="middle" font-size="14" fill="#646c7c">Ticket id</text>
</g>
</g>
</svg>
`;
}

/** Plain string search and JSON.parse. The file is never parsed as XML. */
export function readTicket(text: string): { id: string; issued: string } | null {
  const start = text.indexOf(OPEN);
  if (start < 0 || text.indexOf(OPEN, start + OPEN.length) >= 0) return null;
  const end = text.indexOf(CLOSE, start);
  if (end < 0) return null;
  try {
    const data: unknown = JSON.parse(text.slice(start + OPEN.length, end));
    if (typeof data !== "object" || data === null) return null;
    const { v, id, issued } = data as Record<string, unknown>;
    if (v !== 1 || typeof id !== "string" || typeof issued !== "string") return null;
    return ID.test(id) && DATE.test(issued) ? { id, issued } : null;
  } catch {
    return null;
  }
}
