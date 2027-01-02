/** Local work only: the same behaviour as the database, kept as JSON files in .data/. */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { dayLabel, hourLabel } from "./labels";
import type { Count, NewMessage, Store } from "./store";

type StoredVisitor = {
  id: string;
  addressHash: string;
  city: string | null;
  country: string | null;
  firstSeen: number;
  lastSeen: number;
  /** Start of each hour, India time, in which this visitor was seen. */
  hours: number[];
};
type StoredMessage = NewMessage & { createdAt: number };
type StoredTry = { addressHash: string; at: number };

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// India has no daylight saving, so a fixed offset is exact.
const IST = 5.5 * HOUR;

const istText = (time: number) => new Date(time + IST).toISOString();
const istDay = (time: number) => istText(time).slice(0, 10);
const istHour = (time: number) => Math.floor((time + IST) / HOUR) * HOUR - IST;

// Each route can be bundled with its own copy of this module, so the queue lives on globalThis.
const shared = globalThis as typeof globalThis & { __portfolioFileQueue?: Promise<unknown> };

function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const result = (shared.__portfolioFileQueue ?? Promise.resolve()).then(task, task);
  shared.__portfolioFileQueue = result.catch(() => undefined);
  return result;
}

const folder = () => path.join(/* turbopackIgnore: true */ process.cwd(), ".data");

async function read<T>(name: string): Promise<T[]> {
  try {
    return JSON.parse(await readFile(path.join(folder(), name), "utf8")) as T[];
  } catch (error) {
    // Only a missing file counts as empty. A damaged one must not be silently replaced.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function write(name: string, rows: unknown[]): Promise<void> {
  await mkdir(folder(), { recursive: true });
  await writeFile(path.join(folder(), ".gitignore"), "*\n");
  const target = path.join(folder(), name);
  const draft = `${target}.${randomUUID()}.tmp`;
  await writeFile(draft, JSON.stringify(rows));
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(draft, target);
      return;
    } catch (error) {
      // Windows refuses the swap for a moment while a scanner or editor has the file open.
      if (attempt === 5) {
        await rm(draft, { force: true });
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt));
    }
  }
}

function top(names: (string | null)[]): Count[] {
  const counts = new Map<string, number>();
  for (const name of names) if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, visitors]) => ({ name, visitors }))
    .sort((a, b) => b.visitors - a.visitors || a.name.localeCompare(b.name))
    .slice(0, 8);
}

export const fileStore: Store = {
  recordVisit({ cookieId, addressHash, city, country, now }) {
    return inTurn(async () => {
      const visitors = await read<StoredVisitor>("visitors.json");
      const time = now.getTime();
      let visitor =
        visitors.find((row) => row.id === cookieId) ??
        visitors
          .filter((row) => row.addressHash === addressHash && row.lastSeen > time - DAY)
          .sort((a, b) => b.lastSeen - a.lastSeen)[0];
      if (!visitor) {
        visitor = { id: randomUUID(), addressHash, city, country, firstSeen: time, lastSeen: time, hours: [] };
        visitors.push(visitor);
      }
      visitor.addressHash = addressHash;
      visitor.lastSeen = time;
      const hour = istHour(time);
      if (!visitor.hours.includes(hour)) visitor.hours.push(hour);
      await write("visitors.json", visitors);
      return { id: visitor.id, issued: istDay(visitor.firstSeen), city: visitor.city, country: visitor.country };
    });
  },

  stats(now) {
    return inTurn(async () => {
      const visitors = await read<StoredVisitor>("visitors.json");
      const time = now.getTime();
      const today = istDay(time);
      const days = visitors.map((row) => new Set(row.hours.map(istDay)));
      const hours = visitors.map((row) => new Set(row.hours));
      return {
        total: visitors.length,
        newToday: visitors.filter((row) => istDay(row.firstSeen) === today).length,
        returning: days.filter((set) => set.size > 1).length,
        countries: top(visitors.map((row) => row.country)),
        cities: top(visitors.map((row) => (row.city ? [row.city, row.country].filter(Boolean).join(", ") : null))),
        daily: Array.from({ length: 30 }, (_, i) => {
          const day = istDay(time - (29 - i) * DAY);
          return { label: dayLabel(day), value: days.filter((set) => set.has(day)).length };
        }),
        hourly: Array.from({ length: 24 }, (_, i) => {
          const hour = istHour(time) - (23 - i) * HOUR;
          return { label: hourLabel(istText(hour).replace("T", " ")), value: hours.filter((set) => set.has(hour)).length };
        }),
      };
    });
  },

  saveMessage(message, hourlyLimit, now) {
    return inTurn(async () => {
      const messages = await read<StoredMessage>("messages.json");
      const since = now.getTime() - HOUR;
      const recent = messages.filter((row) => row.senderHash === message.senderHash && row.createdAt > since);
      if (recent.length >= hourlyLimit) return "limited";
      messages.push({ ...message, createdAt: now.getTime() });
      await write("messages.json", messages);
      return "saved";
    });
  },

  messages(limit) {
    return inTurn(async () => {
      const rows = await read<StoredMessage>("messages.json");
      return rows
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, limit)
        .map(({ id, name, email, needs, stage, timing, details, createdAt }) => ({
          id, name, email, needs, stage, timing, details,
          received: istText(createdAt).slice(0, 16).replace("T", " "),
        }));
    });
  },

  takeAdminTry(addressHash, limit, windowMs, now) {
    return inTurn(async () => {
      const since = now.getTime() - windowMs;
      const tries = (await read<StoredTry>("tries.json")).filter((row) => row.at > since);
      if (tries.filter((row) => row.addressHash === addressHash).length >= limit) return false;
      tries.push({ addressHash, at: now.getTime() });
      await write("tries.json", tries);
      return true;
    });
  },
};
