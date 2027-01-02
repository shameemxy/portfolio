"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Mark } from "@/components/brand/Mark";
import { openIntake } from "@/lib/intake";
import { site } from "@/lib/site";
import "./nav.css";

const NavGlass = dynamic(() => import("./NavGlass"), { ssr: false });

const links = [
  { label: "Work", href: "/#work", section: "work" },
  { label: "Terminal", href: "/#terminal", section: "terminal" },
  { label: "Resume", href: site.resume, section: null },
];

export type NavBox = { left: number; width: number };

/** Glass is for a fine pointer on a wide screen; everywhere else the CSS pill stays. */
const GLASS_QUERY =
  "(min-width: 768px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (prefers-reduced-transparency: no-preference)";

export default function Nav() {
  const pathname = usePathname();
  const overHero = pathname === "/";
  const [mounted, setMounted] = useState(false);
  const [tone, setTone] = useState<"blue" | "light">(overHero ? "blue" : "light");
  const [scrolled, setScrolled] = useState(false);
  const [current, setCurrent] = useState(-1);
  const [hover, setHover] = useState(-1);
  const [boxes, setBoxes] = useState<NavBox[]>([]);
  const [glass, setGlass] = useState(false);
  const groupRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const hero = document.getElementById("top");
      // The hero sky turns pale past its middle, so white text stops there.
      setTone(hero && hero.getBoundingClientRect().bottom > hero.offsetHeight * 0.52 ? "blue" : "light");
      setScrolled(window.scrollY > 8);
      const line = window.innerHeight * 0.45;
      setCurrent(
        links.findIndex(({ section }) => {
          const box = section ? document.getElementById(section)?.getBoundingClientRect() : null;
          return !!box && box.top <= line && box.bottom > line;
        }),
      );
    };
    const queue = () => {
      frame ||= requestAnimationFrame(read);
    };
    read();
    setMounted(true);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [pathname]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const measure = () =>
      setBoxes(
        Array.from(group.children, (item) => ({
          left: (item as HTMLElement).offsetLeft,
          width: (item as HTMLElement).offsetWidth,
        })),
      );
    const sizes = new ResizeObserver(measure);
    sizes.observe(group);
    return () => sizes.disconnect();
  }, []);

  useEffect(() => {
    const query = window.matchMedia(GLASS_QUERY);
    let idle = 0;
    const apply = () => {
      window.clearTimeout(idle);
      if (!query.matches) return setGlass(false);
      idle = window.setTimeout(() => setGlass(true), 900);
    };
    apply();
    query.addEventListener("change", apply);
    return () => {
      window.clearTimeout(idle);
      query.removeEventListener("change", apply);
    };
  }, []);

  const start = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (!document.getElementById("contact")) return;
    event.preventDefault();
    openIntake();
  };

  const home = (event: MouseEvent) => {
    if (pathname !== "/" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Next patches replaceState, so the router stays in step with the cleared hash.
    if (window.location.hash) window.history.replaceState(null, "", `/${window.location.search}`);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: still ? "instant" : "smooth" });
  };

  const lit = hover >= 0 ? hover : current;

  return (
    <header className="nav" data-tone={tone} data-scrolled={scrolled || undefined} data-fixed={mounted || undefined}>
      <nav aria-label="Main" className="nav-bar">
        <Link href="/" className="nav-brand" onClick={home}>
          <Mark size={24} />
          <span className="nav-name">{site.name}</span>
        </Link>
        <div className="nav-end">
          <div className="nav-pill" data-glass-on={(glass && boxes.length > 0) || undefined}>
            {glass && boxes.length > 0 ? <NavGlass boxes={boxes} lit={lit} tone={tone} /> : null}
            <ul ref={groupRef} className="nav-links" onPointerLeave={() => setHover(-1)}>
              {links.map((link, index) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    data-lit={lit === index || undefined}
                    aria-current={current === index ? "location" : undefined}
                    onPointerEnter={() => setHover(index)}
                    onFocus={() => setHover(index)}
                    onBlur={() => setHover(-1)}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <a href="/#contact" className="nav-cta" onClick={start}>
            Start a build
          </a>
        </div>
      </nav>
    </header>
  );
}
