"use client";

import { useEffect, useRef, useState } from "react";
import CardSwap, { Card } from "@/components/reactbits/CardSwap/CardSwap";
import { services } from "./data";
import { Panel } from "./Panels";

type Props = {
  active: number;
  autoplay: boolean;
  /** The deck moved by itself or by a drag. */
  onFront: (index: number) => void;
  /** The visitor pressed a card. */
  onPick: (index: number) => void;
};

export default function Deck({ active, autoplay, onFront, onPick }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const front = useRef(0);
  const target = useRef<number | null>(null);
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 767px)").matches);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const apply = () => setNarrow(query.matches);
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // A press on a card that is further back is how the deck brings it forward.
  useEffect(() => {
    if (active === front.current) return;
    target.current = active;
    ref.current?.querySelector<HTMLElement>(`[data-swap-index="${active}"]`)?.click();
  }, [active]);

  return (
    <div ref={ref} className="svc-deck">
      <CardSwap
        theme="light"
        width={narrow ? 296 : 460}
        height={narrow ? 320 : 388}
        cardDistance={narrow ? 12 : 36}
        verticalDistance={narrow ? 28 : 42}
        depth={narrow ? 60 : 80}
        skewAmount={0}
        cardRadius={24}
        delay={3800}
        autoplay={autoplay}
        parallax={0.1}
        hoverSpread={0.05}
        dim={0.35}
        onCardClick={(index) => {
          if (target.current !== index) onPick(index);
        }}
        onChange={(index) => {
          front.current = index;
          if (target.current !== null) {
            if (index === target.current) target.current = null;
            return;
          }
          onFront(index);
        }}
      >
        {services.map((service) => (
          <Card key={service.id}>
            <Panel service={service} />
          </Card>
        ))}
      </CardSwap>
    </div>
  );
}
