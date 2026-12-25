import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ArrowDownToLine, ArrowLeft, ChevronDown, ExternalLink, Globe, LogOut, Minus, Settings, User, X } from "lucide-react";
import { motion } from "motion/react";
import { ActionMenu, ActionMenuItem, AnchoredPopover, Button, useMultiClick } from "../../components/ui";
import { KenukiLogo } from "../../components/KenukiLogo";
import { PROFILE_URL } from "../../config";
import { LANGUAGE_OPTIONS, LangCode } from "../../i18n";
import { LauncherSession, LauncherUpdateInfo } from "../../types";
import { SkinHead } from "../auth/SkinHead";

interface TitlebarProps {
  session: LauncherSession | null;
  screen: "login" | "main" | "settings" | "news";
  lang: LangCode;
  availableUpdate: LauncherUpdateInfo | null;
  updateProgress: number | null;
  devSimActive?: boolean;
  onDisableDevSim?: () => void;
  labels: {
    backToLaunch: string;
    profileOnSite: string;
    signOut: string;
    updateAvailable: (ver: string) => string;
    updateInstall: string;
    updateDownloading: (pct: number) => string;
  };
  contextAction?: { label: string; onClick: () => void };
  onBack?: () => void;
  onToggleSettings: (popOut?: boolean) => void;
  onLogout: () => void;
  onChangeLang: (code: LangCode) => void;
  onInstallUpdate: () => void;
}

const EASTER_QUOTES = [
  "Криперы под контролем",
  "Алмазная кирка заряжена",
  "+100 к удаче в шахте",
  "Заряжено редстоуном",
];

