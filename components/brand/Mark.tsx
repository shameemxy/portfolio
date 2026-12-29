import type { SVGProps } from "react";

/** One form drawn twice, the second turned half a turn: together they read as an S. */
export const MARK_PATH = "M27 3H12a8 8 0 0 0 0 16h.8l4-6H12a2 2 0 0 1 0-4h15z";

export type MarkProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  size?: number;
  /** Set only when the mark stands alone; otherwise it is hidden from assistive tech. */
  title?: string;
};

export function Mark({ size = 24, title, ...rest }: MarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="currentColor"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      <path d={MARK_PATH} />
      <path d={MARK_PATH} transform="rotate(180 16 16)" />
    </svg>
  );
}
