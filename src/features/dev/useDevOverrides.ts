import { useCallback, useEffect, useMemo, useState } from "react";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { DOWNLOAD_URL } from "../../config";
import {
  LauncherSession,
  LauncherUpdateInfo,
  ProgressEvent,
  ServerStatus,
} from "../../types";
import { DEV_CHANNEL_NAME, DevScenario, ProfileButtonVariant } from "./DevSimulator";

interface DevOverrideInputs {
  isDevWindow: boolean;
  session: LauncherSession | null;
  status: ServerStatus | null;
  busy: boolean;
  progress: ProgressEvent | null;
  error: string | null;
  availableUpdate: LauncherUpdateInfo | null;
  onScenarioChange: () => void;
}

export function useDevOverrides({
  isDevWindow,
  session,
  status,
  busy,
  progress,
  error,
  availableUpdate,
  onScenarioChange,
}: DevOverrideInputs) {
  const [devScenario, setDevScenario] = useState<DevScenario>("real");
  const [profileVariant, setProfileVariant] = useState<ProfileButtonVariant>("b_pill");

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
        width: 350,
        height: 455,
        minWidth: 310,
        minHeight: 380,
        resizable: true,
        alwaysOnTop: true,
      });
    } catch {
      // Ignore outside Tauri
    }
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
      e: MessageEvent<{ scenario?: DevScenario; profileVariant?: ProfileButtonVariant }>
    ) => {
      if (e.data?.scenario) {
        setDevScenario(e.data.scenario);
        onScenarioChange();
      }
      if (e.data?.profileVariant) {
        setProfileVariant(e.data.profileVariant);
      }
    };

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      ch.close();
    };
  }, [isDevWindow, onScenarioChange, openDevWindow]);

  const effectiveSession: LauncherSession | null = useMemo(() => {
    if (!import.meta.env.DEV || devScenario === "real") return session;
    if (devScenario === "login") return null;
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
    import.meta.env.DEV && devScenario === "error"
      ? "SHA-256 mismatch for authlib-injector.jar: expected bab07152..., got 3bc9ebdc..."
      : error;

  const effectiveUpdate: LauncherUpdateInfo | null =
    import.meta.env.DEV && devScenario === "update"
      ? {
          version: "2026.12.9",
          filename: "KenukiMC-Launcher-2026.12.9-windows-x64-setup.exe",
          url: DOWNLOAD_URL,
          sha256: null,
        }
      : availableUpdate;

  return {
    devScenario,
    profileVariant,
    openDevWindow,
    effectiveSession,
    effectiveStatus,
    effectiveBusy,
    effectiveProgress,
    effectiveError,
    effectiveUpdate,
  };
}
