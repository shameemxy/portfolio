import { NextResponse, type NextRequest } from "next/server";
import { deviceHash, isAutomated, isPrefetch, originMatches, requestPlace } from "@/lib/server/request";
import { getStore } from "@/lib/server/store";
import { logStoreError } from "@/lib/server/store-errors";
import { ticketId } from "@/lib/ticket-id";

const COOKIE = "sm_visitor";
const YEAR = 60 * 60 * 24 * 365;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const { headers } = request;
  if (originMatches(headers) === "different") return reply({ status: "refused" }, 403);
  if (isAutomated(headers) || isPrefetch(headers)) return reply({ status: "skipped" });

  const addressHash = deviceHash(headers);
  if (!addressHash) return reply({ status: "unavailable" });

  const cookie = request.cookies.get(COOKIE)?.value ?? "";
  try {
    const store = await getStore();
    if (!store) return reply({ status: "unavailable" });

    const visitor = await store.recordVisit({
      cookieId: UUID.test(cookie) ? cookie : null,
      addressHash,
      ...requestPlace(headers),
      now: new Date(),
    });
    // Nothing else may be added here: a serial or a total would give away the visitor count.
    const response = reply({
      status: "ok",
      ticket: {
        id: ticketId(visitor.id),
        issued: visitor.issued,
        place: [visitor.city, visitor.country].filter(Boolean).join(", ") || null,
      },
    });
    response.cookies.set(COOKIE, visitor.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: YEAR,
    });
    return response;
  } catch (error) {
    logStoreError("Visit could not be recorded", error);
    return reply({ status: "unavailable" });
  }
}
