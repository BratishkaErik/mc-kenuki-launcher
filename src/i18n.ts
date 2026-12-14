import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import { useEffect, useMemo } from "react";
import ru from "./locales/ru.json";
import en from "./locales/en.json";

export type LangCode = "ru" | "en";

export const LANGUAGE_OPTIONS: { code: LangCode; label: string }[] = [
  { code: "ru", label: "Русский" },
  { code: "en", label: "English" },
];

export function resolveLanguage(pref: string): LangCode {
  if (pref === "ru" || pref === "en") return pref;
  const nav = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "en";
  if (nav.startsWith("ru") || nav.startsWith("uk") || nav.startsWith("kk") || nav.startsWith("be")) {
    return "ru";
  }
  return "en";
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      ru: { translation: ru },
      en: { translation: en },
    },
    lng: "ru",
    fallbackLng: "en",
    interpolation: {
      escapeValue: false,
    },
  });
}

export function useLauncherCopy(lang: LangCode) {
  const { t, i18n: instance } = useTranslation();

  useEffect(() => {
    if (instance.language !== lang) {
      void instance.changeLanguage(lang);
    }
  }, [instance, lang]);

  return useMemo(() => {
    const tr = instance.getFixedT(lang);
    return {
      welcomeTitle: tr("welcomeTitle"),
      welcomeSub: tr("welcomeSub"),
      signInBtn: tr("signInBtn"),
      waitingBrowser: tr("waitingBrowser"),
      cancel: tr("cancel"),
      onlineLine: (online: number, max: number) => tr("onlineLine", { online, max }),
      onlineBadge: (online: number, max: number) => tr("onlineBadge", { online, max }),
      serverOffline: tr("serverOffline"),
      serverStatusOffline: tr("serverStatusOffline"),
      serverOfflineSub: tr("serverOfflineSub"),
      retry: tr("retry"),
      worldMap: tr("worldMap"),
      portal: tr("portal"),
      nowPlaying: tr("nowPlaying"),
      playersCount: (count: number) => tr("playersCount", { count }),
      emptyServer: tr("emptyServer"),
      lastLaunch: tr("lastLaunch"),
      neverLaunched: tr("neverLaunched"),
      newsHeading: tr("newsHeading"),
      newsEmpty: tr("newsEmpty"),
      readyToPlay: tr("readyToPlay"),
      readySub: tr("readySub"),
      firstRunTitle: tr("firstRunTitle"),
      firstRunSub: tr("firstRunSub"),
      installClient: tr("installClient"),
      preparingDownload: tr("preparingDownload"),
      offlineMode: tr("offlineMode"),
      offlineSub: tr("offlineSub"),
      offlineNoClient: tr("offlineNoClient"),
      playKenuki: tr("playKenuki"),
      playNoServer: tr("playNoServer"),
      playNoServerHint: tr("playNoServerHint"),
      details: tr("details"),
      parallelTasks: tr("parallelTasks"),
      taskJava: tr("taskJava"),
      taskGame: tr("taskGame"),
      taskMods: tr("taskMods"),
      taskLaunch: tr("taskLaunch"),
      statusPending: tr("statusPending"),
      statusDone: tr("statusDone"),
      profileOnSite: tr("profileOnSite"),
      signOut: tr("signOut"),
      backToLaunch: tr("backToLaunch"),
      popOutWindow: tr("popOutWindow"),
      ramTitle: tr("ramTitle"),
      themeTitle: tr("themeTitle"),
      themeAuto: tr("themeAuto"),
      themeDark: tr("themeDark"),
      themeLight: tr("themeLight"),
      paletteTitle: tr("paletteTitle"),
      paletteAuto: tr("paletteAuto"),
      paletteEmerald: tr("paletteEmerald"),
      paletteAmber: tr("paletteAmber"),
      paletteAmethyst: tr("paletteAmethyst"),
      langTitle: tr("langTitle"),
      gameFilesTitle: tr("gameFilesTitle"),
      openFolder: tr("openFolder"),
      verifyFiles: tr("verifyFiles"),
      diagnosticsTitle: tr("diagnosticsTitle"),
      diagnosticsHint: tr("diagnosticsHint"),
      openLogs: tr("openLogs"),
      diagReport: tr("diagReport"),
      trayCheckbox: tr("trayCheckbox"),
      playerIdLabel: tr("playerIdLabel"),
      copy: tr("copy"),
      copied: tr("copied"),
      copyPlayerId: tr("copyPlayerId"),
      updatingTitle: (ver: string) => tr("updatingTitle", { ver }),
      updatingRestarting: tr("updatingRestarting"),
      versionLabel: tr("versionLabel"),
      errTitleIntegrity: tr("errTitleIntegrity"),
      errTitleGeneric: tr("errTitleGeneric"),
      errBodyIntegrity: tr("errBodyIntegrity"),
      errRepairRetry: tr("errRepairRetry"),
      errTechDetails: tr("errTechDetails"),
      gameCrashed: (code: number) => tr("gameCrashed", { code }),
      launchStarted: tr("launchStarted"),
      openLogsFolder: tr("openLogsFolder"),
      updateAvailable: (ver: string) => tr("updateAvailable", { ver }),
      updateInstall: tr("updateInstall"),
      updateDownloading: (pct: number) => tr("updateDownloading", { pct }),
      checkUpdates: tr("checkUpdates"),
      checkingUpdates: tr("checkingUpdates"),
      upToDate: tr("upToDate"),
      downloadDetailsTitle: tr("downloadDetailsTitle"),
      networkSpeedLabel: tr("networkSpeedLabel"),
      diskVerifyLabel: tr("diskVerifyLabel"),
      activeThreadsLabel: tr("activeThreadsLabel"),
      etaSec: (s: number) => tr("etaSec", { s }),
      etaMin: (m: number) => tr("etaMin", { m }),
      etaMinSec: (m: number, s: number) => tr("etaMinSec", { m, s }),
      gameRunningTitle: tr("gameRunningTitle"),
      gameRunningSub: tr("gameRunningSub"),
      stopGame: tr("stopGame"),
      stoppingGame: tr("stoppingGame"),
      openPortal: tr("openPortal"),
      copyReport: tr("copyReport"),
      reportCopied: tr("reportCopied"),
      crashOutOfMemoryTitle: tr("crashOutOfMemoryTitle"),
      crashOutOfMemoryBody: tr("crashOutOfMemoryBody"),
      crashIncreaseRamBtn: (gb: number) => tr("crashIncreaseRamBtn", { gb }),
      crashModConflictTitle: tr("crashModConflictTitle"),
      crashModConflictBody: tr("crashModConflictBody"),
      crashGraphicsTitle: tr("crashGraphicsTitle"),
      crashGraphicsBody: tr("crashGraphicsBody"),
      crashJavaTitle: tr("crashJavaTitle"),
      crashJavaBody: tr("crashJavaBody"),
      crashUnknownTitle: (code: number) => tr("crashUnknownTitle", { code }),
      crashUnknownBody: tr("crashUnknownBody"),
      settingsGroupGame: tr("settingsGroupGame"),
      settingsGroupAppearance: tr("settingsGroupAppearance"),
      settingsGroupSystem: tr("settingsGroupSystem"),
      serverOnlineStatus: tr("serverOnlineStatus"),
      onlineFraction: (online: number, max: number) => tr("onlineFraction", { online, max }),
    };
  }, [instance, lang, t]);
}

export default i18n;
