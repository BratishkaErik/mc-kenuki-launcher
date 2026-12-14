import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { openUrl } from "@tauri-apps/plugin-opener";
import { AlertCircle, RefreshCw } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Atmosphere } from "./components/Atmosphere";
import {
  DEV_CHANNEL_NAME,
  DevScenario,
  DevSimulatorWindow,
} from "./components/DevSimulator";
import { LaunchDock } from "./components/LaunchDock";
import { LoginView } from "./components/LoginView";
import { SettingsView } from "./components/SettingsView";
import { SkinHead } from "./components/SkinHead";
import { Titlebar } from "./components/Titlebar";
import { LangCode, resolveLanguage, useLauncherCopy } from "./i18n";
import {
  DockMetricsStyle,
  LauncherSession,
  LauncherSettings,
  LauncherUpdateInfo,
  NewsItem,
  ProgressEvent,
  ServerStatus,
} from "./types";

const DEFAULT_SETTINGS: LauncherSettings = {
  ramMb: 4096,
  minimizeToTray: true,
  themeMode: "auto",
  paletteMode: "auto",
  language: "auto",
  lastLaunchedAt: null,
  gameDir: "",
};

function resolveThemeByClock(mode: LauncherSettings["themeMode"]): "dark" | "light" {
  if (mode === "dark" || mode === "light") return mode;
  const h = new Date().getHours();
  return h >= 7 && h < 17 ? "light" : "dark";
}

function resolvePaletteByClock(
  mode: LauncherSettings["paletteMode"]
): "emerald" | "amber" | "amethyst" {
  if (mode === "emerald" || mode === "amber" || mode === "amethyst") return mode;
  const h = new Date().getHours();
  if (h >= 17 && h < 21) return "amber";
  if (h >= 21 || h < 6) return "amethyst";
  return "emerald";
}

function formatDateShort(iso: string, lang: LangCode): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-US", {
    day: "numeric",
    month: "short",
  });
}

