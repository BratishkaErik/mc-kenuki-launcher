import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { CrashDiagnosis, ProgressEvent } from "../../types";

interface UseLaunchParams {
  readyLabel: string;
  launchStartedLabel: string;
  preparingLabel: string;
  pendingLabel: string;
  gameCrashedLabel: (code: number) => string;
  onLaunched: (isoTimestamp: string) => void;
}

export function useLaunch({
  readyLabel,
  launchStartedLabel,
  preparingLabel,
  pendingLabel,
  gameCrashedLabel,
  onLaunched,
}: UseLaunchParams) {
  const [hasOffline, setHasOffline] = useState(false);
  const [launchBusy, setLaunchBusy] = useState(false);
  const [gameRunning, setGameRunning] = useState(false);
  const [stoppingGame, setStoppingGame] = useState(false);
  const [progress, setProgress] = useState<ProgressEvent | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [lastGameCrashed, setLastGameCrashed] = useState(false);
  const [crashDiagnosis, setCrashDiagnosis] = useState<CrashDiagnosis | null>(null);

  useEffect(() => {
    invoke<boolean>("has_offline_client")
      .then((ok) => setHasOffline(ok))
      .catch(() => {});

    invoke<boolean>("is_game_running")
      .then((running) => setGameRunning(running))
      .catch(() => {});

    const unlistenProgress = listen<ProgressEvent>("launcher-progress", (e) => {
      setProgress(e.payload);
    });

    const unlistenExit = listen<number>("launcher-game-exited", (e) => {
      setGameRunning(false);
      setStoppingGame(false);
      if (e.payload !== 0) {
        setLastGameCrashed(true);
        setLaunchError(gameCrashedLabel(e.payload));
        invoke<CrashDiagnosis>("analyze_latest_crash", { exitCode: e.payload })
          .then((diag) => setCrashDiagnosis(diag))
          .catch(() => setCrashDiagnosis(null));
      }
    });

    return () => {
      void unlistenProgress.then((u) => u());
      void unlistenExit.then((u) => u());
    };
  }, [gameCrashedLabel]);

  const play = useCallback(
    async (ramMb: number, connectToServer: boolean) => {
      setLaunchBusy(true);
      setLaunchError(null);
      setLastGameCrashed(false);
      setCrashDiagnosis(null);
      setProgress({
        stage: "java",
        message: readyLabel,
        percent: 2,
      });
      const nowIso = new Date().toISOString();
      try {
        await invoke("sync_and_launch", {
          ramMb,
          connectToServer,
          lastLaunchedAt: nowIso,
        });
        onLaunched(nowIso);
        setHasOffline(true);
        setGameRunning(true);
        setProgress({
          stage: "launch",
          message: launchStartedLabel,
          percent: 100,
        });
      } catch (err) {
        setLaunchError(String(err));
      } finally {
        setLaunchBusy(false);
        setProgress(null);
      }
    },
    [launchStartedLabel, onLaunched, readyLabel]
  );

  const verifyFiles = useCallback(async () => {
    setLaunchBusy(true);
    setLaunchError(null);
    setLastGameCrashed(false);
    setCrashDiagnosis(null);
    setProgress({
      stage: "java",
      message: preparingLabel,
      percent: 2,
      tasks: [
        { id: "java", status: "active", detail: "Проверка" },
        { id: "game", status: "pending", detail: pendingLabel },
        { id: "mods", status: "pending", detail: pendingLabel },
        { id: "launch", status: "pending", detail: pendingLabel },
      ],
    });
    try {
      await invoke("verify_game_files");
      setHasOffline(true);
    } catch (err) {
      setLaunchError(String(err));
    } finally {
      setLaunchBusy(false);
      setProgress(null);
    }
  }, [pendingLabel, preparingLabel]);

  const openGameDir = useCallback(async () => {
    try {
      await invoke("open_game_dir");
    } catch (err) {
      setLaunchError(String(err));
    }
  }, []);

  const openLogsDir = useCallback(async () => {
    try {
      await invoke("open_logs_dir");
    } catch (err) {
      setLaunchError(String(err));
    }
  }, []);

  const stopGame = useCallback(async () => {
    setStoppingGame(true);
    try {
      await invoke("stop_game");
    } catch (err) {
      setStoppingGame(false);
      setLaunchError(String(err));
    }
  }, []);

  const clearLaunchError = useCallback(() => {
    setLaunchError(null);
    setLastGameCrashed(false);
    setCrashDiagnosis(null);
  }, []);

  return {
    hasOffline,
    launchBusy,
    gameRunning,
    stoppingGame,
    progress,
    launchError,
    lastGameCrashed,
    crashDiagnosis,
    play,
    stopGame,
    verifyFiles,
    openGameDir,
    openLogsDir,
    clearLaunchError,
  };
}
