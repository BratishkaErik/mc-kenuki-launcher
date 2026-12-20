import { useCallback, useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { check } from "@tauri-apps/plugin-updater";
import { API_URL } from "../../config";
import { LauncherUpdateInfo, NewsItem, ServerStatus } from "../../types";
import type { LauncherServerSummary } from "./ServerSelector";

const FEED_CACHE_KEY = "kenuki_feed_cache_v2";

interface CachedFeed {
  servers: LauncherServerSummary[];
  news: NewsItem[];
}

function readCachedFeed(): CachedFeed {
  try {
    const raw = localStorage.getItem(FEED_CACHE_KEY);
    if (!raw) return { servers: [], news: [] };
    const parsed = JSON.parse(raw) as Partial<CachedFeed>;
    return {
      servers: Array.isArray(parsed.servers) ? parsed.servers : [],
      news: Array.isArray(parsed.news) ? parsed.news : [],
    };
  } catch {
    return { servers: [], news: [] };
  }
}

function toLegacyStatus(servers: LauncherServerSummary[]): ServerStatus | null {
  if (servers.length === 0) return null;
  const totalOnline = servers.reduce((sum, s) => sum + (s.online ? s.playersOnline : 0), 0);
  const firstOnline = servers.find((s) => s.online) ?? servers[0];
  return {
    online: servers.some((s) => s.online),
    playersOnline: totalOnline,
    maxPlayers: 0,
    minecraftVersion: firstOnline.gameVersion,
    loaderVersion: firstOnline.loaderType,
    tps: 20,
    players: firstOnline.players ?? [],
  };
}

function writeCachedFeed(patch: Partial<CachedFeed>): void {
  try {
    const current = readCachedFeed();
    localStorage.setItem(FEED_CACHE_KEY, JSON.stringify({ ...current, ...patch }));
  } catch {
    // Ignore storage quota errors
  }
}

export function useServerFeed() {
  const [initialCache] = useState<CachedFeed>(() => readCachedFeed());
  const [servers, setServers] = useState<LauncherServerSummary[]>(initialCache.servers);
  const [status, setStatus] = useState<ServerStatus | null>(() =>
    toLegacyStatus(initialCache.servers),
  );
  const [statusChecking, setStatusChecking] = useState(false);
  const [initialStatusReady, setInitialStatusReady] = useState(false);
  const [apiReachable, setApiReachable] = useState(true);
  const [news, setNews] = useState<NewsItem[]>(initialCache.news);
  const [appVersion, setAppVersion] = useState("2026.12.0");
  const [availableUpdate, setAvailableUpdate] = useState<LauncherUpdateInfo | null>(null);

  const fetchStatus = useCallback(async () => {
    setStatusChecking(true);
    try {
      let list: LauncherServerSummary[] | null = null;
      try {
        list = await invoke<LauncherServerSummary[]>("fetch_servers");
      } catch {
        const res = await fetch(`${API_URL}/servers`);
        if (res.ok) {
          list = (await res.json()) as LauncherServerSummary[];
        }
      }
      if (Array.isArray(list)) {
        setServers(list);
        setStatus(toLegacyStatus(list));
        setApiReachable(true);
        writeCachedFeed({ servers: list });
      } else {
        const reachable = await invoke<boolean>("check_api_reachable").catch(() => false);
        setApiReachable(reachable);
      }
    } catch {
      const reachable = await invoke<boolean>("check_api_reachable").catch(() => false);
      setApiReachable(reachable);
    } finally {
      setStatusChecking(false);
      setInitialStatusReady(true);
    }
  }, []);

  const fetchNewsOrReleases = useCallback(async (): Promise<boolean> => {
    let hasCustomNews = false;
    try {
      const res = await fetch(`${API_URL}/news?limit=5`);
      if (res.ok) {
        const data = await res.json();
        const rawItems: Record<string, unknown>[] = Array.isArray(data?.items)
          ? data.items
          : [];
        const items: NewsItem[] = rawItems.map((raw) => {
          const attachments = Array.isArray(raw.attachments)
            ? (raw.attachments as NewsItem["attachments"])
            : [];
          const primaryAttachment =
            (raw.primaryAttachment as NewsItem["primaryAttachment"]) ??
            attachments?.[0] ??
            null;
          return {
            id: String(raw.id ?? ""),
            title: String(raw.title ?? ""),
            summary: String(raw.summary ?? ""),
            contentMd:
              typeof raw.contentMd === "string" ? raw.contentMd : undefined,
            isPinned: Boolean(raw.isPinned),
            publishedAt: String(raw.publishedAt ?? new Date().toISOString()),
            url: typeof raw.url === "string" ? raw.url : null,
            primaryAttachment,
            attachments,
          };
        });
        items.sort((a, b) => {
          if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
            return a.isPinned ? -1 : 1;
          }
          return (
            new Date(b.publishedAt).getTime() -
            new Date(a.publishedAt).getTime()
          );
        });
        if (items.length > 0) {
          setNews(items);
          writeCachedFeed({ news: items });
          hasCustomNews = true;
        }
      }
    } catch {
      // Fallback to releases below
    }

    try {
      let rel: unknown = null;
      try {
        rel = await invoke<unknown>("get_launcher_releases");
      } catch {
        const relRes = await fetch(`${API_URL}/launcher/releases`);
        if (relRes.ok) {
          rel = await relRes.json();
        }
      }
      if (rel) {
        const relObj = rel as Record<string, unknown>;
        const rawList = Array.isArray(rel)
          ? rel
          : Array.isArray(relObj?.releases)
            ? relObj.releases
            : rel
              ? [rel]
              : [];

        const seen = new Set<string>();
        const mapped: NewsItem[] = [];
        for (const r of rawList as Record<string, unknown>[]) {
          const ver = String(r.version ?? r.tag ?? "");
          if (!ver || seen.has(ver)) continue;
          seen.add(ver);
          mapped.push({
            id: `rel-${ver}`,
            title: `KenukiMC Launcher ${ver}`,
            summary: String(r.notes ?? "Обновление лаунчера и стабильности клиента."),
            publishedAt: String(r.publishedAt ?? r.createdAt ?? new Date().toISOString()),
            url: typeof r.releaseUrl === "string" ? r.releaseUrl : null,
          });
          if (mapped.length >= 4) break;
        }
        if (!hasCustomNews && mapped.length > 0) {
          setNews(mapped);
          writeCachedFeed({ news: mapped });
        }

        if (!import.meta.env.DEV) {
          const upd = await check().catch(() => null);
          if (upd) {
            setAvailableUpdate({
              version: upd.version,
              filename: `KenukiMC-Launcher-${upd.version}`,
              url: "",
              sha256: null,
            });
            return true;
          }
        }
      }
    } catch {
      // Leave empty if offline
    }
    return false;
  }, []);

  useEffect(() => {
    getVersion()
      .then((v) => setAppVersion(v))
      .catch(() => {});

    void fetchStatus();
    // Defer news & launcher update check so first-frame status & UI stay snappy
    const deferredFeedId = window.setTimeout(() => {
      void fetchNewsOrReleases();
    }, 900);

    const statusPollId = window.setInterval(() => {
      void fetchStatus();
    }, 25_000);

    const releasesPollId = window.setInterval(() => {
      void fetchNewsOrReleases();
    }, 5 * 60_000);

    return () => {
      window.clearTimeout(deferredFeedId);
      window.clearInterval(statusPollId);
      window.clearInterval(releasesPollId);
    };
  }, [fetchStatus, fetchNewsOrReleases]);

  return {
    servers,
    status,
    statusChecking,
    initialStatusReady,
    apiReachable,
    news,
    appVersion,
    availableUpdate,
    refreshServers: fetchStatus,
    refreshAll: () => {
      void fetchStatus();
      void fetchNewsOrReleases();
    },
    checkUpdates: fetchNewsOrReleases,
  };
}
