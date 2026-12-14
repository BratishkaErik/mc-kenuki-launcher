import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Check, ChevronDown, ChevronUp, Clock, Play, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { DockMetricsStyle, ProgressEvent } from "../types";

interface LaunchDockProps {
  busy: boolean;
  serverOnline: boolean;
  apiReachable: boolean;
  hasOfflineClient: boolean;
  progress: ProgressEvent | null;
  dockStyle?: DockMetricsStyle;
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
    downloadDetailsTitle: string;
    networkSpeedLabel: string;
    diskVerifyLabel: string;
    activeThreadsLabel: string;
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

function formatEta(bytesDone: number, bytesTotal: number, speedBps: number): string | null {
  if (speedBps <= 0 || bytesTotal <= bytesDone) return null;
  const secs = Math.max(1, Math.round((bytesTotal - bytesDone) / speedBps));
  if (secs < 60) return `~${secs} сек`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return rem > 0 ? `~${mins} мин ${rem} с` : `~${mins} мин`;
}

export function LaunchDock({
  busy,
  serverOnline,
  apiReachable,
  hasOfflineClient,
  progress,
  dockStyle = "capsule",
  labels,
  onPlay,
  onInstallClient,
}: LaunchDockProps) {
  const [splitOpen, setSplitOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [speedHistory, setSpeedHistory] = useState<number[]>([]);
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setSplitOpen(false);
        setDetailsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSplitOpen(false);
        setDetailsOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!busy) {
      setDetailsOpen(false);
      setSpeedHistory([]);
    }
  }, [busy]);

  useEffect(() => {
    if (!busy) return;
    const mbps = (progress?.speedBps ?? 0) / (1024 * 1024);
    setSpeedHistory((prev) => [...prev.slice(-17), Number(mbps.toFixed(1))]);
  }, [busy, progress?.speedBps, progress?.bytesDone]);

  const canInstallFirstRun = apiReachable && !hasOfflineClient;
  const canPlayOfflineOnly = !serverOnline && hasOfflineClient;
  const playDisabled = !apiReachable && !hasOfflineClient;

  const statusTitle = !serverOnline
    ? hasOfflineClient
      ? labels.offlineMode
      : labels.offlineNoClient
    : hasOfflineClient
      ? labels.readyToPlay
      : labels.firstRunTitle;

  const statusSub = !serverOnline
    ? hasOfflineClient
      ? labels.offlineSub
      : labels.offlineNoClient
    : hasOfflineClient
      ? labels.readySub
      : labels.firstRunSub;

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

  const workers = progress?.activeWorkers ?? [];
  const eta =
    progress?.bytesTotal && progress.speedBps
      ? formatEta(progress.bytesDone ?? 0, progress.bytesTotal, progress.speedBps)
      : null;

  const spark = useMemo(() => {
    const samples =
      speedHistory.length >= 2
        ? speedHistory
        : [0, (progress?.speedBps ?? 0) / (1024 * 1024)];
    const w = 320;
    const h = 34;
    const maxVal = Math.max(...samples, 5);
    const pts = samples.map((v, i) => {
      const x = (i / Math.max(1, samples.length - 1)) * w;
      const y = h - (v / maxVal) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const linePts = pts.join(" ");
    const areaPts = `0,${h} ${linePts} ${w},${h}`;
    return { w, h, linePts, areaPts };
  }, [speedHistory, progress?.speedBps]);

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
            <div className="flex items-center justify-between gap-3 text-[13px]">
              {dockStyle === "steam" ? (
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-semibold text-[var(--text-primary)]">
                    {progress?.message ?? labels.readyToPlay}
                  </span>
                  {progress?.bytesTotal ? (
                    <div className="flex items-center gap-3 tabular-nums text-[11.5px] font-medium text-[var(--text-muted)]">
                      <span>
                        {formatBytes(progress.bytesDone ?? 0)} / {formatBytes(progress.bytesTotal)}
                      </span>
                      {progress.speedBps ? (
                        <span className="inline-flex items-center gap-1">
                          <ArrowDown className="h-3 w-3 text-[var(--accent)]" />
                          {formatSpeed(progress.speedBps)}
                        </span>
                      ) : null}
                      {eta ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {eta}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : dockStyle === "rightFull" || dockStyle === "rightClean" ? (
                <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <span className="truncate font-semibold text-[var(--text-primary)]">
                    {progress?.message ?? labels.readyToPlay}
                  </span>
                  {progress?.bytesTotal ? (
                    <div className="flex shrink-0 items-center gap-2.5 tabular-nums text-[12px] font-medium text-[var(--text-secondary)]">
                      {dockStyle === "rightFull" ? (
                        <span>
                          {formatBytes(progress.bytesDone ?? 0)} / {formatBytes(progress.bytesTotal)}
                        </span>
                      ) : null}
                      {progress.speedBps ? (
                        <span className="inline-flex items-center gap-1">
                          <ArrowDown className="h-3 w-3 text-[var(--accent)]" />
                          {formatSpeed(progress.speedBps)}
                        </span>
                      ) : null}
                      {eta ? (
                        <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                          <Clock className="h-3 w-3" />
                          {eta}
                        </span>
                      ) : null}
                      <span className="h-3.5 w-px bg-[var(--win-border)]" />
                    </div>
                  ) : null}
                </div>
              ) : dockStyle === "bold" ? (
                <div className="flex min-w-0 items-baseline gap-2.5">
                  <span className="truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                    {progress?.message ?? labels.readyToPlay}
                  </span>
                  {eta ? (
                    <span className="shrink-0 tabular-nums text-[12px] font-medium text-[var(--text-muted)]">
                      осталось {eta}
                    </span>
                  ) : null}
                </div>
              ) : dockStyle === "minimal" ? (
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="truncate font-semibold text-[var(--text-primary)]">
                    {progress?.message ?? labels.readyToPlay}
                  </span>
                  {progress?.bytesTotal ? (
                    <>
                      <span className="h-3.5 w-px shrink-0 bg-[var(--win-border)]" />
                      <div className="flex shrink-0 items-center gap-2.5 tabular-nums text-[12px] font-medium text-[var(--text-secondary)]">
                        <span>
                          {formatBytes(progress.bytesDone ?? 0)} / {formatBytes(progress.bytesTotal)}
                        </span>
                        {progress.speedBps ? <span>{formatSpeed(progress.speedBps)}</span> : null}
                        {eta ? <span className="text-[var(--text-muted)]">{eta}</span> : null}
                      </div>
                    </>
                  ) : null}
                </div>
              ) : (
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="truncate font-semibold text-[var(--text-primary)]">
                    {progress?.message ?? labels.readyToPlay}
                  </span>
                  {progress?.bytesTotal ? (
                    <div className="inline-flex shrink-0 items-center divide-x divide-[var(--win-border)] rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] tabular-nums text-[11.5px] font-semibold text-[var(--text-secondary)]">
                      <span className="px-2 py-0.5">
                        {formatBytes(progress.bytesDone ?? 0)} / {formatBytes(progress.bytesTotal)}
                      </span>
                      {progress.speedBps ? (
                        <span className="px-2 py-0.5">{formatSpeed(progress.speedBps)}</span>
                      ) : null}
                      {eta ? <span className="px-2 py-0.5">{eta}</span> : null}
                    </div>
                  ) : null}
                </div>
              )}

              <div className="flex shrink-0 items-center gap-2.5">
                {dockStyle === "bold" && progress?.speedBps ? (
                  <span className="tabular-nums text-[12px] font-semibold text-[var(--text-secondary)]">
                    {formatSpeed(progress.speedBps)}
                  </span>
                ) : null}
                <span
                  className={`tabular-nums font-bold text-[var(--accent)] ${
                    dockStyle === "bold" ? "text-[15px]" : "text-[13.5px]"
                  }`}
                >
                  {progress?.percent ?? 0}%
                </span>
                <button
                  type="button"
                  onClick={() => setDetailsOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                    detailsOpen
                      ? "border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.14)] text-[var(--accent)]"
                      : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-primary)] hover:bg-[var(--pill-hover)]"
                  }`}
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

      {/* Hybrid A Popover: 366px right-column aligned, anchored over Подробнее */}
      <AnimatePresence>
        {busy && detailsOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="absolute bottom-[calc(100%+10px)] right-5 z-50 w-[366px] rounded-2xl border border-[var(--win-border)] p-3.5 shadow-2xl"
            style={{ background: "var(--win-popover)" }}
          >
            <div
              className="pointer-events-none absolute -bottom-[6px] right-9 h-3 w-3 rotate-45 border-b border-r border-[var(--win-border)]"
              style={{ background: "var(--win-popover)" }}
            />

            <div className="flex flex-col gap-2.5">
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
                    {labels.downloadDetailsTitle}
                  </span>
                  {typeof progress?.filesTotal === "number" && progress.filesTotal > 0 && (
                    <span className="tabular-nums rounded-full border border-[var(--win-border)] bg-[var(--pill-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                      {progress.filesDone ?? 0}/{progress.filesTotal}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDetailsOpen(false)}
                  className="grid h-6 w-6 place-items-center rounded-md border border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
                  aria-label="Close"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Sparkline */}
              <div className="rounded-xl border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-2">
                <div className="mb-1 flex items-baseline justify-between text-[11.5px]">
                  <span className="font-medium text-[var(--text-muted)]">
                    {progress?.stage === "verify" ? labels.diskVerifyLabel : labels.networkSpeedLabel}
                  </span>
                  <span className="tabular-nums text-[12.5px] font-bold text-[var(--accent)]">
                    {progress?.speedBps ? formatSpeed(progress.speedBps) : "0.0 МБ/с"}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${spark.w} ${spark.h}`}
                  className="h-[34px] w-full"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="kenukiSparkFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <polygon points={spark.areaPts} fill="url(#kenukiSparkFill)" />
                  <polyline
                    points={spark.linePts}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {/* Single-column Stages (no truncation) */}
              <div className="flex flex-col gap-1.5">
                {tasks.map((t) => {
                  const pctBar =
                    t.status === "done"
                      ? 100
                      : t.status === "active"
                        ? Math.max(8, progress?.percent ?? 15)
                        : 0;
                  return (
                    <div
                      key={t.id}
                      className="rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1.5"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2 text-[11.5px] font-semibold">
                        <span className="flex items-center gap-1.5 text-[var(--text-primary)]">
                          {t.status === "done" ? (
                            <Check className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                          ) : t.status === "active" ? (
                            <span
                              className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full"
                              style={{ background: "var(--accent)" }}
                            />
                          ) : (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--text-muted)]/40" />
                          )}
                          <span>{taskLabelMap[t.id] ?? t.id}</span>
                        </span>
                        <span
                          className={`tabular-nums shrink-0 ${
                            t.status === "done"
                              ? "text-[var(--accent)]"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {t.detail}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-black/15">
                        <div
                          className="h-full rounded-full transition-[width] duration-200"
                          style={{
                            width: `${pctBar}%`,
                            background: "var(--accent)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Workers */}
              {workers.length > 0 && (
                <div className="flex flex-col gap-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {labels.activeThreadsLabel} ({workers.length})
                  </div>
                  <div className="flex max-h-[126px] flex-col gap-1 overflow-y-auto">
                    {workers.map((w) => {
                      const wPct =
                        w.bytesTotal > 0
                          ? Math.min(100, Math.round((w.bytesDone / w.bytesTotal) * 100))
                          : 0;
                      return (
                        <div
                          key={w.name}
                          className="flex flex-col gap-1 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px]">
                            <span className="truncate font-semibold text-[var(--text-primary)]">
                              {w.name}
                            </span>
                            <span className="tabular-nums shrink-0 text-[11px] font-medium text-[var(--text-secondary)]">
                              {formatBytes(w.bytesDone)} / {formatBytes(w.bytesTotal)}
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-black/15">
                            <div
                              className="h-full rounded-full transition-[width] duration-150"
                              style={{ width: `${wPct}%`, background: "var(--accent)" }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </footer>
  );
}
