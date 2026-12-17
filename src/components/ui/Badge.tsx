import { HTMLAttributes, ReactNode } from "react";

export type BadgeTone = "neutral" | "accent" | "ok" | "warn" | "danger";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[var(--control-bg)] text-[var(--text-muted)] border-[var(--border-subtle)]",
  accent:
    "bg-[rgba(var(--accent-rgb),0.16)] text-[var(--accent-text)] border-[rgba(var(--accent-rgb),0.32)]",
  ok: "bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] border-transparent",
  warn: "bg-[rgba(245,158,11,0.14)] text-[var(--status-warn-text)] border-transparent",
  danger:
    "bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]",
};

const DOT_COLOR: Record<BadgeTone, string> = {
  neutral: "var(--text-muted)",
  accent: "var(--accent)",
  ok: "var(--status-ok-text)",
  warn: "var(--status-warn-text)",
  danger: "var(--status-danger-text)",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
  pulse?: boolean;
  caps?: boolean;
  children: ReactNode;
}

/**
 * OpenType-calibrated pill/tag badge (.ot-badge: case + tnum) with optional status dot.
 */
export function Badge({
  tone = "neutral",
  dot = false,
  pulse = false,
  caps = true,
  className = "",
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={`ot-badge inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border px-2 py-0.5 text-[11px] font-semibold leading-4 ${
        caps ? "uppercase" : ""
      } ${TONE_CLASSES[tone]} ${className}`}
      {...rest}
    >
      {dot && (
        <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
          {pulse && (
            <span
              className="status-halo-pulse absolute inset-[-3px] rounded-full"
              style={{ backgroundColor: DOT_COLOR[tone] }}
            />
          )}
          <span
            className="relative h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: DOT_COLOR[tone] }}
          />
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
