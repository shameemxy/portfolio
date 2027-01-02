"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Mark } from "@/components/brand/Mark";
import { Button } from "@/components/ui/Button";
import type { IntakeRequest } from "@/lib/intake";
import { LIMITS, NEEDS, stagesFor, TIMINGS, type Need } from "@/lib/intake-options";
import { PRIVACY, sendBrief, sentLine, type Outcome } from "@/lib/send-brief";
import { site } from "@/lib/site";
import styles from "./contact.module.css";

const STEPS = 4;

type Answers = {
  needs: Need[];
  stage: string;
  timing: string;
  name: string;
  email: string;
  details: string;
  website: string;
};

const EMPTY: Answers = { needs: [], stage: "", timing: "", name: "", email: "", details: "", website: "" };

type Field = "name" | "email" | "details";
type Errors = Partial<Record<string, string>>;

/** Which step holds each field, so a server complaint can be shown where it belongs. */
const STEP_OF: Record<string, number> = { needs: 0, stage: 1, timing: 2, name: 3, email: 3, details: 3 };

/** What the template is told about the four answers. */
const templateParams = (answers: Answers) => ({
  from_name: answers.name.trim(),
  from_email: answers.email.trim(),
  project_type: answers.needs.map((value) => NEEDS.find((need) => need.value === value)!.label).join(", "),
  scope_summary: `Stage: ${answers.stage}\nTiming: ${answers.timing}`,
  message: answers.details.trim() || "(no details added)",
});

const question = (step: number, needs: Need[]) =>
  [
    "What do you need?",
    needs.includes("hire") ? "What kind of role?" : "Where is it now?",
    "When would you like to start?",
    "Where should I reply?",
  ][step];

