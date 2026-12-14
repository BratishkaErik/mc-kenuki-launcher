import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronDown, Copy, ExternalLink, Globe } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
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
    trayCheckbox: string;
    playerIdLabel: string;
    copy: string;
    copied: string;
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
  onVerifyFiles,
  onCheckUpdates,
  onOpenDevSimulator,
}: SettingsViewProps) {
  const [langOpen, setLangOpen] = useState(false);
  const [copied, setCopied] = useState(false);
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

  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={`flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1 ${
        isStandalone ? "h-screen bg-[var(--win-bg)] p-5 text-[var(--text-primary)]" : ""
      }`}
    >
      {!isStandalone && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-secondary)] transition-colors duration-150 hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{labels.backToLaunch}</span>
          </button>

          {onPopOut && (
            <button
              type="button"
              onClick={onPopOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-2.5 py-1 text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
            >
              <span>{labels.popOutWindow}</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* RAM Allocation */}
      <div className="flex flex-col gap-2 pt-0.5">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-semibold text-[var(--text-primary)]">
            {labels.ramTitle}
          </span>
          <span className="tabular-nums text-[14px] font-bold text-[var(--accent-text)]">
            {(settings.ramMb / 1024).toFixed(1)} ГБ
          </span>
        </div>
        <div className="flex gap-2">
          {RAM_PRESETS.map((p) => (
            <button
              key={p.mb}
              type="button"
              onClick={() => onUpdate({ ramMb: p.mb })}
              className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors duration-150 ${
                settings.ramMb === p.mb
                  ? "border-[var(--accent-text)] bg-[rgba(var(--accent-rgb),0.15)] text-[var(--accent-text)]"
                  : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-secondary)] hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              {p.label}
            </button>
          ))}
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

      {/* Theme */}
      <div className="flex items-center justify-between border-t border-[var(--win-border)] pt-2.5">
        <span className="text-[14px] font-semibold text-[var(--text-primary)]">
          {labels.themeTitle}
        </span>
        <div className="flex gap-2">
          {(
            [
              ["auto", labels.themeAuto],
              ["dark", labels.themeDark],
              ["light", labels.themeLight],
            ] as const
          ).map(([mode, text]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onUpdate({ themeMode: mode })}
              className={`rounded-lg border px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors duration-150 ${
                settings.themeMode === mode
                  ? "border-[var(--accent-text)] bg-[rgba(var(--accent-rgb),0.15)] text-[var(--accent-text)]"
                  : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-secondary)] hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {/* Atmosphere / Palette */}
      <div className="flex items-center justify-between border-t border-[var(--win-border)] pt-2.5">
        <span className="text-[14px] font-semibold text-[var(--text-primary)]">
          {labels.paletteTitle}
        </span>
        <div className="flex gap-2">
          {(
            [
              ["auto", labels.paletteAuto],
              ["emerald", labels.paletteEmerald],
              ["amber", labels.paletteAmber],
              ["amethyst", labels.paletteAmethyst],
            ] as const
          ).map(([mode, text]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onUpdate({ paletteMode: mode })}
              className={`rounded-lg border px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors duration-150 ${
                settings.paletteMode === mode
                  ? "border-[var(--accent-text)] bg-[rgba(var(--accent-rgb),0.15)] text-[var(--accent-text)]"
                  : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-secondary)] hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {/* Language */}
      <div className="flex items-center justify-between border-t border-[var(--win-border)] pt-2.5">
        <span className="text-[14px] font-semibold text-[var(--text-primary)]">
          {labels.langTitle}
        </span>
        <div ref={langRef} className="relative">
          <button
            type="button"
            onClick={() => setLangOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--pill-hover)]"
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
                className="absolute bottom-[calc(100%+8px)] right-0 z-50 min-w-[160px] rounded-xl border border-[var(--win-border)] p-1.5 shadow-2xl"
                style={{ background: "var(--win-popover)" }}
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      onUpdate({ language: opt.code });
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
      </div>

      {/* Game Files */}
      <div className="flex items-center justify-between gap-4 border-t border-[var(--win-border)] pt-2.5">
        <div className="min-w-0">
          <div className="text-[14px] font-semibold text-[var(--text-primary)]">
            {labels.gameFilesTitle}
          </div>
          <div className="select-text mt-0.5 truncate text-[12px] text-[var(--text-muted)]">
            {settings.gameDir}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={onOpenGameDir}
            className="rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--pill-hover)]"
          >
            {labels.openFolder}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onVerifyFiles}
            className="rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--pill-hover)] disabled:opacity-50"
          >
            {labels.verifyFiles}
          </button>
        </div>
      </div>

      {/* Tray & Diagnostics */}
      <div className="flex flex-col gap-2 border-t border-[var(--win-border)] pt-2.5">
        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={settings.minimizeToTray}
            onChange={(e) => onUpdate({ minimizeToTray: e.target.checked })}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>{labels.trayCheckbox}</span>
        </label>

        <div className="flex flex-col gap-1.5 text-[12px] text-[var(--text-muted)]">
          {session && (
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
                <span>{labels.playerIdLabel}:</span>
                <span className="select-text truncate tabular-nums text-[var(--text-secondary)]">
                  {session.dashedUuid}
                </span>
              </span>
              <button
                type="button"
                onClick={handleCopyUuid}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-text)]"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-[var(--accent-text)]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span className={copied ? "text-[var(--accent-text)]" : ""}>
                  {copied ? labels.copied : labels.copy}
                </span>
              </button>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 tabular-nums">
            <div className="flex items-center gap-2">
              {import.meta.env.DEV && onOpenDevSimulator && (
                <button
                  type="button"
                  onClick={onOpenDevSimulator}
                  className="whitespace-nowrap rounded-md border border-[var(--win-border)] bg-[var(--pill-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--pill-hover)]"
                >
                  Dev Simulator (Ctrl+Shift+D)
                </button>
              )}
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
                  className="whitespace-nowrap rounded-md border border-[var(--win-border)] bg-[var(--pill-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--pill-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
                >
                  {checkingUpdates
                    ? labels.checkingUpdates
                    : upToDateNotice
                      ? labels.upToDate
                      : labels.checkUpdates}
                </button>
              )}
            </div>
            <span className="ml-auto whitespace-nowrap">
              {labels.versionLabel} {appVersion}
              {import.meta.env.DEV ? " (dev)" : ""}
            </span>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
