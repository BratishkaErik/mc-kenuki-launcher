import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Pin,
  Play,
  RefreshCw,
  Send,
  Server,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Badge, Button, Surface } from "../../components/ui";
import { BLUEMAP_URL, SITE_HOST, SITE_URL, skinUrlForUuid } from "../../config";
import { LangCode } from "../../i18n";
import { NewsItem, ServerStatus } from "../../types";
import { formatNewsDate } from "../../utils/dateFormat";
import { SkinHead } from "../auth/SkinHead";
import {
  formatLaunchBadge,
  isUpcomingServer,
  sortServersLiveFirst,
  type LauncherServerSummary,
} from "./ServerSelector";

const LOADER_LABELS: Record<string, string> = {
  NEOFORGE: "NeoForge",
  FORGE: "Forge",
  FABRIC: "Fabric",
  VANILLA: "Vanilla",
};

interface ServerDashboardProps {
  servers?: LauncherServerSummary[];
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
  onRefreshServers?: () => Promise<void> | void;
  onSelectNews?: (item: NewsItem) => void;
}

function StatusDot({ online }: { online: boolean }) {
  return (
    <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
      {online && (
        <span
          className="status-halo-pulse absolute inset-[-3px] rounded-full"
          style={{ backgroundColor: "var(--status-ok-text)" }}
        />
      )}
      <span
        className="relative h-1.5 w-1.5 rounded-full"
        style={{
          backgroundColor: online ? "var(--status-ok-text)" : "var(--text-muted)",
        }}
      />
    </span>
  );
}

