"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Mark } from "@/components/brand/Mark";
import { Button } from "@/components/ui/Button";
import { mainPath, stubPath, ticketBars, ticketDate, ticketSvg } from "@/lib/ticket-file";
import { useVisitor, type Ticket } from "@/lib/visitor";
import styles from "./ticket.module.css";

/** How far the pull must get before the stub comes away on its own. */
const THRESHOLD = 0.6;
const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

const fileName = (ticket: Ticket) => `shameem-ticket-${ticket.id}.svg`;

function download(ticket: Ticket) {
  const url = URL.createObjectURL(new Blob([ticketSvg(ticket)], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName(ticket);
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function TicketDesk() {
  const { state, ticket } = useVisitor();
  const [torn, setTorn] = useState(false);
  const [message, setMessage] = useState("");

  const ticketRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const stubRef = useRef<HTMLDivElement>(null);
  const stubPaperRef = useRef<HTMLDivElement>(null);
  const mainPaperRef = useRef<HTMLDivElement>(null);

  /** tear runs 0 to 1 along the perforation; fall runs 0 to 1 once the stub is free. */
  const motion = useRef({ tear: 0, fall: 0, velocity: 0, raf: 0, busy: false });
  const pull = useRef<{ id: number; x: number; y: number; active: boolean } | null>(null);

  const draw = useCallback(() => {
    const card = ticketRef.current;
    const main = mainRef.current;
    const stub = stubRef.current;
    if (!card || !main || !stub || !mainPaperRef.current || !stubPaperRef.current) return;
    const { tear, fall } = motion.current;
    const height = card.offsetHeight;
    const compact = card.offsetWidth < 560;
    const angle = tear * (compact ? 4 : 6) + fall * (compact ? -1 : 1.5);
    const radians = (angle * Math.PI) / 180;
    // Bridges above the tear front are broken; those below stretch with the gap.
    const front = tear * height;
    const strain =
      tear <= 0 ? undefined : (y: number) => (fall > 0 || y < front ? null : radians * (height - y));

    mainPaperRef.current.style.clipPath = `path('${mainPath(main.offsetWidth, height)}')`;
    stubPaperRef.current.style.clipPath = `path('${stubPath(stub.offsetWidth, height, strain)}')`;

    const shift = (compact ? 8 : 16) * fall;
    main.style.transform = fall ? `translate3d(${-shift}px,0,0)` : "";
    stub.style.transform =
      tear || fall
        ? `translate3d(${(compact ? -2 : 14) * fall}px,${18 * fall}px,0) rotate(${angle}deg)`
        : "";
  }, []);

  useLayout(() => {
    const card = ticketRef.current;
    if (!card) return;
    const observer = new ResizeObserver(draw);
    observer.observe(card);
    draw();
    const current = motion.current;
    return () => {
      observer.disconnect();
      cancelAnimationFrame(current.raf);
    };
  }, [draw]);

  /** Runs one animation at a time; `step` gets seconds since start and returns false when done. */
  const run = useCallback(
    (step: (elapsed: number, dt: number) => boolean) => {
      const current = motion.current;
      cancelAnimationFrame(current.raf);
      let start = 0;
      let last = 0;
      const frame = (now: number) => {
        start ||= now;
        const dt = Math.min(0.032, last ? (now - last) / 1000 : 1 / 60);
        last = now;
        const more = step((now - start) / 1000, dt);
        draw();
        if (more) current.raf = requestAnimationFrame(frame);
      };
      current.raf = requestAnimationFrame(frame);
    },
    [draw],
  );

  const finish = useCallback(() => {
    if (!ticket) return;
    download(ticket);
    setTorn(true);
    setMessage(`Ticket torn off. ${fileName(ticket)} is downloading.`);
  }, [ticket]);

  const separate = useCallback(
    (duration: number) => {
      const current = motion.current;
      if (!ticket || current.busy) return;
      current.busy = true;
      if (reducedMotion()) {
        cancelAnimationFrame(current.raf);
        current.tear = 1;
        current.fall = 1;
        draw();
        finish();
        current.busy = false;
        return;
      }
      const from = current.tear;
      run((elapsed) => {
        const t = clamp(elapsed / duration);
        // Slow to start, like paper holding on, then quick.
        current.tear = from + (1 - from) * (duration > 0.4 ? t * t * (1.6 - 0.6 * t) : t);
        if (t < 1) return true;
        finish();
        current.velocity = 0;
        // A short damped drop, started once the last bridge has gone.
        queueMicrotask(() =>
          run((_, dt) => {
            current.velocity += (190 * (1 - current.fall) - 17 * current.velocity) * dt;
            current.fall += current.velocity * dt;
            const settled = Math.abs(1 - current.fall) < 0.002 && Math.abs(current.velocity) < 0.02;
            if (settled) {
              current.fall = 1;
              current.busy = false;
            }
            return !settled;
          }),
        );
        return false;
      });
    },
    [draw, finish, run, ticket],
  );

  const springBack = useCallback(() => {
    const current = motion.current;
    if (reducedMotion()) {
      cancelAnimationFrame(current.raf);
      current.tear = 0;
      current.fall = 0;
      draw();
      return;
    }
    current.velocity = 0;
    let speed = 0;
    run((_, dt) => {
      current.velocity += (-260 * current.tear - 24 * current.velocity) * dt;
      current.tear = Math.max(0, current.tear + current.velocity * dt);
      speed += (-200 * current.fall - 26 * speed) * dt;
      current.fall = Math.max(0, current.fall + speed * dt);
      const settled = current.tear < 0.003 && current.fall < 0.003;
      if (settled) {
        current.tear = 0;
        current.fall = 0;
      }
      return !settled;
    });
  }, [draw, run]);

  const restore = () => {
    motion.current.busy = false;
    setTorn(false);
    setMessage("The ticket is back in one piece.");
    springBack();
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!ticket || torn || motion.current.busy || event.button > 0) return;
    cancelAnimationFrame(motion.current.raf);
    pull.current = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    if (event.pointerType === "mouse") {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const held = pull.current;
    if (!held || held.id !== event.pointerId) return;
    const dx = event.clientX - held.x;
    const dy = event.clientY - held.y;
    if (!held.active) {
      // A mostly vertical swipe belongs to the page.
      const sideways = event.pointerType === "mouse" ? Math.hypot(dx, dy) > 3 : dx > 6 && dx > Math.abs(dy);
      if (!sideways) return;
      held.active = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const reach = Math.min(170, Math.max(76, (ticketRef.current?.offsetWidth ?? 0) * 0.22));
    const distance = dx + (event.pointerType === "mouse" ? Math.max(0, dy) * 0.6 : 0);
    motion.current.tear = Math.pow(clamp(distance / reach), 1.35);
    draw();
    if (motion.current.tear >= 0.94) {
      pull.current = null;
      separate(0.12);
    }
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const held = pull.current;
    if (!held || held.id !== event.pointerId) return;
    pull.current = null;
    if (event.type === "pointerup" && motion.current.tear >= THRESHOLD) separate(0.22);
    else if (motion.current.tear > 0) springBack();
  };

  const off = state === "off";

  return (
    <div className={styles.desk}>
      <div
        ref={ticketRef}
        id="ticket-card"
        tabIndex={-1}
        role="group"
        aria-label={ticket ? `Visitor ticket ${ticket.id}` : "Visitor ticket"}
        aria-busy={state === "loading"}
        className={styles.ticket}
        data-blank={ticket ? undefined : ""}
        data-torn={torn ? "" : undefined}
      >
        <div ref={mainRef} className={`${styles.piece} ${styles.main}`}>
          <div ref={mainPaperRef} className={`${styles.paper} ${styles.mainPaper}`}>
            <Mark size={300} className={styles.watermark} />
            <p className={styles.owner}>
              <Mark size={22} />
              Shameem Muhammed
            </p>
            <p className={styles.title}>Visitor ticket</p>
            {ticket ? (
              <dl className={styles.facts}>
                {ticket.place ? (
                  <div>
                    <dt>Place</dt>
                    <dd>{ticket.place}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Issued</dt>
                  <dd>{ticketDate(ticket.issued)}</dd>
                </div>
              </dl>
            ) : (
              <div className={styles.facts} aria-hidden="true">
                <span className={styles.ghost} />
              </div>
            )}
            <p className={styles.note}>Type ticket in the terminal below, feed it this file, and it draws you a picture.</p>
          </div>
        </div>

        <div
          ref={stubRef}
          className={`${styles.piece} ${styles.stub}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div ref={stubPaperRef} className={`${styles.paper} ${styles.stubPaper}`}>
            {ticket ? (
              <>
                <div className={styles.code}>
                  <svg className={styles.bars} viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true">
                    {ticketBars(ticket.id).map((bar) => (
                      <rect key={bar.at} x="0" y={bar.at * 100} width="10" height={bar.size * 100} />
                    ))}
                  </svg>
                  <p className={styles.id}>{ticket.id}</p>
                </div>
                <p className={styles.hint} aria-hidden="true">
                  Pull &rarr;
                </p>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className={styles.actions}>
        {torn ? (
          <>
            <Button key="act" onClick={() => ticket && download(ticket)}>
              Download again
            </Button>
            <Button variant="white" onClick={restore}>
              Put it back together
            </Button>
            <Button href="#terminal" variant="white" arrow onClick={() => window.dispatchEvent(new Event("sm:ticket-mode"))}>
              Take it to the terminal
            </Button>
          </>
        ) : (
          <Button key="act" disabled={!ticket} onClick={() => separate(0.75)}>
            Tear and download ticket
          </Button>
        )}
      </div>
      {off ? <p className={styles.off}>Tickets are unavailable right now.</p> : null}
      <p className="sr-only" role="status">
        {message}
      </p>
    </div>
  );
}
