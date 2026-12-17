# KenukiMC Launcher Architecture

Desktop Minecraft launcher built with **Tauri v2** (Rust backend) + **React 19 / TypeScript / Tailwind CSS v4** frontend.

## Directory Structure

```text
launcher/
├── src/
│   ├── styles/                  # Modular CSS design tokens & surface primitives
│   │   ├── tokens.css           # Palettes, Dark/Light Elevation 0..4, concentric radii
│   │   ├── surfaces.css         # 4-layer .ui-surface-* & .ui-hitbox rules
│   │   ├── typography.css       # Base font setup & OpenType (.ot-badge, .ot-id, .tabular-nums)
│   │   └── controls.css         # .cta-sheen, .kenuki-range, View Transitions
│   ├── components/ui/           # Typed Design System widget library (barrel: index.ts)
│   │   ├── Surface.tsx          # Elevation 0..4 4-layer container
│   │   ├── SectionCard.tsx      # Titled Elevation 2 card wrapper
│   │   ├── SettingRow.tsx       # Semantic label + description + control row
│   │   ├── OverlaySheet.tsx     # Synchronized scrim + Elevation 4 modal sheet + Esc
│   │   ├── Popover.tsx          # AnchoredPopover (Elevation 3 React Portal)
│   │   ├── Button.tsx           # Button, Hitbox, IconButton
│   │   ├── SegmentedControl.tsx # Recessed Elevation-0 track with optional layoutId
│   │   ├── Switch.tsx, Slider.tsx, Badge.tsx, Menu.tsx, Text.tsx
│   │   └── viewTransition.ts    # document.startViewTransition wrapper
│   ├── features/
│   │   ├── shell/               # Atmosphere (3-layer mountains + particles), Titlebar
│   │   ├── auth/                # LoginView, BlueprintCubeCanvas, SkinHead, useAuth
│   │   ├── server/              # ServerDashboard, NewsReaderSheet, useServerFeed
│   │   ├── launch/              # LaunchDock (progress, details, error/crash diagnosis)
│   │   ├── settings/            # SettingsView (embedded page & ?settings=1 standalone)
│   │   └── dev/                 # DevSimulator (?dev=1) & UI Kit Workbench (?uikit=1)
│   ├── App.tsx                  # Screen orchestration & contextual Titlebar state
│   └── i18n.ts                  # Typed RU/EN/KK localization strings
└── src-tauri/                   # Rust core: auth, modpack sync, Java runtime, game launch
```

## Key Architectural Rules

1. **No ad-hoc glass/scrim `<div>`s in features**: Screens compose strictly from `src/components/ui` widgets so borders, elevation, shadows, hitboxes, and typography stay consistent.
2. **Screen Transitions (`viewTransition.ts`)**: `Dashboard ⇄ Settings` runs inside `document.startViewTransition()` on `view-transition-name: page-stage`. This preserves live `backdrop-filter` blur on Dark obsidian cards without mid-animation unblurred mountain flashes.
3. **Backdrop Root Isolation**: `LaunchDock`'s `backdrop-blur-xl` bar sits as a sibling to its floating overlays (`detailsOpen`, `error`), never as their ancestor. Dropdown menus (`Elevation 3`) render via `AnchoredPopover` into `document.body`.
4. **Dev Tools**:
   - `/?dev=1` (`Ctrl+Shift+D`): **Dev Simulator** window controlling orthogonal UI states over `BroadcastChannel`.
   - `/?uikit=1`: **Design System Workbench** (5 tabs: `Пространство и темы`, `Кнопки и статусы`, `Форма и оверлеи`, `Блоки лаунчера`, `Песочница`).
