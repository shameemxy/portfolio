"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LIMITS } from "@/lib/intake-options";
import { headings, scopeSummary, type Preset } from "@/lib/scoper";
import { PRIVACY, sendBrief, sentLine, type Outcome } from "@/lib/send-brief";
import { site } from "@/lib/site";
import styles from "./terminal.module.css";

const EMPTY = { name: "", email: "", details: "", website: "" };
type Field = "name" | "email" | "details";

/** The readout for one preset and the short form that sends it. Stays mounted so typing is kept. */
export function Brief({ preset, hidden }: { preset: Preset; hidden: boolean }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<(Outcome & { preset: Preset["id"]; email: string }) | null>(null);
  const [sending, setSending] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  const titles = headings(preset);
  const shown = outcome?.preset === preset.id ? outcome : null;

  useEffect(() => {
    if (outcome && outcome.status !== "refused") result.current?.focus({ preventScroll: true });
  }, [outcome]);

  const set = (key: keyof typeof EMPTY, value: string) => {
    setValues((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: "" }));
    setOutcome(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // People never see the website field. A script that fills it gets nothing sent.
    if (sending || values.website) return;
    const name = values.name.trim();
    const email = values.email.trim();
    const found: Record<string, string> = {};
    if (!name) found.name = "Add your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      found.email = email ? "That email address doesn't look complete." : "Add your email address.";
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`scope-${first}`)?.focus();
      return;
    }
    setSending(true);
    setOutcome(null);
    const reply = await sendBrief(
      { preset: preset.id, ...values },
      {
        from_name: name,
        from_email: email,
        project_type: preset.label,
        scope_summary: scopeSummary(preset),
        message: values.details.trim() || "(no note added)",
      },
    );
    setSending(false);
    if (reply.status === "refused") setErrors(reply.fields);
    if (reply.status === "sent") setValues(EMPTY);
    setOutcome({ ...reply, preset: preset.id, email });
  };

  const field = (name: Field) => ({
    id: `scope-${name}`,
    name,
    value: values[name],
    maxLength: LIMITS[name],
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `scope-${name}-error` : undefined,
  });

  const problem = (name: Field) =>
    errors[name] ? (
      <span id={`scope-${name}-error`} className={styles.fieldError}>
        {errors[name]}
      </span>
    ) : null;

  return (
    <div className={styles.brief} hidden={hidden}>
      <section aria-labelledby="scope-title" className={styles.readout}>
        <h3 id="scope-title">&gt; {preset.label}</h3>
        <dl>
          <dt>{titles.stack}</dt>
          <dd>{preset.stack.join(", ")}</dd>
          <dt>{titles.timeline}</dt>
          <dd>{preset.timeline}</dd>
          <dt>{titles.deliverables}</dt>
          <dd>
            <ul>
              {preset.deliverables.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </dd>
        </dl>
        {preset.id === "hiring" ? null : <p className={styles.dim}>A starting estimate, agreed properly once we talk.</p>}
      </section>

      {shown?.status === "sent" ? (
        <div ref={result} tabIndex={-1} role="status" className={styles.sent}>
          <p>{sentLine(shown.email)}</p>
          <button type="button" className={styles.chip} onClick={() => setOutcome(null)}>
            Send another
          </button>
        </div>
      ) : (
        <form className={styles.dispatch} onSubmit={submit} noValidate aria-label={`Send a ${preset.label} brief`}>
          <div className={styles.pair}>
            <label>
              Name
              <input {...field("name")} autoComplete="name" required onChange={(e) => set("name", e.target.value)} />
              {problem("name")}
            </label>
            <label>
              Email
              <input
                {...field("email")}
                type="email"
                autoComplete="email"
                required
                onChange={(e) => set("email", e.target.value)}
              />
              {problem("email")}
            </label>
          </div>
          <label>
            Note (optional)
            <textarea {...field("details")} rows={2} onChange={(e) => set("details", e.target.value)} />
            {problem("details")}
          </label>
          <div className={styles.trap} aria-hidden="true">
            <label>
              Website
              <input
                name="website"
                value={values.website}
                onChange={(e) => set("website", e.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
          </div>

          {shown?.status === "refused" ? (
            <p role="alert" className={styles.alert}>
              {shown.message} You can also email <a href={`mailto:${site.email}`}>{site.email}</a>.
            </p>
          ) : null}
          {shown?.status === "fallback" ? (
            <div ref={result} tabIndex={-1} role="alert" className={styles.alert}>
              The email didn&apos;t go from here. {shown.saved ? "A copy is saved, but please" : "Please"}{" "}
              <a href={shown.href}>send it from your mail app</a> to {site.email}.
            </div>
          ) : null}

          <button type="submit" className={styles.send} disabled={sending}>
            {sending ? "Sending" : "Send brief to Shameem"}
          </button>
          <p className={styles.dim}>{PRIVACY}</p>
        </form>
      )}
    </div>
  );
}