export function ServerDashboard({
  servers: liveServers,
  status,
  statusChecking,
  apiReachable = true,
  news,
  lang,
  skipEnterAnim = false,
  labels,
  onRetryStatus,
  onRefreshServers,
  onSelectNews,
}: ServerDashboardProps) {
  const [localServers, setLocalServers] = useState<LauncherServerSummary[]>([]);
  const servers = sortServersLiveFirst(
    liveServers && liveServers.length > 0 ? liveServers : localServers,
  );
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const loadServers = useCallback(async () => {
    try {
      if (onRefreshServers) {
        await onRefreshServers();
      } else {
        const list = await invoke<LauncherServerSummary[]>("fetch_servers");
        setLocalServers(list);
      }
    } catch {
      // Keep graceful offline fallback
    }
  }, [onRefreshServers]);

  useEffect(() => {
    let active = true;
    invoke<string>("get_selected_server")
      .then((saved) => {
        if (!active || servers.length === 0) return;
        const savedIsSelectable =
          saved && servers.some((s) => s.slug === saved && !isUpcomingServer(s));
        const firstSelectable = servers.find((s) => !isUpcomingServer(s));
        const activeSlug = savedIsSelectable ? saved : firstSelectable?.slug ?? "";
        setSelectedSlug(activeSlug);
        if (activeSlug && activeSlug !== saved) {
          void invoke("select_server", { serverSlug: activeSlug }).catch(() => {});
        }
      })
      .catch(() => {
        const firstSelectable = servers.find((s) => !isUpcomingServer(s));
        if (active && firstSelectable) {
          setSelectedSlug(firstSelectable.slug);
        }
      });
    return () => {
      active = false;
    };
  }, [servers]);

  useEffect(() => {
    if (!selectorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectorOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectorOpen]);

  const handleSelectServer = async (srv: LauncherServerSummary) => {
    if (isUpcomingServer(srv)) return;
    setSelectedSlug(srv.slug);
    setSelectorOpen(false);
    setFeedback(null);
    setRequestError(null);
    try {
      await invoke("select_server", { serverSlug: srv.slug });
    } catch {
      // ignore persistence error
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const active = servers.find((s) => s.slug === selectedSlug);
    if (!active) return;
    setSubmitting(true);
    setRequestError(null);
    try {
      await invoke("submit_access_request", {
        serverSlug: active.slug,
        message: requestMessage.trim() || null,
      });
      setRequestMessage("");
      setRequestModalOpen(false);
      setFeedback(`Заявка на «${active.name}» отправлена!`);
      await loadServers();
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const hasPendingAccessRequest = servers.some(
    (s) => !s.isPublic && !s.hasAccess && s.myRequestStatus === "PENDING",
  );

  // Poll every 10 seconds while any private server access request is pending approval
  useEffect(() => {
    if (!hasPendingAccessRequest) return;
    const id = window.setInterval(() => {
      void loadServers();
    }, 10_000);
    return () => window.clearInterval(id);
  }, [hasPendingAccessRequest, loadServers]);

  const activeServer =
    servers.find((s) => s.slug === selectedSlug && !isUpcomingServer(s)) ??
    servers.find((s) => !isUpcomingServer(s)) ??
    null;
  const isLocked = Boolean(activeServer && !activeServer.isPublic && !activeServer.hasAccess);

  const displayOnline = activeServer ? activeServer.online : Boolean(status?.online);
  const players = activeServer ? activeServer.players ?? [] : status?.players ?? [];
  const totalOnline = activeServer ? activeServer.playersOnline : status?.playersOnline ?? 0;

  const isServerStopped = apiReachable && (activeServer ? !displayOnline : status !== null && !status.online);
  const loaderLabel = activeServer
    ? `${(LOADER_LABELS[activeServer.loaderType] || activeServer.loaderType).toUpperCase()} ${activeServer.gameVersion}`
    : status?.online
      ? status.minecraftVersion
      : "OFFLINE";

  return (
    <motion.section
      key="main"
      initial={skipEnterAnim ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="relative flex min-h-0 flex-1 flex-col"
    >
      {/* Bento Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-[1.06fr_1fr] gap-4">
        {/* Left Column */}
        <div className="flex min-h-0 flex-col gap-4">
          {/* Server Card (Liquid Glass outer frame + crisp elevated hero tile) */}
          <div
            className={`relative overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] p-3 backdrop-blur-md saturate-150 transition-opacity duration-200 ${
              !displayOnline ? "opacity-85" : ""
            }`}
            style={{
              background: "rgba(255, 255, 255, 0.14)",
              boxShadow: "inset 0 1px 0 var(--rim-specular), 0 12px 30px -14px rgba(0, 0, 0, 0.28)",
            }}
          >
            <div className="flex flex-col gap-2.5">
              {/* Top Status Row */}
              <div className="flex items-center justify-between gap-2 px-0.5">
                {displayOnline ? (
                  <div
                    className="flex items-center gap-2 text-[12px] font-semibold"
                    style={{ color: "var(--status-ok-text)" }}
                  >
                    <StatusDot online />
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
                    <StatusDot online={false} />
                    <span>
                      {isServerStopped
                        ? labels.serverStatusOffline
                        : labels.serverOffline}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  {servers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectorOpen(true)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[rgba(var(--accent-rgb),0.45)] bg-[rgba(var(--accent-rgb),0.14)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)] transition hover:bg-[rgba(var(--accent-rgb),0.24)]"
                    >
                      <Server className="h-3 w-3" />
                      <span>Выбрать другой сервер</span>
                    </button>
                  )}
                  <Badge tone="neutral">{displayOnline ? loaderLabel : "OFFLINE"}</Badge>
                </div>
              </div>

              {/* Elevated Inner Server Hero Tile with CTA */}
              <Surface
                elevation={2}
                radius="track"
                glow
                contentClassName="flex items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 truncate text-[18px] font-bold leading-6 tracking-tight text-[var(--text-primary)]">
                    <span className="truncate">{activeServer?.name ?? SITE_HOST}</span>
                    {activeServer && !activeServer.isPublic && (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--status-warn-text)]" />
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
                    {isLocked ? (
                      activeServer?.myRequestStatus === "PENDING" ? (
                        <span className="inline-flex items-center gap-1 text-[var(--status-warn-text)]">
                          <Clock className="h-3 w-3" /> Заявка на рассмотрении
                        </span>
                      ) : (
                        "Приватный сервер — нужен доступ"
                      )
                    ) : displayOnline ? (
                      <span className="ot-id">
                        Minecraft {activeServer?.gameVersion ?? status?.minecraftVersion}
                      </span>
                    ) : (
                      labels.serverOfflineSub
                    )}
                  </div>
                </div>

                {isLocked && activeServer?.myRequestStatus !== "PENDING" ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setRequestError(null);
                      setRequestModalOpen(true);
                    }}
                    className="shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Подать заявку</span>
                  </Button>
                ) : displayOnline ? (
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
                    {(!activeServer || activeServer.mapUrl) && (
                      <Button
                        variant="primary"
                        size="sm"
                        sheen
                        onClick={() => void openUrl(activeServer?.mapUrl || BLUEMAP_URL)}
                        className="group"
                      >
                        <span>{labels.worldMap}</span>
                        <span className="inline-block transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                          ↗
                        </span>
                      </Button>
                    )}
                  </div>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onRetryStatus();
                      void loadServers();
                    }}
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

              {feedback && (
                <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[rgba(16,185,129,0.35)] bg-[rgba(16,185,129,0.12)] px-3 py-1.5 text-[12px] text-[var(--status-ok-text)]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}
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
                {labels.playersCount(totalOnline)}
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

      {/* Spotlight Stack Full-Edge Glass Overlay */}
      <AnimatePresence>
        {selectorOpen && (
          <motion.div
            key="spotlight-selector"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 z-30 flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border-default)] p-5 backdrop-blur-xl saturate-150"
            style={{
              background: "rgba(12, 16, 26, 0.72)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-[var(--accent-text)]" />
                <span className="text-[14px] font-bold text-white">Выбор сервера</span>
                <Badge tone="neutral">
                  {servers.reduce((acc, s) => acc + (s.online ? s.playersOnline : 0), 0)} онлайн
                </Badge>
              </div>
              <button
                type="button"
                onClick={() => setSelectorOpen(false)}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
                aria-label="Закрыть"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-2.5 overflow-y-auto py-1">
              {servers.map((srv) => {
                if (isUpcomingServer(srv)) {
                  return (
                    <div
                      key={srv.id}
                      aria-disabled="true"
                      className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-white/20 bg-white/[0.04] px-4 py-3 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-2.5 opacity-80">
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-amber-300"
                          title="Скоро запуск"
                        >
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[13px] font-bold text-white/90">
                              {srv.name}
                            </span>
                            <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                              {formatLaunchBadge(srv)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-white/55">
                            {LOADER_LABELS[srv.loaderType] || srv.loaderType} {srv.gameVersion} · Java{" "}
                            {srv.javaVersion}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void openUrl(`${SITE_URL}/servers/${encodeURIComponent(srv.slug)}`)
                        }
                        className="group inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:border-white/35 hover:bg-white/20 active:scale-[0.98]"
                      >
                        <span>Подробнее</span>
                        <span
                          aria-hidden="true"
                          className="inline-block transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        >
                          ↗
                        </span>
                      </button>
                    </div>
                  );
                }

                const isSelected = srv.slug === selectedSlug;
                const srvLocked = !srv.isPublic && !srv.hasAccess;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => void handleSelectServer(srv)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                      isSelected
                        ? "border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.18)]"
                        : "border-white/12 bg-white/7 hover:border-white/25 hover:bg-white/12"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <StatusDot online={srv.online} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[13px] font-bold text-white">
                          <span className="truncate">{srv.name}</span>
                          {!srv.isPublic && (
                            <Lock className="h-3 w-3 shrink-0 text-amber-300" />
                          )}
                        </div>
                        <div className="text-[11px] text-white/60">
                          {LOADER_LABELS[srv.loaderType] || srv.loaderType} {srv.gameVersion} · Java{" "}
                          {srv.javaVersion}
                          {srvLocked
                            ? srv.myRequestStatus === "PENDING"
                              ? " · Заявка отправлена"
                              : " · Нужен доступ"
                            : ""}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[12px] text-white/80">
                      <span className="tabular-nums">{srv.online ? srv.playersOnline : 0}</span>
                      {isSelected && <Check className="h-4 w-4 text-[var(--accent-text)]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Access Request Modal */}
      {requestModalOpen && activeServer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div
            className="w-full max-w-md rounded-[var(--radius-card)] border border-[var(--border-subtle)] p-5 shadow-2xl"
            style={{ background: "var(--elev-3-bg)" }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Заявка на {activeServer.name}
                </h3>
                <Badge tone="warn">Приватный</Badge>
              </div>
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="mt-4 space-y-3">
              <textarea
                rows={3}
                maxLength={1000}
                value={requestMessage}
                onChange={(e) => setRequestMessage(e.target.value)}
                placeholder="Почему хотите присоединиться к серверу? (необязательно)"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              {requestError && (
                <p className="text-xs text-[var(--status-danger-text)]">{requestError}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setRequestModalOpen(false)}>
                  Отмена
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Отправить</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.section>
  );
}
