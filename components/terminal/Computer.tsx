"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import { Mark } from "@/components/brand/Mark";
import { openIntake } from "@/lib/intake";
import { PRESETS, headings, type Preset } from "@/lib/scoper";
import { site } from "@/lib/site";
import { readTicket, ticketSvg } from "@/lib/ticket-file";
import { useVisitor } from "@/lib/visitor";
import { Brief } from "./Brief";
import { complete, run, type Line } from "./commands";
import { downloadDrawing, DrawingError, requestDrawing, type Drawing } from "./drawing";
import { DrawingCanvas, IdlePicture } from "./Picture";
import styles from "./terminal.module.css";

/** Ticket files are about 1 KB. Anything near the 64 KB request limit is something else. */
const MAX_FILE = 48 * 1024;

type Stored = Line & { key: number };

const WELCOME: Stored[] = [
  { key: 0, kind: "out", text: "Pick a build above for a stack, timeline and deliverables. Type help for commands." },
];

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Computer() {
  const { state, ticket } = useVisitor();
  const router = useRouter();

  /** The screen shows one thing at a time: the command log, a preset's brief, or the ticket drawing. */
  const [view, setView] = useState<"log" | "brief" | "ticket">("log");
  const [preset, setPreset] = useState<Preset | null>(null);
  const [notice, setNotice] = useState("");
  const [log, setLog] = useState<Stored[]>(WELCOME);
  const [fed, setFed] = useState<{ id: string; issued: string } | null>(null);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "feeding" | "waiting" | "printing" | "done">("idle");
  const [value, setValue] = useState("");
  const [dragging, setDragging] = useState(false);
  const [clock, setClock] = useState("--:--");

  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const count = useRef(1);
  const history = useRef<string[]>([]);
  const cursor = useRef(0);
  const listed = useRef("");
  const busy = useRef(false);

  const print = useCallback((...lines: Line[]) => {
    setLog((old) => [...old, ...lines.map((line) => ({ ...line, key: count.current++ }))].slice(-80));
  }, []);

  // Only the screen's body scrolls, so the page never jumps when the terminal prints.
  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = view === "log" ? node.scrollHeight : 0;
  }, [log, view, preset]);

  // The ticket section's button asks for the drawing mode.
  useEffect(() => {
    const show = () => setView("ticket");
    window.addEventListener("sm:ticket-mode", show);
    return () => window.removeEventListener("sm:ticket-mode", show);
  }, []);

  useEffect(() => {
    const tell = () =>
      setClock(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
    tell();
    const timer = setInterval(tell, 15_000);
    return () => clearInterval(timer);
  }, []);

  const font = useCallback(
    () => (screen.current ? getComputedStyle(screen.current).fontFamily : "monospace"),
    [],
  );

  const refuse = useCallback(
    (message: string) => {
      setView("ticket");
      setError(message);
      setNotice(message);
      print({ kind: "error", text: message });
    },
    [print],
  );

  /** Brings the whole monitor into view when part of it is hidden. */
  const reveal = useCallback(() => {
    const node = frame.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    if (box.top >= 72 && box.bottom <= window.innerHeight) return;
    // On a phone the monitor is taller than the screen, so line up its top.
    const block = box.height > window.innerHeight - 80 ? "start" : "center";
    node.scrollIntoView({ behavior: still() ? "auto" : "smooth", block });
  }, []);

  const feed = useCallback(
    async (text: string) => {
      if (busy.current) return;
      const found = readTicket(text);
      if (!found) {
        refuse("That file is not a ticket from this site. Choose the .svg file you downloaded.");
        return;
      }
      busy.current = true;
      setView("ticket");
      setError(null);
      setDrawing(null);
      setFed(found);
      setPhase("waiting");
      setNotice(`Reading ${found.id}`);
      print({ kind: "out", text: `Reading ${found.id}` });
      // A dropped or uploaded file can arrive while the screen is partly out of sight.
      reveal();
      try {
        const reply = await requestDrawing(text);
        setDrawing(reply);
        setPhase("printing");
      } catch (problem) {
        setPhase("idle");
        setFed(null);
        refuse(problem instanceof DrawingError ? problem.message : "Something went wrong here. Try the file again.");
      } finally {
        busy.current = false;
      }
    },
    [print, refuse, reveal],
  );

  const onPrinted = useCallback(() => {
    setPhase((old) => (old === "printing" ? "done" : old));
  }, []);

  useEffect(() => {
    if (phase !== "done" || !drawing) return;
    setNotice(`Drawn: ${drawing.title}`);
    print({ kind: "out", text: `Drawn: ${drawing.title}` });
  }, [phase, drawing, print]);

  const takeFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!/\.svg$/i.test(file.name) && file.type !== "image/svg+xml") {
        refuse("That is not a ticket file. Choose the .svg file you downloaded.");
      } else if (file.size > MAX_FILE) {
        refuse("That file is too large to be a ticket. Choose the .svg file you downloaded.");
      } else {
        try {
          await feed(await file.text());
        } catch {
          refuse("That file could not be read. Try choosing it again.");
        }
      }
    },
    [feed, refuse],
  );

  const useMine = () => {
    if (ticket) void feed(ticketSvg(ticket));
    else
      refuse(
        state === "loading"
          ? "Your ticket is still on its way. Try again in a moment."
          : "There is no ticket for this visit. A downloaded ticket file still works.",
      );
  };

  const choose = (next: Preset) => {
    setPreset(next);
    setView("brief");
    const titles = headings(next);
    setNotice(
      `${next.label}. ${titles.stack}: ${next.stack.join(", ")}. ${titles.timeline}: ${next.timeline}. ` +
        `${titles.deliverables}: ${next.deliverables.join("; ")}. The form to send it follows.`,
    );
    // Wait for the panel, which on a phone changes the monitor's height.
    if (window.matchMedia("(min-width: 768px)").matches) requestAnimationFrame(reveal);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = value.trim();
    if (!typed) return;
    history.current.push(typed);
    cursor.current = history.current.length;
    setValue("");
    const { lines, action } = run(typed, ticket);
    if (action?.type === "clear") {
      setLog([]);
      setError(null);
      setView("log");
      return;
    }
    print({ kind: "echo", text: typed }, ...lines);
    setView(action?.type === "ticket" || action?.type === "draw" ? "ticket" : "log");
    if (action?.type === "ticket") setNotice(lines.map((line) => line.text).join(". "));
    if (action?.type === "draw") useMine();
    if (action?.type === "open") router.push(`/work/${action.slug}`);
    if (action?.type === "contact") openIntake();
    if (action?.type === "resume") {
      const link = document.createElement("a");
      link.href = site.resume;
      link.download = "";
      link.click();
    }
  };

  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      if (!history.current.length) return;
      event.preventDefault();
      const next = cursor.current + (event.key === "ArrowUp" ? -1 : 1);
      cursor.current = Math.max(0, Math.min(history.current.length, next));
      setValue(history.current[cursor.current] ?? "");
    } else if (event.key === "Tab" && !event.shiftKey) {
      // Tab is only taken when it adds something; otherwise it moves focus as usual.
      const result = complete(value);
      const list = result.choices.length > 0 && listed.current !== result.value;
      if (result.value === value && !list) return;
      event.preventDefault();
      setValue(result.value);
      if (list) {
        listed.current = result.value;
        setView("log");
        print({ kind: "out", text: result.choices.join("   ") });
      }
    }
  };

  const drag = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setDragging(true);
  };

  const shownId = fed?.id ?? ticket?.id;
  const own = !fed || fed.id === ticket?.id;
  const none = state === "loading" ? "loading" : "none yet";
  const rows: [string, string][] = [
    ["ticket", shownId ?? none],
    ["issued", fed?.issued ?? ticket?.issued ?? none],
    ["place", own ? (ticket?.place ?? "unknown") : "not on the file"],
    ["local time", clock],
  ];
  const result: [string, string][] = drawing && phase === "done" ? [["scene", drawing.title], ...drawing.facts] : [];

  return (
    <div
      ref={root}
      className={styles.machine}
      data-dragging={dragging || undefined}
      onDragEnter={drag}
      onDragOver={drag}
      onDragLeave={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        void takeFile(event.dataTransfer.files[0]);
      }}
    >
      <div ref={frame} className={styles.case}>
        <div className={styles.bezel}>
          <div ref={screen} className={`${styles.screen} font-terminal`}>
            <div className={styles.presets} role="group" aria-label="What do you need?">
              {PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.chip}
                  aria-pressed={view === "brief" && preset?.id === item.id}
                  onClick={() => choose(item)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div ref={scroller} className={styles.body} data-view={view}>
              <div
                className={styles.log}
                role="log"
                aria-label="Terminal output"
                tabIndex={0}
                hidden={view !== "log"}
              >
                {log.map((line) => (
                  <p key={line.key} data-kind={line.kind}>
                    {line.kind === "echo" ? <span aria-hidden="true">&gt; </span> : null}
                    {line.href ? <a href={line.href}>{line.text}</a> : line.text}
                  </p>
                ))}
              </div>

              {preset ? <Brief preset={preset} hidden={view !== "brief"} /> : null}

              {view === "ticket" ? (
                <div className={styles.ticket}>
                  <div className={styles.paneBox}>
                    <div className={styles.pane}>
                      {drawing ? (
                        <DrawingCanvas drawing={drawing} font={font} onPrinted={onPrinted} />
                      ) : (
                        <IdlePicture waiting={phase === "waiting"} />
                      )}
                      {error ? (
                        <p className={styles.banner} aria-hidden="true">
                          {error}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className={styles.info}>
                    <dl>
                      {rows.map(([label, text]) => (
                        <div key={label} className={styles.row}>
                          <dt>{label}</dt>
                          <dd>{text}</dd>
                        </div>
                      ))}
                    </dl>
                    {result.length ? (
                      <dl className={styles.result}>
                        {result.map(([label, text]) => (
                          <div key={label} className={styles.row}>
                            <dt>{label.toLowerCase().replace("fishing ", "")}</dt>
                            <dd>{text}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className={styles.hint}>
                        {phase === "idle"
                          ? "Upload a ticket file, or drop it on the computer."
                          : phase === "printing"
                            ? "Printing."
                            : "Reading the ticket."}
                      </p>
                    )}
                    <div className={styles.controls}>
                      <label className={`${styles.chip} ${styles.upload}`}>
                        <input
                          type="file"
                          accept=".svg,image/svg+xml"
                          onChange={(event) => {
                            void takeFile(event.target.files?.[0]);
                            event.target.value = "";
                          }}
                        />
                        Upload ticket
                      </label>
                      <button type="button" className={styles.chip} onClick={useMine} disabled={state !== "ready"}>
                        Use my ticket
                      </button>
                      <button
                        type="button"
                        className={styles.chip}
                        disabled={phase !== "done" || !drawing}
                        onClick={() => drawing && void downloadDrawing(drawing, font())}
                      >
                        Download drawing
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <form className={styles.prompt} onSubmit={submit}>
              <span aria-hidden="true">&gt;</span>
              <input
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  listed.current = "";
                }}
                onKeyDown={keys}
                aria-label="Terminal command"
                placeholder="type help, projects, stack or resume"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                maxLength={80}
              />
            </form>
            <p className="sr-only" role="status">
              {notice}
            </p>
          </div>
        </div>

        <div className={styles.chin}>
          <div className={styles.badge}>
            <Mark size={22} />
          </div>
          <button
            type="button"
            className={styles.key}
            aria-pressed={view === "ticket"}
            onClick={() => setView(view === "ticket" ? (preset ? "brief" : "log") : "ticket")}
          >
            {dragging ? "Let go to feed it in" : view === "ticket" ? "Back to the scoper" : "Ticket drawing"}
          </button>
          <div className={styles.lamp} aria-hidden="true">
            <div className={styles.vents} />
            <i />
          </div>
        </div>
      </div>
    </div>
  );
}
