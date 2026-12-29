import type { Ticket } from "./visitor";

const OPEN = '<metadata id="sm-ticket">';
const CLOSE = "</metadata>";
const ID = /^SM(-[0-9A-HJKMNP-TV-Z]{4}){3}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const escapeXml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A printable vector ticket with no remote fonts or links. */
export function ticketSvg(t: Ticket): string {
  const data = JSON.stringify({ v: 1, id: t.id, issued: t.issued });
  const line = [t.issued, t.place].filter(Boolean).join("  ·  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="360" viewBox="0 0 900 360" font-family="Geist, Arial, sans-serif">
${OPEN}${data}${CLOSE}
<rect width="900" height="360" rx="28" fill="#ffffff"/>
<rect x="1" y="1" width="898" height="358" rx="27" fill="none" stroke="#e3e8f1" stroke-width="2"/>
<text x="56" y="92" font-size="28" fill="#10131a">Shameem Muhammed</text>
<text x="56" y="132" font-size="20" fill="#646c7c">Visitor ticket</text>
<text x="56" y="240" font-size="52" letter-spacing="2" fill="#1f4fd8">${escapeXml(t.id)}</text>
<text x="56" y="300" font-size="20" fill="#454c5a">${escapeXml(line)}</text>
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
