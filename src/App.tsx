import { useCallback, useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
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
    status,
    statusChecking,
    apiReachable,
    news,
    appVersion,
    availableUpdate,
    refreshAll,
    checkUpdates,
  } = useServerFeed();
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
          onBack={() => {}}
          onUpdate={updateSettings}
          onOpenGameDir={() => void openGameDir()}
          onOpenLogsDir={() => void openLogsDir()}
          onVerifyFiles={() => void verifyFiles()}
          onCheckUpdates={checkUpdates}
          onOpenDevSimulator={import.meta.env.DEV ? () => void openDevWindow() : undefined}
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
      if (e.key === "Escape") setShowSettings(false);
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
        style={{ background: "var(--win-bg)" }}
      >
        <Atmosphere
          theme={activeTheme}
          dimPanorama={currentScreen !== "login" && !isBootWaiting}
          parallaxOffset={parallax}
        />

        <Titlebar
          session={currentScreen === "boot" ? null : effectiveSession}
          screen={showSettings ? "settings" : currentScreen === "boot" ? "login" : currentScreen}
          lang={lang}
          availableUpdate={effectiveUpdate}
          updateProgress={effectiveUpdateProgress}
          labels={t}
          onToggleSettings={(popOut) => {
            if (popOut) {
              setShowSettings(false);
              void openSettingsWindow();
            } else {
              setShowSettings((prev) => !prev);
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

        <div className="relative flex min-h-0 flex-1 flex-col">
          <AnimatePresence mode="popLayout" initial={false}>
            {currentScreen === "login" && (
              <motion.main
                key="login"
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ duration: 0.17, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-4 pt-1"
              >
                <LoginView
                  busy={effectiveBusy}
                  status={effectiveStatus}
                  error={effectiveError}
                  labels={t}
                  onLogin={() => void login()}
                  onCancel={cancelLogin}
                />
              </motion.main>
            )}

            {currentScreen === "main" && !showSettings && (
              <motion.div
                key="main"
                initial={hasSessionHint ? false : { opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ duration: 0.17, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 flex min-h-0 flex-1 flex-col"
              >
                <main className="flex min-h-0 flex-1 flex-col px-6 pb-4 pt-1">
                  <ServerDashboard
                    skipEnterAnim={hasSessionHint}
                    status={effectiveStatus}
                    statusChecking={statusChecking}
                    apiReachable={effectiveApiReachable}
                    news={news}
                    lang={lang}
                    labels={t}
                    onRetryStatus={refreshAll}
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
              </motion.div>
            )}

            {effectiveSession && showSettings && (
              <motion.main
                key="settings"
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ duration: 0.17, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-4 pt-1"
              >
                <SettingsView
                  settings={settings}
                  session={effectiveSession}
                  appVersion={appVersion}
                  busy={effectiveBusy}
                  lang={lang}
                  labels={t}
                  onBack={() => setShowSettings(false)}
                  onPopOut={() => {
                    setShowSettings(false);
                    void openSettingsWindow();
                  }}
                  onUpdate={updateSettings}
                  onOpenGameDir={() => void openGameDir()}
                  onOpenLogsDir={() => void openLogsDir()}
                  onVerifyFiles={() => {
                    setShowSettings(false);
                    void verifyFiles();
                  }}
                  onCheckUpdates={checkUpdates}
                  onOpenDevSimulator={
                    import.meta.env.DEV ? () => void openDevWindow() : undefined
                  }
                />
              </motion.main>
            )}
          </AnimatePresence>

          {/* News Reader Overlay Sheet */}
          <AnimatePresence>
            {selectedNews && (
              <div className="absolute inset-0 z-30 flex flex-col bg-black/40 px-6 pb-4 pt-1">
                <NewsReaderSheet
                  item={selectedNews}
                  lang={lang}
                  labels={t}
                  onBack={() => setSelectedNews(null)}
                />
              </div>
            )}
          </AnimatePresence>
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
                background: "color-mix(in oklab, var(--win-bg) 52%, transparent)",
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

              <div className="h-2 w-full max-w-[300px] overflow-hidden rounded-full bg-[var(--pill-bg)]">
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
