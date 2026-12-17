# UI Component Library (`src/components/ui`)

All reusable UI primitives are exported from `launcher/src/components/ui/index.ts`. Feature modules must compose these widgets instead of writing raw glass, border, switch, or modal-scrim divs.

## Surfaces & Containers

- **`Surface`** (`elevation: 0|1|2|3|4`, `radius: "control"|"track"|"card"|"modal"|"pill"`, `rim: "default"|"strong"|"none"`, `glow?: boolean`, `squircle?: boolean`)
  4-layer architecture:
  1. **Carrier** (`.ui-surface-carrier`): outer elevation shadow + `isolation: isolate` (except `L3` `auto`).
  2. **Material** (`.ui-surface-material`): `display: flex; flex-direction: column; min-height: 0; overflow: hidden;` + single-pass `1px` `border` (avoids subpixel corner clipping at 125%/150% DPI) + background/blur.
  3. **Atmosphere** (`.ui-surface-glow` + `.ui-surface-rim`): `pointer-events: none` top specular `inset 0 1px 0` + subtle radial highlight.
  4. **Content** (`.ui-surface-content`): `z-index: 2` scrollable or flex children.
- **`SectionCard`**: Titled `Elevation 2` `<Surface>` with optional `headerRight` slot.
- **`SettingRow`**: Standardized row with `title`, optional `description` (`monoDescription` for paths), and right-aligned `control`.
- **`OverlaySheet`**: Synchronized `motion.div` dark scrim (`bg-black/40`) + `Elevation 4` modal sheet + `Esc` & click-outside dismissal.
- **`AnchoredPopover`**: Renders an `Elevation 3` menu into `document.body` via `createPortal` anchored to `anchorRef.current.getBoundingClientRect()`.

## Interactive Controls

- **`Button`** (`variant: "primary"|"secondary"|"ghost"|"danger"`, `size: "sm"|"md"|"lg"`, `sheen?: boolean`): Supports `forwardRef`.
- **`Hitbox` & `IconButton`**: Guarantees a minimum `36×36px` hit target (`.ui-hitbox`) around compact visual icons ("Eye vs Finger").
- **`SegmentedControl`**: Recessed `Elevation 0` track (`tone: "accent"|"neutral"`, optional `layoutId` for animated shared pill, optional `icon` per option).
- **`Switch`**: Accessible `role="switch"` toggle with spring thumb.
- **`Slider`**: Typed range slider synchronized with `--range-pct` across WebView2 and WKWebView.
- **`MenuItem`**: Standard row inside `AnchoredPopover` (`active`, `tone: "default"|"danger"`, `icon`, `trailing`).

## Typography & Status

- **`Text`** (`variant: "heading"|"title"|"body"|"meta"|"id"|"code"`): Enforces 100/70/40% contrast hierarchy and `.ot-id` / `.select-text` defaults.
- **`Badge`** (`tone: "neutral"|"accent"|"ok"|"warn"|"danger"`, `dot?: boolean`, `pulse?: boolean`, `caps?: boolean`): `.ot-badge` pill with optional live status indicator.
