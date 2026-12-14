import { useCallback, useState } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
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

  const { session, authBusy, authError, login, cancelLogin, logout } = useAuth();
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

  const currentScreen: "login" | "main" | "settings" = !effectiveSession
    ? "login"
    : showSettings
      ? "settings"
      : "main";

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
          dimPanorama={currentScreen !== "login"}
          parallaxOffset={parallax}
        />

        <Titlebar
          session={effectiveSession}
          screen={currentScreen}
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

            {currentScreen === "settings" && (
              <SettingsView
                key="settings"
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
            )}

            {currentScreen === "main" && (
              <ServerDashboard
                key="main"
                status={effectiveStatus}
                statusChecking={statusChecking}
                news={news}
                lastLaunchedAt={settings.lastLaunchedAt}
                lang={lang}
                error={effectiveError}
                lastGameCrashed={lastGameCrashed}
                labels={t}
                onRetryStatus={refreshAll}
                onRepairRetry={() => void play(settings.ramMb, Boolean(effectiveStatus?.online))}
                onOpenLogsDir={() => void openLogsDir()}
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
            labels={t}
            onPlay={(connect) => void play(settings.ramMb, connect)}
            onInstallClient={() => void verifyFiles()}
          />
        )}
      </div>
    </MotionConfig>
  );
}
