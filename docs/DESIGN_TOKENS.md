# Design Tokens & Spatial Physics

All tokens live in `launcher/src/styles/tokens.css` and follow a **tiered semantic hierarchy**. Neutral tints and shadows use `color-mix(in oklab, ...)` to prevent Chromium low-chroma hue shifts.

## 1. Mode-Adaptive Depth (Dark vs Light)

| Mode | Philosophy | `Elevation 2` Card Surface | Shadows & Edges |
| :--- | :--- | :--- | :--- |
| **Dark** | **Deep Obsidian Translucent Glass** — lets `Atmosphere` mountains & aurora breathe through without milky haze | `rgba(10, 14, 24, 0.58)` + 5% `--accent-rgb` + `blur(18px) saturate(145%)` | Deep dark shadows + `1px` `--rim-border-subtle` + subtle top `inset 0 1px 0` specular |
| **Light** | **Soft Frosted Porcelain** — avoids blinding `#ffffff` glare for astigmatism comfort | `rgba(248, 250, 252, 0.90)` + 4% `--accent` + `blur(18px) saturate(145%)` | Layered `--accent`-tinted shadows (`22%` mix) + crisp tinted border + white top specular |

## 2. Elevation Scale (`0..4`)

- **`Elevation 0` (Recessed)**: `--elev-0-bg`, `--elev-0-shadow` (`inset`). Used for `SegmentedControl` tracks, `Switch` off-tracks, and nested server status tiles.
- **`Elevation 1` (Canvas)**: `--canvas-bg` (`--elev-1-bg`). Calm base window canvas (`70%` visual budget).
- **`Elevation 2` (Cards)**: Structural cards (`ServerDashboard`, `SectionCard` in `SettingsView`).
- **`Elevation 3` (Context Menus)**: High-opacity surface (`0.95` Dark / `0.98` Light, **no `backdrop-filter`**) for `AnchoredPopover` dropdowns so underlying text never bleeds through and `opacity` exit fades work cleanly.
- **`Elevation 4` (Modals & Large Sheets)**: `--elev-4-bg` (`0.92` Dark / `0.97` Light) + `blur(24px) saturate(165%)` for `OverlaySheet`, download details, and error/crash sheets.
- **`--elev-standalone-bg`**: Opaque surface token matching `Elevation 4` for standalone utility windows (`?settings=1`, `?dev=1`).

## 3. Concentric Radii & Geometry

`R_outer = R_inner + padding` keeps nested corners optically parallel:
- `--radius-control`: `8px` (buttons, segment thumbs, chips)
- `--radius-track`: `11px` (`8px + 3px` `--space-track-pad`)
- `--radius-card`: `20px` (`8px + 12px` `--space-card-pad`)
- `--radius-modal`: `24px`

Progressive enhancement: `@supports (corner-shape: squircle)` applies squircle curvature when `[data-squircle="true"]`.

## 4. Semantic Controls & Borders

- `--control-bg`, `--control-hover`, `--control-active-bg`, `--control-active-border`
- `--border-subtle`, `--rim-border-subtle`, `--rim-border-strong`
- `--rim-specular`, `--rim-specular-strong`
- Accessibility: `@media (prefers-reduced-transparency: reduce)` disables `backdrop-filter` and raises opacity; `@media (forced-colors: active)` restores `CanvasText` borders.

## 5. OpenType Typography (`typography.css`)

- `.tabular-nums`: Equal-width numerals for live counters (`4 / 50`, `18.4 МБ/с`).
- `.ot-badge`: `"case" 1, "tnum" 1` for uppercase version/platform pills (`V2026.12.7`, `NEOFORGE 1.21.1`).
- `.ot-id`: `"tnum" 1, "zero" 1` (`slashed-zero`) for player UUIDs and build IDs.
