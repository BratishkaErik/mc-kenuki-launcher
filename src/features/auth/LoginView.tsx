import { LogIn } from "lucide-react";
import { motion } from "motion/react";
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
    onlineLine: (online: number, max: number) => string;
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
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-1 flex-col items-center justify-center gap-3.5 pb-3 text-center"
    >
      <div
        className="grid h-[68px] w-[68px] place-items-center rounded-[18px] p-2"
        style={{
          background:
            "linear-gradient(135deg, rgba(var(--accent-rgb), 0.18), rgba(var(--accent2-rgb), 0.12))",
          border: "1.5px solid rgba(var(--accent-rgb), 0.45)",
          boxShadow: "0 14px 36px -10px rgba(var(--accent-rgb), 0.45)",
        }}
      >
        <img src="/icon.png" alt="KenukiMC" className="h-full w-full rounded-xl object-contain" />
      </div>

      <h1 className="mt-1 text-[24px] font-bold tracking-tight text-[var(--text-primary)]">
        {labels.welcomeTitle}
      </h1>

      <p className="max-w-[390px] text-[14px] leading-relaxed text-[var(--text-secondary)]">
        {labels.welcomeSub}
      </p>

      {status?.online && (
        <div className="inline-flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: "var(--accent)",
              boxShadow: "0 0 10px var(--accent)",
            }}
          />
          <span className="tabular-nums">
            mc.kenuki.dev — {labels.onlineLine(status.playersOnline, status.maxPlayers)}
          </span>
        </div>
      )}

      {error && (
        <div
          className="max-w-[440px] rounded-xl border px-4 py-2 text-[12.5px] font-medium"
          style={{
            background: "var(--status-danger-bg)",
            borderColor: "var(--status-danger-border)",
            color: "var(--status-danger-text)",
          }}
        >
          {error}
        </div>
      )}

      <div className="mt-2 flex flex-col items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onLogin}
          className="cta-sheen inline-flex items-center gap-2.5 rounded-xl px-6 py-3 text-[14px] font-bold shadow-[0_12px_28px_-8px_rgba(var(--accent-rgb),0.55)] transition-transform duration-150 active:scale-[0.98] disabled:opacity-70"
          style={{
            background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
            color: "var(--accent-ink)",
          }}
        >
          <LogIn className="h-4 w-4" />
          <span>{busy ? labels.waitingBrowser : labels.signInBtn}</span>
        </button>

        {busy && (
          <button
            type="button"
            onClick={onCancel}
            className="text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            {labels.cancel}
          </button>
        )}
      </div>
    </motion.section>
  );
}
