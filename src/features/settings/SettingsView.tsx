import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Check,
  ChevronDown,
  Copy,
  FileText,
  FolderOpen,
  Globe,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  SunMoon,
} from "lucide-react";
import {
  AnchoredPopover,
  Button,
  MenuItem,
  SectionCard,
  SegmentedControl,
  SettingRow,
  Slider,
  Switch,
  ThemeBroadcastMeta,
  runThemeModeTransition,
  runThemeRevealTransition,
  toScreenOrigin,
} from "../../components/ui";
import { LANGUAGE_OPTIONS, LangCode } from "../../i18n";
import { LauncherSession, LauncherSettings } from "../../types";

interface SettingsViewProps {
  settings: LauncherSettings;
  session: LauncherSession | null;
  appVersion: string;
  busy: boolean;
  lang: LangCode;
  labels: {
    backToLaunch: string;
    popOutWindow: string;
    settingsGroupGame: string;
    settingsGroupAppearance: string;
    ramTitle: string;
    themeTitle: string;
    themeAuto: string;
    themeDark: string;
    themeLight: string;
    paletteTitle: string;
    paletteAuto: string;
    paletteEmerald: string;
    paletteAmber: string;
    paletteAmethyst: string;
    langTitle: string;
    gameFilesTitle: string;
    openFolder: string;
    verifyFiles: string;
    diagnosticsTitle: string;
    diagnosticsHint: string;
    openLogs: string;
    diagReport: string;
    trayCheckbox: string;
    playerIdLabel: string;
    copy: string;
    copied: string;
    copyPlayerId: string;
    versionLabel: string;
    checkUpdates: string;
    checkingUpdates: string;
    upToDate: string;
  };
  isStandalone?: boolean;
  onUpdate: (patch: Partial<LauncherSettings>, transition?: ThemeBroadcastMeta) => void;
  onOpenGameDir: () => void;
  onOpenLogsDir?: () => void;
  onVerifyFiles: () => void;
  onCheckUpdates?: () => Promise<boolean>;
  onOpenDevSimulator?: () => void;
}

const RAM_PRESETS = [
  { mb: 4096, label: "4 ГБ" },
  { mb: 6144, label: "6 ГБ" },
  { mb: 8192, label: "8 ГБ" },
  { mb: 12288, label: "12 ГБ" },
];

