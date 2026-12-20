import { useEffect, useState } from "react";
import { Layers, Palette, SunMoon } from "lucide-react";
import {
  SegmentedControl,
  Surface,
  runThemeModeTransition,
  runThemeRevealTransition,
} from "../../components/ui";
import { ButtonsBadgesTab } from "./uikit/ButtonsBadgesTab";
import { FormsOverlaysTab } from "./uikit/FormsOverlaysTab";
import { FoundationsTab } from "./uikit/FoundationsTab";
import { PatternsTab } from "./uikit/PatternsTab";
import { PlaygroundTab } from "./uikit/PlaygroundTab";
import { ServerSelectorTab } from "./uikit/ServerSelectorTab";

type ThemeKind = "dark" | "light";
type PaletteKind = "emerald" | "amethyst" | "amber";
type ShowcaseTab =
  | "foundations"
  | "buttons"
  | "forms"
  | "patterns"
  | "selectors"
  | "playground";

export function UiKitShowcaseWindow() {
  const [theme, setTheme] = useState<ThemeKind>(
    () => (document.documentElement.getAttribute("data-theme") as ThemeKind) || "dark",
  );
  const [palette, setPalette] = useState<PaletteKind>(
    () => (document.documentElement.getAttribute("data-palette") as PaletteKind) || "emerald",
  );
  const [tab, setTab] = useState<ShowcaseTab>("foundations");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-palette", palette);
  }, [theme, palette]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-y-auto bg-[var(--canvas-bg)] p-5 text-[var(--text-primary)] select-none">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 pb-8">
        <Surface elevation={2} radius="card" glow contentClassName="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-gradient-to-br from-[var(--accent)] to-[var(--accent-2)] text-[var(--accent-ink)] shadow-sm">
                <Layers className="h-4.5 w-4.5" />
              </div>
              <div>
                <h1 className="text-[15px] font-bold leading-5">Стиль и элементы KenukiMC</h1>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Живая витрина: темы, глубина, кнопки, формы и конструктор карточки
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <SunMoon className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <SegmentedControl
                  ariaLabel="Тема"
                  value={theme}
                  onChange={(next, e) =>
                    runThemeModeTransition(
                      e ? { x: e.clientX, y: e.clientY } : undefined,
                      () => setTheme(next),
                    )
                  }
                  options={[
                    { id: "dark", label: "Тёмная" },
                    { id: "light", label: "Светлая" },
                  ]}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <Palette className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <SegmentedControl
                  ariaLabel="Палитра"
                  value={palette}
                  onChange={(next, e) =>
                    runThemeRevealTransition(
                      e ? { x: e.clientX, y: e.clientY } : undefined,
                      () => setPalette(next),
                    )
                  }
                  options={[
                    { id: "emerald", label: "Изумруд" },
                    { id: "amethyst", label: "Аметист" },
                    { id: "amber", label: "Янтарь" },
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <SegmentedControl
              ariaLabel="Разделы витрины"
              value={tab}
              onChange={setTab}
              tone="neutral"
              options={[
                { id: "foundations", label: "Пространство и темы" },
                { id: "buttons", label: "Кнопки и статусы" },
                { id: "forms", label: "Форма и оверлеи" },
                { id: "patterns", label: "Блоки лаунчера" },
                { id: "selectors", label: "Селектор серверов" },
                { id: "playground", label: "Песочница" },
              ]}
            />
          </div>
        </Surface>

        {tab === "foundations" && <FoundationsTab />}
        {tab === "buttons" && <ButtonsBadgesTab />}
        {tab === "forms" && <FormsOverlaysTab />}
        {tab === "patterns" && <PatternsTab />}
        {tab === "selectors" && <ServerSelectorTab />}
        {tab === "playground" && <PlaygroundTab />}
      </div>
    </div>
  );
}
