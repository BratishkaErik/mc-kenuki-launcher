import { Sparkles } from "lucide-react";
import { Surface } from "../../../components/ui/Surface";

const THEMES: { theme: "dark" | "light"; palette: "emerald" | "amethyst" | "amber"; label: string }[] = [
  { theme: "light", palette: "emerald", label: "Светлая · Изумруд" },
  { theme: "light", palette: "amethyst", label: "Светлая · Аметист" },
  { theme: "light", palette: "amber", label: "Светлая · Янтарь" },
  { theme: "dark", palette: "emerald", label: "Тёмная · Изумруд" },
  { theme: "dark", palette: "amethyst", label: "Тёмная · Аметист" },
  { theme: "dark", palette: "amber", label: "Тёмная · Янтарь" },
];

export function FoundationsTab() {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[14px] font-bold">Слои пространства: что ближе, а что дальше</h2>
          <span className="text-[12px] text-[var(--text-muted)]">
            От вдавленных полей ввода до всплывающих окон поверх фоновой сцены
          </span>
        </div>

        <div
          className="relative overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] p-5"
          style={{
            background:
              "radial-gradient(60% 80% at 15% 15%, rgba(var(--accent-rgb), 0.24), transparent 70%), radial-gradient(50% 70% at 88% 82%, rgba(var(--accent2-rgb), 0.22), transparent 70%), var(--elev-1-bg)",
          }}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <Surface elevation={2} radius="card" glow className="md:col-span-7" contentClassName="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold">Обычная карточка</span>
                <span className="ot-badge rounded bg-[var(--control-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                  ОСНОВА ЭКРАНА
                </span>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Достаточно плотная, чтобы текст легко читался даже поверх яркого неба и пейзажа.
              </p>
              <Surface elevation={0} radius="track" contentClassName="flex items-center justify-between p-2.5 text-[12px]">
                <span className="font-medium text-[var(--text-secondary)]">Вдавленное поле / трек переключателя</span>
                <span className="text-[11px] text-[var(--text-muted)]">Ниже фона</span>
              </Surface>
            </Surface>

            <div className="relative flex flex-col gap-3 md:col-span-5">
              <Surface elevation={3} radius="card" glow contentClassName="p-3.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-bold">Выпадающее меню / подсказка</span>
                  <span className="ot-badge text-[10px] text-[var(--accent-text)]">МАТОВОЕ СТЕКЛО</span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Мягко размывает фон под собой, сохраняя живой оттенок окружения.
                </p>
              </Surface>

              <Surface elevation={4} radius="modal" glow contentClassName="p-3.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-1.5 font-bold">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    Модальное окно
                  </span>
                  <span className="ot-badge text-[10px] text-[var(--accent-text)]">ВЫСШИЙ СЛОЙ</span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Самый заметный слой: широкая тень на светлом фоне или свечение грани в темноте.
                </p>
              </Surface>
            </div>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[14px] font-bold">Все 6 тем оформления</h2>
          <span className="text-[12px] text-[var(--text-muted)]">
            В темноте разделяем светом на гранях · На свету — мягкой цветной тенью
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEMES.map((item) => (
            <div
              key={item.label}
              data-theme={item.theme}
              data-palette={item.palette}
              className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] p-3.5 text-[var(--text-primary)]"
            >
              <div className="mb-2.5 flex items-center justify-between text-[11px]">
                <span className="font-bold">{item.label}</span>
                <span className="ot-badge rounded bg-[var(--control-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                  {item.theme === "dark" ? "СВЕТ И ГРАНИ" : "ФАРФОР И ТЕНЬ"}
                </span>
              </div>
              <Surface elevation={2} radius="card" glow contentClassName="flex items-center justify-between gap-2 p-3">
                <div>
                  <div className="text-[12px] font-semibold">Карточка</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {item.theme === "dark" ? "Блик сверху, глубже фон" : "Мягкий свет без бликов"}
                  </div>
                </div>
                <span className="rounded-[var(--radius-control)] bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)]">
                  Играть
                </span>
              </Surface>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Surface elevation={2} radius="card" contentClassName="flex flex-col gap-3 p-4">
          <h3 className="text-[13px] font-bold">Читаемость текстов и цифр</h3>
          <div className="grid grid-cols-2 gap-2">
            <Surface elevation={0} radius="track" contentClassName="p-2.5">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Версии и теги</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="ot-badge rounded bg-[var(--control-bg)] px-1.5 py-0.5 text-[11px] font-semibold">
                  V2026.12.7
                </span>
                <span className="ot-badge rounded bg-[var(--control-bg)] px-1.5 py-0.5 text-[11px] font-semibold">
                  NEOFORGE 1.21.1
                </span>
              </div>
            </Surface>
            <Surface elevation={0} radius="track" contentClassName="p-2.5">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Коды и живые счётчики</div>
              <div className="ot-id mt-1 text-[13px] font-semibold">0x7F0A-0091</div>
              <div className="tabular-nums text-[11px] text-[var(--text-secondary)]">42.8 МБ/с · 4 / 50</div>
            </Surface>
          </div>
          <div className="flex flex-col gap-1 border-t border-[var(--border-subtle)] pt-2 text-[12px]">
            <span className="font-semibold text-[var(--text-primary)]">Главный акцент — заголовки и важные цифры</span>
            <span className="text-[var(--text-secondary)]">Основной текст — описания и подписи</span>
            <span className="text-[var(--text-muted)]">Второстепенное — даты и подсказки</span>
          </div>
        </Surface>

        <Surface elevation={2} radius="card" contentClassName="flex flex-col justify-between gap-3 p-[var(--space-card-pad)]">
          <div>
            <h3 className="text-[13px] font-bold">Согласованные скругления</h3>
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">
              Внешний угол карточки всегда плавнее внутреннего угла кнопки — линии идут параллельно и не спорят друг с другом.
            </p>
          </div>
          <Surface elevation={0} radius="track" contentClassName="flex items-center justify-between gap-3 p-3">
            <span className="text-[12px] text-[var(--text-secondary)]">Угол кнопки повторяет изгиб карточки</span>
            <span className="rounded-[var(--radius-control)] bg-[var(--control-active-bg)] px-2.5 py-1 text-[11px] font-semibold ring-1 ring-[var(--control-active-border)]">
              Кнопка
            </span>
          </Surface>
        </Surface>
      </section>
    </div>
  );
}
