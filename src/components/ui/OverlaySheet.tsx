import { ReactNode, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Surface } from "./Surface";

export interface OverlaySheetProps {
  open: boolean;
  onClose?: () => void;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

/**
 * Modal / reader sheet container pairing a synchronized scrim fade with an Elevation-4 surface.
 */
export function OverlaySheet({
  open,
  onClose,
  className = "",
  contentClassName = "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5",
  children,
}: OverlaySheetProps) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose?.();
          }}
          className={`absolute inset-0 z-30 flex flex-col bg-black/40 px-6 pb-4 pt-2 ${className}`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.985, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.985, y: 8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <Surface
              elevation={4}
              radius="modal"
              glow
              className="flex min-h-0 flex-1 flex-col"
              contentClassName={contentClassName}
            >
              {children}
            </Surface>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
