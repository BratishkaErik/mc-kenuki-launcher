import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  CheckCircle2,
  FolderOpen,
  LogIn,
  LogOut,
  Play,
  RefreshCw,
  Settings,
  SlidersHorizontal,
} from "lucide-react";

interface LauncherSession {
  accessToken: string;
  uuid: string;
  dashedUuid: string;
  username: string;
  skinUrl: string | null;
  skinModel: string;
  capeUrl: string | null;
  expiresAt: string;
}

interface ProgressEvent {
  stage: string;
  message: string;
  percent: number;
}

interface ServerStatus {
  online: boolean;
  playersOnline: number;
  maxPlayers: number;
  tps: number;
  minecraftVersion: string;
  loaderVersion: string;
}

export default function App() {
  const [session, setSession] = useState<LauncherSession | null>(null);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [ramMb, setRamMb] = useState<number>(4096);
  const [busy, setBusy] = useState<boolean>(false);
  const [progress, setProgress] = useState<ProgressEvent>({
    stage: "idle",
    message: "Готов к запуску",
    percent: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState<boolean>(false);

  useEffect(() => {
    invoke<LauncherSession | null>("get_saved_session")
      .then((saved) => setSession(saved))
      .catch(() => {});

    invoke<number>("get_ram_mb")
      .then((mb) => setRamMb(mb))
      .catch(() => {});

    fetch("https://mc.kenuki.dev/api/server/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setStatus(data);
      })
      .catch(() => {});

    const unlistenPromise = listen<ProgressEvent>("launcher-progress", (e) => {
      setProgress(e.payload);
    });

    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  const handleLogin = async () => {
    setBusy(true);
    setError(null);
    setProgress({
      stage: "auth",
      message: "Ожидание авторизации в браузере…",
      percent: 15,
    });
    try {
      const nextSession = await invoke<LauncherSession>("login_with_sso");
      setSession(nextSession);
      setProgress({
        stage: "idle",
        message: `Вы вошли как ${nextSession.username}`,
        percent: 100,
      });
    } catch (err) {
      setError(String(err));
      setProgress({ stage: "idle", message: "Ошибка входа", percent: 0 });
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await invoke("logout_session");
    setSession(null);
    setProgress({ stage: "idle", message: "Вы вышли из аккаунта", percent: 0 });
  };

  const handlePlay = async () => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await invoke("save_ram_mb", { ramMb });
      await invoke("sync_and_launch", { ramMb });
      setProgress({
        stage: "running",
        message: "Minecraft запущен",
        percent: 100,
      });
    } catch (err) {
      setError(String(err));
      setProgress({ stage: "idle", message: "Ошибка запуска", percent: 0 });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenGameDir = async () => {
    try {
      await invoke("open_game_dir");
    } catch (err) {
      setError(String(err));
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between p-6">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 font-bold text-emerald-300">
            K
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              KenukiMC Launcher
            </h1>
            <p className="text-xs text-slate-400">
              NeoForge {status?.loaderVersion || "21.1.209"} · Minecraft{" "}
              {status?.minecraftVersion || "1.21.1"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleOpenGameDir()}
            title="Открыть папку игры"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#111520] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <FolderOpen className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            title="Настройки"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#111520] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="my-6 flex flex-1 flex-col justify-center gap-5">
        {/* Server Status Strip */}
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#111520]/90 px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                status?.online ? "bg-emerald-400" : "bg-slate-500"
              }`}
            />
            <span className="font-medium text-white">mc.kenuki.dev</span>
          </div>
          <div className="text-xs tabular-nums text-slate-400">
            {status?.online
              ? `${status.playersOnline} / ${status.maxPlayers} игроков · ${status.tps.toFixed(1)} TPS`
              : "Статус недоступен"}
          </div>
        </div>

        {/* Account Card */}
        <section className="rounded-2xl border border-white/10 bg-[#111520]/90 p-5">
          {session ? (
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-lg font-bold text-emerald-300">
                  {session.username.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-white">
                      {session.username}
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  </div>
                  <p className="font-mono text-xs text-slate-400">
                    {session.dashedUuid}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Выйти</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Авторизация Kenuki SSO
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Войдите через sso.kenuki.dev для запуска игры и синхронизации скина.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogin()}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                <span>Войти через SSO</span>
              </button>
            </div>
          )}
        </section>

        {/* Settings Panel */}
        {showSettings && (
          <section className="rounded-2xl border border-white/10 bg-[#111520]/90 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
                <span>Выделение оперативной памяти (JVM -Xmx)</span>
              </div>
              <span className="font-mono text-sm font-bold text-emerald-400">
                {(ramMb / 1024).toFixed(1)} ГБ ({ramMb} МБ)
              </span>
            </div>
            <input
              type="range"
              min={2048}
              max={16384}
              step={512}
              value={ramMb}
              onChange={(e) => {
                const next = Number(e.target.value);
                setRamMb(next);
                void invoke("save_ram_mb", { ramMb: next });
              }}
              className="mt-3 w-full accent-emerald-500"
            />
          </section>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}
      </main>

      {/* Footer Launch Bar */}
      <footer className="space-y-3">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
            <span>{progress.message}</span>
            <span className="tabular-nums">{progress.percent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-[width] duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          disabled={!session || busy}
          onClick={() => void handlePlay()}
          className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 py-3.5 text-base font-bold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
        >
          {busy ? (
            <RefreshCw className="h-5 w-5 animate-spin" />
          ) : (
            <Play className="h-5 w-5" />
          )}
          <span>{busy ? "Подготовка…" : "Играть на KenukiMC"}</span>
        </button>
      </footer>
    </div>
  );
}
