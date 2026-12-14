import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ArrowDownToLine, ChevronDown, Globe, LogOut, Minus, Settings, User, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { PROFILE_URL } from "../../config";
import { LANGUAGE_OPTIONS, LangCode } from "../../i18n";
import { LauncherSession, LauncherUpdateInfo } from "../../types";
import { SkinHead } from "../auth/SkinHead";
import { ProfileButtonVariant } from "../dev/DevSimulator";

interface TitlebarProps {
  session: LauncherSession | null;
  screen: "login" | "main" | "settings";
  lang: LangCode;
  availableUpdate: LauncherUpdateInfo | null;
  updateProgress: number | null;
  profileVariant?: ProfileButtonVariant;
  labels: {
    profileOnSite: string;
    signOut: string;
    updateAvailable: (ver: string) => string;
    updateInstall: string;
    updateDownloading: (pct: number) => string;
  };
  onToggleSettings: (popOut?: boolean) => void;
  onLogout: () => void;
  onChangeLang: (code: LangCode) => void;
  onInstallUpdate: () => void;
}

export function Titlebar({
  session,
  screen,
  lang,
  availableUpdate,
  updateProgress,
  profileVariant = "b_pill",
  labels,
  onToggleSettings,
  onLogout,
  onChangeLang,
  onInstallUpdate,
}: TitlebarProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
        setLangOpen(false);
        setUpdateOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
        setLangOpen(false);
        setUpdateOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const currentLangLabel = LANGUAGE_OPTIONS.find((l) => l.code === lang)?.label ?? "English";

  const handleMinimize = () => {
    try {
      void getCurrentWindow().minimize();
    } catch {
      // Ignore outside Tauri
    }
  };

  const handleClose = () => {
    try {
      void getCurrentWindow().close();
    } catch {
      // Ignore outside Tauri
    }
  };

  return (
    <header
      data-tauri-drag-region
      className="relative z-40 flex h-12 shrink-0 items-center justify-between px-4 pl-[18px] select-none"
    >
      {/* Brand */}
      <div data-tauri-drag-region className="flex items-center gap-2.5">
        <img
          src="/icon.png"
          alt="KenukiMC"
          className="h-[26px] w-[26px] rounded-lg object-cover shadow-sm"
        />
        <span className="text-[14px] font-bold tracking-tight text-[var(--text-primary)]">
          KenukiMC
        </span>
      </div>

      {/* Right Controls */}
      <div ref={menuRef} className="flex items-center gap-1.5">
        {/* Language Picker on Login Screen */}
        {screen === "login" && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setUpdateOpen(false);
                setLangOpen((prev) => !prev);
              }}
              className="inline-flex h-[30px] items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--pill-hover)]"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>{currentLangLabel}</span>
              <ChevronDown className="h-3 w-3 text-[var(--text-secondary)]" />
            </button>

            <AnimatePresence>
              {langOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 420, damping: 30 }}
                  className="absolute right-0 top-[calc(100%+8px)] z-50 min-w-[160px] rounded-xl border border-[var(--win-border)] p-1.5 shadow-2xl"
                  style={{ background: "var(--win-popover)" }}
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => {
                        onChangeLang(opt.code);
                        setLangOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors duration-150 hover:bg-[var(--pill-hover)] ${
                        opt.code === lang
                          ? "font-semibold text-[var(--accent-text)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Authenticated Profile Pill & Settings */}
        {screen !== "login" && session && (
          <>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setLangOpen(false);
                  setUpdateOpen(false);
                  setProfileOpen((prev) => !prev);
                }}
                className={
                  profileVariant === "a_ghost"
                    ? `group inline-flex h-[30px] items-center gap-2 rounded-lg px-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 ${
                        profileOpen ? "bg-[var(--pill-hover)]" : "hover:bg-[var(--pill-hover)]"
                      }`
                    : profileVariant === "c_aura"
                      ? `group inline-flex h-[30px] items-center gap-2 rounded-xl border px-2 text-[13px] font-semibold text-[var(--text-primary)] transition-all duration-150 active:scale-[0.97] ${
                          profileOpen
                            ? "border-[var(--pill-active-border)] bg-[var(--pill-hover)]"
                            : "border-[var(--win-border)] bg-[var(--pill-bg)] hover:border-[var(--pill-active-border)] hover:bg-[var(--pill-hover)]"
                        }`
                      : `inline-flex h-[30px] items-center gap-2 rounded-lg border px-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 ${
                          profileOpen
                            ? "border-[var(--win-border)] bg-[var(--pill-hover)]"
                            : "border-[var(--win-border)] bg-[var(--pill-bg)] hover:bg-[var(--pill-hover)]"
                        }`
                }
                style={
                  profileVariant === "c_aura"
                    ? { boxShadow: "inset 0 1px 0 var(--win-rim)" }
                    : undefined
                }
              >
                <span
                  className={
                    profileVariant === "c_aura"
                      ? "grid place-items-center overflow-hidden rounded-[6px] p-[1.5px] transition-transform duration-200 group-hover:scale-105"
                      : "grid place-items-center overflow-hidden rounded-[5px] ring-1 ring-[var(--win-border)]"
                  }
                  style={
                    profileVariant === "c_aura"
                      ? {
                          background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
                          boxShadow: "0 0 10px -2px rgba(var(--accent-rgb), 0.45)",
                        }
                      : undefined
                  }
                >
                  <span
                    className={
                      profileVariant === "c_aura"
                        ? "grid place-items-center overflow-hidden rounded-[4.5px] bg-[var(--win-bg)]"
                        : "grid place-items-center"
                    }
                  >
                    <SkinHead
                      username={session.username}
                      skinUrl={session.skinUrl}
                      size={profileVariant === "c_aura" ? 19 : 20}
                    />
                  </span>
                </span>
                <span className="max-w-[130px] truncate">{session.username}</span>
                <ChevronDown
                  className={`h-3 w-3 text-[var(--text-secondary)] transition-transform duration-200 ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="absolute right-0 top-[calc(100%+8px)] z-50 min-w-[196px] rounded-xl border border-[var(--win-border)] p-1.5 shadow-2xl"
                    style={{ background: "var(--win-popover)" }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void openUrl(PROFILE_URL);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--pill-hover)]"
                    >
                      <span className="flex items-center gap-2">
                        <User className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                        <span>{labels.profileOnSite}</span>
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">↗</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors duration-150 hover:bg-[var(--pill-hover)]"
                      style={{ color: "var(--status-danger-text)" }}
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{labels.signOut}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={(e) => {
                setProfileOpen(false);
                setLangOpen(false);
                setUpdateOpen(false);
                onToggleSettings(e.ctrlKey || e.shiftKey);
              }}
              title="Ctrl+Click / Shift+Click — отдельное окно"
              className={`group grid h-[30px] w-[30px] place-items-center rounded-lg transition-colors duration-150 hover:bg-[var(--pill-hover)] active:scale-[0.94] ${
                screen === "settings"
                  ? "bg-[var(--pill-hover)] text-[var(--accent-text)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
              aria-label="Settings"
            >
              <motion.span
                animate={{ rotate: screen === "settings" ? 90 : 0 }}
                whileHover={{ rotate: screen === "settings" ? 135 : 45 }}
                transition={{ type: "spring", stiffness: 360, damping: 24 }}
                className="grid place-items-center"
              >
                <Settings className="h-4 w-4" />
              </motion.span>
            </button>
          </>
        )}

        {/* Discord-style Update Icon when a newer release is available */}
        {availableUpdate && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setLangOpen(false);
                setUpdateOpen((prev) => !prev);
              }}
              title={labels.updateAvailable(availableUpdate.version)}
              className="group relative grid h-[30px] w-[30px] place-items-center rounded-lg transition-colors duration-150 hover:brightness-110"
              style={{
                background: "var(--status-ok-bg)",
                color: "var(--status-ok-text)",
              }}
              aria-label="Update available"
            >
              <ArrowDownToLine
                className={`h-4 w-4 transition-transform duration-200 ${
                  updateProgress !== null ? "animate-bounce" : "group-hover:translate-y-0.5"
                }`}
              />
              <span
                className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full"
                style={{ background: "var(--status-ok-text)" }}
              />
            </button>

            <AnimatePresence>
              {updateOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 420, damping: 30 }}
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-[230px] rounded-xl border border-[var(--win-border)] p-3 shadow-2xl"
                  style={{ background: "var(--win-popover)" }}
                >
                  <div className="text-[13px] font-bold text-[var(--text-primary)]">
                    {labels.updateAvailable(availableUpdate.version)}
                  </div>
                  <button
                    type="button"
                    disabled={updateProgress !== null}
                    onClick={onInstallUpdate}
                    className="cta-sheen mt-2.5 w-full rounded-lg px-3 py-1.5 text-[12.5px] font-bold transition-all hover:brightness-110 disabled:opacity-70"
                    style={{
                      background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
                      color: "var(--accent-ink)",
                    }}
                  >
                    {updateProgress !== null
                      ? labels.updateDownloading(updateProgress)
                      : labels.updateInstall}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <div className="mx-1 h-4 w-px bg-[var(--win-border)]" />

        <button
          type="button"
          onClick={handleMinimize}
          className="grid h-[30px] w-[30px] place-items-center rounded-lg text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
          aria-label="Minimize"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleClose}
          className="grid h-[30px] w-[30px] place-items-center rounded-lg text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)]"
          aria-label="Close"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
