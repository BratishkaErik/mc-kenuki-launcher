import { useState } from "react";
import { Bug, ExternalLink } from "lucide-react";
import { DockMetricsStyle } from "../types";

export type DevScenario =
  | "real"
  | "login"
  | "main_0"
  | "main_4"
  | "main_14"
  | "downloading"
  | "error"
  | "offline"
  | "update";

export const DEV_CHANNEL_NAME = "kenuki-dev-sim";

const SCENARIOS: { id: DevScenario; label: string; hint: string }[] = [
  { id: "real", label: "Реальный режим", hint: "Живые данные без моков" },
  { id: "login", label: "1. Первый вход (Гость)", hint: "Экран приветствия SSO" },
  { id: "main_0", label: "2. Главная · 0 игроков", hint: "Сервер онлайн, пусто" },
  { id: "main_4", label: "3. Главная · 4 игрока", hint: "Список в 2 колонки" },
  { id: "main_14", label: "4. Главная · 14 игроков", hint: "Сетка скин-голов" },
  { id: "downloading", label: "5. Параллельная загрузка", hint: "Прогресс + Подробнее" },
  { id: "error", label: "6. Ошибка файла (SHA)", hint: "Баннер восстановления" },
  { id: "offline", label: "7. Офлайн-режим", hint: "Нет связи, запуск без сервера" },
  { id: "update", label: "8. Доступно обновление", hint: "Зелёная иконка в шапке" },
];

const DOCK_STYLES: { id: DockMetricsStyle; label: string }[] = [
  { id: "capsule", label: "1. Капсула" },
  { id: "minimal", label: "2. Линия" },
  { id: "steam", label: "3. Два яруса" },
  { id: "bold", label: "4. Bold Focus" },
  { id: "rightFull", label: "5. Право (полный)" },
  { id: "rightClean", label: "6. Право (чистый)" },
];

export function DevSimulatorWindow({ onOpenSettingsWindow }: { onOpenSettingsWindow: () => void }) {
  const [active, setActive] = useState<DevScenario>("real");
  const [dockStyle, setDockStyle] = useState<DockMetricsStyle>("capsule");

  const broadcast = (nextScenario: DevScenario, nextStyle: DockMetricsStyle) => {
    try {
      const ch = new BroadcastChannel(DEV_CHANNEL_NAME);
      ch.postMessage({ scenario: nextScenario, dockStyle: nextStyle });
      ch.close();
    } catch {
      // Ignore if BroadcastChannel unavailable
    }
  };

  const selectScenario = (next: DevScenario) => {
    setActive(next);
    broadcast(next, dockStyle);
  };

  const selectDockStyle = (nextStyle: DockMetricsStyle) => {
    setDockStyle(nextStyle);
    setActive("downloading");
    broadcast("downloading", nextStyle);
  };

  return (
    <div className="flex h-screen w-screen flex-col justify-between gap-2.5 overflow-y-auto bg-[var(--win-bg)] p-3.5 text-[var(--text-primary)] select-none">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 pb-1 text-[13px] font-bold">
          <Bug className="h-4 w-4 text-[var(--accent)]" />
          <span>KenukiMC Dev Simulator</span>
        </div>

        <div className="flex flex-col gap-1.5">
          {SCENARIOS.map((s) => {
            const isSelected = active === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => selectScenario(s.id)}
                className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                  isSelected
                    ? "border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.18)] text-[var(--accent)]"
                    : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-primary)] hover:bg-[var(--pill-hover)]"
                }`}
              >
                <span className="text-[12px] font-semibold">{s.label}</span>
                <span className="text-[10.5px] text-[var(--text-muted)]">{s.hint}</span>
              </button>
            );
          })}
        </div>

        <div className="pt-1">
          <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Стиль прогресс-бара (в Загрузке)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {DOCK_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => selectDockStyle(st.id)}
                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  dockStyle === st.id
                    ? "border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.18)] text-[var(--accent)]"
                    : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-secondary)] hover:bg-[var(--pill-hover)]"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenSettingsWindow}
        className="flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] py-2 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)]"
      >
        <span>Настройки в отдельном окне</span>
        <ExternalLink className="h-3.5 w-3.5 text-[var(--accent)]" />
      </button>
    </div>
  );
}
