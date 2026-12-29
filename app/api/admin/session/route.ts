import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  SESSION_SECONDS,
  addressKey,
  adminSecret,
  makeSession,
  passwordMatches,
} from "@/lib/server/admin-auth";
import { underLimit } from "@/lib/server/rate-limit";
import { clientAddress, originMatches, readText } from "@/lib/server/request";
import { getStore } from "@/lib/server/store";
import { isMissingTable, logStoreError } from "@/lib/server/store-errors";

const TRIES = 5;
const WINDOW = 15 * 60 * 1000;

/** Back to the admin page, setting or clearing the session on the way. */
function back(notice?: "wrong" | "wait" | "unavailable", session?: { value: string; maxAge: number }) {
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: notice ? `/admin?notice=${notice}` : "/admin", "Cache-Control": "no-store" },
  });
  if (session) {
    response.cookies.set(ADMIN_COOKIE, session.value, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/admin",
      maxAge: session.maxAge,
    });
  }
  return response;
}

export async function POST(request: Request) {
  const secret = adminSecret();
  if (!secret) return new NextResponse(null, { status: 404 });
  if (originMatches(request.headers) !== "same") return new NextResponse(null, { status: 403 });

  const body = await readText(request, 4096);
  if (!body.ok) return new NextResponse(null, { status: body.reason === "too-large" ? 413 : 400 });
  const form = new URLSearchParams(body.text);
  if (form.get("action") === "signout") return back(undefined, { value: "", maxAge: 0 });

  const key = addressKey(secret, clientAddress(request.headers) ?? "unknown");
  if (!underLimit(`admin:${key}`, TRIES, WINDOW)) return back("wait");
  try {
    const store = await getStore();
    if (store && !(await store.takeAdminTry(key, TRIES, WINDOW, new Date()))) return back("wait");
  } catch (error) {
    logStoreError("Sign-in could not be counted", error);
    // Before the schema is applied the in-memory limit still holds, so the owner can sign in and be told.
    if (!isMissingTable(error)) return back("unavailable");
  }

  if (!passwordMatches(secret, form.get("password") ?? "")) return back("wrong");
  return back(undefined, { value: makeSession(secret), maxAge: SESSION_SECONDS });
}