export function SettingsView({
  settings,
  session,
  appVersion,
  busy,
  lang,
  labels,
  isStandalone = false,
  onUpdate,
  onOpenGameDir,
  onOpenLogsDir,
  onVerifyFiles,
  onCheckUpdates,
  onOpenDevSimulator,
}: SettingsViewProps) {
  const [langOpen, setLangOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reportCopied, setReportCopied] = useState(false);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [upToDateNotice, setUpToDateNotice] = useState(false);
  const [visualTheme, setVisualTheme] = useState(settings.themeMode);
  const [visualPalette, setVisualPalette] = useState(settings.paletteMode);
  const themeTimerRef = useRef<number | null>(null);
  const paletteTimerRef = useRef<number | null>(null);
  const versionClicksRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const langRef = useRef<HTMLDivElement | null>(null);
  const langBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setVisualTheme(settings.themeMode);
  }, [settings.themeMode]);

  useEffect(() => {
    setVisualPalette(settings.paletteMode);
  }, [settings.paletteMode]);

  useEffect(() => {
    return () => {
      if (themeTimerRef.current !== null) window.clearTimeout(themeTimerRef.current);
      if (paletteTimerRef.current !== null) window.clearTimeout(paletteTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-popover-portal]")) return;
      if (langRef.current && !langRef.current.contains(target)) {
        setLangOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const currentLangLabel = LANGUAGE_OPTIONS.find((l) => l.code === lang)?.label ?? "English";

  const handleCopyUuid = () => {
    if (!session) return;
    void navigator.clipboard.writeText(session.dashedUuid);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopyDiagReport = () => {
    const lines = [
      `KenukiMC Launcher ${appVersion}`,
      `RAM: ${(settings.ramMb / 1024).toFixed(1)} GB (${settings.ramMb} MB)`,
      `Player ID: ${session?.dashedUuid ?? "guest"}`,
      `Game Dir: ${settings.gameDir}`,
      `Platform: ${typeof navigator !== "undefined" ? navigator.userAgent : "unknown"}`,
    ];
    void navigator.clipboard.writeText(lines.join("\n"));
    setReportCopied(true);
    setTimeout(() => setReportCopied(false), 1800);
  };

  const innerContent = (
    <>
      {/* Two-card page layout (matches both embedded page and standalone window) */}
      <div className="flex flex-col gap-3">
        {/* Card 1: Game */}
        <SectionCard title={labels.settingsGroupGame}>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  {labels.ramTitle}
                </span>
                <span className="tabular-nums text-[14px] font-bold text-[var(--text-primary)]">
                  {(settings.ramMb / 1024).toFixed(1)} ГБ
                </span>
              </div>
              <SegmentedControl
                ariaLabel="RAM"
                size="md"
                tone="neutral"
                layoutId={`ram-pill-${isStandalone ? "win" : "main"}`}
                value={settings.ramMb}
                onChange={(mb) => onUpdate({ ramMb: mb })}
                options={RAM_PRESETS.map((p) => ({ id: p.mb, label: p.label }))}
              />
            </div>
            <Slider
              min={2048}
              max={16384}
              step={512}
              value={settings.ramMb}
              onChange={(mb) => onUpdate({ ramMb: mb })}
              ariaLabel={labels.ramTitle}
            />
          </div>

          <SettingRow
            title={labels.gameFilesTitle}
            description={settings.gameDir}
            monoDescription
            control={
              <Button variant="secondary" size="sm" onClick={onOpenGameDir} className="group">
                <FolderOpen className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110" />
                <span>{labels.openFolder}</span>
              </Button>
            }
          />

          <SettingRow
            title={labels.diagnosticsTitle}
            description={labels.diagnosticsHint}
            control={
              <>
                {onOpenLogsDir && (
                  <Button variant="secondary" size="sm" onClick={onOpenLogsDir} className="group">
                    <FileText className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform duration-200 group-hover:scale-110" />
                    <span>{labels.openLogs}</span>
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={handleCopyDiagReport} className="group">
                  {reportCopied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-ok-text)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform duration-200 group-hover:scale-110" />
                  )}
                  <span>{reportCopied ? labels.copied : labels.diagReport}</span>
                </Button>
                <Button variant="secondary" size="sm" disabled={busy} onClick={onVerifyFiles} className="group">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform duration-200 group-hover:scale-110" />
                  <span>{labels.verifyFiles}</span>
                </Button>
              </>
            }
          />

          <SettingRow
            title={labels.trayCheckbox}
            control={
              <Switch
                checked={settings.minimizeToTray}
                onChange={(next) => onUpdate({ minimizeToTray: next })}
                ariaLabel={labels.trayCheckbox}
              />
            }
          />
        </SectionCard>

        {/* Card 2: Interface */}
        <SectionCard title={labels.settingsGroupAppearance}>
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">
              {labels.themeTitle}
          </span>
          <SegmentedControl
            ariaLabel={labels.themeTitle}
            size="md"
            tone="neutral"
            layoutId={`theme-pill-${isStandalone ? "win" : "main"}`}
            value={visualTheme}
            onChange={(mode, e) => {
              const origin = e ? { x: e.clientX, y: e.clientY } : undefined;
              const screenMeta: ThemeBroadcastMeta = { kind: "theme", ...toScreenOrigin(origin) };
              setVisualTheme(mode);
              if (themeTimerRef.current !== null) window.clearTimeout(themeTimerRef.current);
              themeTimerRef.current = window.setTimeout(() => {
                runThemeModeTransition(origin, () => onUpdate({ themeMode: mode }, screenMeta));
              }, 130);
            }}
            options={[
              {
                id: "auto",
                label: labels.themeAuto,
                icon: (
                  <motion.span
                    animate={{
                      rotate: visualTheme === "auto" ? 18 : 0,
                      scale: visualTheme === "auto" ? 1.12 : 1,
                    }}
                    transition={{ type: "spring", stiffness: 380, damping: 22 }}
                    className={`grid place-items-center ${
                      visualTheme === "auto" ? "text-[var(--accent-text)]" : ""
                    }`}
                    aria-hidden="true"
                  >
                    <SunMoon className="h-3.5 w-3.5" />
                  </motion.span>
                ),
              },
              {
                id: "dark",
                label: labels.themeDark,
                icon: (
                  <motion.span
                    animate={{
                      rotate: visualTheme === "dark" ? -18 : 0,
                      scale: visualTheme === "dark" ? 1.12 : 1,
                    }}
                    transition={{ type: "spring", stiffness: 380, damping: 22 }}
                    className={`grid place-items-center ${
                      visualTheme === "dark" ? "text-[var(--accent-text)]" : ""
                    }`}
                    aria-hidden="true"
                  >
                    <Moon className="h-3.5 w-3.5" />
                  </motion.span>
                ),
              },
              {
                id: "light",
                label: labels.themeLight,
                icon: (
                  <motion.span
                    animate={{
                      rotate: visualTheme === "light" ? 45 : 0,
                      scale: visualTheme === "light" ? 1.12 : 1,
                    }}
                    transition={{ type: "spring", stiffness: 380, damping: 22 }}
                    className={`grid place-items-center ${
                      visualTheme === "light" ? "text-[var(--accent-text)]" : ""
                    }`}
                    aria-hidden="true"
                  >
                    <Sun className="h-3.5 w-3.5" />
                  </motion.span>
                ),
              },
            ]}
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
            {labels.paletteTitle}
          </span>
          <SegmentedControl
            ariaLabel={labels.paletteTitle}
            size="md"
            tone="neutral"
            layoutId={`palette-pill-${isStandalone ? "win" : "main"}`}
            value={visualPalette}
            onChange={(mode, e) => {
              const origin = e ? { x: e.clientX, y: e.clientY } : undefined;
              const screenMeta: ThemeBroadcastMeta = { kind: "palette", ...toScreenOrigin(origin) };
              setVisualPalette(mode);
              if (paletteTimerRef.current !== null) window.clearTimeout(paletteTimerRef.current);
              paletteTimerRef.current = window.setTimeout(() => {
                runThemeRevealTransition(origin, () => onUpdate({ paletteMode: mode }, screenMeta));
              }, 130);
            }}
            options={(
              [
                {
                  mode: "auto",
                  text: labels.paletteAuto,
                  orb: "conic-gradient(from 135deg, #10b981, #f59e0b, #a855f7, #10b981)",
                  glow: "rgba(var(--accent-rgb), 0.35)",
                },
                {
                  mode: "emerald",
                  text: labels.paletteEmerald,
                  orb: "linear-gradient(135deg, #10b981, #06b6d4)",
                  glow: "rgba(16, 185, 129, 0.38)",
                },
                {
                  mode: "amber",
                  text: labels.paletteAmber,
                  orb: "linear-gradient(135deg, #f59e0b, #ea580c)",
                  glow: "rgba(245, 158, 11, 0.38)",
                },
                {
                  mode: "amethyst",
                  text: labels.paletteAmethyst,
                  orb: "linear-gradient(135deg, #a855f7, #ec4899)",
                  glow: "rgba(168, 85, 247, 0.38)",
                },
              ] as const
            ).map(({ mode, text, orb, glow }) => {
              const active = visualPalette === mode;
              return {
                id: mode,
                label: text,
                icon: (
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full transition-transform duration-200 ease-[var(--ease-spring)] ${
                      active ? "scale-[1.35] ring-1 ring-white/45" : "opacity-80"
                    }`}
                    style={{
                      background: orb,
                      boxShadow: active ? `0 0 10px ${glow}` : undefined,
                    }}
                    aria-hidden="true"
                  />
                ),
              };
            })}
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
            {labels.langTitle}
          </span>
          <div ref={langRef} className="relative">
            <Button
              ref={langBtnRef}
              variant="secondary"
              size="sm"
              onClick={() => setLangOpen((prev) => !prev)}
            >
              <Globe className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>{currentLangLabel}</span>
              <ChevronDown
                className={`h-3 w-3 text-[var(--text-secondary)] transition-transform duration-200 ${
                  langOpen ? "rotate-180" : ""
                }`}
              />
            </Button>

            <AnchoredPopover open={langOpen} anchorRef={langBtnRef} className="min-w-[160px]">
              {LANGUAGE_OPTIONS.map((opt) => (
                <MenuItem
                  key={opt.code}
                  active={opt.code === lang}
                  onClick={() => {
                    onUpdate({ language: opt.code });
                    setLangOpen(false);
                  }}
                  trailing={opt.code === lang ? <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" /> : undefined}
                >
                  {opt.label}
                </MenuItem>
              ))}
            </AnchoredPopover>
          </div>
        </div>
        </SectionCard>
      </div>

      {/* Quiet Footer (account ID + version/updates) */}
      <div className="mt-auto flex flex-col gap-1 border-t border-[var(--border-subtle)] pt-2.5 text-[12px] text-[var(--text-muted)]">
          {session && (
            <div className="flex items-center gap-2">
              <span className="shrink-0 whitespace-nowrap">{labels.playerIdLabel}:</span>
              <span className="ot-id select-text truncate font-medium text-[var(--text-secondary)]">
                {session.dashedUuid}
              </span>
              <button
                type="button"
                onClick={handleCopyUuid}
                aria-label={copied ? labels.copied : labels.copyPlayerId}
                title={copied ? labels.copied : labels.copyPlayerId}
                className={`inline-flex min-w-[96px] shrink-0 items-center justify-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  copied
                    ? "bg-[rgba(var(--accent-rgb),0.14)] text-[var(--accent-text)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--control-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{labels.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{labels.copy}</span>
                  </>
                )}
              </button>
              <span className="sr-only" aria-live="polite">
                {copied ? labels.copied : ""}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 tabular-nums">
            <div className="flex items-center gap-2">
              {import.meta.env.DEV && onOpenDevSimulator && (
                <button
                  type="button"
                  onClick={onOpenDevSimulator}
                  className="ot-badge whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--control-hover)]"
                >
                  Dev Simulator (Ctrl+Shift+D)
                </button>
              )}
            </div>
            <div className="ml-auto flex items-center gap-3">
              {onCheckUpdates && (
                <button
                  type="button"
                  disabled={checkingUpdates}
                  onClick={async () => {
                    setCheckingUpdates(true);
                    setUpToDateNotice(false);
                    try {
                      const found = await onCheckUpdates();
                      if (!found) {
                        setUpToDateNotice(true);
                        setTimeout(() => setUpToDateNotice(false), 3000);
                      }
                    } finally {
                      setCheckingUpdates(false);
                    }
                  }}
                  className="group inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--control-hover)] hover:text-[var(--accent-text)] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 transition-transform duration-300 ${
                      checkingUpdates ? "animate-spin" : "group-hover:rotate-90"
                    }`}
                  />
                  <span>
                    {checkingUpdates
                      ? labels.checkingUpdates
                      : upToDateNotice
                        ? labels.upToDate
                        : labels.checkUpdates}
                  </span>
                </button>
              )}
              <span
                onClick={() => {
                  if (!onOpenDevSimulator) return;
                  const now = Date.now();
                  const cur = versionClicksRef.current;
                  const count = now - cur.lastAt < 1800 ? cur.count + 1 : 1;
                  versionClicksRef.current = { count, lastAt: now };
                  if (count >= 7) {
                    versionClicksRef.current = { count: 0, lastAt: 0 };
                    onOpenDevSimulator();
                  }
                }}
                className="ot-id cursor-default select-none whitespace-nowrap text-[12px] text-[var(--text-muted)]"
              >
                {labels.versionLabel} {appVersion}
                {import.meta.env.DEV ? " (dev)" : ""}
              </span>
            </div>
          </div>
      </div>
    </>
  );

  if (isStandalone) {
    return (
      <section
        className="flex h-screen min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5 pr-4 text-[var(--text-primary)]"
        style={{
          background:
            "radial-gradient(75% 45% at 20% 0%, rgba(var(--accent-rgb), 0.16), transparent 70%), var(--canvas-bg)",
        }}
      >
        {innerContent}
      </section>
    );
  }

  return (
    <section className="-mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-1">
      {innerContent}
    </section>
  );
}
