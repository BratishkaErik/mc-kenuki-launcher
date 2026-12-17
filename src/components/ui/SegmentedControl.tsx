import { MouseEvent, ReactNode } from "react";
import { motion } from "motion/react";
import { Surface } from "./Surface";

export interface SegmentedOption<T extends string | number> {
  id: T;
  label: string;
  icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string | number> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T, event?: MouseEvent<HTMLButtonElement>) => void;
  ariaLabel?: string;
  size?: "sm" | "md";
  tone?: "neutral" | "accent";
  layoutId?: string;
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Recessed Elevation-0 track with concentric inner controls (R_track = R_control + 3px).
 * Supports optional Framer Motion layoutId for smooth shared-pill transitions.
 */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "sm",
  tone = "accent",
  layoutId,
  fullWidth = false,
  disabled = false,
  className = "",
}: SegmentedControlProps<T>) {
  const padClass =
    size === "sm" ? "px-2.5 py-1 text-[12px]" : "px-2.5 py-1 text-[13px]";

  const activePillClass =
    tone === "accent"
      ? "bg-[rgba(var(--accent-rgb),0.20)] ring-1 ring-[rgba(var(--accent-rgb),0.45)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_3px_rgba(0,0,0,0.18)]"
      : "bg-[var(--control-active-bg)] border border-[var(--control-active-border)] shadow-[inset_0_1px_0_var(--rim-specular),0_2px_6px_-2px_rgba(0,0,0,0.16)]";

  return (
    <Surface
      elevation={0}
      radius="track"
      role="radiogroup"
      aria-label={ariaLabel}
      className={`${fullWidth ? "w-full" : "inline-flex w-fit"} ${
        disabled ? "pointer-events-none opacity-45" : ""
      } ${className}`}
      contentClassName={`flex flex-wrap items-center gap-1 p-[var(--space-track-pad)] ${
        fullWidth ? "w-full" : ""
      }`}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={String(opt.id)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={(e) => onChange(opt.id, e)}
            className={`relative inline-flex items-center justify-center gap-1.5 ${
              fullWidth ? "flex-1" : ""
            } rounded-[var(--radius-control)] ${padClass} font-semibold leading-4 transition-colors duration-150 ${
              active
                ? tone === "accent"
                  ? "text-[var(--accent-text)]"
                  : "text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--control-hover)] hover:text-[var(--text-primary)]"
            }`}
          >
            {active && layoutId ? (
              <motion.span
                layoutId={layoutId}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className={`absolute inset-0 rounded-[var(--radius-control)] ${activePillClass}`}
              />
            ) : active ? (
              <span
                aria-hidden="true"
                className={`absolute inset-0 rounded-[var(--radius-control)] ${activePillClass}`}
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
            </span>
          </button>
        );
      })}
    </Surface>
  );
}
