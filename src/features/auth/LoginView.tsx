import { useEffect, useState } from "react";
import { LogIn } from "lucide-react";
import { motion } from "motion/react";
import { KenukiLogo } from "../../components/KenukiLogo";
import { Button } from "../../components/ui/Button";
import { ServerStatus } from "../../types";

interface LoginViewProps {
  busy: boolean;
  status: ServerStatus | null;
  error: string | null;
  labels: {
    welcomeTitle: string;
    welcomeSub: string;
    signInBtn: string;
    waitingBrowser: string;
    cancel: string;
    playersCount: (n: number) => string;
  };
  onLogin: () => void;
  onCancel: () => void;
}

export function LoginView({
  busy,
  status,
  error,
  labels,
  onLogin,
  onCancel,
}: LoginViewProps) {
  const [logoCompact, setLogoCompact] = useState(true);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setLogoCompact(false);
      return;
    }
    const timer = window.setTimeout(() => setLogoCompact(false), 200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 pb-3 text-center">
      {/* Animated KenukiMC logo unfolding from KC via Staggered Shutter Fold */}
      <motion.button
        type="button"
        onClick={() => setLogoCompact((prev) => !prev)}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
        aria-label={logoCompact ? "Expand KenukiMC logo" : "Collapse KenukiMC logo to KC"}
        className="relative flex w-full max-w-[280px] shrink-0 cursor-pointer items-center justify-center rounded-2xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
      >
        <KenukiLogo
          variant="wordmark"
          align="center"
          compact={logoCompact}
          className="h-auto w-full drop-shadow-[0_12px_30px_rgba(var(--accent-rgb),0.28)]"
        />
      </motion.button>

      {/* Fixed-height layout slots prevent any vertical jiggle during entrance */}
      <motion.h1
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.24, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="mt-1 text-[24px] font-bold tracking-tight text-[var(--text-primary)]"
      >
        {labels.welcomeTitle}
      </motion.h1>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.24, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-[390px] text-[14px] leading-relaxed text-[var(--text-secondary)]"
      >
        {labels.welcomeSub}
      </motion.p>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="flex min-h-[22px] items-center justify-center"
      >
        {status?.online && (
          <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: "var(--accent)",
                boxShadow: "0 0 8px var(--accent)",
              }}
            />
            <span className="tabular-nums">
              mc.kenuki.dev — {labels.playersCount(status.playersOnline)}
            </span>
          </div>
        )}
      </motion.div>

      {error && (
        <div
          className="max-w-[440px] rounded-xl border px-4 py-2 text-[12px] font-medium"
          style={{
            background: "var(--status-danger-bg)",
            borderColor: "var(--status-danger-border)",
            color: "var(--status-danger-text)",
          }}
        >
          {error}
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.24, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="mt-2 flex flex-col items-center gap-2"
      >
        <Button
          variant="primary"
          size="lg"
          sheen
          disabled={busy}
          onClick={onLogin}
          className="px-6 py-3 font-bold"
        >
          <LogIn className="h-4 w-4" />
          <span>{busy ? labels.waitingBrowser : labels.signInBtn}</span>
        </Button>

        {busy && (
          <button
            type="button"
            onClick={onCancel}
            className="text-[12px] leading-4 text-[var(--text-secondary)] underline-offset-4 hover:text-[var(--text-primary)] hover:underline"
          >
            {labels.cancel}
          </button>
        )}
      </motion.div>
    </section>
  );
}
