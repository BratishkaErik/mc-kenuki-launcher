import { HTMLAttributes, ReactNode } from "react";

export type TextVariant = "heading" | "title" | "body" | "meta" | "id" | "code" | "path";
export type TextWrap = "pretty" | "truncate" | "clamp-2";

const VARIANT_CLASSES: Record<TextVariant, string> = {
  heading: "text-[18px] font-bold leading-6 tracking-tight text-[var(--text-primary)]",
  title: "text-[15px] font-bold leading-5 tracking-tight text-[var(--text-primary)]",
  body: "text-[13px] leading-5 text-[var(--text-secondary)]",
  meta: "text-[12px] leading-4 text-[var(--text-muted)]",
  id: "ot-id select-text text-[12px] leading-4 font-medium text-[var(--text-secondary)]",
  code: "select-text font-mono text-[12px] leading-4 text-[var(--text-secondary)]",
  path: "ot-id select-text font-mono text-[12px] leading-4 text-[var(--text-muted)] break-all line-clamp-2",
};

const WRAP_CLASSES: Record<TextWrap, string> = {
  pretty: "text-pretty",
  truncate: "truncate",
  "clamp-2": "line-clamp-2",
};

export interface TextProps extends HTMLAttributes<HTMLElement> {
  as?: "span" | "p" | "div" | "h1" | "h2" | "h3";
  variant?: TextVariant;
  wrap?: TextWrap;
  children: ReactNode;
}

/**
 * Semantic typography widget enforcing 100/70/40% contrast hierarchy and OpenType defaults.
 */
export function Text({
  as: Tag = "span",
  variant = "body",
  wrap,
  className = "",
  children,
  ...rest
}: TextProps) {
  const wrapClass = wrap ? WRAP_CLASSES[wrap] : variant === "body" || variant === "meta" ? "text-pretty" : "";
  return (
    <Tag className={`${VARIANT_CLASSES[variant]} ${wrapClass} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
