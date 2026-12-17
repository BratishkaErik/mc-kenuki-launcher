import { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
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
 * Accessible modal / reader sheet backed by Base UI Dialog (focus trap, Escape, focus restore)
 * pairing a synchronized scrim fade with an Elevation-4 surface.
 */
export function OverlaySheet({
  open,
  onClose,
  className = "",
  contentClassName = "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5",
  children,
}: OverlaySheetProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
    >
      <AnimatePresence>
        {open && (
          <Dialog.Portal keepMounted>
            <Dialog.Backdrop
              render={
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 z-30 bg-black/40"
                />
              }
            />
            <Dialog.Popup
              render={
                <motion.div
                  initial={{ opacity: 0, scale: 0.985, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.985, y: 8 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className={`fixed inset-x-0 bottom-0 top-12 z-40 flex flex-col px-6 pb-4 pt-2 outline-none ${className}`}
                />
              }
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
            </Dialog.Popup>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
