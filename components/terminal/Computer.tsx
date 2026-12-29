"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import { Mark } from "@/components/brand/Mark";
import { openIntake } from "@/lib/intake";
import { site } from "@/lib/site";
import { readTicket, ticketSvg } from "@/lib/ticket-file";
import { useVisitor } from "@/lib/visitor";
import { complete, run, type Line } from "./commands";
import { downloadDrawing, DrawingError, requestDrawing, type Drawing } from "./drawing";
import { DrawingCanvas, IdlePicture } from "./Picture";
import styles from "./terminal.module.css";

/** Ticket files are about 1 KB. Anything near the 64 KB request limit is something else. */
const MAX_FILE = 48 * 1024;

const PROMPTS = [
  { label: "Build me an app", need: "build", note: "I'd like an app built." },
  { label: "Build me a website", need: "build", note: "I'd like a website built." },
  { label: "We're hiring", need: "hire", note: "We're hiring and would like to talk." },
] as const;

type Stored = Line & { key: number };

const WELCOME: Stored[] = [
  { key: 0, kind: "out", text: "Feed me a ticket file and I will draw it. Type help for the commands." },
];

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function Computer() {
  const { state, ticket } = useVisitor();
  const router = useRouter();

  const [log, setLog] = useState<Stored[]>(WELCOME);
  const [fed, setFed] = useState<{ id: string; issued: string } | null>(null);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "feeding" | "waiting" | "printing" | "done">("idle");
  const [value, setValue] = useState("");
  const [dragging, setDragging] = useState(false);
  const [clock, setClock] = useState("--:--");

  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const count = useRef(1);
  const history = useRef<string[]>([]);
  const cursor = useRef(0);
  const listed = useRef("");
  const busy = useRef(false);

  const print = useCallback((...lines: Line[]) => {
    setLog((old) => [...old, ...lines.map((line) => ({ ...line, key: count.current++ }))].slice(-80));
  }, []);

  // Only the log scrolls, so the page never jumps when the terminal prints.
  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [log]);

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
      setError(message);
      print({ kind: "error", text: message });
    },
    [print],
  );

  const feed = useCallback(
    async (text: string) => {
      if (busy.current) return;
      const found = readTicket(text);
      if (!found) {
        refuse("That file is not a ticket from this site. Choose the .svg file you downloaded.");
        return;
      }
      busy.current = true;
      setError(null);
      setDrawing(null);
      setFed(found);
      setPhase("feeding");
      print({ kind: "out", text: `Reading ${found.id}` });
      // On a phone the slot sits below the screen, so bring the picture back into view.
      const box = screen.current?.getBoundingClientRect();
      if (box && (box.top < -40 || box.top > window.innerHeight * 0.6)) {
        screen.current!.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" });
      }
      try {
        if (!still()) await wait(1000);
        setPhase("waiting");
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
    [print, refuse],
  );

  const onPrinted = useCallback(() => {
    setPhase((old) => (old === "printing" ? "done" : old));
  }, []);

  useEffect(() => {
    if (phase === "done" && drawing) print({ kind: "out", text: `Drawn: ${drawing.title}` });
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
      return;
    }
    print({ kind: "echo", text: typed }, ...lines);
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
      <div className={styles.case}>
        <div className={styles.bezel}>
          <div ref={screen} className={`${styles.screen} font-terminal`}>
            <div className={styles.top}>
              <div className={styles.pane} data-phase={phase}>
                {drawing ? (
                  <DrawingCanvas drawing={drawing} font={font} onPrinted={onPrinted} />
                ) : (
                  <IdlePicture waiting={phase === "feeding" || phase === "waiting"} />
                )}
                {error ? (
                  <p className={styles.banner} aria-hidden="true">
                    {error}
                  </p>
                ) : null}
              </div>

              <div className={styles.info}>
                <p className={styles.infoTitle}>session</p>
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
                    {phase === "idle" ? "No drawing yet." : phase === "printing" ? "Printing." : "Reading the ticket."}
                  </p>
                )}
              </div>
            </div>

            <div
              ref={scroller}
              className={styles.log}
              role="log"
              aria-label="Terminal output"
              tabIndex={0}
            >
              {log.map((line) => (
                <p key={line.key} data-kind={line.kind}>
                  {line.kind === "echo" ? <span aria-hidden="true">&gt; </span> : null}
                  {line.href ? <a href={line.href}>{line.text}</a> : line.text}
                </p>
              ))}
            </div>

            <form className={styles.prompt} onSubmit={submit}>
              <span aria-hidden="true">&gt;</span>
              <input
                ref={input}
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  listed.current = "";
                }}
                onKeyDown={keys}
                aria-label="Terminal command"
                placeholder="type help"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="send"
                maxLength={80}
              />
            </form>
          </div>
        </div>

        <div className={styles.chin}>
          <div className={styles.badge}>
            <Mark size={26} />
          </div>

          <div className={styles.drive}>
            <div className={styles.slot} aria-hidden="true">
              <i />
            </div>
            <div className={styles.feedPath} aria-hidden="true">
              {phase === "feeding" && fed ? (
                <span className={`${styles.paper} font-sans`}>
                  <Mark size={14} />
                  {fed.id}
                </span>
              ) : null}
            </div>
            <div className={styles.controls}>
              <label className={styles.button}>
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
              <button type="button" className={styles.button} onClick={useMine} disabled={state !== "ready"}>
                Use my ticket
              </button>
              <button
                type="button"
                className={styles.button}
                disabled={phase !== "done" || !drawing}
                onClick={() => drawing && void downloadDrawing(drawing, font())}
              >
                Download drawing
              </button>
            </div>
            <p className={styles.dropHint} data-live={dragging || undefined}>{dragging ? "Let go to feed it in." : "Or drop the file on the computer."}</p>
          </div>

          <div className={styles.lamp} aria-hidden="true">
            <div className={styles.vents} />
            <i />
          </div>
        </div>
      </div>

      <div className={styles.neck} aria-hidden="true" />

      <div className={styles.deck}>
        <div className={styles.decorKeys} aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className={styles.keys} role="group" aria-label="Start a conversation">
          {PROMPTS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={styles.key}
              onClick={() => openIntake({ need: p.need, note: p.note })}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className={styles.decorKeys} aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
