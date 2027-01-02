import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE } from "@/lib/server/admin-auth";
import { adminView } from "@/lib/server/admin-view";
import { NEEDS } from "@/lib/intake-options";
import type { Count, Lead, Stats } from "@/lib/server/store";
import styles from "./admin.module.css";
import { Traffic } from "./traffic";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Visitors",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

const NOTICES: Record<string, string> = {
  wrong: "That password is not right.",
  wait: "Too many tries. Wait 15 minutes, then try again.",
  unavailable: "Sign-in is not available right now.",
};

const PROBLEMS = {
  "no-database": "No database is connected, so visits are not being counted.",
  "no-tables": "The database has no tables yet. Run db/schema.sql in the Neon SQL editor, then reload.",
  unreadable: "The figures could not be read. Reload to try again.",
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ notice?: string | string[] }> }) {
  const view = await adminView((await cookies()).get(ADMIN_COOKIE)?.value);
  if (view.state === "closed") notFound();

  if (view.state === "signed-out") {
    const { notice } = await searchParams;
    const message = typeof notice === "string" && Object.hasOwn(NOTICES, notice) ? NOTICES[notice] : null;
    return (
      <main className={styles.signin}>
        <form className={styles.card} method="post" action="/api/admin/session">
          <h1>Sign in</h1>
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
          {message && (
            <p role="alert" className={styles.notice}>
              {message}
            </p>
          )}
          <button type="submit">Sign in</button>
        </form>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Visitors</h1>
        <form method="post" action="/api/admin/session">
          <input type="hidden" name="action" value="signout" />
          <button type="submit">Sign out</button>
        </form>
      </header>
      {view.stats ? (
        <>
          <Leads leads={view.leads} />
          <Figures stats={view.stats} />
        </>
      ) : (
        <p className={styles.card}>
          {PROBLEMS[view.problem]}
        </p>
      )}
    </main>
  );
}

const needLabels = (needs: string) =>
  needs
    .split(", ")
    .map((value) => NEEDS.find((need) => need.value === value)?.label ?? value)
    .join(", ");

function Leads({ leads }: { leads: Lead[] }) {
  return (
    <section className={`${styles.card} ${styles.leads}`}>
      <h2>Leads</h2>
      <p className={styles.quiet}>
        Saved copies, newest first, up to 50. This page does not know whether the email arrived.
      </p>
      {leads.length === 0 ? (
        <p className={styles.quiet}>No messages yet.</p>
      ) : (
        <ol>
          {leads.map((lead) => (
            <li key={lead.id}>
              <p>
                <strong>{lead.name}</strong> <a href={`mailto:${encodeURIComponent(lead.email)}`}>{lead.email}</a>
              </p>
              <p className={styles.quiet}>
                {lead.received} IST. {needLabels(lead.needs)}. {lead.stage}. {lead.timing}.
              </p>
              {lead.details ? <p className={styles.details}>{lead.details}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Figures({ stats }: { stats: Stats }) {
  if (stats.total === 0) return <p className={styles.card}>No visits yet. The first one will show up here.</p>;
  return (
    <>
      <dl className={styles.totals}>
        {[
          ["Unique visitors", stats.total],
          ["New today", stats.newToday],
          ["Came back on another day", stats.returning],
        ].map(([label, value]) => (
          <div key={label} className={styles.card}>
            <dt>{label}</dt>
            <dd>{value.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>
      <Traffic daily={stats.daily} hourly={stats.hourly} />
      <div className={styles.places}>
        <Places title="Top countries" rows={stats.countries} />
        <Places title="Top cities" rows={stats.cities} />
      </div>
    </>
  );
}

function Places({ title, rows }: { title: string; rows: Count[] }) {
  return (
    <section className={styles.card}>
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className={styles.quiet}>No places recorded yet.</p>
      ) : (
        <ol>
          {rows.map((row) => (
            <li key={row.name}>
              <span>{row.name}</span>
              <span>{row.visitors.toLocaleString("en-IN")}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
