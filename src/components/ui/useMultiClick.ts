import { useCallback, useRef } from "react";

/**
 * Fires `onTrigger` when clicked `threshold` times within `windowMs` between consecutive clicks.
 */
export function useMultiClick(threshold: number, windowMs: number, onTrigger: () => void) {
  const ref = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  return useCallback(() => {
    const now = Date.now();
    const cur = ref.current;
    const count = now - cur.lastAt < windowMs ? cur.count + 1 : 1;
    ref.current = { count, lastAt: now };
    if (count >= threshold) {
      ref.current = { count: 0, lastAt: 0 };
      onTrigger();
    }
  }, [threshold, windowMs, onTrigger]);
}
