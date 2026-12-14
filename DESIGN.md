# COMSATSPrepHub Design System (`DESIGN.md`)

## Phase 2 foundation · 14 December 2026

Use the [approved direction](docs/v2/DESIGN_DIRECTION.md) and the [measured examples](docs/v2/phase-02/matrix.csv) when extending shared UI. The values in `src/index.css` are authoritative. Tailwind's extended theme points at those variables, including the legacy primary and numbered brand names. Existing utility-free stylesheets can consume the same roles directly.

### Appearance and initial paint

The parser runs `public/theme-init.js` before the font stylesheet. It sets the root class, native control scheme and theme-color. The v4 shell caches this file for offline reload. Keep its boolean mapping and browser-chrome colors aligned with `src/utils/theme.js` and the canvas colors. React subscribes to the runtime snapshot using `useSyncExternalStore`. Only an explicit choice writes storage. System removes `pph_dark`, Light stores `false` and Dark stores `true` as strings. Missing or unrecognized values follow the OS. The header and palette select the opposite resolved mode. Account → Preferences → Appearance on this device restores automatic switching. Earlier saved values are respected, including choices automatically written by older clients.

Runtime changes propagate between tabs via storage events. Storage failures leave the current tab operable. The root suppresses color transitions during a change. Do not persist a resolved system value on mount or use a separate component theme flag.

### Choosing a material

| Purpose | Use | Guardrail |
| --- | --- | --- |
| Content and cards | `--bg`, `--surface`, `--surface-2`, `--border` | Keep reading regions still. Reserve card lift for actionable elements. |
| Dialogs and feedback | `--surface-elevated`, `--shadow-3`, `--backdrop-scrim` | Use native dialogs, a unique title and an opaque panel. Return focus to the opener. Keep field errors inside the dialog. |
| Navigation glass | `--nav-glass-bg`, `--nav-mobile-bg`, `--glass-highlight`, `--glass-filter` | Use one 12 px filter at most per region. The default is opaque. Require fast updates, supported filtering, normal transparency and no forced colors. An open dialog turns filtering off. |
| Inputs | `--field-edge`, `--placeholder`, `--shadow-inset` | Use visible edges and inset depth for numeric fields. Keep the original input type and label. Use a solid focus outline even with a soft ring. |
| Empty and failed requests | `EmptyState`, `ErrorState`, `AppIcon` | A gently shaded SVG tile is enough for empty content. Use a plain danger icon, announced message and real retry on failure. Supply `heading="h1"` only for page-level states. |
| Paper | `--paper-surface` paired with `--paper-ink` | Keep the warm sheet opaque, respect print overrides and preserve the math and diagram surfaces. |
| Timed exam | `--danger-ink` on `--surface` with 2 px edge and clock | Below 30 seconds update the separate alert once. Leave the timer itself silent between ticks. No flashing or scaling. |

### Shared controls

