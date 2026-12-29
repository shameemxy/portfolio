"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { NearView } from "@/components/ui/NearView";
import { openIntake } from "@/lib/intake";
import { launched, services } from "./data";
import { Panel } from "./Panels";

const still = (
  <div className="svc-still">
    <Panel service={services[0]!} />
  </div>
);

const Deck = dynamic(() => import("./Deck"), { ssr: false, loading: () => still });

export default function ServicesBoard() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const [inView, setInView] = useState(false);
  const [motion, setMotion] = useState(false);

  useEffect(() => {
    setMotion(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting), { threshold: 0.35 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const choose = (index: number) => {
    setTouched(true);
    setActive(index);
  };
  const stop = () => setTouched(true);

  return (
    <div ref={ref} className="svc" onPointerDownCapture={stop} onKeyDownCapture={stop} onFocusCapture={stop}>
      <ul className="svc-rows">
        {services.map((service, index) => (
          <li key={service.id} className="svc-row" data-active={active === index || undefined}>
            <h3>
              <button type="button" aria-pressed={active === index} onClick={() => choose(index)}>
                {service.title}
              </button>
            </h3>
            <p>{service.text}</p>
            {service.id === "launch" ? (
              <p className="svc-live">
                {launched.map((site) => (
                  <a key={site.href} href={site.href} target="_blank" rel="noreferrer">
                    {site.address}
                  </a>
                ))}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="svc-stage">
        <NearView className="svc-near" minHeight={0} fallback={still}>
          <Deck active={active} autoplay={motion && inView && !touched} onFront={setActive} onPick={choose} />
        </NearView>
      </div>
      <div className="svc-cta">
        <Button arrow onClick={() => openIntake({ need: services[active]!.need })}>
          Start a build
        </Button>
      </div>
    </div>
  );
}
