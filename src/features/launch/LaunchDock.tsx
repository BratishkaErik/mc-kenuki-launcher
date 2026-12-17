import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowDown, Check, ChevronDown, Clock, Copy, Play, Square, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "../../components/ui/Button";
import { Surface } from "../../components/ui/Surface";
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
  const [telemetryHistory, setTelemetryHistory] = useState<{ net: number[]; disk: number[] }>({
    net: [],
    disk: [],
  });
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
      setTelemetryHistory({ net: [], disk: [] });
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
    const mbps = Number((rawSpeed / (1024 * 1024)).toFixed(1));
    const isVerify = progress?.stage === "verify";
    setTelemetryHistory((prev) => ({
      net: [...prev.net.slice(-17), isVerify ? 0 : mbps],
      disk: [...prev.disk.slice(-17), isVerify ? mbps : 0],
    }));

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
  }, [busy, progress?.stage, progress?.speedBps, progress?.bytesDone, progress?.bytesTotal, labels]);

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

  const isVerifyStage = progress?.stage === "verify";
  const netSpeedBps = isVerifyStage ? 0 : (progress?.speedBps ?? 0);
  const diskSpeedBps = isVerifyStage ? (progress?.speedBps ?? 0) : 0;

  const spark = useMemo(() => {
    const netSamples =
      telemetryHistory.net.length >= 2
        ? telemetryHistory.net
        : [0, netSpeedBps / (1024 * 1024)];
    const diskSamples =
      telemetryHistory.disk.length >= 2
        ? telemetryHistory.disk
        : [0, diskSpeedBps / (1024 * 1024)];
    const w = 320;
    const h = 36;
    const maxVal = Math.max(...netSamples, ...diskSamples, 5);
    const toPoints = (samples: number[]) => {
      const pts = samples.map((v, i) => {
        const x = (i / Math.max(1, samples.length - 1)) * w;
        const y = h - (v / maxVal) * (h - 6) - 3;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      const linePts = pts.join(" ");
      const areaPts = `0,${h} ${linePts} ${w},${h}`;
      return { linePts, areaPts };
    };
    return {
      w,
      h,
      net: toPoints(netSamples),
      disk: toPoints(diskSamples),
    };
  }, [telemetryHistory, netSpeedBps, diskSpeedBps]);

  return (
    <div ref={dockRef} className="relative z-20 shrink-0">
      <footer
        className="border-t border-[var(--border-subtle)] px-6 py-3.5 backdrop-blur-xl saturate-150"
        style={{ background: "var(--elev-2-bg)" }}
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
              onStopGame && (
                <button
                  type="button"
                  disabled={stoppingGame}
                  onClick={onStopGame}
                  className="cta-sheen inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-[14px] font-bold leading-5 transition-all duration-150 hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                  style={{
                    background: "var(--status-danger-bg)",
                    borderColor: "var(--status-danger-border)",
                    color: "var(--status-danger-text)",
                  }}
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{stoppingGame ? labels.stoppingGame : labels.stopGame}</span>
                </button>
              )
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
                    className={`cta-sheen group inline-flex items-center gap-2 px-5 py-2.5 text-[14px] leading-5 font-bold transition-all duration-150 hover:bg-white/12 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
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
                      exit={{ opacity: 0, y: 4, scale: 0.97 }}
                      transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute bottom-[calc(100%+10px)] right-0 z-50 w-[268px]"
                    >
                      <Surface elevation={3} radius="card" glow contentClassName="p-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSplitOpen(false);
                            onPlay(false);
                          }}
                          className="w-full rounded-[var(--radius-control)] px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--control-hover)]"
                        >
                          <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                            {labels.playNoServer}
                          </div>
                          <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                            {labels.playNoServerHint}
                          </div>
                        </button>
                      </Surface>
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
                  <div className="flex shrink-0 items-center gap-3 tabular-nums text-[12px] leading-4 font-medium text-[var(--text-secondary)]">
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
                    <span className="h-3.5 w-px bg-[var(--border-subtle)]" />
                  </div>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="tabular-nums text-[14px] font-bold text-[var(--accent-text)]">
                  {progress?.percent ?? 0}%
                </span>
                <Button
                  variant={detailsOpen ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setDetailsOpen((prev) => !prev)}
                  className={detailsOpen ? "text-[var(--accent-text)]" : ""}
                >
                  <span>{labels.details}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ease-[var(--ease-out)] ${
                      detailsOpen ? "rotate-180" : ""
                    }`}
                  />
                </Button>
              </div>
            </div>

            <div className="h-[7px] w-full overflow-hidden rounded-full bg-[var(--control-bg)]">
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
      </footer>

      {/* Hybrid A Popover: 366px right-column aligned, anchored over Подробнее */}
      <AnimatePresence>
        {busy && detailsOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-[calc(100%+10px)] right-5 z-50 w-[366px]"
          >
            <Surface
              elevation={4}
              radius="card"
              glow
              contentClassName="max-h-[calc(100vh-124px)] overflow-y-auto p-3"
            >

            <div className="flex flex-col gap-2">
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-[var(--text-primary)]">
                  {labels.downloadDetailsTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setDetailsOpen(false)}
                  className="grid h-6 w-6 place-items-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--control-hover)] hover:text-[var(--text-primary)]"
                  aria-label="Close"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Steam-style Dual Telemetry Chart (Network vs Disk/Verify) */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--control-bg)] px-2.5 py-2">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className={`flex items-center gap-1.5 transition-opacity ${isVerifyStage ? "opacity-50" : "opacity-100"}`}>
                    <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                    <span className="font-medium text-[var(--text-muted)]">{labels.networkSpeedLabel}:</span>
                    <span className="tabular-nums font-bold text-[var(--accent-text)]">
                      {formatSpeed(netSpeedBps)}
                    </span>
                  </div>
                  <div className={`flex items-center gap-1.5 transition-opacity ${isVerifyStage ? "opacity-100" : "opacity-50"}`}>
                    <span className="h-2 w-2 rounded-full bg-[#3b82f6]" aria-hidden="true" />
                    <span className="font-medium text-[var(--text-muted)]">{labels.diskVerifyLabel}:</span>
                    <span className="tabular-nums font-bold text-[#3b82f6]">
                      {formatSpeed(diskSpeedBps)}
                    </span>
                  </div>
                </div>
                <svg
                  viewBox={`0 0 ${spark.w} ${spark.h}`}
                  className="h-[32px] w-full"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="kenukiNetFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="kenukiDiskFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <polygon points={spark.net.areaPts} fill="url(#kenukiNetFill)" />
                  <polyline
                    points={spark.net.linePts}
                    fill="none"
                    stroke="var(--accent)"
                    strokeOpacity={isVerifyStage ? 0.35 : 1}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polygon points={spark.disk.areaPts} fill="url(#kenukiDiskFill)" />
                  <polyline
                    points={spark.disk.linePts}
                    fill="none"
                    stroke="#3b82f6"
                    strokeOpacity={isVerifyStage ? 1 : 0.45}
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
                      className="rounded-lg bg-[var(--control-bg)] px-2.5 py-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px] font-semibold">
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
                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--control-hover)]">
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
                <div className="flex flex-col gap-1.5">
                  <div className="text-[12px] font-semibold text-[var(--text-muted)]">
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
                          className="flex flex-col gap-1 rounded-lg bg-[var(--control-bg)] px-2.5 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="truncate font-semibold text-[var(--text-primary)]">
                              {w.name}
                            </span>
                            <span className="tabular-nums shrink-0 text-[12px] font-medium text-[var(--text-secondary)]">
                              {formatBytes(w.bytesDone)} / {formatBytes(w.bytesTotal)}
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--control-hover)]">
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
            </Surface>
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
            className="absolute bottom-[calc(100%+10px)] inset-x-6 z-40"
          >
            <Surface
              elevation={4}
              radius="card"
              glow
              className="ring-1 ring-[var(--status-danger-border)]"
              contentClassName="flex flex-col gap-2 px-4 py-3"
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
                      <p className="select-text text-[13px] leading-5 text-[var(--text-secondary)]">
                        {diagBody}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={onDismissError}
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--control-hover)] hover:text-[var(--text-primary)]"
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
                        className="inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--control-hover)] active:scale-[0.97]"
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
                        className="rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--control-hover)] active:scale-[0.97]"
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
              <div className="select-text max-h-[110px] overflow-y-auto whitespace-pre-wrap break-all rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-2.5 py-2 font-mono text-[12px] text-[var(--text-secondary)]">
                {crashDiagnosis?.snippet || error}
              </div>
            )}
            </Surface>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
