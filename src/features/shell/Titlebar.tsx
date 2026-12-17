import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ArrowDownToLine, ArrowLeft, ChevronDown, ExternalLink, Globe, LogOut, Minus, Settings, User, X } from "lucide-react";
import { motion } from "motion/react";
import { AnchoredPopover, Button, MenuItem } from "../../components/ui";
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
  const [profileOpen, setProfileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [cubeSpins, setCubeSpins] = useState(0);
  const [easterText, setEasterText] = useState<string | null>(null);
  const logoClicksRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const easterTimerRef = useRef<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const langBtnRef = useRef<HTMLButtonElement | null>(null);
  const profileBtnRef = useRef<HTMLButtonElement | null>(null);
  const updateBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-popover-portal]")) return;
      if (menuRef.current && !menuRef.current.contains(target)) {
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
      if (easterTimerRef.current !== null) window.clearTimeout(easterTimerRef.current);
    };
  }, []);

  const handleLogoClick = () => {
    const now = Date.now();
    const cur = logoClicksRef.current;
    const count = now - cur.lastAt < 1400 ? cur.count + 1 : 1;
    logoClicksRef.current = { count, lastAt: now };
    if (count >= 5) {
      logoClicksRef.current = { count: 0, lastAt: 0 };
      setCubeSpins((s) => s + 1);
      const quote = EASTER_QUOTES[Math.floor(Math.random() * EASTER_QUOTES.length)];
      setEasterText(quote);
      if (easterTimerRef.current !== null) window.clearTimeout(easterTimerRef.current);
      easterTimerRef.current = window.setTimeout(() => setEasterText(null), 2400);
    }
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
          <div data-tauri-drag-region className="flex items-center gap-3">
            <motion.button
              type="button"
              onClick={handleLogoClick}
              whileHover={{ rotate: [0, -8, 6, 0] }}
              animate={{ rotate: cubeSpins * 360 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="grid shrink-0 place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              aria-label="KenukiMC"
            >
              <img
                src="/icon.png"
                alt="KenukiMC"
                className="h-[26px] w-[26px] rounded-lg object-cover shadow-sm"
              />
            </motion.button>
            <span className="text-[14px] font-bold tracking-tight text-[var(--text-primary)]">
              {easterText ?? "KenukiMC"}
            </span>
          </div>
        )}
      </div>

      {/* Right Controls */}
      <div ref={menuRef} className="flex items-center gap-1.5">
        <div className="vt-titlebar-context flex items-center gap-1.5">
        {/* Language Picker on Login Screen */}
        {screen === "login" && (
          <div className="relative">
            <button
              ref={langBtnRef}
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setUpdateOpen(false);
                setLangOpen((prev) => !prev);
              }}
              className="inline-flex h-[30px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-2.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--control-hover)]"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>{currentLangLabel}</span>
              <ChevronDown className="h-3 w-3 text-[var(--text-secondary)]" />
            </button>

            <AnchoredPopover open={langOpen} anchorRef={langBtnRef} className="min-w-[160px]">
              {LANGUAGE_OPTIONS.map((opt) => (
                <MenuItem
                  key={opt.code}
                  active={opt.code === lang}
                  onClick={() => {
                    onChangeLang(opt.code);
                    setLangOpen(false);
                  }}
                >
                  {opt.label}
                </MenuItem>
              ))}
            </AnchoredPopover>
          </div>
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
            <div className="relative">
              <button
                ref={profileBtnRef}
                type="button"
                onClick={() => {
                  setLangOpen(false);
                  setUpdateOpen(false);
                  setProfileOpen((prev) => !prev);
                }}
                className={`group inline-flex h-[30px] items-center gap-2 rounded-[var(--radius-control)] px-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 ${
                  profileOpen ? "bg-[var(--control-hover)]" : "hover:bg-[var(--control-hover)]"
                }`}
              >
                <span className="grid place-items-center overflow-hidden rounded-[5px] ring-1 ring-[var(--border-subtle)]">
                  <SkinHead username={session.username} skinUrl={session.skinUrl} size={20} />
                </span>
                <span className="max-w-[130px] truncate">{session.username}</span>
                <ChevronDown
                  className={`h-3 w-3 text-[var(--text-secondary)] transition-transform duration-200 ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnchoredPopover open={profileOpen} anchorRef={profileBtnRef} className="min-w-[196px]">
                <MenuItem
                  icon={<User className="h-3.5 w-3.5 text-[var(--text-secondary)]" />}
                  trailing={<span className="text-[11px] text-[var(--text-muted)]">↗</span>}
                  onClick={() => {
                    setProfileOpen(false);
                    void openUrl(PROFILE_URL);
                  }}
                >
                  {labels.profileOnSite}
                </MenuItem>
                <MenuItem
                  tone="danger"
                  icon={<LogOut className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                >
                  {labels.signOut}
                </MenuItem>
              </AnchoredPopover>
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
