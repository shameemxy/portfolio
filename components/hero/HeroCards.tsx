"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import BounceCards from "@/components/reactbits/BounceCards/BounceCards";

type Card = { slug: string; name: string; src: string; alt: string };

const layout = (width: number) => {
  const size = Math.round(Math.min(264, Math.max(120, width * 0.34)));
  const spread = Math.min(188, (Math.min(width, 1100) - size - 32) / 4);
  return { size, spread };
};

export default function HeroCards({ cards }: { cards: Card[] }) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const sizes = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    sizes.observe(node);
    return () => sizes.disconnect();
  }, []);

  // The links below are the keyboard path, so the drawn cards stay out of the tab order.
  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>(".bounce-cards__card").forEach((card) => (card.tabIndex = -1));
  }, [width]);

  const { size, spread } = layout(width);

  return (
    <div className="hero-work">
      <div ref={ref} className="hero-cards" aria-hidden="true">
        {width > 0 ? (
          <BounceCards
            images={cards.map(({ src, alt }) => ({ src, alt }))}
            containerHeight={size + 72}
            style={{ width: "100%" }}
            cardSize={size}
            spread={spread}
            rotation={6}
            arc={26}
            animationDelay={0.15}
            pushDistance={Math.min(36, spread / 3)}
            hoverScale={1.05}
            borderWidth={size < 180 ? 3 : 5}
            radius={size < 180 ? 18 : 24}
            onCardClick={(index) => router.push(`/work/${cards[index]!.slug}`)}
          />
        ) : null}
      </div>
      <ul className="hero-links" aria-label="Projects shown above">
        {cards.map((card) => (
          <li key={card.slug}>
            <Link href={`/work/${card.slug}`}>{card.name}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
