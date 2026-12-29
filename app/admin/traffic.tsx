"use client";

import { useState } from "react";
import ActivityRibbon from "@/components/reactbits/ActivityRibbon/ActivityRibbon";
import type { Point } from "@/lib/server/store";
import styles from "./admin.module.css";

const VIEWS = {
  daily: { button: "Daily", title: "Visitors per day, last 30 days", column: "Day" },
  hourly: { button: "Hourly", title: "Visitors per hour, last 24 hours", column: "Hour" },
} as const;

export function Traffic({ daily, hourly }: { daily: Point[]; hourly: Point[] }) {
  const [mode, setMode] = useState<keyof typeof VIEWS>("daily");
  const points = mode === "daily" ? daily : hourly;
  const view = VIEWS[mode];

  return (
    <section className={`${styles.card} ${styles.traffic}`}>
      <div className={styles.trafficHead}>
        <h2>{view.title}</h2>
        <div role="group" aria-label="Chart range" className={styles.switch}>
          {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((key) => (
            <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>
              {VIEWS[key].button}
            </button>
          ))}
        </div>
      </div>
      <ActivityRibbon
        // A new key starts each range on its latest point.
        key={mode}
        data={points}
        label="Visitors"
        unit="visitors"
        color="var(--cobalt-600, #1f4fd8)"
        height={180}
        showDelta={false}
      />
      <p className={styles.quiet}>Days and hours are India time.</p>
      <table className={styles.hidden}>
        <caption>{view.title}</caption>
        <thead>
          <tr>
            <th scope="col">{view.column}</th>
            <th scope="col">Visitors</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.label}>
              <th scope="row">{point.label}</th>
              <td>{point.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
