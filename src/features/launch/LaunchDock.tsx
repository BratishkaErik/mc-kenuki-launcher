import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowDown, Check, ChevronDown, Clock, Copy, Play, Square, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { LangCode } from "../../i18n";
import { CrashDiagnosis, ProgressEvent } from "../../types";
import { formatLastLaunch } from "../../utils/dateFormat";

interface LaunchDockProps {
  busy: boolean;
  gameRunning?: boolean;
  stoppingGame?: boolean;
  serverOnline: boolean;
  apiReachable: boolean;
  hasOfflineClient: boolean;
  lastLaunchedAt?: string | null;
  lang?: LangCode;
  progress: ProgressEvent | null;
  error: string | null;
  lastGameCrashed: boolean;
  crashDiagnosis?: CrashDiagnosis | null;
  currentRamMb?: number;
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
    errTitleIntegrity: string;
    errTitleGeneric: string;
    errBodyIntegrity: string;
    errRepairRetry: string;
    errTechDetails: string;
    openLogsFolder: string;
    etaSec: (s: number) => string;
    etaMin: (m: number) => string;
    etaMinSec: (m: number, s: number) => string;
    lastLaunch: string;
    neverLaunched: string;
    gameRunningTitle: string;
    gameRunningSub: string;
    stopGame: string;
    stoppingGame: string;
    copyReport: string;
    reportCopied: string;
    crashOutOfMemoryTitle: string;
    crashOutOfMemoryBody: string;
    crashIncreaseRamBtn: (gb: number) => string;
    crashModConflictTitle: string;
    crashModConflictBody: string;
    crashGraphicsTitle: string;
    crashGraphicsBody: string;
    crashJavaTitle: string;
    crashJavaBody: string;
    crashUnknownTitle: (code: number) => string;
    crashUnknownBody: string;
  };
  onPlay: (connectToServer: boolean) => void;
  onStopGame?: () => void;
  onInstallClient: () => void;
  onRepairRetry: () => void;
  onIncreaseRamAndLaunch?: (nextRamMb: number) => void;
  onOpenLogsDir: () => void;
  onDismissError: () => void;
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
  gameRunning = false,
  stoppingGame = false,
  serverOnline,
  apiReachable,
  hasOfflineClient,
  lastLaunchedAt = null,
  lang = "ru",
  progress,
  error,
  lastGameCrashed,
  crashDiagnosis = null,
  currentRamMb = 4096,
  labels,
  onPlay,
  onStopGame,
  onInstallClient,
  onRepairRetry,
  onIncreaseRamAndLaunch,
  onOpenLogsDir,
  onDismissError,
}: LaunchDockProps) {
  const [splitOpen, setSplitOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [errorDetailsOpen, setErrorDetailsOpen] = useState(false);
  const [reportCopied, setReportCopied] = useState(false);
  const [speedHistory, setSpeedHistory] = useState<number[]>([]);
  const [etaText, setEtaText] = useState<string | null>(null);
  const emaSpeedRef = useRef<number>(0);
  const lastEtaUpdateRef = useRef<number>(0);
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
      setEtaText(null);
      emaSpeedRef.current = 0;
      lastEtaUpdateRef.current = 0;
    }
  }, [busy]);

  useEffect(() => {
    if (!error) {
      setErrorDetailsOpen(false);
    }
  }, [error]);

  useEffect(() => {
    if (!busy) return;
    const rawSpeed = progress?.speedBps ?? 0;
    const mbps = rawSpeed / (1024 * 1024);
    setSpeedHistory((prev) => [...prev.slice(-17), Number(mbps.toFixed(1))]);

    if (rawSpeed > 0) {
      emaSpeedRef.current =
        emaSpeedRef.current > 0 ? 0.25 * rawSpeed + 0.75 * emaSpeedRef.current : rawSpeed;
    }

    const now = performance.now();
    if (now - lastEtaUpdateRef.current >= 700 || lastEtaUpdateRef.current === 0) {
      lastEtaUpdateRef.current = now;
      const bytesDone = progress?.bytesDone ?? 0;
      const bytesTotal = progress?.bytesTotal ?? 0;
      if (emaSpeedRef.current > 0 && bytesTotal > bytesDone) {
        const secs = Math.max(1, Math.round((bytesTotal - bytesDone) / emaSpeedRef.current));
        if (secs < 60) {
          setEtaText(labels.etaSec(secs));
        } else {
          const mins = Math.floor(secs / 60);
          const rem = secs % 60;
          setEtaText(rem > 0 ? labels.etaMinSec(mins, rem) : labels.etaMin(mins));
        }
      } else {
        setEtaText(null);
      }
    }
  }, [busy, progress?.speedBps, progress?.bytesDone, progress?.bytesTotal, labels]);

  const canInstallFirstRun = apiReachable && !hasOfflineClient;
  const canPlayOfflineOnly = !serverOnline && hasOfflineClient;
  const playDisabled = !apiReachable && !hasOfflineClient;

  const statusTitle = !serverOnline
    ? hasOfflineClient
      ? labels.offlineMode
      : labels.offlineNoClient
    : hasOfflineClient
      ? labels.lastLaunch
      : labels.firstRunTitle;

  const statusSub = !serverOnline
    ? hasOfflineClient
      ? labels.offlineSub
      : labels.offlineNoClient
    : hasOfflineClient
      ? formatLastLaunch(lastLaunchedAt, lang, labels.neverLaunched)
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
  const eta = etaText;

  const isIntegrityError = Boolean(
    error &&
      (error.toLowerCase().includes("sha") ||
        error.toLowerCase().includes("mismatch") ||
        error.toLowerCase().includes("checksum") ||
        error.toLowerCase().includes("поврежд"))
  );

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
      className="relative z-20 shrink-0 border-t border-[var(--win-border)] px-6 py-3.5 backdrop-blur-xl"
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
              <span className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                {gameRunning && (
                  <span
                    className="h-2 w-2 rounded-full animate-pulse"
                    style={{ background: "var(--status-ok-text)" }}
                    aria-hidden="true"
                  />
                )}
                <span>{gameRunning ? labels.gameRunningTitle : statusTitle}</span>
              </span>
              <span className="text-[12px] text-[var(--text-muted)]">
                {gameRunning ? labels.gameRunningSub : statusSub}
              </span>
            </div>

            {gameRunning ? (
              <div className="flex items-center gap-2">
                <div
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--win-border)] px-4 py-2 text-[13px] font-semibold"
                  style={{
                    background: "var(--status-ok-bg)",
                    color: "var(--status-ok-text)",
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: "var(--status-ok-text)" }}
                    aria-hidden="true"
                  />
                  <span>{labels.gameRunningTitle}</span>
                </div>
                {onStopGame && (
                  <button
                    type="button"
                    disabled={stoppingGame}
                    onClick={onStopGame}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-2 text-[12.5px] font-semibold text-[var(--text-secondary)] transition-all duration-150 hover:border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)] active:scale-[0.97] disabled:opacity-50"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>{stoppingGame ? labels.stoppingGame : labels.stopGame}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="relative inline-flex items-stretch">
                <div
                  className="inline-flex items-stretch overflow-hidden rounded-xl"
                  style={{
                    background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
                    color: "var(--accent-ink)",
                    boxShadow:
                      "inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 10px 26px -8px rgba(var(--accent-rgb), 0.48)",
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
            )}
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
              <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                <span className="truncate font-semibold text-[var(--text-primary)]">
                  {progress?.message ?? labels.readyToPlay}
                </span>
                {progress?.bytesTotal ? (
                  <div className="flex shrink-0 items-center gap-2.5 tabular-nums text-[12px] font-medium text-[var(--text-secondary)]">
                    <span>
                      {formatBytes(progress.bytesDone ?? 0)} / {formatBytes(progress.bytesTotal)}
                    </span>
                    {progress.speedBps ? (
                      <span className="inline-flex items-center gap-1">
                        <ArrowDown className="h-3 w-3 text-[var(--accent-text)]" />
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

              <div className="flex shrink-0 items-center gap-2.5">
                <span className="tabular-nums text-[13.5px] font-bold text-[var(--accent-text)]">
                  {progress?.percent ?? 0}%
                </span>
                <button
                  type="button"
                  onClick={() => setDetailsOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                    detailsOpen
                      ? "border-[var(--accent-text)] bg-[rgba(var(--accent-rgb),0.15)] text-[var(--accent-text)]"
                      : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-primary)] hover:bg-[var(--pill-hover)]"
                  }`}
                >
                  <span>{labels.details}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ease-[var(--ease-out)] ${
                      detailsOpen ? "rotate-180" : ""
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
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-[calc(100%+10px)] right-5 z-50 max-h-[calc(100vh-124px)] w-[366px] overflow-y-auto rounded-2xl border border-[var(--win-border)] p-3 shadow-2xl backdrop-blur-2xl"
            style={{ background: "var(--win-popover)" }}
          >
            <div
              className="pointer-events-none absolute -bottom-[6px] right-9 h-3 w-3 rotate-45 border-b border-r border-[var(--win-border)]"
              style={{ background: "var(--win-popover)" }}
            />

            <div className="flex flex-col gap-2">
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-bold text-[var(--text-primary)]">
                  {labels.downloadDetailsTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setDetailsOpen(false)}
                  className="grid h-6 w-6 place-items-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
                  aria-label="Close"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Sparkline */}
              <div className="rounded-xl border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1.5">
                <div className="mb-0.5 flex items-baseline justify-between text-[11.5px]">
                  <span className="font-medium text-[var(--text-muted)]">
                    {progress?.stage === "verify" ? labels.diskVerifyLabel : labels.networkSpeedLabel}
                  </span>
                  <span className="tabular-nums text-[12.5px] font-bold text-[var(--accent-text)]">
                    {progress?.speedBps ? formatSpeed(progress.speedBps) : "0.0 МБ/с"}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${spark.w} ${spark.h}`}
                  className="h-[28px] w-full"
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

              {/* Compact Single-column Stages (bar shown only on active stage) */}
              <div className="flex flex-col gap-1">
                {tasks.map((t) => {
                  const pctBar = Math.max(8, progress?.percent ?? 15);
                  return (
                    <div
                      key={t.id}
                      className="rounded-lg bg-[var(--pill-bg)] px-2.5 py-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold">
                        <span className="flex items-center gap-1.5 text-[var(--text-primary)]">
                          {t.status === "done" ? (
                            <Check className="h-3 w-3 shrink-0 text-[var(--accent-text)]" />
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
                              ? "text-[var(--accent-text)]"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {t.detail}
                        </span>
                      </div>
                      {t.status === "active" && (
                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--pill-hover)]">
                          <div
                            className="h-full rounded-full transition-[width] duration-200"
                            style={{
                              width: `${pctBar}%`,
                              background: "var(--accent)",
                            }}
                          />
                        </div>
                      )}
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
                          className="flex flex-col gap-1 rounded-lg bg-[var(--pill-bg)] px-2.5 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px]">
                            <span className="truncate font-semibold text-[var(--text-primary)]">
                              {w.name}
                            </span>
                            <span className="tabular-nums shrink-0 text-[11px] font-medium text-[var(--text-secondary)]">
                              {formatBytes(w.bytesDone)} / {formatBytes(w.bytesTotal)}
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--pill-hover)]">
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

      {/* Persistent Action-Proximate Error Sheet anchored above LaunchDock */}
      <AnimatePresence>
        {!busy && error && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-[calc(100%+10px)] inset-x-6 z-40 flex flex-col gap-2 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-2xl"
            style={{
              background: "var(--win-popover)",
              borderColor: "var(--status-danger-border)",
            }}
          >
            {(() => {
              const diagTitle = crashDiagnosis
                ? crashDiagnosis.code === "out_of_memory"
                  ? labels.crashOutOfMemoryTitle
                  : crashDiagnosis.code === "mod_conflict"
                    ? labels.crashModConflictTitle
                    : crashDiagnosis.code === "graphics_driver"
                      ? labels.crashGraphicsTitle
                      : crashDiagnosis.code === "java_or_launch"
                        ? labels.crashJavaTitle
                        : labels.crashUnknownTitle(crashDiagnosis.exitCode)
                : isIntegrityError
                  ? labels.errTitleIntegrity
                  : labels.errTitleGeneric;

              const diagBody = crashDiagnosis
                ? crashDiagnosis.code === "out_of_memory"
                  ? labels.crashOutOfMemoryBody
                  : crashDiagnosis.code === "mod_conflict"
                    ? labels.crashModConflictBody
                    : crashDiagnosis.code === "graphics_driver"
                      ? labels.crashGraphicsBody
                      : crashDiagnosis.code === "java_or_launch"
                        ? labels.crashJavaBody
                        : labels.crashUnknownBody
                : isIntegrityError
                  ? labels.errBodyIntegrity
                  : error;

              const nextRamMb = Math.min(16384, Math.max(6144, currentRamMb + 2048));
              const canBoostRam =
                crashDiagnosis?.actionKind === "increase_ram" &&
                Boolean(onIncreaseRamAndLaunch) &&
                currentRamMb < 16384;

              return (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div
                        className="flex items-center gap-2 text-[13px] font-bold"
                        style={{ color: "var(--status-danger-text)" }}
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{diagTitle}</span>
                      </div>
                      <p className="select-text text-[12.5px] leading-snug text-[var(--text-secondary)]">
                        {diagBody}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={onDismissError}
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
                      aria-label="Close"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (canBoostRam && onIncreaseRamAndLaunch) {
                          onIncreaseRamAndLaunch(nextRamMb);
                        } else {
                          onRepairRetry();
                        }
                      }}
                      className="cta-sheen rounded-lg px-3 py-1 text-[12px] font-bold transition-transform active:scale-[0.98]"
                      style={{
                        background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
                        color: "var(--accent-ink)",
                      }}
                    >
                      {canBoostRam
                        ? labels.crashIncreaseRamBtn(Math.round(nextRamMb / 1024))
                        : labels.errRepairRetry}
                    </button>
                    {crashDiagnosis?.snippet && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(
                            `KenukiMC Crash Report (code=${crashDiagnosis.code}, exit=${crashDiagnosis.exitCode})\n\n${crashDiagnosis.snippet}`
                          );
                          setReportCopied(true);
                          setTimeout(() => setReportCopied(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)] active:scale-[0.97]"
                      >
                        {reportCopied ? (
                          <Check className="h-3 w-3 text-[var(--status-ok-text)]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{reportCopied ? labels.reportCopied : labels.copyReport}</span>
                      </button>
                    )}
                    {lastGameCrashed && (
                      <button
                        type="button"
                        onClick={onOpenLogsDir}
                        className="rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)] active:scale-[0.97]"
                      >
                        {labels.openLogsFolder}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setErrorDetailsOpen((p) => !p)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-text)]"
                    >
                      <span>{labels.errTechDetails}</span>
                      <span
                        className={`inline-block transition-transform duration-200 ease-[var(--ease-out)] ${
                          errorDetailsOpen ? "rotate-180" : ""
                        }`}
                      >
                        ▾
                      </span>
                    </button>
                  </div>
                </>
              );
            })()}

            {errorDetailsOpen && (
              <div className="select-text max-h-[110px] overflow-y-auto whitespace-pre-wrap break-all rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-2 font-mono text-[11px] text-[var(--text-secondary)]">
                {crashDiagnosis?.snippet || error}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </footer>
  );
}
