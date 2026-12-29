"use client";

import { useEffect, useState } from "react";

export type Ticket = { id: string; issued: string; place: string | null };

export type Visitor = { state: "loading" | "ready" | "off"; ticket: Ticket | null };

const off: Visitor = { state: "off", ticket: null };

// One visit per page load, shared by every component that asks.
let visit: Promise<Visitor> | null = null;

async function recordVisit(): Promise<Visitor> {
  try {
    const response = await fetch("/api/visit", { method: "POST" });
    const body: { status?: string; ticket?: Ticket } = await response.json();
    return body.status === "ok" && body.ticket ? { state: "ready", ticket: body.ticket } : off;
  } catch {
    return off;
  }
}

export function useVisitor(): Visitor {
  const [visitor, setVisitor] = useState<Visitor>({ state: "loading", ticket: null });

  useEffect(() => {
    let alive = true;
    visit ??= recordVisit();
    void visit.then((result) => {
      if (alive) setVisitor(result);
    });
    return () => {
      alive = false;
    };
  }, []);

  return visitor;
}