- Pair `--brand` or `--brand-hover` with `--on-brand`. Use `--brand-2` for secondary accents. Use the success, warning, danger and info **ink** roles for text. Test every new tint against the actual background. [Contrast measurements](docs/v2/phase-02/contrast.json) include glass composited over black and white.
- Use `IconButton` for a named standalone icon action. Pass `label`, an AppIcon key via `icon` or short children, and `onClick`. The hover and focus hint repeats the accessible name and dismisses on Escape. Pass `busy` or `disabled` to prevent activation. Use `aria-pressed` for a stable-label toggle. Preserve native submit, tab and combobox semantics in their owners.
- Keep native `.ai-input` and `.ai-select` fields, `.btn-generate-ai`, labeled filters, and the existing selected and disabled states. Selected tabs add an underline. Keep roving focus, Arrow keys, Home and End with each tab list. Status badges need readable words. Keep sample and AI provenance visible.
- Use `PageHeader` for the page heading, subtitle and wrapping actions. Use `Skeleton` variants under a single named loading status. Use named toast dismissal, one announcement per notification, and inline errors for information needed after dismissal.
- Size shared controls to at least `--target-size` (44 px at default zoom). For a small native checkbox, size the surrounding label. The default keyboard outline is 2 px. Override `--focus-outline` on an inverse surface. Test the outline against adjacent fills and check clipping at 320 px.
- Keep 4–8 px between label and value, 12 px between controls, 16–24 px inside groups and 24–40 px between sections using `--space-*`. Use `--container-max` (80rem) for the shell and `--measure` (65ch) for supporting text. Use 8/14/20 px small, medium and large radii and shadow levels 1/2/3 for controls, menus and dialogs. Prefer `--dur-fast` (160 ms) for feedback and `--dur-base` (220 ms) for larger transitions.
- Shared page titles use `--fs-page` (1.625–2rem), Space Grotesk 700 at 1.2 line height. Preserve the single swap stylesheet, preconnects, existing language weights, system fallbacks and independent KaTeX delivery until route-specific font measurements. Use `--numeric` or `.tabular-nums` for changing values. Keep Urdu explanations at 2.15 line height with RTL direction.

## Brand Palette & Semantic Tokens (`src/index.css`)
All UI components consume CSS custom properties defined in `:root` (light mode) and `html.dark` (dark mode). Hardcoded hex colors in component stylesheets are forbidden.

### Core Brand & Surface Tokens
- **Light Mode (`:root`)**
  - Background (`--bg`): `#f7f8fa`
  - Primary Surface (`--surface`): `#ffffff`
  - Secondary Surface (`--surface-2`): `#f1f5f9`
  - Elevated Control Surface (`--surface-3`): `#e2e8f0`
  - Brand Navy (`--brand`): `#1e40af` (interactive blue `--brand-2`: `#2563eb`, sky highlight `--brand-light`: `#38bdf8`)
  - On-Brand Ink (`--on-brand`): `#ffffff`
  - Scholar Amber Accent (`--accent`): `#d97706`
  - Text (`--text`): `#0f172a`, Muted (`--text-muted`): `#334155`, Subtle (`--text-subtle`): `#475569`
- **Dark Mode (`html.dark`)**
  - Background (`--bg`): `#090e1a`
  - Primary Surface (`--surface`): `#111827`
  - Secondary Surface (`--surface-2`): `#1e293b`
  - Elevated Control Surface (`--surface-3`): `#334155`
  - Brand Sky (`--brand`): `#60a5fa` (`--brand-2`: `#3b82f6`, `--brand-light`: `#93c5fd`)
  - On-Brand Ink (`--on-brand`): `#0f172a`
  - Scholar Amber Accent (`--accent`): `#fbbf24`
  - Text (`--text`): `#f8fafc`, Muted (`--text-muted`): `#cbd5e1`, Subtle (`--text-subtle`): `#94a3b8`
- **Semantic & Specialized Tokens**
  - Status pairs: `--success` / `--success-soft` / `--success-ink`, `--warning` / `--warning-soft` / `--warning-ink`, `--info` / `--info-ink`, `--danger` / `--danger-soft` / `--danger-ink`
  - Math, Diagram & Code surfaces: `--code-bg`, `--code-header-bg`, `--code-border`, `--code-text`, `--code-accent`, `--math-surface`, `--math-formula-bg`, `--math-formula-border`, `--math-formula-pill`, `--math-note-bg`, `--math-note-border`, `--math-note-text`, `--paper-ink`
  - Backdrop & Shell surfaces: `--backdrop-scrim`, `--nav-glass-bg`, `--nav-pill-bg`, `--nav-mobile-bg`, `--footer-bg`, `--footer-bg-end`