export function Titlebar({
  session,
  screen,
  lang,
  availableUpdate,
  updateProgress,
  devSimActive = false,
  onDisableDevSim,
  labels,
  contextAction,
  onBack,
  onToggleSettings,
  onLogout,
  onChangeLang,
  onInstallUpdate,
}: TitlebarProps) {
  const [updateOpen, setUpdateOpen] = useState(false);
  const [logoCompact, setLogoCompact] = useState(false);
  const [easterPulse, setEasterPulse] = useState(0);
  const [easterText, setEasterText] = useState<string | null>(null);
  const easterTimerRef = useRef<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const updateBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-popover-portal]")) return;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setUpdateOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setUpdateOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKeyDown);
      if (easterTimerRef.current !== null) window.clearTimeout(easterTimerRef.current);
    };
  }, []);

  const triggerEasterEgg = useMultiClick(5, 1400, () => {
    setEasterPulse((n) => n + 1);
    const quote = EASTER_QUOTES[Math.floor(Math.random() * EASTER_QUOTES.length)];
    setEasterText(quote);
    if (easterTimerRef.current !== null) window.clearTimeout(easterTimerRef.current);
    easterTimerRef.current = window.setTimeout(() => setEasterText(null), 2600);
  });

  const handleLogoClick = () => {
    setLogoCompact((prev) => !prev);
    triggerEasterEgg();
  };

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

  const effectiveCompact = easterText !== null || logoCompact;

  return (
    <header
      data-tauri-drag-region
      className="relative z-40 flex h-12 shrink-0 items-center justify-between px-4 pl-[18px] select-none"
    >
      {/* Left Slot: Brand or Contextual Back */}
      <div data-tauri-drag-region className="vt-titlebar-left flex items-center">
        {screen === "settings" || screen === "news" ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="group -ml-1.5 px-2.5 text-[13px] font-semibold"
          >
            <ArrowLeft className="h-4 w-4 transition-transform duration-200 ease-[var(--ease-out)] group-hover:-translate-x-0.5" />
            <span>{labels.backToLaunch}</span>
          </Button>
        ) : (
          <div data-tauri-drag-region className="flex items-center gap-2.5">
            <motion.button
              type="button"
              onClick={handleLogoClick}
              key={easterPulse}
              initial={easterPulse > 0 ? { scale: 0.9 } : false}
              animate={{ scale: 1 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="flex shrink-0 cursor-pointer items-center rounded-lg py-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              aria-label="KenukiMC"
            >
              <span
                className={`kmc-dock-slot flex h-[28px] items-center overflow-visible ${
                  effectiveCompact ? "w-[36px]" : "w-[92px]"
                }`}
              >
                <KenukiLogo
                  variant="wordmark"
                  align="left"
                  compact={effectiveCompact}
                  className="h-[28px] w-[84px] shrink-0"
                />
              </span>
            </motion.button>
            {easterText && (
              <motion.span
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="text-[12px] font-semibold tracking-tight text-[var(--accent-text)]"
              >
                {easterText}
              </motion.span>
            )}
          </div>
        )}
      </div>

      {/* Right Controls */}
      <div ref={menuRef} className="flex items-center gap-1.5">
        <div className="vt-titlebar-context flex items-center gap-1.5">
        {/* Language Picker on Login Screen */}
        {screen === "login" && (
          <ActionMenu
            className="min-w-[160px]"
            trigger={(open) => (
              <button
                type="button"
                className="inline-flex h-[30px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-2.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--control-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <Globe className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                <span>{currentLangLabel}</span>
                <ChevronDown
                  className={`h-3 w-3 text-[var(--text-secondary)] transition-transform duration-200 ${
                    open ? "rotate-180" : ""
                  }`}
                />
              </button>
            )}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <ActionMenuItem
                key={opt.code}
                active={opt.code === lang}
                onSelect={() => onChangeLang(opt.code)}
              >
                {opt.label}
              </ActionMenuItem>
            ))}
          </ActionMenu>
        )}

        {/* Contextual Screen Action (Settings / News) */}
        {(screen === "settings" || screen === "news") && contextAction && (
          <Button
            variant="ghost"
            size="sm"
            onClick={contextAction.onClick}
            className="group text-[12px]"
          >
            <span>{contextAction.label}</span>
            <ExternalLink className="h-3 w-3 opacity-75 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Button>
        )}

        {/* Authenticated Profile Pill & Settings (Main screen only) */}
        {screen === "main" && session && (
          <>
            <ActionMenu
              className="min-w-[196px]"
              trigger={(open) => (
                <button
                  type="button"
                  className={`group inline-flex h-[30px] items-center gap-2 rounded-[var(--radius-control)] px-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                    open ? "bg-[var(--control-hover)]" : "hover:bg-[var(--control-hover)]"
                  }`}
                >
                  <span className="grid place-items-center overflow-hidden rounded-[5px] ring-1 ring-[var(--border-subtle)]">
                    <SkinHead username={session.username} skinUrl={session.skinUrl} size={20} />
                  </span>
                  <span className="max-w-[130px] truncate">{session.username}</span>
                  <ChevronDown
                    className={`h-3 w-3 text-[var(--text-secondary)] transition-transform duration-200 ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
            >
              <ActionMenuItem
                icon={<User className="h-3.5 w-3.5 text-[var(--text-secondary)]" />}
                trailing={<span className="text-[11px] text-[var(--text-muted)]">↗</span>}
                onSelect={() => void openUrl(PROFILE_URL)}
              >
                {labels.profileOnSite}
              </ActionMenuItem>
              <ActionMenuItem
                tone="danger"
                icon={<LogOut className="h-3.5 w-3.5" />}
                onSelect={onLogout}
              >
                {labels.signOut}
              </ActionMenuItem>
            </ActionMenu>

            <button
              type="button"
              onClick={(e) => {
                setUpdateOpen(false);
                onToggleSettings(e.ctrlKey || e.shiftKey);
              }}
              title="Ctrl+Click / Shift+Click — отдельное окно"
              className="group grid h-[30px] w-[30px] place-items-center rounded-[var(--radius-control)] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--control-hover)] hover:text-[var(--text-primary)] active:scale-[0.94]"
              aria-label="Settings"
            >
              <motion.span
                whileHover={{ rotate: 45 }}
                transition={{ type: "spring", stiffness: 360, damping: 24 }}
                className="grid place-items-center"
              >
                <Settings className="h-4 w-4" />
              </motion.span>
            </button>
          </>
        )}
        </div>

        {/* Persistent Window Chrome & Update Indicator */}
        <div className="vt-titlebar-chrome flex items-center gap-1.5">
        {devSimActive && (
          <button
            type="button"
            onClick={onDisableDevSim}
            title="Режим симуляции активен — нажмите, чтобы отключить"
            className="ot-badge inline-flex h-[22px] items-center gap-1 rounded-full border border-[var(--status-warn-text)]/35 bg-[var(--status-warn-bg)] px-2 text-[10px] font-bold uppercase tracking-wider text-[var(--status-warn-text)] transition-transform hover:brightness-110 active:scale-95"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-warn-text)]" />
            <span>SIM</span>
          </button>
        )}
        {/* Discord-style Update Icon when a newer release is available */}
        {availableUpdate && (
          <div className="relative">
            <button
              ref={updateBtnRef}
              type="button"
              onClick={() => {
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

            <AnchoredPopover open={updateOpen} anchorRef={updateBtnRef} className="w-[230px]" contentClassName="p-3">
              <div className="text-[13px] font-bold text-[var(--text-primary)]">
                {labels.updateAvailable(availableUpdate.version)}
              </div>
              <button
                type="button"
                disabled={updateProgress !== null}
                onClick={onInstallUpdate}
                className="cta-sheen mt-3 w-full rounded-[var(--radius-control)] px-3 py-1.5 text-[13px] leading-5 font-bold transition-all hover:brightness-110 disabled:opacity-70"
                style={{
                  background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
                  color: "var(--accent-ink)",
                }}
              >
                {updateProgress !== null
                  ? labels.updateDownloading(updateProgress)
                  : labels.updateInstall}
              </button>
            </AnchoredPopover>
          </div>
        )}

        <div className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />

        <button
          type="button"
          onClick={handleMinimize}
          className="grid h-[30px] w-[30px] place-items-center rounded-[var(--radius-control)] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--control-hover)] hover:text-[var(--text-primary)]"
          aria-label="Minimize"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleClose}
          className="grid h-[30px] w-[30px] place-items-center rounded-[var(--radius-control)] text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)]"
          aria-label="Close"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        </div>
      </div>
    </header>
  );
}
