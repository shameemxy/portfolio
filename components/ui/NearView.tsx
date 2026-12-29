"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type NearViewProps = {
  children: ReactNode;
  /** Space held before and after mounting, so nothing below jumps. */
  minHeight: number | string;
  /** How early to mount. */
  rootMargin?: string;
  fallback?: ReactNode;
  className?: string;
};

export function NearView({ children, minHeight, rootMargin = "400px 0px", fallback = null, className }: NearViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={ref} className={className} style={{ minHeight }}>
      {near ? children : fallback}
    </div>
  );
}
