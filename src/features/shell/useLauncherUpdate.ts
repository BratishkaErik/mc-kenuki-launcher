import { useCallback, useState } from "react";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import { LauncherUpdateInfo } from "../../types";

export interface UpdateBytesState {
  done: number;
  total: number;
}

export function useLauncherUpdate() {
  const [updateProgress, setUpdateProgress] = useState<number | null>(null);
  const [updateBytes, setUpdateBytes] = useState<UpdateBytesState | null>(null);
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const installUpdate = useCallback(async (updateInfo: LauncherUpdateInfo | null) => {
    if (!updateInfo) return;
    setUpdateProgress(0);
    setUpdateBytes(null);
    setUpdateVersion(updateInfo.version);
    setUpdateError(null);

    try {
      const update = await check();
      if (!update) {
        setUpdateProgress(null);
        setUpdateVersion(null);
        return;
      }

      let totalBytes = 0;
      let downloadedBytes = 0;

      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          totalBytes = event.data.contentLength ?? 0;
          setUpdateBytes({ done: 0, total: totalBytes });
        } else if (event.event === "Progress") {
          downloadedBytes += event.data.chunkLength;
          const pct =
            totalBytes > 0
              ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100))
              : 50;
          setUpdateProgress(pct);
          setUpdateBytes({ done: downloadedBytes, total: totalBytes });
        } else if (event.event === "Finished") {
          setUpdateProgress(100);
        }
      });

      await relaunch();
    } catch (err) {
      setUpdateProgress(null);
      setUpdateBytes(null);
      setUpdateVersion(null);
      setUpdateError(String(err));
    }
  }, []);

  return { updateProgress, updateBytes, updateVersion, updateError, installUpdate };
}
