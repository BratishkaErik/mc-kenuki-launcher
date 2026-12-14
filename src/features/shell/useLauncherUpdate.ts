import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { LauncherUpdateInfo } from "../../types";

export function useLauncherUpdate() {
  const [updateProgress, setUpdateProgress] = useState<number | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);

  useEffect(() => {
    const unlisten = listen<number>("launcher-update-progress", (e) => {
      setUpdateProgress(e.payload);
    });
    return () => {
      void unlisten.then((u) => u());
    };
  }, []);

  const installUpdate = useCallback(async (update: LauncherUpdateInfo | null) => {
    if (!update) return;
    setUpdateProgress(0);
    setUpdateError(null);
    try {
      await invoke("download_and_run_update", {
        url: update.url,
        sha256: update.sha256 ?? null,
        filename: update.filename,
      });
    } catch (err) {
      setUpdateProgress(null);
      setUpdateError(String(err));
    }
  }, []);

  return { updateProgress, updateError, installUpdate };
}
