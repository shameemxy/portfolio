import { onVercel } from "./env";

export type VisitInput = {
  cookieId: string | null;
  addressHash: string;
  city: string | null;
  country: string | null;
  now: Date;
};

export type Visitor = {
  id: string;
  /** Day of the first visit, YYYY-MM-DD in India. */
  issued: string;
  city: string | null;
  country: string | null;
};

export type Count = { name: string; visitors: number };
export type Point = { label: string; value: number };

export type Stats = {
  total: number;
  newToday: number;
  /** Visitors seen on more than one day. */
  returning: number;
  countries: Count[];
  cities: Count[];
  /** Last 30 days, oldest first, in India time. */
  daily: Point[];
  /** Last 24 hours, oldest first, in India time. */
  hourly: Point[];
};

export type NewMessage = {
  id: string;
  name: string;
  email: string;
  needs: string;
  stage: string;
  timing: string;
  details: string;
  senderHash: string;
};

/** A saved brief as /admin shows it. */
export type Lead = Omit<NewMessage, "senderHash"> & {
  /** YYYY-MM-DD HH:MM in India. */
  received: string;
};

export interface Store {
  /**
   * Cookie match first. Otherwise the address hash, only for a visitor seen in the past 24 hours,
   * because many phones on one network share an address. Otherwise a new visitor.
   */
  recordVisit(input: VisitInput): Promise<Visitor>;
  stats(now: Date): Promise<Stats>;
  /** Checks the hourly limit and saves as one step, so parallel sends can't pass it together. */
  saveMessage(message: NewMessage, hourlyLimit: number, now: Date): Promise<"saved" | "limited">;
  /** Newest first. */
  messages(limit: number): Promise<Lead[]>;
  /** Counts one sign-in attempt. False once the limit for the window is used up. */
  takeAdminTry(addressHash: string, limit: number, windowMs: number, now: Date): Promise<boolean>;
}

/** Null when there is nowhere durable to write: on Vercel without a database. */
export async function getStore(): Promise<Store | null> {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return (await import("./neon-store")).neonStore(url);
  if (onVercel()) return null;
  return (await import("./file-store")).fileStore;
}