## Typography Scale & Rules
- **Font Families**:
  - `--font-display`: `'Space Grotesk', 'Inter', system-ui, sans-serif` (hero `<h1>`, major section `<h2>`, navbar wordmark)
  - `--font-body`: `'Inter', system-ui, -apple-system, sans-serif`
  - `--font-mono`: `'JetBrains Mono', ui-monospace, 'Cascadia Code', monospace` (course codes like `CSC211`, code blocks and fixed-width timers)
  - `--font-urdu`: `'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif` (applied on `[dir="rtl"]` and `.urdu-text` with `line-height: 2.15`)
- **Consolidated Body Type Scale**:
  - `--fs-heading`: `1.25rem` (20px)
  - `--fs-body`: `0.9375rem` (15px)
  - `--fs-sm`: `0.875rem` (14px)
  - `--fs-data`: `0.8125rem` (13px, strictly for dense GPA/Dashboard tables, metadata, and tabular counters)
  - Exempt display hierarchy: Hero `<h1>` (`clamp(2.75rem, 6vw, 4.75rem)`), PageHeader `<h1>`, major KPI values, and navbar wordmark.
  - Zero text smaller than `13px` (`0.8125rem`) above the fold.
- **Numeric Precision**: Apply `.tabular-nums` (`font-variant-numeric: tabular-nums`) to all timers, scores, GPA/CGPA figures, paper counts, and progress metrics.
- **Casing**: Use sentence case for UI labels, tabs, and table headers (`text-transform: uppercase` reserved strictly for course codes such as `CSC211`).

## Z-Index & Top Layer Architecture
All stacked UI uses a 5-tier scale in `:root`, while modals and palettes render natively in the browser Top Layer via `<dialog>.showModal()`:
- `--z-base: 1` (page flow, sticky progress indicators)
- `--z-sticky: 40` (sticky quiz/paper toolbars)
- `--z-nav: 60` (top header)
- `--z-popover: 80` (mobile bottom navigation, floating scroll-to-top button and anchored popovers)
- `--z-toast: 100` (toast notifications, cookie consent, offline/install banners)
- **Top Layer**: `Modal.jsx`, `AuthModal.jsx`, and `CommandPalette.jsx` use native `<dialog>` + `showModal()`, styled with `dialog::backdrop`, `@starting-style`, `transition-behavior: allow-discrete`, and scroll-locked via `body:has(dialog[open])`.

## Motion, Modern CSS & Accessibility Rules
- **Progressive Web Platform Features**:
  - View Transitions API (`document.startViewTransition`) with `view-transition-name` handoff from subject cards to `SubjectPapers` header.
  - CSS Container Queries (`@container`) on Home bento grids, Subjects cards, SubjectPapers rows, Dashboard layout, and GPA workspace panels.
  - CSS Scroll-Driven Animations (`animation-timeline: scroll(root block)` for `PaperView` progress bar; `animation-timeline: view()` for Home below-the-fold reveals, gated behind `@supports` and `prefers-reduced-motion: no-preference`).
  - CSS Anchor Positioning (`anchor-name` / `position-anchor` / `position-try-fallbacks: flip-block`) inside `@supports` with absolute fallback for search/course popovers.
  - `content-visibility: auto; contain-intrinsic-size: auto 180px;` on long lists of subjects, papers, questions, and quiz review items.
- **Accessibility & Craft Guardrails**:
  - WCAG 2.2 AA contrast (`>= 4.5:1` normal text, `>= 3:1` large text) in both light and dark modes, `44x44px` minimum touch targets, visible `:focus-visible` rings, full keyboard navigation across comboboxes, modals, quizzes, flashcards, and paper reader.
  - Full `@media (prefers-reduced-motion: reduce)` parity across CSS, Framer Motion (`MotionConfig reducedMotion="user"`), programmatic scroll (`instant`), and Remotion (`ExamLoopPlayer` paused keyframe poster).
  - **Zero Decorative Clutter**: Zero eyebrow/kicker labels above headings, zero decorative non-interactive pills/chips/badges, zero `STEP 01/02/03` numbering, zero `transition: all`, zero emoji used as UI icons (use `AppIcon` inline SVGs), and zero em-dashes in newly written UI copy.
