import { adminSecret, validSession } from "./admin-auth";
import { getStore, type Stats } from "./store";

export type AdminView =
  | { state: "closed" }
  | { state: "signed-out" }
  | { state: "signed-in"; stats: Stats }
  | { state: "signed-in"; stats: null; problem: "no-database" | "unreadable" };

/** The only way the admin page gets figures, and only after the session has been checked. */
export async function adminView(session: string | undefined, now = new Date()): Promise<AdminView> {
  const secret = adminSecret();
  if (!secret) return { state: "closed" };
  if (!validSession(secret, session, now.getTime())) return { state: "signed-out" };
  try {
    const store = await getStore();
    if (!store) return { state: "signed-in", stats: null, problem: "no-database" };
    return { state: "signed-in", stats: await store.stats(now) };
  } catch (error) {
    console.error("Visitor figures could not be read:", error instanceof Error ? error.name : "unknown error");
    return { state: "signed-in", stats: null, problem: "unreadable" };
  }
}
