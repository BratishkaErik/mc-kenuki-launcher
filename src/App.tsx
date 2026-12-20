import { useCallback, useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { OverlaySheet, runScreenTransition } from "./components/ui";
import { useAuth } from "./features/auth/useAuth";
import { LoginView } from "./features/auth/LoginView";
import { DevSimulatorWindow } from "./features/dev/DevSimulator";
import { UiKitShowcaseWindow } from "./features/dev/UiKitShowcase";
import { useDevOverrides } from "./features/dev/useDevOverrides";
import { LaunchDock } from "./features/launch/LaunchDock";
import { useLaunch } from "./features/launch/useLaunch";
import { ServerDashboard } from "./features/server/ServerDashboard";
import { NewsReaderSheet } from "./features/server/NewsReaderSheet";
import { useServerFeed } from "./features/server/useServerFeed";
import { SettingsView } from "./features/settings/SettingsView";
import { useSettings } from "./features/settings/useSettings";
import { Atmosphere } from "./features/shell/Atmosphere";
import { Titlebar } from "./features/shell/Titlebar";
import { useDesktopHygiene } from "./features/shell/useDesktopHygiene";
import { useLauncherUpdate } from "./features/shell/useLauncherUpdate";
import { useLauncherCopy } from "./i18n";
import { NewsItem } from "./types";

export default function App() {
  useDesktopHygiene();

  const [showSettings, setShowSettings] = useState(false);
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const isDevWindow =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    window.location.search.includes("dev=1");
  const isUiKitWindow =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    window.location.search.includes("uikit=1");
  const isSettingsWindow =
    typeof window !== "undefined" && window.location.search.includes("settings=1");

  const {
    settings,
    lang,
    activeTheme,
    updateSettings,
    markLaunchedAt,
    openSettingsWindow,
    openUiKitWindow,
  } = useSettings();
  const t = useLauncherCopy(lang);

  const {
    session,
    authReady,
    hasSessionHint,
    authBusy,
    authError,
    login,
    cancelLogin,
    logout,
  } = useAuth();
  const {
    servers,
    status,
    statusChecking,
    apiReachable,
    news,
    appVersion,
    availableUpdate,
    refreshServers,
    refreshAll,
    checkUpdates,
  } = useServerFeed();

  // Immediately re-fetch server list & access flags when auth session changes (login/logout)
  useEffect(() => {
    void refreshServers();
  }, [session?.uuid, refreshServers]);
  const {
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
  } = useLaunch({
    readyLabel: t.readyToPlay,
    launchStartedLabel: t.launchStarted,
    preparingLabel: t.preparingDownload,
    pendingLabel: t.statusPending,
    gameCrashedLabel: t.gameCrashed,
    onLaunched: markLaunchedAt,
  });
  const { updateProgress, updateBytes, updateVersion, updateError, installUpdate } =
    useLauncherUpdate();

  const handleCloseSettings = useCallback(() => setShowSettings(false), []);
  const {
    devActive,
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
  } = useDevOverrides({
    isDevWindow,
    session,
    status,
    apiReachable,
    busy: authBusy || launchBusy,
    gameRunning,
    progress,
    error: authError ?? launchError ?? updateError,
    lastGameCrashed,
    crashDiagnosis,
    availableUpdate,
    updateProgress,
    updateVersion,
    onScenarioChange: handleCloseSettings,
  });

  if (isUiKitWindow) {
    return (
      <MotionConfig reducedMotion="user">
        <UiKitShowcaseWindow />
      </MotionConfig>
    );
  }

  if (isDevWindow) {
    return (
      <MotionConfig reducedMotion="user">
        <DevSimulatorWindow
          onOpenSettingsWindow={() => void openSettingsWindow()}
          onOpenUiKitWindow={() => void openUiKitWindow()}
        />
      </MotionConfig>
    );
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
          onUpdate={updateSettings}
          onOpenGameDir={() => void openGameDir()}
          onOpenLogsDir={() => void openLogsDir()}
          onVerifyFiles={() => void verifyFiles()}
          onCheckUpdates={checkUpdates}
          onOpenDevSimulator={() => void openDevWindow()}
        />
      </MotionConfig>
    );
  }

  // Reveal Tauri window after first frame to prevent initial white flash
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        void getCurrentWindow().show().catch(() => {});
      } catch {
        // Ignore outside Tauri
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // Close Settings overlay on Escape
  useEffect(() => {
    if (!showSettings) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") runScreenTransition("back", () => setShowSettings(false));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSettings]);

  const isBootWaiting = !authReady && !hasSessionHint && !devActive;

  const currentScreen: "boot" | "login" | "main" =
    isBootWaiting ? "boot" : !effectiveSession ? "login" : "main";

  return (
    <MotionConfig reducedMotion="user">
      <div
        onMouseMove={(e) => {
          const nx = e.clientX / window.innerWidth - 0.5;
          const ny = e.clientY / window.innerHeight - 0.5;
          setParallax({ x: nx, y: ny });
        }}
        className="relative flex h-screen w-screen flex-col overflow-hidden text-[var(--text-primary)]"
        style={{ background: "var(--canvas-bg)" }}
      >
        <Atmosphere
          theme={activeTheme}
          dimPanorama={currentScreen !== "login" && !isBootWaiting}
          parallaxOffset={parallax}
        />

        <Titlebar
          session={currentScreen === "boot" ? null : effectiveSession}
          screen={
            selectedNews
              ? "news"
              : showSettings
                ? "settings"
                : currentScreen === "boot"
                  ? "login"
                  : currentScreen
          }
          lang={lang}
          availableUpdate={effectiveUpdate}
          updateProgress={effectiveUpdateProgress}
          devSimActive={devActive}
          onDisableDevSim={disableDevMode}
          labels={t}
          contextAction={
            selectedNews?.url
              ? { label: t.openPortal, onClick: () => void openUrl(selectedNews.url!) }
              : showSettings
                ? {
                    label: t.popOutWindow,
                    onClick: () => {
                      runScreenTransition("back", () => setShowSettings(false));
                      void openSettingsWindow();
                    },
                  }
                : undefined
          }
          onBack={() => {
            if (selectedNews) {
              setSelectedNews(null);
            } else {
              runScreenTransition("back", () => setShowSettings(false));
            }
          }}
          onToggleSettings={(popOut) => {
            if (popOut) {
              runScreenTransition("back", () => setShowSettings(false));
              void openSettingsWindow();
            } else {
              runScreenTransition(showSettings ? "back" : "forward", () =>
                setShowSettings((prev) => !prev),
              );
            }
          }}
          onLogout={() => {
            void logout();
            setShowSettings(false);
            clearLaunchError();
          }}
          onChangeLang={(code) => updateSettings({ language: code })}
          onInstallUpdate={() => void installUpdate(effectiveUpdate)}
        />

        <div className="vt-page-stage relative flex min-h-0 flex-1 flex-col">
          {currentScreen === "login" && (
            <main className="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-4 pt-1">
              <LoginView
                busy={effectiveBusy}
                status={effectiveStatus}
                error={effectiveError}
                labels={t}
                onLogin={() => void login()}
                onCancel={cancelLogin}
              />
            </main>
          )}

          {currentScreen === "main" && !showSettings && (
            <div className="relative z-10 flex min-h-0 flex-1 flex-col">
              <main className="flex min-h-0 flex-1 flex-col px-6 pb-4 pt-1">
                <ServerDashboard
                  skipEnterAnim={hasSessionHint}
                  servers={servers}
                  status={effectiveStatus}
                  statusChecking={statusChecking}
                  apiReachable={effectiveApiReachable}
                  news={news}
                  lang={lang}
                  labels={t}
                  onRetryStatus={refreshAll}
                  onRefreshServers={refreshServers}
                  onSelectNews={(item) => setSelectedNews(item)}
                />
              </main>
              <LaunchDock
                busy={effectiveBusy}
                gameRunning={effectiveGameRunning}
                stoppingGame={stoppingGame}
                serverOnline={Boolean(effectiveStatus?.online)}
                apiReachable={effectiveApiReachable || Boolean(effectiveStatus)}
                hasOfflineClient={hasOffline || (devActive && devState.server === "unreachable")}
                lastLaunchedAt={settings.lastLaunchedAt}
                lang={lang}
                progress={effectiveProgress}
                error={effectiveError}
                lastGameCrashed={effectiveLastGameCrashed}
                crashDiagnosis={effectiveCrashDiagnosis}
                currentRamMb={settings.ramMb}
                labels={t}
                onPlay={(connect) => void play(settings.ramMb, connect)}
                onStopGame={() => void stopGame()}
                onInstallClient={() => void verifyFiles()}
                onRepairRetry={() => void play(settings.ramMb, Boolean(effectiveStatus?.online))}
                onIncreaseRamAndLaunch={(nextRamMb) => {
                  updateSettings({ ramMb: nextRamMb });
                  void play(nextRamMb, Boolean(effectiveStatus?.online));
                }}
                onOpenLogsDir={() => void openLogsDir()}
                onDismissError={clearLaunchError}
              />
            </div>
          )}

          {effectiveSession && showSettings && (
            <main className="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-4 pt-1">
              <SettingsView
                settings={settings}
                session={effectiveSession}
                appVersion={appVersion}
                busy={effectiveBusy}
                lang={lang}
                labels={t}
                onUpdate={updateSettings}
                onOpenGameDir={() => void openGameDir()}
                onOpenLogsDir={() => void openLogsDir()}
                onVerifyFiles={() => {
                  runScreenTransition("back", () => setShowSettings(false));
                  void verifyFiles();
                }}
                onCheckUpdates={checkUpdates}
                onOpenDevSimulator={() => void openDevWindow()}
              />
            </main>
          )}

          <OverlaySheet
            open={Boolean(selectedNews)}
            onClose={() => setSelectedNews(null)}
          >
            {selectedNews && <NewsReaderSheet item={selectedNews} lang={lang} />}
          </OverlaySheet>
        </div>

        {/* In-App Self-Update Scene (full-window frosted backdrop so Atmosphere flows seamlessly across Titlebar) */}
        <AnimatePresence>
          {effectiveUpdateProgress !== null && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 px-8 pt-12 text-center backdrop-blur-2xl"
              style={{
                background: "color-mix(in oklab, var(--canvas-bg) 52%, transparent)",
              }}
            >
              <motion.div
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                className="grid h-[76px] w-[76px] place-items-center rounded-[20px] p-2.5"
                style={{
                  background:
                    "linear-gradient(135deg, rgba(var(--accent-rgb), 0.18), rgba(var(--accent2-rgb), 0.12))",
                  border: "1.5px solid rgba(var(--accent-rgb), 0.45)",
                  boxShadow: "0 18px 42px -10px rgba(var(--accent-rgb), 0.5)",
                }}
              >
                <img
                  src="/icon.png"
                  alt="KenukiMC"
                  className="h-full w-full rounded-xl object-contain"
                />
              </motion.div>

              <div className="flex flex-col gap-1">
                <h2 className="text-[20px] font-bold leading-7 tracking-tight text-[var(--text-primary)]">
                  {t.updatingTitle(effectiveUpdateVersion ?? "")}
                </h2>
                <p className="tabular-nums text-[12px] font-medium text-[var(--text-secondary)]">
                  {effectiveUpdateProgress >= 100
                    ? t.updatingRestarting
                    : updateBytes && updateBytes.total > 0
                      ? `${(updateBytes.done / (1024 * 1024)).toFixed(1)} / ${(updateBytes.total / (1024 * 1024)).toFixed(1)} МБ   ${effectiveUpdateProgress}%`
                      : `${effectiveUpdateProgress}%`}
                </p>
              </div>

              <div className="h-2 w-full max-w-[300px] overflow-hidden rounded-full bg-[var(--control-bg)]">
                <div
                  className="h-full rounded-full transition-[width] duration-150 ease-out"
                  style={{
                    width: `${effectiveUpdateProgress}%`,
                    background: "linear-gradient(90deg, var(--accent), var(--accent-2))",
                  }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
