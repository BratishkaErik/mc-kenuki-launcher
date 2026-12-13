import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Play } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ProgressEvent } from "../types";

interface LaunchDockProps {
  busy: boolean;
  serverOnline: boolean;
  apiReachable: boolean;
  hasOfflineClient: boolean;
  progress: ProgressEvent | null;
  labels: {
    readyToPlay: string;
    readySub: string;
    firstRunTitle: string;
    firstRunSub: string;
    installClient: string;
    offlineMode: string;
    offlineSub: string;
    offlineNoClient: string;
    playKenuki: string;
    playNoServer: string;
    playNoServerHint: string;
    details: string;
    parallelTasks: string;
    taskJava: string;
    taskGame: string;
    taskMods: string;
    taskLaunch: string;
    statusPending: string;
  };
  onPlay: (connectToServer: boolean) => void;
  onInstallClient: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatSpeed(bps: number): string {
  return `${(bps / (1024 * 1024)).toFixed(1)} МБ/с`;
}

export function LaunchDock({
  busy,
  serverOnline,
  apiReachable,
  hasOfflineClient,
  progress,
  labels,
  onPlay,
  onInstallClient,
}: LaunchDockProps) {
  const [splitOpen, setSplitOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setSplitOpen(false);
        setDetailsOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (!busy) setDetailsOpen(false);
  }, [busy]);

  const canPlayOfflineOnly = !serverOnline && hasOfflineClient;
  const canInstallFirstRun = !serverOnline && !hasOfflineClient && apiReachable;
  const playDisabled = !serverOnline && !hasOfflineClient && !apiReachable;

  const statusTitle = !hasOfflineClient && (serverOnline || apiReachable)
    ? labels.firstRunTitle
    : serverOnline
      ? labels.readyToPlay
      : hasOfflineClient
        ? labels.offlineMode
        : labels.offlineNoClient;

  const statusSub = !hasOfflineClient && (serverOnline || apiReachable)
    ? labels.firstRunSub
    : serverOnline
      ? labels.readySub
      : hasOfflineClient
        ? labels.offlineSub
        : "";

  const taskLabelMap: Record<string, string> = {
    java: labels.taskJava,
    game: labels.taskGame,
    mods: labels.taskMods,
    launch: labels.taskLaunch,
  };

  const tasks = progress?.tasks ?? [
    { id: "java", status: "pending", detail: labels.statusPending },
    { id: "game", status: "pending", detail: labels.statusPending },
    { id: "mods", status: "pending", detail: labels.statusPending },
    { id: "launch", status: "pending", detail: labels.statusPending },
  ];

  return (
    <footer
      ref={dockRef}
      className="relative z-25 shrink-0 border-t border-[var(--win-border)] px-6 py-3.5 backdrop-blur-xl"
      style={{ background: "var(--win-glass)" }}
    >
      <AnimatePresence mode="wait">
        {!busy ? (
          <motion.div
            key="idle"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-between gap-4"
          >
            <div className="flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                {statusTitle}
              </span>
              <span className="text-[12px] text-[var(--text-muted)]">
                {statusSub}
              </span>
            </div>

            <div className="relative inline-flex items-stretch">
              <div
                className="inline-flex items-stretch overflow-hidden rounded-xl shadow-[0_10px_26px_-8px_rgba(var(--accent-rgb),0.48)]"
                style={{
                  background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
                  color: "var(--accent-ink)",
                }}
              >
                <button
                  type="button"
                  disabled={playDisabled}
                  onClick={() => {
                    if (canInstallFirstRun) onInstallClient();
                    else onPlay(!canPlayOfflineOnly);
                  }}
                  className={`cta-sheen group inline-flex items-center gap-2.5 px-5 py-2.5 text-[14px] font-bold transition-all duration-150 hover:bg-white/12 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
                    serverOnline ? "" : "px-6"
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current transition-transform duration-200 group-hover:translate-x-0.5" />
                  <span>
                    {canInstallFirstRun
                      ? labels.installClient
                      : canPlayOfflineOnly
                        ? labels.playNoServer
                        : labels.playKenuki}
                  </span>
                </button>

                {serverOnline && (
                  <button
                    type="button"
                    onClick={() => setSplitOpen((prev) => !prev)}
                    className="grid w-9 place-items-center border-l border-white/20 transition-colors duration-150 hover:bg-black/12"
                    aria-label="Launch options"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        splitOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                )}
              </div>

              <AnimatePresence>
                {splitOpen && serverOnline && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="absolute bottom-[calc(100%+10px)] right-0 z-50 w-[268px] rounded-xl border border-[var(--win-border)] p-1.5 shadow-2xl"
                    style={{ background: "var(--win-popover)" }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSplitOpen(false);
                        onPlay(false);
                      }}
                      className="w-full rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--pill-hover)]"
                    >
                      <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                        {labels.playNoServer}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                        {labels.playNoServerHint}
                      </div>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="progress"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="flex flex-col gap-2"
          >
            <div className="flex items-center justify-between text-[13px]">
              <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                <span>{progress?.message ?? labels.readyToPlay}</span>
                {progress?.bytesTotal ? (
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {formatBytes(progress.bytesDone ?? 0)} / {formatBytes(progress.bytesTotal)}
                    {progress.speedBps ? ` (${formatSpeed(progress.speedBps)})` : ""}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-3">
                <span className="tabular-nums font-bold text-[var(--text-primary)]">
                  {progress?.percent ?? 0}%
                </span>
                <button
                  type="button"
                  onClick={() => setDetailsOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--accent)]"
                >
                  <span>{labels.details}</span>
                  <ChevronUp
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      detailsOpen ? "" : "rotate-180"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="h-[7px] w-full overflow-hidden rounded-full bg-[var(--pill-bg)]">
              <div
                className="h-full rounded-full transition-[width] duration-200 ease-out"
                style={{
                  width: `${progress?.percent ?? 0}%`,
                  background: "linear-gradient(90deg, var(--accent), var(--accent-2))",
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Parallel Tasks Opaque Popover */}
      <AnimatePresence>
        {busy && detailsOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="absolute bottom-[calc(100%+10px)] right-6 z-50 w-[310px] rounded-2xl border border-[var(--win-border)] p-3.5 shadow-2xl"
            style={{ background: "var(--win-popover)" }}
          >
            <div className="mb-1.5 text-[12px] font-semibold text-[var(--text-secondary)]">
              {labels.parallelTasks}
            </div>
            <div className="space-y-1">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between py-1 text-[13px] text-[var(--text-primary)]"
                >
                  <span className="flex items-center gap-2">
                    {t.status === "done" ? (
                      <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                    ) : t.status === "active" ? (
                      <span
                        className="h-2 w-2 animate-pulse rounded-full"
                        style={{
                          backgroundColor: "var(--accent)",
                          boxShadow: "0 0 8px var(--accent)",
                        }}
                      />
                    ) : (
                      <span className="h-2 w-2 rounded-full border border-[var(--text-muted)]" />
                    )}
                    <span className={t.status === "pending" ? "text-[var(--text-muted)]" : ""}>
                      {taskLabelMap[t.id] ?? t.id}
                    </span>
                  </span>
                  <span
                    className={`tabular-nums text-[12px] ${
                      t.status === "done"
                        ? "font-semibold text-[var(--accent)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {t.detail}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </footer>
  );
}