function formatLastLaunch(iso: string | null, lang: LangCode, neverText: string): string {
  if (!iso) return neverText;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === "ru" ? "ru-RU" : "en-US", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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

function detectPlatform(): string {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "macos";
  return "linux";
}

export default function App() {
  const [session, setSession] = useState<LauncherSession | null>(null);
  const [settings, setSettings] = useState<LauncherSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [apiReachable, setApiReachable] = useState(false);
  const [statusChecking, setStatusChecking] = useState(false);
  const [hasOffline, setHasOffline] = useState(false);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [appVersion, setAppVersion] = useState("2026.12.0");
  const [availableUpdate, setAvailableUpdate] = useState<LauncherUpdateInfo | null>(null);
  const [updateProgress, setUpdateProgress] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ProgressEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorDetailsOpen, setErrorDetailsOpen] = useState(false);
  const [lastGameCrashed, setLastGameCrashed] = useState(false);
  const [clockTick, setClockTick] = useState(0);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [devScenario, setDevScenario] = useState<DevScenario>("real");
  const [dockStyle, setDockStyle] = useState<DockMetricsStyle>("capsule");
  const loginCancelledRef = useRef(false);
  const isDevWindow =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    window.location.search.includes("dev=1");
  const isSettingsWindow =
    typeof window !== "undefined" && window.location.search.includes("settings=1");

  const lang = useMemo(() => resolveLanguage(settings.language), [settings.language]);
  const t = useLauncherCopy(lang);

  const activeTheme = useMemo(
    () => resolveThemeByClock(settings.themeMode),
    [settings.themeMode, clockTick]
  );
  const activePalette = useMemo(
    () => resolvePaletteByClock(settings.paletteMode),
    [settings.paletteMode, clockTick]
  );

  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
    document.documentElement.dataset.palette = activePalette;
  }, [activeTheme, activePalette]);

  useEffect(() => {
    const id = setInterval(() => setClockTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const openDevWindow = useCallback(async () => {
    if (!import.meta.env.DEV) return;
    try {
      const existing = await WebviewWindow.getByLabel("dev-simulator");
      if (existing) {
        await existing.setFocus();
        return;
      }
      new WebviewWindow("dev-simulator", {
        url: "/?dev=1",
        title: "KenukiMC Dev Simulator",
        width: 370,
        height: 590,
        minWidth: 320,
        minHeight: 420,
        resizable: true,
        alwaysOnTop: true,
      });
    } catch {
      // Ignore outside Tauri
    }
  }, []);

  const openSettingsWindow = useCallback(async () => {
    setShowSettings(false);
    try {
      const existing = await WebviewWindow.getByLabel("settings-window");
      if (existing) {
        await existing.setFocus();
        return;
      }
      new WebviewWindow("settings-window", {
        url: "/?settings=1",
        title: "KenukiMC Settings",
        width: 560,
        height: 470,
        resizable: false,
        maximizable: false,
      });
    } catch {
      // Ignore outside Tauri
    }
  }, []);

  useEffect(() => {
    const ch = new BroadcastChannel("kenuki-settings-sync");
    ch.onmessage = (e: MessageEvent<{ settings?: LauncherSettings }>) => {
      if (e.data?.settings) {
        setSettings(e.data.settings);
      }
    };
    return () => ch.close();
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV || isDevWindow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.code === "KeyD") {
        e.preventDefault();
        void openDevWindow();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const ch = new BroadcastChannel(DEV_CHANNEL_NAME);
    ch.onmessage = (
      e: MessageEvent<{ scenario?: DevScenario; dockStyle?: DockMetricsStyle }>
    ) => {
      if (e.data?.scenario) {
        setDevScenario(e.data.scenario);
        setShowSettings(false);
      }
      if (e.data?.dockStyle) {
        setDockStyle(e.data.dockStyle);
      }
    };

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      ch.close();
    };
  }, [isDevWindow, openDevWindow]);

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (import.meta.env.DEV && e.shiftKey) return;
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.code === "KeyP" || e.code === "KeyF")) {
        e.preventDefault();
      }
      if (!import.meta.env.DEV && (e.code === "F5" || (mod && e.code === "KeyR"))) {
        e.preventDefault();
      }
    };

    const onDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("dragstart", onDragStart);
    return () => {
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("dragstart", onDragStart);
    };
  }, []);

  const fetchStatus = useCallback(async () => {
    setStatusChecking(true);
    try {
      let data: ServerStatus | null = null;
      try {
        data = await invoke<ServerStatus>("get_server_status");
      } catch {
        const res = await fetch("https://mc.kenuki.dev/api/server/status");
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
      const res = await fetch("https://mc.kenuki.dev/api/news?limit=5");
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
        const relRes = await fetch("https://mc.kenuki.dev/api/launcher/releases");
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
          const ver = String(r.version ?? r.tag ?? r.tagName ?? "").trim();
          if (!ver || seen.has(ver)) continue;
          seen.add(ver);
          mapped.push({
            id: ver,
            title: `KenukiMC Launcher ${ver}`,
            summary:
              typeof r.notes === "string" && r.notes.trim()
                ? r.notes.trim().slice(0, 140)
                : typeof r.body === "string" && r.body.trim()
                  ? r.body.trim().slice(0, 140)
                  : "Обновление лаунчера и стабильности клиента.",
            publishedAt: String(r.publishedAt ?? r.createdAt ?? new Date().toISOString()),
            url: typeof r.releaseUrl === "string" ? r.releaseUrl : null,
          });
          if (mapped.length >= 4) break;
        }
        if (!hasCustomNews && mapped.length > 0) setNews(mapped);

        // Suppress automatic/manual update prompts in local DEV (use DevSimulator "8. Доступно обновление")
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
    invoke<LauncherSession | null>("get_saved_session")
      .then((saved) => {
        setSession(saved);
        if (saved) {
          invoke<LauncherSession | null>("refresh_session_profile")
            .then((fresh) => {
              if (fresh) setSession(fresh);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    let lastProfileRefresh = Date.now();
    const onWindowFocus = () => {
      const now = Date.now();
      if (now - lastProfileRefresh < 15_000) return;
      lastProfileRefresh = now;
      invoke<LauncherSession | null>("refresh_session_profile")
        .then((fresh) => {
          if (fresh) setSession(fresh);
        })
        .catch(() => {});
    };
    window.addEventListener("focus", onWindowFocus);

    invoke<LauncherSettings>("get_settings")
      .then((cfg) => setSettings(cfg))
      .catch(() => {});

    invoke<boolean>("has_offline_client")
      .then((ok) => setHasOffline(ok))
      .catch(() => {});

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

    const unlistenProgress = listen<ProgressEvent>("launcher-progress", (e) => {
      setProgress(e.payload);
    });

    const unlistenExit = listen<number>("launcher-game-exited", (e) => {
      if (e.payload !== 0) {
        setLastGameCrashed(true);
        setError(t.gameCrashed(e.payload));
      }
    });

    const unlistenUpdate = listen<number>("launcher-update-progress", (e) => {
      setUpdateProgress(e.payload);
    });

    return () => {
      window.removeEventListener("focus", onWindowFocus);
      window.clearInterval(statusPollId);
      window.clearInterval(releasesPollId);
      void unlistenProgress.then((u) => u());
      void unlistenExit.then((u) => u());
      void unlistenUpdate.then((u) => u());
    };
  }, [fetchStatus, fetchNewsOrReleases, t]);

  const updateSettings = (patch: Partial<LauncherSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void invoke("save_settings", {
        ramMb: next.ramMb,
        minimizeToTray: next.minimizeToTray,
        themeMode: next.themeMode,
        paletteMode: next.paletteMode,
        language: next.language,
      });
      try {
        const ch = new BroadcastChannel("kenuki-settings-sync");
        ch.postMessage({ settings: next });
        ch.close();
      } catch {
        // Ignore if unavailable
      }
      return next;
    });
  };

  const handleLogin = async () => {
    loginCancelledRef.current = false;
    setBusy(true);
    setError(null);
    try {
      const nextSession = await invoke<LauncherSession>("login_with_sso");
      if (loginCancelledRef.current) return;
      setSession(nextSession);
    } catch (err) {
      if (!loginCancelledRef.current) {
        setError(String(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCancelLogin = () => {
    loginCancelledRef.current = true;
    setBusy(false);
  };

  const handleLogout = async () => {
    await invoke("logout_session");
    setSession(null);
    setShowSettings(false);
    setError(null);
    setLastGameCrashed(false);
  };

  const handlePlay = async (connectToServer: boolean) => {
    if (!session) return;
    setBusy(true);
    setError(null);
    setLastGameCrashed(false);
    setErrorDetailsOpen(false);
    setProgress({
      stage: "java",
      message: t.readyToPlay,
      percent: 2,
    });
    const nowIso = new Date().toISOString();
    try {
      await invoke("sync_and_launch", {
        ramMb: settings.ramMb,
        connectToServer,
        lastLaunchedAt: nowIso,
      });
      setSettings((prev) => ({ ...prev, lastLaunchedAt: nowIso }));
      setHasOffline(true);
      setProgress({
        stage: "launch",
        message: t.launchStarted,
        percent: 100,
      });
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const handleVerifyFiles = async () => {
    setShowSettings(false);
    setBusy(true);
    setError(null);
    setLastGameCrashed(false);
    setErrorDetailsOpen(false);
    setProgress({
      stage: "java",
      message: t.preparingDownload,
      percent: 2,
      tasks: [
        { id: "java", status: "active", detail: "Проверка" },
        { id: "game", status: "pending", detail: t.statusPending },
        { id: "mods", status: "pending", detail: t.statusPending },
        { id: "launch", status: "pending", detail: t.statusPending },
      ],
    });
    try {
      await invoke("verify_game_files");
      setHasOffline(true);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const handleInstallUpdate = async () => {
    if (!availableUpdate) return;
    setUpdateProgress(0);
    setError(null);
    try {
      await invoke("download_and_run_update", {
        url: availableUpdate.url,
        sha256: availableUpdate.sha256 ?? null,
        filename: availableUpdate.filename,
      });
    } catch (err) {
      setUpdateProgress(null);
      setError(String(err));
    }
  };

  const handleOpenGameDir = async () => {
    try {
      await invoke("open_game_dir");
    } catch (err) {
      setError(String(err));
    }
  };

  const effectiveSession: LauncherSession | null = useMemo(() => {
    if (!import.meta.env.DEV || devScenario === "real") return session;
    if (devScenario === "login") return null;
    return (
      session ?? {
        accessToken: "dev",
        uuid: "00000000000000000000000000000001",
        dashedUuid: "00000000-0000-0000-0000-000000000001",
        username: "Bratishka",
        skinUrl: null,
        skinModel: "classic",
        capeUrl: null,
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      }
    );
  }, [session, devScenario]);

  const effectiveStatus: ServerStatus | null = useMemo(() => {
    if (!import.meta.env.DEV || devScenario === "real") return status;
    if (devScenario === "offline") return null;
    const countMap: Partial<Record<DevScenario, number>> = {
      login: 4,
      main_0: 0,
      main_4: 4,
      main_14: 14,
      downloading: 4,
      error: 4,
      update: 4,
    };
    const count = countMap[devScenario] ?? 4;
    const mockNames = [
      "Kenuki", "thejustrusik", "AlexCraft", "Mila", "Danya", "Stas",
      "Max", "Kira", "Leo", "Nika", "Vlad", "Tim", "Oleg", "Mira",
    ];
    return {
      online: true,
      playersOnline: count,
      maxPlayers: 100,
      tps: 20.0,
      minecraftVersion: status?.minecraftVersion ?? "1.21.1",
      loaderVersion: status?.loaderVersion ?? "21.1.209",
      players: mockNames.slice(0, count).map((name, idx) => ({
        uuid: `00000000-0000-0000-0000-${String(idx + 1).padStart(12, "0")}`,
        username: name,
      })),
    };
  }, [status, devScenario]);

  const effectiveBusy =
    import.meta.env.DEV && devScenario === "downloading" ? true : busy;

  const effectiveProgress: ProgressEvent | null =
    import.meta.env.DEV && devScenario === "downloading"
      ? {
          stage: "sync",
          message: "Загрузка сборки (24 из 40)",
          percent: 64,
          bytesDone: 142 * 1024 * 1024,
          bytesTotal: 228.9 * 1024 * 1024,
          speedBps: 18.4 * 1024 * 1024,
          filesDone: 24,
          filesTotal: 40,
          tasks: [
            { id: "java", status: "done", detail: "Готово" },
            { id: "game", status: "done", detail: "Готово" },
            { id: "mods", status: "active", detail: "64%" },
            { id: "launch", status: "pending", detail: "Ожидание" },
          ],
          activeWorkers: [
            { name: "mods/legacyconnector-0.5.8.jar", bytesDone: 41.2 * 1024 * 1024, bytesTotal: 60.1 * 1024 * 1024 },
            { name: "mods/create-1.21.1-6.0.2.jar", bytesDone: 12.1 * 1024 * 1024, bytesTotal: 18.4 * 1024 * 1024 },
            { name: "mods/sodium-neoforge-0.6.5.jar", bytesDone: 5.8 * 1024 * 1024, bytesTotal: 8.6 * 1024 * 1024 },
          ],
        }
      : progress;

  const effectiveError =
    import.meta.env.DEV && devScenario === "error"
      ? "SHA-256 mismatch for authlib-injector.jar: expected bab07152..., got 3bc9ebdc..."
      : error;

  const effectiveUpdate: LauncherUpdateInfo | null =
    import.meta.env.DEV && devScenario === "update"
      ? {
          version: "v2026.12.9",
          filename: "KenukiMC-Launcher-2026.12.9-setup.exe",
          url: "https://mc.kenuki.dev/download",
          sha256: null,
        }
      : availableUpdate;

  const currentScreen: "login" | "main" | "settings" = !effectiveSession
    ? "login"
    : showSettings
      ? "settings"
      : "main";

  const players = effectiveStatus?.players ?? [];
  const totalOnline = effectiveStatus?.playersOnline ?? 0;
  const isIntegrityError = effectiveError ? /sha-256|mismatch|corrupt/i.test(effectiveError) : false;

  if (isDevWindow) {
    return <DevSimulatorWindow onOpenSettingsWindow={() => void openSettingsWindow()} />;
  }

  if (isSettingsWindow) {
    return (
      <MotionConfig reducedMotion="user">
        <SettingsView
          settings={settings}
          session={effectiveSession}
          appVersion={appVersion}
          busy={effectiveBusy}
          lang={lang}
          labels={t}
          isStandalone
          onBack={() => {}}
          onUpdate={updateSettings}
          onOpenGameDir={() => void handleOpenGameDir()}
          onVerifyFiles={() => void handleVerifyFiles()}
          onCheckUpdates={() => fetchNewsOrReleases()}
          onOpenDevSimulator={import.meta.env.DEV ? () => void openDevWindow() : undefined}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="relative flex h-screen w-screen flex-col overflow-hidden bg-[var(--win-bg)] text-[var(--text-primary)]"
        onMouseMove={(e) => {
          const x = (e.clientX / window.innerWidth - 0.5) * -8;
          const y = (e.clientY / window.innerHeight - 0.5) * -6;
          setParallax({ x, y });
        }}
        onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      >
        <Atmosphere
          theme={activeTheme}
          dimPanorama={currentScreen !== "main"}
          parallaxOffset={parallax}
        />

        <Titlebar
          session={effectiveSession}
          screen={currentScreen}
          lang={lang}
          availableUpdate={effectiveUpdate}
          updateProgress={updateProgress}
          labels={{
            profileOnSite: t.profileOnSite,
            signOut: t.signOut,
            updateAvailable: t.updateAvailable,
            updateInstall: t.updateInstall,
            updateDownloading: t.updateDownloading,
          }}
          onToggleSettings={(popOut) => {
            if (popOut) void openSettingsWindow();
            else setShowSettings((prev) => !prev);
          }}
          onLogout={() => void handleLogout()}
          onChangeLang={(code) => updateSettings({ language: code })}
          onInstallUpdate={() => void handleInstallUpdate()}
        />

        <main className="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-4 pt-1.5">
          <AnimatePresence mode="wait">
            {currentScreen === "login" && (
              <LoginView
                key="login"
                busy={effectiveBusy}
                status={effectiveStatus}
                error={effectiveError}
                labels={t}
                onLogin={() => void handleLogin()}
                onCancel={handleCancelLogin}
              />
            )}

            {currentScreen === "settings" && (
              <SettingsView
                key="settings"
                settings={settings}
                session={effectiveSession}
                appVersion={appVersion}
                busy={effectiveBusy}
                lang={lang}
                labels={t}
                onBack={() => setShowSettings(false)}
                onPopOut={() => void openSettingsWindow()}
                onUpdate={updateSettings}
                onOpenGameDir={() => void handleOpenGameDir()}
                onVerifyFiles={() => void handleVerifyFiles()}
                onCheckUpdates={() => fetchNewsOrReleases()}
                onOpenDevSimulator={
                  import.meta.env.DEV ? () => void openDevWindow() : undefined
                }
              />
            )}

            {currentScreen === "main" && (
              <motion.section
                key="main"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex min-h-0 flex-1 flex-col"
              >
                {/* Graceful Error Recovery Banner */}
                <AnimatePresence>
                  {effectiveError && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="mb-3 flex flex-col gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/12 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2 text-[13px] font-bold text-rose-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{isIntegrityError ? t.errTitleIntegrity : t.errTitleGeneric}</span>
                      </div>
                      <p className="select-text text-[12.5px] text-[var(--text-secondary)]">
                        {isIntegrityError ? t.errBodyIntegrity : effectiveError}
                      </p>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handlePlay(Boolean(effectiveStatus?.online))}
                          className="rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)]"
                        >
                          {t.errRepairRetry}
                        </button>
                        {lastGameCrashed && (
                          <button
                            type="button"
                            onClick={() => void invoke("open_logs_dir")}
                            className="rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)]"
                          >
                            {t.openLogsFolder}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setErrorDetailsOpen((p) => !p)}
                          className="text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
                        >
                          {t.errTechDetails} {errorDetailsOpen ? "▴" : "▾"}
                        </button>
                      </div>
                      {errorDetailsOpen && (
                        <div className="select-text mt-1 break-all rounded-lg bg-black/25 px-2.5 py-2 font-mono text-[11px] text-[var(--text-secondary)]">
                          {effectiveError}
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
                          mc.kenuki.dev
                        </div>
                        <div className="mt-1 flex items-center gap-3 text-[13px] text-[var(--text-secondary)]">
                          {effectiveStatus?.online ? (
                            <>
                              <span>Minecraft {effectiveStatus.minecraftVersion}</span>
                              <span>NeoForge</span>
                              <span className="tabular-nums">{effectiveStatus.tps.toFixed(1)} TPS</span>
                            </>
                          ) : (
                            <span className="text-amber-400">{t.serverOfflineSub}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--win-border)] pt-3">
                        {effectiveStatus?.online ? (
                          <>
                            <div className="tabular-nums flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{
                                  backgroundColor: "var(--accent)",
                                  boxShadow: "0 0 10px var(--accent)",
                                }}
                              />
                              <span>
                                {t.onlineBadge(effectiveStatus.playersOnline, effectiveStatus.maxPlayers)}
                              </span>
                            </div>
                            <div className="flex items-center gap-3.5 text-[13px] font-medium text-[var(--text-secondary)]">
                              <button
                                type="button"
                                onClick={() => void openUrl("https://mc.kenuki.dev/bluemap/")}
                                className="transition-colors hover:text-[var(--accent)]"
                              >
                                {t.worldMap} ↗
                              </button>
                              <button
                                type="button"
                                onClick={() => void openUrl("https://mc.kenuki.dev")}
                                className="transition-colors hover:text-[var(--accent)]"
                              >
                                {t.portal} ↗
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <span className="text-[12.5px] font-semibold text-amber-400">
                              {t.serverOffline}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                void fetchStatus();
                                void fetchNewsOrReleases();
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)]"
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${statusChecking ? "animate-spin" : ""}`}
                              />
                              <span>{t.retry}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Adaptive Players Card */}
                    <div className="glass-card flex min-h-0 flex-1 flex-col gap-2.5 rounded-2xl px-[18px] py-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          {t.nowPlaying}
                        </span>
                        <span className="tabular-nums text-[12px] text-[var(--text-muted)]">
                          {t.playersCount(totalOnline)}
                        </span>
                      </div>

                      {totalOnline === 0 || players.length === 0 ? (
                        <div className="py-2 text-[13px] text-[var(--text-secondary)]">
                          {totalOnline === 0
                            ? t.emptyServer
                            : `${t.playersCount(totalOnline)}`}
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
                                skinUrl={
                                  p.skinUrl ??
                                  `https://mc.kenuki.dev/api/skins/${p.uuid.replace(/-/g, "")}`
                                }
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
                                skinUrl={
                                  p.skinUrl ??
                                  `https://mc.kenuki.dev/api/skins/${p.uuid.replace(/-/g, "")}`
                                }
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
                        <span>{t.lastLaunch}</span>
                        <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                          {formatLastLaunch(settings.lastLaunchedAt, lang, t.neverLaunched)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: News & Updates */}
                  <div className="glass-card flex min-h-0 flex-col rounded-2xl p-4">
                    <h2 className="mb-2 text-[14px] font-semibold text-[var(--text-primary)]">
                      {t.newsHeading}
                    </h2>
                    <div className="flex flex-1 flex-col overflow-y-auto pr-1">
                      {news.length === 0 ? (
                        <div className="py-4 text-[13px] text-[var(--text-muted)]">
                          {t.newsEmpty}
                        </div>
                      ) : (
                        news.map((item, idx) => (
                          <article
                            key={item.id}
                            onClick={() => {
                              if (item.url) void openUrl(item.url);
                            }}
                            className={`rounded-lg px-2 py-2.5 transition-colors duration-150 hover:bg-[var(--pill-bg)] ${
                              idx > 0 ? "border-t border-[var(--win-border)]" : ""
                            } ${item.url ? "cursor-pointer" : ""}`}
                          >
                            <div className="flex items-baseline justify-between gap-2.5">
                              <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                                {item.title}
                              </span>
                              <span className="tabular-nums shrink-0 text-[12px] text-[var(--text-muted)]">
                                {formatDateShort(item.publishedAt, lang)}
                              </span>
                            </div>
                            <p className="select-text mt-1 text-[12.5px] leading-snug text-[var(--text-secondary)]">
                              {item.summary}
                            </p>
                          </article>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </main>

        {currentScreen === "main" && (
          <LaunchDock
            busy={effectiveBusy}
            serverOnline={Boolean(effectiveStatus?.online)}
            apiReachable={apiReachable || Boolean(effectiveStatus)}
            hasOfflineClient={hasOffline || (import.meta.env.DEV && devScenario === "offline")}
            progress={effectiveProgress}
            dockStyle={dockStyle}
            labels={t}
            onPlay={(connect) => void handlePlay(connect)}
            onInstallClient={() => void handleVerifyFiles()}
          />
        )}
      </div>
    </MotionConfig>
  );
}
