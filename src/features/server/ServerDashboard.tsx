import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { AlertCircle, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BLUEMAP_URL, SITE_HOST, SITE_URL, skinUrlForUuid } from "../../config";
import { LangCode } from "../../i18n";
import { NewsItem, ServerStatus } from "../../types";
import { SkinHead } from "../auth/SkinHead";

interface ServerDashboardProps {
  status: ServerStatus | null;
  statusChecking: boolean;
  news: NewsItem[];
  lastLaunchedAt: string | null;
  lang: LangCode;
  error: string | null;
  lastGameCrashed: boolean;
  labels: {
    errTitleIntegrity: string;
    errTitleGeneric: string;
    errBodyIntegrity: string;
    errRepairRetry: string;
    errTechDetails: string;
    openLogsFolder: string;
    serverOfflineSub: string;
    onlineBadge: (online: number, max: number) => string;
    worldMap: string;
    portal: string;
    serverOffline: string;
    retry: string;
    nowPlaying: string;
    playersCount: (n: number) => string;
    emptyServer: string;
    lastLaunch: string;
    neverLaunched: string;
    newsHeading: string;
    newsEmpty: string;
  };
  onRetryStatus: () => void;
  onRepairRetry: () => void;
  onOpenLogsDir: () => void;
}

function formatNewsDate(iso: string, lang: LangCode): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-US", {
    day: "numeric",
    month: "short",
  });
}

