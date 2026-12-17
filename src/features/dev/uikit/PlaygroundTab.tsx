import { useState } from "react";
import { Play, Sparkles } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { Surface, SurfaceElevation, SurfaceRadius } from "../../../components/ui/Surface";

export function PlaygroundTab() {
  const [elevation, setElevation] = useState<SurfaceElevation>(2);
  const [radius, setRadius] = useState<SurfaceRadius>("card");
  const [rim, setRim] = useState<"default" | "strong" | "none">("default");
  const [glow, setGlow] = useState<"on" | "off">("on");
  const [squircle, setSquircle] = useState<"on" | "off">("off");

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
      <Surface elevation={2} radius="card" className="md:col-span-5" contentClassName="flex flex-col gap-3.5 p-4">
        <div>
          <h2 className="text-[14px] font-bold">Конструктор карточки</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Покрути ощущения от карточки: высоту над фоном, углы и свет на гранях
          </p>
        </div>

        <div className="flex flex-col gap-1.5 text-[12px]">
          <span className="font-medium text-[var(--text-secondary)]">Высота над фоном</span>
          <SegmentedControl
            value={elevation}
            onChange={setElevation}
            options={[
              { id: 0, label: "Вдавлена" },
              { id: 2, label: "Карточка" },
              { id: 3, label: "Стекло" },
              { id: 4, label: "Окно" },
            ]}
          />
        </div>

        <div className="flex flex-col gap-1.5 text-[12px]">
          <span className="font-medium text-[var(--text-secondary)]">Мягкость углов</span>
          <SegmentedControl
            value={radius}
            onChange={setRadius}
            options={[
              { id: "control", label: "Острые" },
              { id: "track", label: "Средние" },
              { id: "card", label: "Мягкие" },
              { id: "modal", label: "Крупные" },
            ]}
          />
        </div>

        <div className="flex flex-col gap-1.5 text-[12px]">
          <span className="font-medium text-[var(--text-secondary)]">Световая кромка по краю</span>
          <SegmentedControl
            value={rim}
            onChange={setRim}
            options={[
              { id: "default", label: "Мягкая" },
              { id: "strong", label: "Яркая" },
              { id: "none", label: "Без кромки" },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-[12px]">
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-[var(--text-secondary)]">Подсветка сверху</span>
            <SegmentedControl
              value={glow}
              onChange={setGlow}
              options={[
                { id: "on", label: "Вкл" },
                { id: "off", label: "Выкл" },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-medium text-[var(--text-secondary)]">Плавный изгиб</span>
            <SegmentedControl
              value={squircle}
              onChange={setSquircle}
              options={[
                { id: "on", label: "Да" },
                { id: "off", label: "Нет" },
              ]}
            />
          </div>
        </div>
      </Surface>

      <div
        className="flex min-h-[280px] items-center justify-center rounded-[var(--radius-card)] border border-[var(--border-subtle)] p-6 md:col-span-7"
        style={{
          background:
            "radial-gradient(55% 75% at 20% 20%, rgba(var(--accent-rgb), 0.25), transparent 70%), radial-gradient(50% 70% at 85% 80%, rgba(var(--accent2-rgb), 0.22), transparent 70%), var(--elev-1-bg)",
        }}
      >
        <Surface
          elevation={elevation}
          radius={radius}
          rim={rim}
          glow={glow === "on"}
          squircle={squircle === "on"}
          className="w-full max-w-sm"
          contentClassName="flex flex-col gap-3.5 p-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] bg-gradient-to-br from-[var(--accent)] to-[var(--accent-2)] text-[var(--accent-ink)]">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div>
                <div className="text-[13px] font-bold leading-tight">Пример карточки</div>
                <div className="text-[11px] text-[var(--text-muted)]">Живой отклик на панораме</div>
              </div>
            </div>
            <span className="ot-badge rounded bg-[var(--control-bg)] px-2 py-0.5 text-[10px] font-semibold">
              V2026.12
            </span>
          </div>

          <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
            Переключай параметры слева, чтобы подобрать идеальный баланс объёма, прозрачности и читаемости текста.
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="secondary" size="sm">Подробнее</Button>
            <Button variant="primary" size="sm" sheen>
              <Play className="h-3.5 w-3.5" />
              Играть
            </Button>
          </div>
        </Surface>
      </div>
    </div>
  );
}
