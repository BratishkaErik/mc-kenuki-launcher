# UX Patterns & Navigation Rules

## 1. Contextual Titlebar Navigation
Everything to the left of the `|` window-controls divider in `Titlebar` is dynamic app chrome:
- **Main Screen (`main`)**: Left = `[Logo + KenukiMC]`; Right = `[Profile Menu]`, `[Settings Gear]` (`Ctrl+Click` pops out `?settings=1`), `[Update Badge]` (when available).
- **Settings (`settings`) / News (`news`)**: Left morphs into **`[← Назад к запуску]`**; Right swaps Profile & Settings gear for the contextual screen action (**`Отдельное окно ↗`** in Settings, **`На портале ↗`** in News when URL exists). Saves ~40px vertical space and avoids duplicate in-page back bars.

## 2. Settings Architecture
- **No giant full-screen modal box**: Settings renders as a clean page directly under `Titlebar` on the `Atmosphere` canvas, organized into two `SectionCard` groups (`Игра` and `Интерфейс`).
- **Visual parity**: Both embedded Settings and standalone `?settings=1` share the exact same layout and tinted canvas background.

## 3. Screen Transitions & Backdrop Integrity
- **Workspace switches (`Main ⇄ Settings ⇄ Login`)** use `runViewTransition()` (`document.startViewTransition` on `view-transition-name: page-stage`), keeping `backdrop-filter` glass intact with zero unblurred mountain flashes.
- **Popovers & Modals** never nest inside a `backdrop-filter` parent (`LaunchDock` overlays sit outside `<footer className="backdrop-blur-xl">`; `Titlebar` dropdowns portal via `AnchoredPopover`).

## 4. Two-Tier Server Card & Adaptive Presence
- **Server Card**: Top status strip (`Онлайн` / `Оффлайн` / `Нет связи` + `Badge`) above a recessed `Elevation 0` tile containing `mc.kenuki.dev` and direct CTA buttons (`Портал ↗`, `Карта мира ↗` or `Повторить`).
- **Now Playing**: Compact `flex-wrap` player chips with 3D `SkinHead` shadows for `1–6` players; compact avatar grid for `> 6` players.

## 5. Dev Workbench (`?uikit=1` & `?dev=1`)
- **`?dev=1` (`DevSimulator`)**: Orthogonal state switches (`Реал | Симуляция`, `Экран`, `Сервер`, `Игроки`, `Док-панель`, `Обновление`) fitting in a `360×550` window with zero scrollbars.
- **`?uikit=1` (`UiKitShowcase`)**: 5-tab live inspection workbench (`Пространство и темы`, `Кнопки и статусы`, `Форма и оверлеи`, `Блоки лаунчера`, `Песочница`) written in plain UX language.
