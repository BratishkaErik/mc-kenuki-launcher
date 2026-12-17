import { useEffect, useState } from "react";
import {
  ArrowDownCircle,
  Bug,
  ExternalLink,
  Layers,
  Layout,
  Play,
  Server,
  Users,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { SegmentedControl } from "../../components/ui/SegmentedControl";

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
    <div className={`flex flex-col gap-1.5 py-2 first:pt-0 last:pb-0 transition-opacity ${disabled ? "pointer-events-none opacity-40" : ""}`}>
      <div className="flex items-center gap-2 text-[12px] font-semibold leading-4 text-[var(--text-secondary)]">
        <Icon className="h-3.5 w-3.5 text-[var(--accent-text)]" />
        <span>{label}</span>
      </div>
      <SegmentedControl
        ariaLabel={label}
        options={options}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  );
}

export function DevSimulatorWindow({
  onOpenSettingsWindow,
  onOpenUiKitWindow,
}: {
  onOpenSettingsWindow: () => void;
  onOpenUiKitWindow: () => void;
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

  useEffect(() => {
    const resetOnClose = () => {
      try {
        const ch = new BroadcastChannel(DEV_CHANNEL_NAME);
        ch.postMessage({ state: { ...DEFAULT_DEV_SIM_STATE, enabled: false } });
        ch.close();
      } catch {
        // Ignore if BroadcastChannel unavailable
      }
    };
    window.addEventListener("beforeunload", resetOnClose);
    return () => window.removeEventListener("beforeunload", resetOnClose);
  }, []);

  const patch = <K extends keyof DevSimState>(key: K, val: DevSimState[K]) => {
    broadcast({ ...state, enabled: true, [key]: val });
  };

  const isLogin = state.screen === "login";
  const isOnline = state.server === "online";

  return (
    <div
      className="flex h-screen w-screen flex-col justify-between gap-3 overflow-y-auto p-3.5 text-[var(--text-primary)] select-none"
      style={{
        background:
          "radial-gradient(75% 45% at 20% 0%, rgba(var(--accent-rgb), 0.16), transparent 70%), var(--elev-standalone-bg)",
      }}
    >
      <div className="flex flex-col gap-3">
        {/* Header & Mode Switch */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[14px] font-bold leading-5">
            <Bug className="h-4 w-4 text-[var(--accent-text)]" />
            <span>Dev Simulator</span>
          </div>
          <SegmentedControl
            ariaLabel="Режим Dev Simulator"
            value={state.enabled ? "sim" : "real"}
            onChange={(mode) => broadcast({ ...state, enabled: mode === "sim" })}
            options={[
              { id: "real", label: "Реал" },
              { id: "sim", label: "Симуляция" },
            ]}
          />
        </div>

        {/* Orthogonal Controls */}
        <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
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

      {/* Footer actions */}
      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3">
        <Button variant="secondary" size="sm" onClick={onOpenSettingsWindow}>
          <span>Настройки</span>
          <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-text)]" />
        </Button>
        <Button variant="secondary" size="sm" onClick={onOpenUiKitWindow}>
          <Layers className="h-3.5 w-3.5 text-[var(--accent-text)]" />
          <span>UI Kit</span>
        </Button>
      </div>
    </div>
  );
}
