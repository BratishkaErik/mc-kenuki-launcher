import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  SunMoon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { MenuItem, SegmentedControl, Surface } from "../../components/ui";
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
  onBack: () => void;
  onPopOut?: () => void;
  isStandalone?: boolean;
  onUpdate: (patch: Partial<LauncherSettings>) => void;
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
  onBack,
  onPopOut,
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
  const langRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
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
      {!isStandalone && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4 transition-transform duration-200 ease-[var(--ease-out)] group-hover:-translate-x-0.5" />
            <span>{labels.backToLaunch}</span>
          </button>

          {onPopOut && (
            <button
              type="button"
              onClick={onPopOut}
              className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
            >
              <span>{labels.popOutWindow}</span>
              <ExternalLink className="h-3 w-3 opacity-75 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          )}
        </div>
      )}

      {/* Two-card page layout (matches both embedded page and standalone window) */}
      <div className="flex flex-col gap-3.5 pb-2">
        {/* Card 1: Game */}
        <Surface elevation={2} radius="card" glow contentClassName="flex flex-col gap-3 p-4">
          <h3 className="text-[15px] font-bold leading-5 tracking-tight text-[var(--text-primary)]">
            {labels.settingsGroupGame}
          </h3>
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
            {(() => {
            const ramPct = Math.max(0, Math.min(100, ((settings.ramMb - 2048) / (16384 - 2048)) * 100));
            return (
              <div className="relative flex h-5 w-full items-center">
                <div
                  className="h-2 w-full overflow-hidden rounded-full border border-[var(--win-border)]"
                  style={{ background: "var(--pill-bg)" }}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-75"
                    style={{ width: `${ramPct}%`, background: "var(--accent)" }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-md transition-transform duration-150"
                  style={{
                    left: `${ramPct}%`,
                    background: "var(--accent)",
                    borderColor: "var(--win-bg)",
                  }}
                />
                <input
                  type="range"
                  min={2048}
                  max={16384}
                  step={512}
                  value={settings.ramMb}
                  onChange={(e) => onUpdate({ ramMb: Number(e.target.value) })}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>
            );
          })()}
        </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-[var(--text-secondary)]">
                {labels.gameFilesTitle}
              </div>
              <div
                title={settings.gameDir}
                className="select-text mt-0.5 truncate text-[12px] text-[var(--text-muted)]"
              >
                {settings.gameDir}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenGameDir}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] transition-all duration-150 hover:bg-[var(--pill-hover)] active:scale-[0.97]"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>{labels.openFolder}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-[var(--text-secondary)]">
                {labels.diagnosticsTitle}
              </div>
              <div className="mt-0.5 truncate text-[12px] text-[var(--text-muted)]">
                {labels.diagnosticsHint}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {onOpenLogsDir && (
                <button
                  type="button"
                  onClick={onOpenLogsDir}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] transition-all duration-150 hover:bg-[var(--pill-hover)] active:scale-[0.97]"
                >
                  <FileText className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  <span>{labels.openLogs}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyDiagReport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] transition-all duration-150 hover:bg-[var(--pill-hover)] active:scale-[0.97]"
              >
                {reportCopied ? (
                  <Check className="h-3.5 w-3.5 text-[var(--status-ok-text)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                )}
                <span>{reportCopied ? labels.copied : labels.diagReport}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onVerifyFiles}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] transition-all duration-150 hover:bg-[var(--pill-hover)] active:scale-[0.97] disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                <span>{labels.verifyFiles}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">
              {labels.trayCheckbox}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.minimizeToTray}
              onClick={() => onUpdate({ minimizeToTray: !settings.minimizeToTray })}
              className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-[var(--win-border)] p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              style={{
                background: settings.minimizeToTray ? "var(--accent)" : "var(--pill-bg)",
              }}
            >
              <motion.span
                animate={{ x: settings.minimizeToTray ? 16 : 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 32 }}
                className="h-3.5 w-3.5 rounded-full bg-white shadow-sm"
              />
            </button>
          </div>
        </Surface>

        {/* Card 2: Interface */}
        <Surface elevation={2} radius="card" glow contentClassName="flex flex-col gap-3 p-4">
          <h3 className="text-[15px] font-bold leading-5 tracking-tight text-[var(--text-primary)]">
            {labels.settingsGroupAppearance}
          </h3>
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">
              {labels.themeTitle}
          </span>
          <SegmentedControl
            ariaLabel={labels.themeTitle}
            size="md"
            tone="neutral"
            layoutId={`theme-pill-${isStandalone ? "win" : "main"}`}
            value={settings.themeMode}
            onChange={(mode) => onUpdate({ themeMode: mode })}
            options={[
              { id: "auto", label: labels.themeAuto, icon: <SunMoon className="h-3.5 w-3.5" aria-hidden="true" /> },
              { id: "dark", label: labels.themeDark, icon: <Moon className="h-3.5 w-3.5" aria-hidden="true" /> },
              { id: "light", label: labels.themeLight, icon: <Sun className="h-3.5 w-3.5" aria-hidden="true" /> },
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
            value={settings.paletteMode}
            onChange={(mode) => onUpdate({ paletteMode: mode })}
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
              const active = settings.paletteMode === mode;
              return {
                id: mode,
                label: text,
                icon: (
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full transition-transform duration-200 ${
                      active ? "scale-110" : "opacity-85"
                    }`}
                    style={{
                      background: orb,
                      boxShadow: active ? `0 0 8px ${glow}` : undefined,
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
            <button
              type="button"
              onClick={() => setLangOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-all duration-150 hover:bg-[var(--pill-hover)] active:scale-[0.97]"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>{currentLangLabel}</span>
              <ChevronDown
                className={`h-3 w-3 text-[var(--text-secondary)] transition-transform duration-200 ${
                  langOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            <AnimatePresence>
              {langOpen && (
                <motion.div
                  initial={{ y: 6, scale: 0.96 }}
                  animate={{ y: 0, scale: 1 }}
                  exit={{ y: 4, scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 420, damping: 30 }}
                  className="absolute bottom-[calc(100%+8px)] right-0 z-50 min-w-[160px]"
                >
                  <Surface elevation={3} radius="card" glow contentClassName="p-1.5">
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
                  </Surface>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </Surface>
      </div>

      {/* Quiet Footer (account ID + version/updates) */}
      <div className="mt-auto flex flex-col gap-1 border-t border-[var(--win-border)] pt-2.5 text-[12px] text-[var(--text-muted)]">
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
                    : "text-[var(--text-muted)] hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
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
                  className="ot-badge whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--pill-hover)]"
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
                  className="group inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--pill-hover)] hover:text-[var(--accent-text)] disabled:opacity-50"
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
              <span className="ot-id whitespace-nowrap text-[12px] text-[var(--text-muted)]">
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
            "radial-gradient(75% 45% at 20% 0%, rgba(var(--accent-rgb), 0.16), transparent 70%), var(--win-bg)",
        }}
      >
        {innerContent}
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
      {innerContent}
    </section>
  );
}
