import { useState } from "react";
import { Bug, ExternalLink } from "lucide-react";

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

export type ProfileButtonVariant = "a_ghost" | "b_pill" | "c_aura";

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

export function DevSimulatorWindow({ onOpenSettingsWindow }: { onOpenSettingsWindow: () => void }) {
  const [active, setActive] = useState<DevScenario>("real");
  const [profileVariant, setProfileVariant] = useState<ProfileButtonVariant>("b_pill");

  const selectScenario = (next: DevScenario) => {
    setActive(next);
    try {
      const ch = new BroadcastChannel(DEV_CHANNEL_NAME);
      ch.postMessage({ scenario: next });
      ch.close();
    } catch {
      // Ignore if BroadcastChannel unavailable
    }
  };

  const selectProfileVariant = (next: ProfileButtonVariant) => {
    setProfileVariant(next);
    try {
      const ch = new BroadcastChannel(DEV_CHANNEL_NAME);
      ch.postMessage({ profileVariant: next });
      ch.close();
    } catch {
      // Ignore if BroadcastChannel unavailable
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col justify-between gap-2.5 overflow-y-auto bg-[var(--win-bg)] p-3.5 text-[var(--text-primary)] select-none">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 pb-1 text-[13px] font-bold">
          <Bug className="h-4 w-4 text-[var(--accent-text)]" />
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
                    ? "border-[var(--accent-text)] bg-[rgba(var(--accent-rgb),0.16)] text-[var(--accent-text)]"
                    : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-primary)] hover:bg-[var(--pill-hover)]"
                }`}
              >
                <span className="text-[12px] font-semibold">{s.label}</span>
                <span className="text-[10.5px] text-[var(--text-muted)]">{s.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">
            Кнопка профиля в шапке
          </span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: "a_ghost", label: "A. Прозрачная" },
                { id: "b_pill", label: "B. Плоская" },
                { id: "c_aura", label: "C. Живая аура" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectProfileVariant(opt.id)}
                className={`rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  profileVariant === opt.id
                    ? "border-[var(--accent-text)] bg-[rgba(var(--accent-rgb),0.16)] text-[var(--accent-text)]"
                    : "border-[var(--win-border)] bg-[var(--pill-bg)] text-[var(--text-secondary)] hover:bg-[var(--pill-hover)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettingsWindow}
          className="flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--win-border)] bg-[var(--pill-bg)] py-2 text-[12px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--pill-hover)]"
        >
          <span>Настройки в отдельном окне</span>
          <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-text)]" />
        </button>
      </div>
    </div>
  );
}
