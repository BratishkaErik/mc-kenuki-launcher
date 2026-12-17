import { ButtonHTMLAttributes, ReactElement, ReactNode, useState } from "react";
import { Menu as BaseMenu } from "@base-ui/react/menu";
import { Surface } from "./Surface";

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

export interface ActionMenuProps {
  trigger: ReactElement | ((open: boolean) => ReactElement);
  align?: "start" | "center" | "end";
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

/**
 * Accessible dropdown menu backed by Base UI Menu: manages ArrowUp/ArrowDown navigation,
 * Escape, outside clicks, and semantic focus restoration to the trigger on close.
 */
export function ActionMenu({
  trigger,
  align = "end",
  className = "min-w-[160px]",
  contentClassName = "p-1.5",
  children,
}: ActionMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <BaseMenu.Root open={open} onOpenChange={setOpen}>
      <BaseMenu.Trigger
        render={typeof trigger === "function" ? trigger(open) : trigger}
      />
      <BaseMenu.Portal>
        <BaseMenu.Positioner sideOffset={8} align={align} className="z-[9999]">
          <BaseMenu.Popup
            className={`outline-none transition-all duration-150 ease-[var(--ease-out)] data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 ${className}`}
          >
            <Surface elevation={3} radius="card" glow contentClassName={contentClassName}>
              {children}
            </Surface>
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export interface ActionMenuItemProps {
  active?: boolean;
  tone?: "default" | "danger";
  icon?: ReactNode;
  trailing?: ReactNode;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}

export function ActionMenuItem({
  active = false,
  tone = "default",
  icon,
  trailing,
  onSelect,
  className = "",
  children,
}: ActionMenuItemProps) {
  return (
    <BaseMenu.Item
      onClick={onSelect}
      className={`flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] px-2.5 py-2 text-left text-[13px] outline-none transition-colors duration-150 data-[highlighted]:bg-[var(--control-hover)] ${
        tone === "danger"
          ? "text-[var(--status-danger-text)]"
          : active
            ? "font-semibold text-[var(--accent-text)]"
            : "text-[var(--text-primary)]"
      } ${className}`}
    >
      <span className="flex items-center gap-2">
        {icon}
        <span>{children}</span>
      </span>
      {trailing}
    </BaseMenu.Item>
  );
}
