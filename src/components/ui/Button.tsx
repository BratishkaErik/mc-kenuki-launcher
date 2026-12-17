import { ButtonHTMLAttributes, forwardRef, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  sheen?: boolean;
  children: ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3 py-1.5 text-[12px] rounded-[var(--radius-control)]",
  md: "min-h-9 px-3.5 py-2 text-[13px] rounded-[var(--radius-control)]",
  lg: "min-h-11 px-5 py-2.5 text-[14px] rounded-[calc(var(--radius-control)+2px)]",
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)] text-[var(--accent-ink)] font-semibold shadow-[0_8px_20px_-6px_rgba(var(--accent-rgb),0.55),inset_0_1px_0_rgba(255,255,255,0.32)] hover:brightness-105 active:translate-y-px",
  secondary:
    "bg-[var(--elev-2-bg)] text-[var(--text-primary)] font-semibold border border-[var(--border-subtle)] shadow-[inset_0_1px_0_var(--rim-specular),0_2px_8px_-4px_rgba(0,0,0,0.2)] hover:bg-[var(--control-hover)] active:translate-y-px",
  ghost:
    "bg-transparent text-[var(--text-secondary)] font-medium hover:bg-[var(--control-bg)] hover:text-[var(--text-primary)] active:translate-y-px",
  danger:
    "bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] font-semibold border border-[var(--status-danger-border)] hover:brightness-110 active:translate-y-px",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", sheen = false, className = "", children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={`inline-flex items-center justify-center gap-2 leading-4 transition-all duration-150 disabled:pointer-events-none disabled:opacity-45 ${
        SIZE_CLASSES[size]
      } ${VARIANT_CLASSES[variant]} ${sheen ? "cta-sheen" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

/**
 * "Eye vs Finger" hitbox wrapper: guarantees >=36px hit area around compact visual badges/icons.
 */
export function Hitbox({
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button
      type="button"
      className={`ui-hitbox group rounded-full transition-transform active:scale-95 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/**
 * Compact square/pill icon button guaranteeing a >=36px hit area with clean hover feedback.
 */
export function IconButton({
  active = false,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; children: ReactNode }) {
  return (
    <Hitbox
      className={`rounded-[var(--radius-control)] transition-colors duration-150 ${
        active
          ? "bg-[var(--control-hover)] text-[var(--accent-text)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--control-hover)] hover:text-[var(--text-primary)]"
      } ${className}`}
      {...rest}
    >
      {children}
    </Hitbox>
  );
}
