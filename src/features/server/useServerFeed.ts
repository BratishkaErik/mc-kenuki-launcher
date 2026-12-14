import { useCallback, useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { API_URL } from "../../config";
import { LauncherUpdateInfo, NewsItem, ServerStatus } from "../../types";

function parseCalVer(ver: string): number[] {
  return ver
    .replace(/^v/i, "")
    .split(".")
    .map((p) => parseInt(p, 10) || 0);
}

function isNewerVersion(remote: string, current: string): boolean {
  const a = parseCalVer(remote);
  const b = parseCalVer(current);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va > vb) return true;
    if (va < vb) return false;
  }
  return false;
}

function detectPlatform(): "windows" | "macos" | "linux" {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent.toLowerCase() : "";
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "macos";
  return "linux";
}

export function useServerFeed() {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [statusChecking, setStatusChecking] = useState(false);
  const [apiReachable, setApiReachable] = useState(true);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [appVersion, setAppVersion] = useState("2026.12.0");
  const [availableUpdate, setAvailableUpdate] = useState<LauncherUpdateInfo | null>(null);

  const fetchStatus = useCallback(async () => {
    setStatusChecking(true);
    try {
      let data: ServerStatus | null = null;
      try {
        data = await invoke<ServerStatus>("get_server_status");
      } catch {
        const res = await fetch(`${API_URL}/server/status`);
        if (res.ok) {
          data = (await res.json()) as ServerStatus;
        }
      }
      if (data) {
        setStatus(data);
        setApiReachable(true);
      } else {
        setStatus(null);
        const reachable = await invoke<boolean>("check_api_reachable").catch(() => false);
        setApiReachable(reachable);
      }
    } catch {
      setStatus(null);
      const reachable = await invoke<boolean>("check_api_reachable").catch(() => false);
      setApiReachable(reachable);
    } finally {
      setStatusChecking(false);
    }
  }, []);

  const fetchNewsOrReleases = useCallback(async (): Promise<boolean> => {
    let hasCustomNews = false;
    try {
      const res = await fetch(`${API_URL}/news?limit=5`);
      if (res.ok) {
        const data = await res.json();
        const items: NewsItem[] = Array.isArray(data?.items) ? data.items : [];
        if (items.length > 0) {
          setNews(items);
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
        if (!hasCustomNews && mapped.length > 0) setNews(mapped);

        if (!import.meta.env.DEV) {
          const currentVer = await getVersion().catch(() => "2026.12.0");
          const osName = detectPlatform();
          for (const r of rawList as Record<string, unknown>[]) {
            const ver = String(r.version ?? r.tag ?? "").trim();
            const plat = String(r.platform ?? "").toLowerCase();
            const url = typeof r.url === "string" ? r.url : "";
            const filename = String(r.filename ?? `KenukiMC-Launcher-${ver}.exe`);
            if (ver && url && (!plat || plat === osName) && isNewerVersion(ver, currentVer)) {
              setAvailableUpdate({
                version: ver,
                filename,
                url,
                sha256: typeof r.sha256 === "string" ? r.sha256 : null,
              });
              return true;
            }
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
    void fetchNewsOrReleases();

    const statusPollId = window.setInterval(() => {
      void fetchStatus();
    }, 30_000);

    const releasesPollId = window.setInterval(() => {
      void fetchNewsOrReleases();
    }, 5 * 60_000);

    return () => {
      window.clearInterval(statusPollId);
      window.clearInterval(releasesPollId);
    };
  }, [fetchStatus, fetchNewsOrReleases]);

  return {
    status,
    statusChecking,
    apiReachable,
    news,
    appVersion,
    availableUpdate,
    refreshAll: () => {
      void fetchStatus();
      void fetchNewsOrReleases();
    },
    checkUpdates: fetchNewsOrReleases,
  };
}
