import { ReactNode, RefObject, useLayoutEffect, useState } from "react";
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
 * so backdrop-filter samples the live scene cleanly without header stacking conflicts.
 */
export function AnchoredPopover({
  open,
  anchorRef,
  className = "",
  contentClassName = "p-1.5",
  children,
}: AnchoredPopoverProps) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);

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

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && pos && (
        <motion.div
          data-popover-portal="true"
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
