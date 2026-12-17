import { useCallback, useEffect, useMemo, useState } from "react";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { DOWNLOAD_URL } from "../../config";
import {
  CrashDiagnosis,
  LauncherSession,
  LauncherUpdateInfo,
  ProgressEvent,
  ServerStatus,
} from "../../types";
import {
  DEFAULT_DEV_SIM_STATE,
  DEV_CHANNEL_NAME,
  DevSimState,
} from "./DevSimulator";

interface DevOverrideInputs {
  isDevWindow: boolean;
  session: LauncherSession | null;
  status: ServerStatus | null;
  apiReachable: boolean;
  busy: boolean;
  gameRunning: boolean;
  progress: ProgressEvent | null;
  error: string | null;
  lastGameCrashed: boolean;
  crashDiagnosis: CrashDiagnosis | null;
  availableUpdate: LauncherUpdateInfo | null;
  updateProgress: number | null;
  updateVersion: string | null;
  onScenarioChange: () => void;
}

const MOCK_NAMES = [
  "Kenuki", "thejustrusik", "AlexCraft", "Mila", "Danya", "Stas",
  "Max", "Kira", "Leo", "Nika", "Vlad", "Tim", "Oleg", "Mira",
];

export function useDevOverrides({
  isDevWindow,
  session,
  status,
  apiReachable,
  busy,
  gameRunning,
  progress,
  error,
  lastGameCrashed,
  crashDiagnosis,
  availableUpdate,
  updateProgress,
  updateVersion,
  onScenarioChange,
}: DevOverrideInputs) {
  const [devState, setDevState] = useState<DevSimState>(DEFAULT_DEV_SIM_STATE);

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
        width: 360,
        height: 550,
        minWidth: 320,
        minHeight: 510,
        resizable: true,
        alwaysOnTop: true,
      });
    } catch {
      // Ignore outside Tauri
    }
  }, []);

  const disableDevMode = useCallback(() => {
    setDevState((prev) => {
      const next = { ...prev, enabled: false };
      try {
        const ch = new BroadcastChannel(DEV_CHANNEL_NAME);
        ch.postMessage({ state: next });
        ch.close();
      } catch {
        // Ignore outside WebView
      }
      return next;
    });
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
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDevWindow, openDevWindow]);

  useEffect(() => {
    if (isDevWindow) return;
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(DEV_CHANNEL_NAME);
      ch.onmessage = (ev) => {
        if (ev.data?.state) {
          setDevState(ev.data.state as DevSimState);
          onScenarioChange();
        }
      };
    } catch {
      // Ignore outside browser/Tauri BroadcastChannel
    }
    return () => ch?.close();
  }, [isDevWindow, onScenarioChange]);

  const active = devState.enabled;

  const effectiveSession: LauncherSession | null = useMemo(() => {
    if (!active) return session;
    if (devState.screen === "login") return null;
    return (
      session ?? {
        accessToken: "dev-token",
        uuid: "00000000000000000000000000000001",
        dashedUuid: "00000000-0000-0000-0000-000000000001",
        username: "KenukiDev",
        skinUrl: null,
        skinModel: "classic",
        capeUrl: null,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      }
    );
  }, [active, session, devState.screen]);

  const effectiveStatus: ServerStatus | null = useMemo(() => {
    if (!active) return status;
    if (devState.server === "unreachable") return null;
    if (devState.server === "offline") {
      return {
        online: false,
        playersOnline: 0,
        maxPlayers: 100,
        tps: 0,
        minecraftVersion: status?.minecraftVersion ?? "1.21.1",
        loaderVersion: status?.loaderVersion ?? "21.1.209",
        players: [],
      };
    }
    const count = devState.players;
    return {
      online: true,
      playersOnline: count,
      maxPlayers: 100,
      tps: 20.0,
      minecraftVersion: status?.minecraftVersion ?? "1.21.1",
      loaderVersion: status?.loaderVersion ?? "21.1.209",
      players: MOCK_NAMES.slice(0, count).map((name, idx) => ({
        uuid: `00000000-0000-0000-0000-${String(idx + 1).padStart(12, "0")}`,
        username: name,
      })),
    };
  }, [active, status, devState.server, devState.players]);

  const effectiveApiReachable = active
    ? devState.server !== "unreachable"
    : apiReachable;

  const effectiveBusy = active ? devState.dock === "downloading" : busy;
  const effectiveGameRunning = active ? devState.dock === "running" : gameRunning;

  const effectiveProgress: ProgressEvent | null =
    active && devState.dock === "downloading"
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
            {
              name: "mods/legacyconnector-0.5.8.jar",
              bytesDone: 41.2 * 1024 * 1024,
              bytesTotal: 60.1 * 1024 * 1024,
            },
            {
              name: "mods/create-1.21.1-6.0.2.jar",
              bytesDone: 12.1 * 1024 * 1024,
              bytesTotal: 18.4 * 1024 * 1024,
            },
            {
              name: "mods/sodium-neoforge-0.6.5.jar",
              bytesDone: 5.8 * 1024 * 1024,
              bytesTotal: 8.6 * 1024 * 1024,
            },
          ],
        }
      : progress;

  const effectiveError =
    active && devState.dock === "error"
      ? "SHA-256 mismatch for authlib-injector.jar: expected bab07152..., got 3bc9ebdc..."
      : error;

  const effectiveLastGameCrashed = active
    ? devState.dock === "crash"
    : lastGameCrashed;

  const effectiveCrashDiagnosis: CrashDiagnosis | null =
    active && devState.dock === "crash"
      ? {
          code: "out_of_memory",
          actionKind: "increase_ram",
          exitCode: -1,
          snippet:
            "java.lang.OutOfMemoryError: Java heap space\n\tat net.minecraft.client.Minecraft.runTick(Minecraft.java:1042)",
        }
      : crashDiagnosis;

  const effectiveUpdate: LauncherUpdateInfo | null =
    active && (devState.update === "available" || devState.update === "updating")
      ? {
          version: "2026.12.9",
          filename: "KenukiMC-Launcher-2026.12.9-windows-x64-setup.exe",
          url: DOWNLOAD_URL,
          sha256: null,
        }
      : availableUpdate;

  const effectiveUpdateProgress: number | null =
    active && devState.update === "updating" ? 64 : updateProgress;

  const effectiveUpdateVersion: string | null =
    active && devState.update === "updating" ? "2026.12.9" : updateVersion;

  return {
    devActive: active,
    devState,
    openDevWindow,
    disableDevMode,
    effectiveSession,
    effectiveStatus,
    effectiveApiReachable,
    effectiveBusy,
    effectiveGameRunning,
    effectiveProgress,
    effectiveError,
    effectiveLastGameCrashed,
    effectiveCrashDiagnosis,
    effectiveUpdate,
    effectiveUpdateProgress,
    effectiveUpdateVersion,
  };
}