function formatLastLaunch(iso: string | null, lang: LangCode, fallback: string): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleString(lang === "ru" ? "ru-RU" : "en-US", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ServerDashboard({
  status,
  statusChecking,
  news,
  lastLaunchedAt,
  lang,
  error,
  lastGameCrashed,
  labels,
  onRetryStatus,
  onRepairRetry,
  onOpenLogsDir,
}: ServerDashboardProps) {
  const [errorDetailsOpen, setErrorDetailsOpen] = useState(false);

  const players = status?.players ?? [];
  const totalOnline = status?.playersOnline ?? 0;

  const isIntegrityError = Boolean(
    error &&
      (error.toLowerCase().includes("sha") ||
        error.toLowerCase().includes("mismatch") ||
        error.toLowerCase().includes("checksum") ||
        error.toLowerCase().includes("поврежд"))
  );

  return (
    <motion.section
      key="main"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto"
    >
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="mb-3 flex shrink-0 flex-col gap-1.5 rounded-xl border px-3.5 py-2.5 backdrop-blur-md"
            style={{
              background: "var(--status-danger-bg)",
              borderColor: "var(--status-danger-border)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex items-center gap-2 text-[13px] font-bold"
                style={{ color: "var(--status-danger-text)" }}
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{isIntegrityError ? labels.errTitleIntegrity : labels.errTitleGeneric}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRepairRetry}
                  className="rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)]"
                >
                  {labels.errRepairRetry}
                </button>
                {lastGameCrashed && (
                  <button
                    type="button"
                    onClick={onOpenLogsDir}
                    className="rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)]"
                  >
                    {labels.openLogsFolder}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setErrorDetailsOpen((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-text)]"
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
            </div>
            <p className="select-text text-[12.5px] leading-snug text-[var(--text-secondary)]">
              {isIntegrityError ? labels.errBodyIntegrity : error}
            </p>
            {errorDetailsOpen && (
              <div className="select-text mt-0.5 break-all rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-2 font-mono text-[11px] text-[var(--text-secondary)]">
                {error}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bento Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-[1.06fr_1fr] gap-3.5">
        {/* Left Column */}
        <div className="flex min-h-0 flex-col gap-3">
          {/* Server Card */}
          <div className="glass-card flex flex-col gap-3.5 rounded-2xl p-[18px]">
            <div>
              <div className="text-[21px] font-bold tracking-tight text-[var(--text-primary)]">
                {SITE_HOST}
              </div>
              <div className="mt-1 flex items-center gap-3 text-[13px] text-[var(--text-secondary)]">
                {status?.online ? (
                  <>
                    <span>Minecraft {status.minecraftVersion}</span>
                    <span>NeoForge</span>
                    <span className="tabular-nums">{status.tps.toFixed(1)} TPS</span>
                  </>
                ) : (
                  <span className="font-medium text-[var(--status-warn-text)]">
                    {labels.serverOfflineSub}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--win-border)] pt-3">
              {status?.online ? (
                <>
                  <div className="tabular-nums flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: "var(--accent)",
                        boxShadow: "0 0 10px var(--accent)",
                      }}
                    />
                    <span>{labels.onlineBadge(status.playersOnline, status.maxPlayers)}</span>
                  </div>
                  <div className="flex items-center gap-3.5 text-[13px] font-medium text-[var(--text-secondary)]">
                    <button
                      type="button"
                      onClick={() => void openUrl(BLUEMAP_URL)}
                      className="group inline-flex items-center gap-0.5 transition-colors hover:text-[var(--accent-text)]"
                    >
                      <span>{labels.worldMap}</span>
                      <span className="inline-block transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        ↗
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void openUrl(SITE_URL)}
                      className="group inline-flex items-center gap-0.5 transition-colors hover:text-[var(--accent-text)]"
                    >
                      <span>{labels.portal}</span>
                      <span className="inline-block transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        ↗
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="text-[12.5px] font-semibold text-[var(--status-warn-text)]">
                    {labels.serverOffline}
                  </span>
                  <button
                    type="button"
                    onClick={onRetryStatus}
                    className="group inline-flex items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 transition-transform duration-300 ease-out ${
                        statusChecking ? "animate-spin" : "group-hover:rotate-90"
                      }`}
                    />
                    <span>{labels.retry}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Adaptive Players Card */}
          <div className="glass-card flex min-h-0 flex-1 flex-col gap-2.5 rounded-2xl px-[18px] py-4">
            <div className="flex items-center justify-between">
              <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                {labels.nowPlaying}
              </span>
              <span className="tabular-nums text-[12px] text-[var(--text-muted)]">
                {labels.playersCount(totalOnline)}
              </span>
            </div>

            {totalOnline === 0 || players.length === 0 ? (
              <div className="py-2 text-[13px] text-[var(--text-secondary)]">
                {totalOnline === 0 ? labels.emptyServer : `${labels.playersCount(totalOnline)}`}
              </div>
            ) : players.length <= 6 ? (
              <div className="grid grid-cols-2 gap-2">
                {players.map((p) => (
                  <div
                    key={p.uuid}
                    className="flex items-center gap-2 rounded-[10px] border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1.5 text-[13px] font-medium text-[var(--text-primary)]"
                  >
                    <SkinHead
                      username={p.username}
                      skinUrl={p.skinUrl ?? skinUrlForUuid(p.uuid)}
                      size={20}
                    />
                    <span className="truncate">{p.username}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {players.slice(0, 15).map((p) => (
                  <div
                    key={p.uuid}
                    className="grid h-[34px] w-[34px] place-items-center rounded-[9px] border border-[var(--win-border)] bg-[var(--pill-bg)] transition-transform duration-150 hover:-translate-y-0.5 hover:scale-105"
                    title={p.username}
                  >
                    <SkinHead
                      username={p.username}
                      skinUrl={p.skinUrl ?? skinUrlForUuid(p.uuid)}
                      size={26}
                    />
                  </div>
                ))}
                {totalOnline > 15 && (
                  <div className="grid h-[34px] w-[34px] place-items-center rounded-[9px] border border-[var(--win-border)] bg-[var(--pill-bg)] text-[11px] font-bold text-[var(--text-secondary)]">
                    +{totalOnline - 15}
                  </div>
                )}
              </div>
            )}

            <div className="mt-auto flex justify-between border-t border-[var(--win-border)] pt-2.5 text-[12.5px] text-[var(--text-secondary)]">
              <span>{labels.lastLaunch}</span>
              <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                {formatLastLaunch(lastLaunchedAt, lang, labels.neverLaunched)}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: News & Updates */}
        <div className="glass-card flex min-h-0 flex-col rounded-2xl p-4">
          <h2 className="mb-2 text-[14px] font-semibold text-[var(--text-primary)]">
            {labels.newsHeading}
          </h2>
          <div className="flex flex-1 flex-col overflow-y-auto pr-1">
            {news.length === 0 ? (
              <div className="py-4 text-[13px] text-[var(--text-muted)]">
                {labels.newsEmpty}
              </div>
            ) : (
              news.map((item, idx) => (
                <article
                  key={item.id}
                  onClick={() => {
                    if (item.url) void openUrl(item.url);
                  }}
                  className={`py-2.5 transition-colors duration-150 ${
                    idx !== 0 ? "border-t border-[var(--win-border)]" : ""
                  } ${item.url ? "cursor-pointer hover:opacity-85" : ""}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <span className="tabular-nums shrink-0 text-[11.5px] text-[var(--text-muted)]">
                      {formatNewsDate(item.publishedAt, lang)}
                    </span>
                  </div>
                  <p className="select-text mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                    {item.summary}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
