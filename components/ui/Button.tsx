import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "white" | "glass" | "quiet";

type Common = {
  /** white and glass are the pair for cobalt surfaces. */
  variant?: ButtonVariant;
  /** Only for actions that move the visitor somewhere. */
  arrow?: boolean;
  className?: string;
  children: ReactNode;
};

export type ButtonProps = Common &
  (
    | ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">)
    | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)
  );

export function Button({ variant = "primary", arrow, className, children, ...rest }: ButtonProps) {
  const classes = `btn btn-${variant}${className ? ` ${className}` : ""}`;
  const content = (
    <>
      {children}
      {arrow ? <span aria-hidden="true">&rarr;</span> : null}
    </>
  );

  if (rest.href === undefined) {
    const { type = "button", ...button } = rest;
    return (
      <button type={type} className={classes} {...button}>
        {content}
      </button>
    );
  }

  const { href, ...anchor } = rest;
  // Downloads, files and other origins need a plain anchor.
  const plain = anchor.download !== undefined || !/^[/#]/.test(href) || /\.\w+$/.test(href);
  return plain ? (
    <a href={href} className={classes} {...anchor}>
      {content}
    </a>
  ) : (
    <Link href={href} className={classes} {...anchor}>
      {content}
    </Link>
  );
}
