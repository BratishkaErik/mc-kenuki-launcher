import { ReactNode, RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Surface } from "./Surface";

export interface AnchoredPopoverProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

/**
 * Renders an Elevation-3 popover directly into document.body via React Portal
 * with keyboard ArrowUp/ArrowDown/Home/End navigation and focus restoration.
 */
export function AnchoredPopover({
  open,
  anchorRef,
  className = "",
  contentClassName = "p-1.5",
  children,
}: AnchoredPopoverProps) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPos({
        top: Math.round(rect.bottom + 8),
        right: Math.round(window.innerWidth - rect.right),
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open, anchorRef]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const timer = window.setTimeout(() => {
        const items = containerRef.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled), [role='menuitem']:not([aria-disabled='true'])",
        );
        if (items && items.length > 0 && !containerRef.current?.contains(document.activeElement)) {
          items[0].focus();
        }
      }, 20);
      return () => window.clearTimeout(timer);
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (document.activeElement === document.body) {
        anchorRef.current?.focus();
      }
    }
  }, [open, anchorRef]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      containerRef.current?.querySelectorAll<HTMLElement>(
        "button:not(:disabled), [role='menuitem']:not([aria-disabled='true'])",
      ) ?? [],
    );
    if (items.length === 0) return;

    const currentIdx = items.findIndex((el) => el === document.activeElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(currentIdx + 1) % items.length].focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(currentIdx - 1 + items.length) % items.length].focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1].focus();
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && pos && (
        <motion.div
          ref={containerRef}
          data-popover-portal="true"
          role="menu"
          onKeyDown={handleKeyDown}
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.97 }}
          transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
          style={{ position: "fixed", top: pos.top, right: pos.right, zIndex: 9999 }}
          className={className}
        >
          <Surface elevation={3} radius="card" glow contentClassName={contentClassName}>
            {children}
          </Surface>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
