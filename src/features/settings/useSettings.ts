import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  ThemeBroadcastMeta,
  runThemeModeTransition,
  runThemeRevealTransition,
  toLocalOrigin,
} from "../../components/ui";
import { LauncherSettings } from "../../types";
import { resolveLanguage } from "../../i18n";

const SETTINGS_CHANNEL = "kenuki-settings-sync";

function getSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function resolveTheme(mode: LauncherSettings["themeMode"], systemDark: boolean): "dark" | "light" {
  if (mode === "dark" || mode === "light") return mode;
  return systemDark ? "dark" : "light";
}

function resolvePaletteByClock(
  mode: LauncherSettings["paletteMode"]
): "emerald" | "amber" | "amethyst" {
  if (mode === "emerald" || mode === "amber" || mode === "amethyst") return mode;
  const h = new Date().getHours();
  if (h >= 6 && h < 17) return "emerald";
  if (h >= 17 && h < 22) return "amber";
  return "amethyst";
}

export function useSettings() {
  const [settings, setSettings] = useState<LauncherSettings>({
    ramMb: 4096,
    minimizeToTray: true,
    themeMode: "auto",
    paletteMode: "auto",
    language: "auto",
    lastLaunchedAt: null,
    gameDir: "",
  });
  const [clockTick, setClockTick] = useState(0);
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemPrefersDark());

  const lang = useMemo(() => resolveLanguage(settings.language), [settings.language]);

  const activeTheme = useMemo(
    () => resolveTheme(settings.themeMode, systemDark),
    [settings.themeMode, systemDark]
  );
  const activePalette = useMemo(
    () => resolvePaletteByClock(settings.paletteMode),
    [settings.paletteMode, clockTick]
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", activeTheme);
    document.documentElement.setAttribute("data-palette", activePalette);
  }, [activeTheme, activePalette]);

  useEffect(() => {
    const id = setInterval(() => setClockTick((n) => n + 1), 60_000);
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return () => clearInterval(id);
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onSchemeChange);
    return () => {
      clearInterval(id);
      mq.removeEventListener("change", onSchemeChange);
    };
  }, []);

  useEffect(() => {
    invoke<LauncherSettings>("get_settings")
      .then((cfg) => setSettings(cfg))
      .catch(() => {});

    const ch = new BroadcastChannel(SETTINGS_CHANNEL);
    ch.onmessage = (
      e: MessageEvent<{ settings?: LauncherSettings; transition?: ThemeBroadcastMeta }>,
    ) => {
      const incoming = e.data?.settings;
      if (!incoming) return;
      const meta = e.data.transition;
      if (meta) {
        const local = toLocalOrigin(meta.screenX, meta.screenY);
        if (meta.kind === "theme") {
          runThemeModeTransition(local, () => setSettings(incoming));
        } else {
          runThemeRevealTransition(local, () => setSettings(incoming));
        }
      } else {
        setSettings(incoming);
      }
    };
    return () => ch.close();
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<LauncherSettings>, transition?: ThemeBroadcastMeta) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        void invoke("save_settings", {
          ramMb: next.ramMb,
          minimizeToTray: next.minimizeToTray,
          themeMode: next.themeMode,
          paletteMode: next.paletteMode,
          language: next.language,
        }).catch(() => {});
        try {
          const ch = new BroadcastChannel(SETTINGS_CHANNEL);
          ch.postMessage({ settings: next, transition });
          ch.close();
        } catch {
          // Ignore outside WebView
        }
        return next;
      });
    },
    [],
  );

  const markLaunchedAt = useCallback((iso: string) => {
    setSettings((prev) => ({ ...prev, lastLaunchedAt: iso }));
  }, []);

  const openSettingsWindow = useCallback(async () => {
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

  const openUiKitWindow = useCallback(async () => {
    try {
      const existing = await WebviewWindow.getByLabel("uikit-showcase");
      if (existing) {
        await existing.setFocus();
        return;
      }
      new WebviewWindow("uikit-showcase", {
        url: "/?uikit=1",
        title: "KenukiMC UI Kit Showcase",
        width: 1020,
        height: 760,
        resizable: true,
        maximizable: true,
      });
    } catch {
      // Fallback for plain Vite browser preview
      window.open("/?uikit=1", "_blank", "noopener");
    }
  }, []);

  return {
    settings,
    lang,
    activeTheme,
    activePalette,
    updateSettings,
    markLaunchedAt,
    openSettingsWindow,
    openUiKitWindow,
  };
}
