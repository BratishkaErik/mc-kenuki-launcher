import { ButtonHTMLAttributes, ReactNode } from "react";

export interface MenuItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: "default" | "danger";
  icon?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
}

/**
 * Standard menu row for Elevation-3 popovers (profile, language, split-play).
 */
export function MenuItem({
  active = false,
  tone = "default",
  icon,
  trailing,
  className = "",
  children,
  ...rest
}: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`flex w-full items-center justify-between rounded-[var(--radius-control)] px-2.5 py-2 text-left text-[13px] transition-colors duration-150 hover:bg-[var(--control-hover)] focus-visible:bg-[var(--control-hover)] focus-visible:outline-none ${
        tone === "danger"
          ? "text-[var(--status-danger-text)]"
          : active
            ? "font-semibold text-[var(--accent-text)]"
            : "text-[var(--text-primary)]"
      } ${className}`}
      {...rest}
    >
      <span className="flex items-center gap-2">
        {icon}
        <span>{children}</span>
      </span>
      {trailing}
    </button>
  );
}
