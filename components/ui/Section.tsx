import type { HTMLAttributes, ReactNode } from "react";

export type SectionProps = HTMLAttributes<HTMLElement> & {
  id: string;
  /** content is 960px, wide is 1200px, full has no inner wrapper. */
  width?: "content" | "wide" | "full";
  children: ReactNode;
};

export function Section({ width = "content", className, children, ...rest }: SectionProps) {
  return (
    <section className={`section${className ? ` ${className}` : ""}`} {...rest}>
      {width === "full" ? children : <div className={width === "wide" ? "wrap-wide" : "wrap"}>{children}</div>}
    </section>
  );
}
