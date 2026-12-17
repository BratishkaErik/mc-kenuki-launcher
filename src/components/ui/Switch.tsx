import { motion } from "motion/react";

export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
  disabled?: boolean;
}

/**
 * Accessible toggle switch anchored to Elevation-0 track contrast and snappy spring motion.
 */
export function Switch({ checked, onChange, ariaLabel, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:pointer-events-none disabled:opacity-45 ${
        checked ? "border-transparent" : "border-[var(--border-subtle)]"
      }`}
      style={{
        background: checked ? "var(--accent)" : "var(--elev-0-bg)",
      }}
    >
      <motion.span
        animate={{ x: checked ? 16 : 0 }}
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className="h-3.5 w-3.5 rounded-full bg-white shadow-sm"
      />
    </button>
  );
}
