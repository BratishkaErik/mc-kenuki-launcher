import { openUrl } from "@tauri-apps/plugin-opener";
import { Pin, Play, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { Badge, Button, Surface } from "../../components/ui";
import { BLUEMAP_URL, SITE_HOST, SITE_URL, skinUrlForUuid } from "../../config";
import { LangCode } from "../../i18n";
import { NewsItem, ServerStatus } from "../../types";
import { formatNewsDate } from "../../utils/dateFormat";
import { SkinHead } from "../auth/SkinHead";
import { ServerSelector } from "./ServerSelector";

interface ServerDashboardProps {
  status: ServerStatus | null;
  statusChecking: boolean;
  apiReachable?: boolean;
  news: NewsItem[];
  lang: LangCode;
  skipEnterAnim?: boolean;
  labels: {
    serverOfflineSub: string;
    serverOnlineStatus: string;
    onlineFraction: (online: number, max: number) => string;
    worldMap: string;
    portal: string;
    serverOffline: string;
    serverStatusOffline: string;
    retry: string;
    nowPlaying: string;
    playersCount: (n: number) => string;
    emptyServer: string;
    newsHeading: string;
    newsEmpty: string;
  };
  onRetryStatus: () => void;
  onSelectNews?: (item: NewsItem) => void;
}

export function ServerDashboard({
  status,
  statusChecking,
  apiReachable = true,
  news,
  lang,
  skipEnterAnim = false,
  labels,
  onRetryStatus,
  onSelectNews,
}: ServerDashboardProps) {
  const players = status?.players ?? [];
  const totalOnline = status?.playersOnline ?? 0;
  // API answered with online=false -> server is intentionally stopped/restarting (calm offline).
  // Otherwise (!apiReachable or status===null) -> network/backend unreachable.
  const isServerStopped = apiReachable && status !== null && !status.online;

  return (
    <motion.section
      key="main"
      initial={skipEnterAnim ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <ServerSelector />

      {/* Bento Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-[1.06fr_1fr] gap-4">
        {/* Left Column */}
        <div className="flex min-h-0 flex-col gap-4">
          {/* Server Card (Liquid Glass outer frame + crisp elevated hero tile) */}
          <div
            className={`relative overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] p-3 backdrop-blur-md saturate-150 transition-opacity duration-200 ${
              status && !status.online ? "opacity-85" : ""
            }`}
            style={{
              background: "rgba(255, 255, 255, 0.14)",
              boxShadow: "inset 0 1px 0 var(--rim-specular), 0 12px 30px -14px rgba(0, 0, 0, 0.28)",
            }}
          >
            <div className="flex flex-col gap-2.5">
            {/* Top Status Row */}
            <div className="flex items-center justify-between gap-2 px-0.5">
              {status?.online ? (
                <div
                  className="flex items-center gap-2 text-[12px] font-semibold"
                  style={{ color: "var(--status-ok-text)" }}
                >
                  <span
                    className="relative flex h-2 w-2 items-center justify-center"
                    aria-hidden="true"
                  >
                    <span
                      className="status-halo-pulse absolute inset-[-3px] rounded-full"
                      style={{ backgroundColor: "var(--status-ok-text)" }}
                    />
                    <span
                      className="relative h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: "var(--status-ok-text)" }}
                    />
                  </span>
                  <span>{labels.serverOnlineStatus}</span>
                </div>
              ) : (
                <div
                  className={`flex items-center gap-2 text-[12px] font-semibold ${
                    isServerStopped ? "text-[var(--text-muted)]" : ""
                  }`}
                  style={
                    isServerStopped
                      ? undefined
                      : { color: "var(--status-warn-text)" }
                  }
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isServerStopped ? "bg-[var(--text-muted)]" : ""
                    }`}
                    style={
                      isServerStopped
                        ? undefined
                        : { backgroundColor: "var(--status-warn-text)" }
                    }
                    aria-hidden="true"
                  />
                  <span>
                    {isServerStopped
                      ? labels.serverStatusOffline
                      : labels.serverOffline}
                  </span>
                </div>
              )}

              <Badge tone="neutral">
                {status?.online ? `NEOFORGE ${status.minecraftVersion}` : "OFFLINE"}
              </Badge>
            </div>

            {/* Elevated Inner Server Hero Tile with CTA */}
            <Surface
              elevation={2}
              radius="track"
              glow
              contentClassName="flex items-center justify-between gap-3 p-3"
            >
              <div className="min-w-0">
                <div className="truncate text-[18px] font-bold leading-6 tracking-tight text-[var(--text-primary)]">
                  {SITE_HOST}
                </div>
                <div className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
                  {status?.online ? (
                    <span className="ot-id">
                      Minecraft {status.minecraftVersion}
                    </span>
                  ) : (
                    labels.serverOfflineSub
                  )}
                </div>
              </div>

              {status?.online ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void openUrl(SITE_URL)}
                    className="group px-2.5"
                  >
                    <span>{labels.portal}</span>
                    <span className="inline-block transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      ↗
                    </span>
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    sheen
                    onClick={() => void openUrl(BLUEMAP_URL)}
                    className="group"
                  >
                    <span>{labels.worldMap}</span>
                    <span className="inline-block transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      ↗
                    </span>
                  </Button>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onRetryStatus}
                  className="group shrink-0"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 transition-transform duration-300 ease-out ${
                      statusChecking ? "animate-spin" : "group-hover:rotate-90"
                    }`}
                  />
                  <span>{labels.retry}</span>
                </Button>
              )}
            </Surface>
            </div>
          </div>

          {/* Adaptive Players Card */}
          <Surface
            elevation={2}
            radius="card"
            glow
            className="flex min-h-0 flex-1 flex-col"
            contentClassName="flex min-h-0 flex-1 flex-col gap-3 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                {labels.nowPlaying}
              </span>
              <span className="tabular-nums text-[12px] text-[var(--text-muted)]">
                {status?.online
                  ? labels.onlineFraction(totalOnline, status.maxPlayers)
                  : labels.playersCount(totalOnline)}
              </span>
            </div>

            {totalOnline === 0 || players.length === 0 ? (
              <div className="py-1 text-[13px] text-[var(--text-secondary)]">
                {totalOnline === 0 ? labels.emptyServer : `${labels.playersCount(totalOnline)}`}
              </div>
            ) : players.length <= 6 ? (
              <div className="flex flex-wrap gap-2">
                {players.map((p) => (
                  <div
                    key={p.uuid}
                    className="group inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-2.5 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <span className="inline-flex shrink-0 overflow-hidden rounded-[4px] shadow-[0_2px_6px_rgba(0,0,0,0.32)] ring-1 ring-white/15 transition-transform duration-150 group-hover:rotate-[-4deg] group-hover:scale-105">
                      <SkinHead
                        username={p.username}
                        skinUrl={p.skinUrl ?? skinUrlForUuid(p.uuid)}
                        size={20}
                      />
                    </span>
                    <span className="truncate">{p.username}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {players.slice(0, 15).map((p) => (
                  <div
                    key={p.uuid}
                    className="grid h-[34px] w-[34px] place-items-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--control-bg)] transition-transform duration-150 hover:-translate-y-0.5 hover:scale-105"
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
                  <div className="grid h-[34px] w-[34px] place-items-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--control-bg)] text-[11px] font-bold text-[var(--text-secondary)]">
                    +{totalOnline - 15}
                  </div>
                )}
              </div>
            )}
          </Surface>
        </div>

        {/* Right Column: News & Updates */}
        <Surface
          elevation={2}
          radius="card"
          glow
          className="flex min-h-0 flex-col"
          contentClassName="flex min-h-0 flex-1 flex-col p-4"
        >
          <h2 className="mb-2 text-[14px] font-semibold text-[var(--text-primary)]">
            {labels.newsHeading}
          </h2>
          <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden pr-1">
            {news.length === 0 ? (
              <div className="py-4 text-[13px] text-[var(--text-muted)]">
                {labels.newsEmpty}
              </div>
            ) : (
              news.map((item, idx) => {
                const primary =
                  item.primaryAttachment ?? item.attachments?.[0] ?? null;
                return (
                  <article
                    key={item.id}
                    onClick={() => {
                      if (onSelectNews) onSelectNews(item);
                      else if (item.url) void openUrl(item.url);
                    }}
                    className={`py-2.5 transition-[background-color,transform] duration-150 ${
                      idx !== 0 ? "border-t border-[var(--border-subtle)]" : ""
                    } ${
                      onSelectNews || item.url
                        ? "cursor-pointer rounded-[var(--radius-control)] px-2 hover:bg-[var(--control-bg)] active:scale-[0.99]"
                        : ""
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {primary && (
                        <div className="relative mt-0.5 h-12 w-[72px] shrink-0 overflow-hidden rounded-[6px] border border-[var(--border-subtle)] bg-[var(--control-bg)]">
                          {primary.mediaType === "VIDEO" ? (
                            <>
                              {primary.thumbnailUrl ? (
                                <img
                                  src={primary.thumbnailUrl}
                                  alt={item.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="h-full w-full bg-[var(--control-bg)]" />
                              )}
                              <span
                                className="absolute inset-0 flex items-center justify-center bg-black/25"
                                aria-hidden="true"
                              >
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                                  <Play className="ml-0.5 h-3 w-3 fill-current" />
                                </span>
                              </span>
                            </>
                          ) : (
                            <img
                              src={primary.url}
                              alt={item.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {item.isPinned && (
                            <Pin
                              className="h-3 w-3 shrink-0 text-[var(--accent-text)]"
                              aria-label={lang === "en" ? "Pinned" : "Закреплено"}
                            />
                          )}
                          <h3 className="truncate text-[13px] font-semibold leading-snug text-[var(--text-primary)]">
                            {item.title}
                          </h3>
                        </div>
                        <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                          {formatNewsDate(item.publishedAt, lang)}
                        </div>
                        <p className="select-text mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                          {item.summary}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </Surface>
      </div>
    </motion.section>
  );
}
