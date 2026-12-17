import { HTMLAttributes, ReactNode } from "react";

export type TextVariant = "heading" | "title" | "body" | "meta" | "id" | "code";

const VARIANT_CLASSES: Record<TextVariant, string> = {
  heading: "text-[18px] font-bold leading-6 tracking-tight text-[var(--text-primary)]",
  title: "text-[15px] font-bold leading-5 tracking-tight text-[var(--text-primary)]",
  body: "text-[13px] leading-5 text-[var(--text-secondary)]",
  meta: "text-[12px] leading-4 text-[var(--text-muted)]",
  id: "ot-id select-text text-[12px] leading-4 font-medium text-[var(--text-secondary)]",
  code: "select-text font-mono text-[12px] leading-4 text-[var(--text-secondary)]",
};

export interface TextProps extends HTMLAttributes<HTMLElement> {
  as?: "span" | "p" | "div" | "h1" | "h2" | "h3";
  variant?: TextVariant;
  children: ReactNode;
}

/**
 * Semantic typography widget enforcing 100/70/40% contrast hierarchy and OpenType defaults.
 */
export function Text({
  as: Tag = "span",
  variant = "body",
  className = "",
  children,
  ...rest
}: TextProps) {
  return (
    <Tag className={`${VARIANT_CLASSES[variant]} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
