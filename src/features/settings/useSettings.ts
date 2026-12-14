import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { LauncherSettings } from "../../types";
import { resolveLanguage } from "../../i18n";

const SETTINGS_CHANNEL = "kenuki-settings-sync";

function resolveThemeByClock(mode: LauncherSettings["themeMode"]): "dark" | "light" {
  if (mode === "dark" || mode === "light") return mode;
  const h = new Date().getHours();
  return h >= 7 && h < 19 ? "light" : "dark";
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

  const lang = useMemo(() => resolveLanguage(settings.language), [settings.language]);

  const activeTheme = useMemo(
    () => resolveThemeByClock(settings.themeMode),
    [settings.themeMode, clockTick]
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
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    invoke<LauncherSettings>("get_settings")
      .then((cfg) => setSettings(cfg))
      .catch(() => {});

    const ch = new BroadcastChannel(SETTINGS_CHANNEL);
    ch.onmessage = (e: MessageEvent<{ settings?: LauncherSettings }>) => {
      if (e.data?.settings) {
        setSettings(e.data.settings);
      }
    };
    return () => ch.close();
  }, []);

  const updateSettings = useCallback((patch: Partial<LauncherSettings>) => {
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
        ch.postMessage({ settings: next });
        ch.close();
      } catch {
        // Ignore outside WebView
      }
      return next;
    });
  }, []);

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

  return {
    settings,
    lang,
    activeTheme,
    activePalette,
    updateSettings,
    markLaunchedAt,
    openSettingsWindow,
  };
}
