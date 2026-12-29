import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { achievements } from "@/lib/achievements";
import { Carousel, type Slide } from "./Carousel";
import styles from "./achievements.module.css";

const slides: Slide[] = achievements.flatMap((a) =>
  [a.image, a.extra].flatMap((image, i) => {
    if (!image) return [];
    const subtitle = i ? `${a.event}, on stage` : a.event;
    return [{ ...image, title: a.result, subtitle, caption: `${a.result}, ${subtitle}` }];
  }),
);

export default function Achievements() {
  return (
    <Section id="awards" aria-labelledby="awards-title">
      <SectionHeading
        id="awards-title"
        title="Seven placings since 2024."
        lead="Four came with a certificate you can read here."
      />
      <noscript>
        <style>{`.${styles.js}{display:none}`}</style>
        <ul className={styles.plain}>
          {slides.map((s) => (
            <li key={s.src}>
              <a href={s.src}>
                <img src={s.src} width={s.width} height={s.height} alt={s.alt} loading="lazy" />
              </a>
              <p>{s.caption}</p>
            </li>
          ))}
        </ul>
      </noscript>
      <div className={styles.js}>
        <Carousel slides={slides} />
      </div>
      <ul className={styles.list}>
        {achievements.map((a) => (
          <li key={a.slug}>
            <span className={styles.result}>{a.result}</span>
            <span className={styles.event}>
              {eventTitle(a.title, a.event)}
            </span>
            <span className={styles.meta}>{[a.date, a.project].filter(Boolean).join(", ")}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** "Project Expo, Embers'26", without repeating an event that is already its own title. */
function eventTitle(title: string, event: string) {
  return title.includes(event) ? title : `${title}, ${event}`;
}
