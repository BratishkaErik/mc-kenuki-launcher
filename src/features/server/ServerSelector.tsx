import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { CheckCircle2, Clock, Loader2, Lock, Send, Server, X } from "lucide-react";
import { Badge, Button } from "../../components/ui";
import { SITE_URL } from "../../config";

export interface LauncherServerSummary {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  gameVersion: string;
  loaderType: string;
  loaderVersion: string;
  javaVersion: number;
  connectAddress: string;
  mapUrl: string | null;
  lifecycleStatus?: "LIVE" | "UPCOMING" | string | null;
  launchLabel?: string | null;
  isPublic: boolean;
  online: boolean;
  playersOnline: number;
  players?: Array<{
    uuid: string;
    username: string;
    skinUrl?: string | null;
  }>;
  hasAccess: boolean;
  myRequestStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
}

export function isUpcomingServer(srv: Pick<LauncherServerSummary, "lifecycleStatus">): boolean {
  return srv.lifecycleStatus?.toUpperCase() === "UPCOMING";
}

export function sortServersLiveFirst(list: LauncherServerSummary[]): LauncherServerSummary[] {
  const live = list.filter((s) => !isUpcomingServer(s));
  const upcoming = list.filter((s) => isUpcomingServer(s));
  return [...live, ...upcoming];
}

export function formatLaunchBadge(srv: Pick<LauncherServerSummary, "launchLabel">): string {
  const label = srv.launchLabel?.trim();
  return label ? `Запуск: ${label}` : "Скоро запуск";
}

interface ServerSelectorProps {
  onServerChange?: (server: LauncherServerSummary | null) => void;
}

const LOADER_LABELS: Record<string, string> = {
  NEOFORGE: "NeoForge",
  FORGE: "Forge",
  FABRIC: "Fabric",
  VANILLA: "Vanilla",
};

export function ServerSelector({ onServerChange }: ServerSelectorProps) {
  const [servers, setServers] = useState<LauncherServerSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, saved] = await Promise.all([
        invoke<LauncherServerSummary[]>("fetch_servers"),
        invoke<string>("get_selected_server"),
      ]);
      const sorted = sortServersLiveFirst(list);
      setServers(sorted);
      const savedIsSelectable =
        saved && sorted.some((s) => s.slug === saved && !isUpcomingServer(s));
      const firstSelectable = sorted.find((s) => !isUpcomingServer(s));
      const activeSlug = savedIsSelectable ? saved : firstSelectable?.slug ?? "";
      setSelectedSlug(activeSlug);
      if (activeSlug && activeSlug !== saved) {
        void invoke("select_server", { serverSlug: activeSlug }).catch(() => {});
      }
      const activeServer = sorted.find((s) => s.slug === activeSlug) ?? null;
      onServerChange?.(activeServer);
    } catch {
      // keep existing UI gracefully when offline
    }
  }, [onServerChange]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSelect = async (srv: LauncherServerSummary) => {
    if (isUpcomingServer(srv)) return;
    setSelectedSlug(srv.slug);
    setFeedback(null);
    setError(null);
    onServerChange?.(srv);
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
    setError(null);
    try {
      await invoke("submit_access_request", {
        serverSlug: active.slug,
        message: message.trim() || null,
      });
      setMessage("");
      setModalOpen(false);
      setFeedback(`Заявка на «${active.name}» отправлена!`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (servers.length === 0) return null;

  const activeServer =
    servers.find((s) => s.slug === selectedSlug && !isUpcomingServer(s)) ??
    servers.find((s) => !isUpcomingServer(s)) ??
    null;
  const isLocked = Boolean(activeServer && !activeServer.isPublic && !activeServer.hasAccess);

  return (
    <div className="mb-3 flex flex-col gap-2">
      {/* Compact Server Switcher Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        {servers.map((srv) => {
          const upcoming = isUpcomingServer(srv);
          if (upcoming) {
            return (
              <div
                key={srv.id}
                aria-disabled="true"
                className="flex items-center gap-2 rounded-[var(--radius-control)] border border-dashed border-[var(--border-subtle)] bg-[var(--control-bg)]/50 px-3 py-1.5 text-[12px] font-semibold text-[var(--text-secondary)]"
              >
                <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--status-warn-text)]" />
                <span>{srv.name}</span>
                <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                  {formatLaunchBadge(srv)}
                </span>
                <span className="text-[11px] font-normal opacity-75">
                  {LOADER_LABELS[srv.loaderType] || srv.loaderType} {srv.gameVersion}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void openUrl(`${SITE_URL}/servers/${encodeURIComponent(srv.slug)}`)
                  }
                  className="ml-0.5 inline-flex items-center gap-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--control-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--control-hover)]"
                >
                  <span>Подробнее</span>
                  <span aria-hidden="true">↗</span>
                </button>
              </div>
            );
          }

          const active = srv.slug === selectedSlug;
          return (
            <button
              key={srv.id}
              type="button"
              onClick={() => void handleSelect(srv)}
              className={`flex items-center gap-2 rounded-[var(--radius-control)] border px-3 py-1.5 text-[12px] font-semibold transition ${
                active
                  ? "border-[rgba(var(--accent-rgb),0.55)] bg-[rgba(var(--accent-rgb),0.16)] text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--control-bg)] text-[var(--text-secondary)] hover:bg-[var(--control-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: srv.online
                    ? "var(--status-ok-text)"
                    : "var(--text-muted)",
                }}
              />
              <span>{srv.name}</span>
              <span className="text-[11px] font-normal opacity-75">
                {LOADER_LABELS[srv.loaderType] || srv.loaderType} {srv.gameVersion}
              </span>
              {!srv.isPublic && (
                <Lock className="h-3 w-3 text-[var(--status-warn-text)]" />
              )}
              {srv.online && (
                <span className="rounded bg-black/20 px-1.5 py-0.5 text-[10px] font-bold">
                  {srv.playersOnline}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Private Server Locked Banner */}
      {isLocked && activeServer && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[rgba(245,158,11,0.35)] bg-[rgba(245,158,11,0.1)] px-3.5 py-2 text-[12px]">
          <div className="flex items-center gap-2 text-[var(--text-primary)]">
            <Lock className="h-4 w-4 shrink-0 text-[var(--status-warn-text)]" />
            <div>
              <span className="font-semibold">
                Нет доступа к «{activeServer.name}»
              </span>
              {activeServer.myRequestStatus === "PENDING" ? (
                <span className="ml-2 inline-flex items-center gap-1 text-[var(--status-warn-text)]">
                  <Clock className="h-3 w-3" /> Заявка на рассмотрении
                </span>
              ) : (
                <span className="ml-2 text-[var(--text-secondary)]">
                  Приватный сервер — подайте заявку на вступление
                </span>
              )}
            </div>
          </div>

          {activeServer.myRequestStatus !== "PENDING" && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setError(null);
                setModalOpen(true);
              }}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Подать заявку</span>
            </Button>
          )}
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[rgba(16,185,129,0.35)] bg-[rgba(16,185,129,0.12)] px-3 py-1.5 text-[12px] text-[var(--status-ok-text)]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Access Request Modal */}
      {modalOpen && activeServer && (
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
                onClick={() => setModalOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="mt-4 space-y-3">
              <textarea
                rows={3}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Почему хотите присоединиться к серверу? (необязательно)"
                className="w-full rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              {error && (
                <p className="text-xs text-[var(--status-danger-text)]">{error}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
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
    </div>
  );
}
