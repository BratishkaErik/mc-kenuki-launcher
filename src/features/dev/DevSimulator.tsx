import { useState } from "react";
import {
  ArrowDownCircle,
  Bug,
  ExternalLink,
  Layout,
  Play,
  RotateCcw,
  Server,
  Users,
} from "lucide-react";

export interface DevSimState {
  enabled: boolean;
  screen: "login" | "main";
  server: "online" | "offline" | "unreachable";
  players: 0 | 4 | 14;
  dock: "idle" | "downloading" | "running" | "error" | "crash";
  update: "none" | "available" | "updating";
}

export const DEFAULT_DEV_SIM_STATE: DevSimState = {
  enabled: false,
  screen: "main",
  server: "online",
  players: 4,
  dock: "idle",
  update: "none",
};

export const DEV_CHANNEL_NAME = "kenuki-dev-sim";

function OptionGroup<T extends string | number>({
  label,
  icon: Icon,
  options,
  value,
  disabled = false,
  onChange,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  options: { id: T; label: string }[];
  value: T;
  disabled?: boolean;
  onChange: (next: T) => void;
}) {
  return (
    <div className={`flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 transition-opacity ${disabled ? "pointer-events-none opacity-40" : ""}`}>
      <div className="flex items-center gap-2 text-[12px] font-semibold leading-4 text-[var(--text-secondary)]">
        <Icon className="h-3.5 w-3.5 text-[var(--accent-text)]" />
        <span>{label}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={String(opt.id)}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`rounded-lg px-2.5 py-1 text-[12px] font-medium leading-4 transition-colors ${
                active
                  ? "bg-[rgba(var(--accent-rgb),0.18)] text-[var(--accent-text)] ring-1 ring-[rgba(var(--accent-rgb),0.45)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--pill-bg)] hover:text-[var(--text-primary)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DevSimulatorWindow({
  onOpenSettingsWindow,
}: {
  onOpenSettingsWindow: () => void;
}) {
  const [state, setState] = useState<DevSimState>(DEFAULT_DEV_SIM_STATE);

  const broadcast = (next: DevSimState) => {
    setState(next);
    try {
      const ch = new BroadcastChannel(DEV_CHANNEL_NAME);
      ch.postMessage({ state: next });
      ch.close();
    } catch {
      // Ignore if BroadcastChannel unavailable
    }
  };

  const patch = <K extends keyof DevSimState>(key: K, val: DevSimState[K]) => {
    broadcast({ ...state, enabled: true, [key]: val });
  };

  const isLogin = state.screen === "login";
  const isOnline = state.server === "online";

  return (
    <div className="flex h-screen w-screen flex-col justify-between gap-4 overflow-y-auto bg-[var(--win-bg)] p-4 text-[var(--text-primary)] select-none">
      <div className="flex flex-col gap-4">
        {/* Header & Mode Switch */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[14px] font-bold leading-5">
            <Bug className="h-4 w-4 text-[var(--accent-text)]" />
            <span>Dev Simulator</span>
          </div>
          <button
            type="button"
            onClick={() =>
              broadcast(
                state.enabled
                  ? { ...state, enabled: false }
                  : { ...state, enabled: true },
              )
            }
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold leading-4 transition-colors ${
              state.enabled
                ? "bg-[rgba(var(--accent-rgb),0.18)] text-[var(--accent-text)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--pill-bg)] hover:text-[var(--text-primary)]"
            }`}
          >
            {state.enabled && <RotateCcw className="h-3 w-3" />}
            <span>{state.enabled ? "Симуляция" : "Реальный режим"}</span>
          </button>
        </div>

        {/* Orthogonal Controls */}
        <div className="flex flex-col divide-y divide-[var(--win-border)]">
          <OptionGroup
            label="Экран"
            icon={Layout}
            value={state.screen}
            onChange={(v) => patch("screen", v)}
            options={[
              { id: "login", label: "Вход (SSO)" },
              { id: "main", label: "Главная" },
            ]}
          />

          <OptionGroup
            label="Сервер"
            icon={Server}
            value={state.server}
            onChange={(v) => patch("server", v)}
            options={[
              { id: "online", label: "Онлайн" },
              { id: "offline", label: "Оффлайн" },
              { id: "unreachable", label: "Нет связи" },
            ]}
          />

          <OptionGroup
            label="Игроки"
            icon={Users}
            value={state.players}
            disabled={isLogin || !isOnline}
            onChange={(v) => patch("players", v)}
            options={[
              { id: 0, label: "0" },
              { id: 4, label: "4" },
              { id: 14, label: "14" },
            ]}
          />

          <OptionGroup
            label="Док-панель"
            icon={Play}
            value={state.dock}
            disabled={isLogin}
            onChange={(v) => patch("dock", v)}
            options={[
              { id: "idle", label: "Готов" },
              { id: "downloading", label: "Загрузка" },
              { id: "running", label: "В игре" },
              { id: "error", label: "Ошибка" },
              { id: "crash", label: "Краш" },
            ]}
          />

          <OptionGroup
            label="Обновление лаунчера"
            icon={ArrowDownCircle}
            value={state.update}
            onChange={(v) => patch("update", v)}
            options={[
              { id: "none", label: "Нет" },
              { id: "available", label: "Доступно" },
              { id: "updating", label: "Скачивание" },
            ]}
          />
        </div>
      </div>

      {/* Footer action */}
      <button
        type="button"
        onClick={onOpenSettingsWindow}
        className="flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-semibold leading-4 text-[var(--text-secondary)] transition-colors hover:bg-[var(--pill-bg)] hover:text-[var(--text-primary)]"
      >
        <span>Настройки в отдельном окне</span>
        <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-text)]" />
      </button>
    </div>
  );
}
