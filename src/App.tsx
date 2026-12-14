import { useCallback, useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useAuth } from "./features/auth/useAuth";
import { LoginView } from "./features/auth/LoginView";
import { DevSimulatorWindow } from "./features/dev/DevSimulator";
import { useDevOverrides } from "./features/dev/useDevOverrides";
import { LaunchDock } from "./features/launch/LaunchDock";
import { useLaunch } from "./features/launch/useLaunch";
import { ServerDashboard } from "./features/server/ServerDashboard";
import { useServerFeed } from "./features/server/useServerFeed";
import { SettingsView } from "./features/settings/SettingsView";
import { useSettings } from "./features/settings/useSettings";
import { Atmosphere } from "./features/shell/Atmosphere";
import { Titlebar } from "./features/shell/Titlebar";
import { useDesktopHygiene } from "./features/shell/useDesktopHygiene";
import { useLauncherUpdate } from "./features/shell/useLauncherUpdate";
import { useLauncherCopy } from "./i18n";

export default function App() {
  useDesktopHygiene();

  const [showSettings, setShowSettings] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const isDevWindow =
    import.meta.env.DEV &&
    typeof window !== "undefined" &&
    window.location.search.includes("dev=1");
  const isSettingsWindow =
    typeof window !== "undefined" && window.location.search.includes("settings=1");

  const {
    settings,
    lang,
    activeTheme,
    updateSettings,
    markLaunchedAt,
    openSettingsWindow,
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
    progress,
    launchError,
    lastGameCrashed,
    play,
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
  const { updateProgress, updateError, installUpdate } = useLauncherUpdate();

  const handleCloseSettings = useCallback(() => setShowSettings(false), []);
  const {
    devScenario,
    openDevWindow,
    effectiveSession,
    effectiveStatus,
    effectiveBusy,
    effectiveProgress,
    effectiveError,
    effectiveUpdate,
  } = useDevOverrides({
    isDevWindow,
    session,
    status,
    busy: authBusy || launchBusy,
    progress,
    error: authError ?? launchError ?? updateError,
    availableUpdate,
    onScenarioChange: handleCloseSettings,
  });

  if (isDevWindow) {
    return (
      <MotionConfig reducedMotion="user">
        <DevSimulatorWindow onOpenSettingsWindow={() => void openSettingsWindow()} />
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

  const isBootWaiting = !authReady && !hasSessionHint && devScenario === "real";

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
          updateProgress={updateProgress}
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
          <main className="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-4 pt-1">
            <AnimatePresence mode="wait">
              {currentScreen === "login" && (
                <LoginView
                  key="login"
                  busy={effectiveBusy}
                  status={effectiveStatus}
                  error={effectiveError}
                  labels={t}
                  onLogin={() => void login()}
                  onCancel={cancelLogin}
                />
              )}

              {currentScreen === "main" && (
                <ServerDashboard
                  key="main"
                  skipEnterAnim={hasSessionHint}
                  status={effectiveStatus}
                  statusChecking={statusChecking}
                  news={news}
                  lastLaunchedAt={settings.lastLaunchedAt}
                  lang={lang}
                  labels={t}
                  onRetryStatus={refreshAll}
                />
              )}
            </AnimatePresence>
          </main>

          {currentScreen === "main" && (
            <LaunchDock
              busy={effectiveBusy}
              serverOnline={Boolean(effectiveStatus?.online)}
              apiReachable={apiReachable || Boolean(effectiveStatus)}
              hasOfflineClient={hasOffline || (import.meta.env.DEV && devScenario === "offline")}
              progress={effectiveProgress}
              error={effectiveError}
              lastGameCrashed={lastGameCrashed}
              labels={t}
              onPlay={(connect) => void play(settings.ramMb, connect)}
              onInstallClient={() => void verifyFiles()}
              onRepairRetry={() => void play(settings.ramMb, Boolean(effectiveStatus?.online))}
              onOpenLogsDir={() => void openLogsDir()}
              onDismissError={clearLaunchError}
            />
          )}

          {/* Pre-warmed Settings Overlay Sheet (keeps frosted blur with zero first-open stutter) */}
          {effectiveSession && (
            <motion.div
              initial={false}
              animate={showSettings ? "open" : "closed"}
              variants={{
                open: {
                  opacity: 1,
                  visibility: "visible",
                  pointerEvents: "auto" as const,
                },
                closed: {
                  opacity: 0,
                  pointerEvents: "none" as const,
                  transitionEnd: { visibility: "hidden" as const },
                },
              }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              aria-hidden={!showSettings}
              className="absolute inset-0 z-30 flex flex-col bg-black/28 px-6 pb-4 pt-1 backdrop-blur-[3px] will-change-[opacity]"
            >
              <motion.div
                initial={false}
                animate={
                  showSettings
                    ? { opacity: 1, scale: 1, y: 0 }
                    : { opacity: 0, scale: 0.97, y: 8 }
                }
                transition={{ type: "spring", stiffness: 480, damping: 34 }}
                className="flex min-h-0 flex-1 flex-col will-change-transform"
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
                  onVerifyFiles={() => {
                    setShowSettings(false);
                    void verifyFiles();
                  }}
                  onCheckUpdates={checkUpdates}
                  onOpenDevSimulator={
                    import.meta.env.DEV ? () => void openDevWindow() : undefined
                  }
                />
              </motion.div>
            </motion.div>
          )}
        </div>
      </div>
    </MotionConfig>
  );
}