export function IntakeCard() {
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");
  const [sending, setSending] = useState(false);
  /** What happened after Send: the email went, or it has to go from the visitor's mail app. */
  const [delivery, setDelivery] = useState<(Outcome & { status: "sent" | "fallback" }) | null>(null);
  const [sentTo, setSentTo] = useState("");
  const [height, setHeight] = useState<number>();

  const inner = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLElement>(null);
  const moveFocus = useRef(false);
  const note = useRef("");

  const set = <K extends keyof Answers>(key: K, value: Answers[K]) => {
    setAnswers((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
    setFailure("");
  };

  useEffect(() => {
    const node = inner.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // A chip elsewhere on the page picks the need and leaves the visitor on step 1 to see it.
  useEffect(() => {
    const listen = (event: Event) => {
      const { need, note: text } = (event as CustomEvent<IntakeRequest>).detail ?? {};
      const previous = note.current;
      if (text) note.current = text;
      setAnswers((old) => {
        const needs = need ? [need] : old.needs;
        return {
          ...old,
          needs,
          stage: stagesFor(needs).includes(old.stage) ? old.stage : "",
          // Never overwrite something the visitor wrote themselves.
          details: text && (!old.details || old.details === previous) ? text : old.details,
        };
      });
      setStep(0);
      setErrors({});
      setFailure("");
      setDelivery(null);
    };
    window.addEventListener("sm:intake", listen);
    return () => window.removeEventListener("sm:intake", listen);
  }, []);

  // Focus follows only a step the visitor asked for, and never scrolls the page.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    heading.current?.focus({ preventScroll: true });
  }, [step, delivery]);

  const go = (next: number) => {
    moveFocus.current = true;
    setStep(next);
  };

  const stages = stagesFor(answers.needs);
  const ready = [answers.needs.length > 0, !!answers.stage, !!answers.timing, true][step];

  const check = (): Errors => {
    const found: Errors = {};
    if (!answers.name.trim()) found.name = "Add your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(answers.email.trim()))
      found.email = answers.email.trim() ? "That email address doesn't look complete." : "Add your email address.";
    return found;
  };

  const send = async () => {
    const found = check();
    setErrors(found);
    setFailure("");
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`intake-${first}`)?.focus();
      return;
    }
    // People never see this field. A script that fills it gets nothing sent.
    if (answers.website) return;
    setSending(true);
    const params = templateParams(answers);
    const outcome = await sendBrief(answers, params);
    setSending(false);
    if (outcome.status === "refused") {
      setErrors(outcome.fields);
      setFailure(outcome.message);
      const earliest = Math.min(...Object.keys(outcome.fields).map((key) => STEP_OF[key] ?? 3), 3);
      if (earliest < step) go(earliest);
      return;
    }
    moveFocus.current = true;
    setSentTo(params.from_email);
    setDelivery(outcome);
    // After a failed send the answers stay, so nothing has to be typed again.
    if (outcome.status === "sent") {
      setAnswers(EMPTY);
      note.current = "";
      setStep(0);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (step === STEPS - 1) void send();
    else if (ready) go(step + 1);
  };

  const field = (name: Field) => ({
    id: `intake-${name}`,
    name,
    value: answers[name],
    maxLength: LIMITS[name],
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `intake-${name}-error` : undefined,
  });

  const problem = (name: string) =>
    errors[name] ? (
      <p id={`intake-${name}-error`} className={styles.error}>
        {errors[name]}
      </p>
    ) : null;

  const options = step === 1 ? stages : TIMINGS;
  const group = step === 1 ? "stage" : "timing";

  return (
    <div className={`card-float ${styles.card}`}>
      <header className={styles.head}>
        <span className={styles.avatar}>
          <Mark size={22} />
        </span>
        <div>
          <h2 id="contact-title" className={styles.title}>
            Start a build
          </h2>
          <p className={styles.sub}>Four short questions. I read every one myself.</p>
        </div>
      </header>

      <div className={styles.track} aria-hidden="true">
        <span style={{ transform: `scaleX(${delivery ? 1 : (step + 1) / STEPS})` }} />
      </div>
      <p className={styles.count}>{delivery ? "Done" : `Step ${step + 1} of ${STEPS}`}</p>
      <p className="sr-only" aria-live="polite">
        {delivery ? "" : `Step ${step + 1} of ${STEPS}: ${question(step, answers.needs)}`}
      </p>

      <div className={styles.resize} style={{ height }}>
        <div ref={inner} className={styles.inner}>
          {delivery ? (
            <div className={styles.done}>
              <h3 ref={heading as React.RefObject<HTMLHeadingElement>} tabIndex={-1} className={styles.question}>
                {delivery.status === "sent" ? sentLine(sentTo) : "The email didn't go from here."}
              </h3>
              <p className={styles.note}>
                {delivery.status === "sent"
                  ? "Thank you for writing."
                  : `${delivery.saved ? "A copy is saved, but please" : "Please"} send it from your mail app to ${site.email}.`}
              </p>
              <div className={styles.doneActions}>
                {delivery.status === "fallback" ? <Button href={delivery.href}>Open in your mail app</Button> : null}
                <Button
                  variant="quiet"
                  onClick={() => {
                    moveFocus.current = true;
                    setDelivery(null);
                  }}
                >
                  {delivery.status === "sent" ? "Write another" : "Back to your answers"}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <fieldset key={step} className={styles.step}>
                <legend>
                  <span ref={heading} tabIndex={-1} className={styles.question}>
                    {question(step, answers.needs)}
                  </span>
                </legend>

                {step === 0 ? (
                  <>
                    <p className={styles.note}>Pick any that fit.</p>
                    <div className={`${styles.rows} ${styles.linked}`}>
                      {NEEDS.map((need) => (
                        <label key={need.value} className={styles.row}>
                          <input
                            type="checkbox"
                            name="needs"
                            checked={answers.needs.includes(need.value)}
                            onChange={(event) => {
                              const needs = NEEDS.map((n) => n.value).filter((value) =>
                                value === need.value ? event.target.checked : answers.needs.includes(value),
                              );
                              set("needs", needs);
                              if (!stagesFor(needs).includes(answers.stage)) set("stage", "");
                            }}
                          />
                          <span className={styles.marker} />
                          <span className={styles.label}>{need.label}</span>
                          <span className={styles.helper}>{need.helper}</span>
                        </label>
                      ))}
                    </div>
                    {problem("needs")}
                  </>
                ) : null}

                {step === 1 || step === 2 ? (
                  <>
                    <p className={styles.note}>Pick one.</p>
                    <div className={styles.rows}>
                      {options.map((option) => (
                        <label key={option} className={styles.row}>
                          <input
                            type="radio"
                            name={group}
                            value={option}
                            checked={answers[group] === option}
                            onChange={() => set(group, option)}
                          />
                          <span className={styles.marker} />
                          <span className={styles.label}>{option}</span>
                        </label>
                      ))}
                    </div>
                    {problem(group)}
                  </>
                ) : null}

                {step === 3 ? (
                  <div className={styles.fields}>
                    <div className={styles.pair}>
                      <div>
                        <label htmlFor="intake-name">Name</label>
                        <input
                          {...field("name")}
                          autoComplete="name"
                          required
                          onChange={(event) => set("name", event.target.value)}
                        />
                        {problem("name")}
                      </div>
                      <div>
                        <label htmlFor="intake-email">Email</label>
                        <input
                          {...field("email")}
                          type="email"
                          autoComplete="email"
                          required
                          onChange={(event) => set("email", event.target.value)}
                        />
                        {problem("email")}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="intake-details">
                        Details <span>(optional)</span>
                      </label>
                      <textarea {...field("details")} rows={4} onChange={(event) => set("details", event.target.value)} />
                      {problem("details")}
                    </div>
                  </div>
                ) : null}
              </fieldset>

              {/* People never see this. A filled value marks a script. */}
              <div className={styles.trap} aria-hidden="true">
                <label>
                  Website
                  <input
                    name="website"
                    value={answers.website}
                    onChange={(event) => set("website", event.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </label>
              </div>

              {failure ? (
                <p className={styles.failure} role="alert">
                  {failure} You can also email <a href={`mailto:${site.email}`}>{site.email}</a>.
                </p>
              ) : null}

              {step === STEPS - 1 ? <p className={styles.note}>{PRIVACY}</p> : null}

              <div className={styles.actions}>
                {step < STEPS - 1 ? (
                  <Button type="submit" arrow disabled={!ready}>
                    Next
                  </Button>
                ) : (
                  <Button type="submit" disabled={sending}>
                    {sending ? "Sending" : "Send"}
                  </Button>
                )}
                {step > 0 ? (
                  <button type="button" className={styles.back} onClick={() => go(step - 1)}>
                    Back
                  </button>
                ) : null}
              </div>
            </form>
          )}
        </div>
      </div>

      <noscript>
        <p className={styles.note}>
          This form needs JavaScript. Email <a href={`mailto:${site.email}`}>{site.email}</a> instead.
        </p>
      </noscript>
    </div>
  );
}
