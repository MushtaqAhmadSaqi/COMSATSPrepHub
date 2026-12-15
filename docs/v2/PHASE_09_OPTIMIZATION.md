# Phase 9 — Performance, Motion & Accessibility Optimization

15 December 2026 · [Phase 1 Baseline](PERFORMANCE_BASELINE.md) · [Machine Results JSON](phase-09/results.json) · [Progress Tracker](../../UI_UPGRADE_PROGRESS.md)

## 1. Bundle & Runtime Optimizations

### Implemented changes
1. **Framer Motion `LazyMotion` (`domAnimation`) + `m` tree-shaking** (`src/main.jsx`, `src/App.jsx`, `src/utils/toast.jsx`, `src/components/CookieNotice/CookieNotice.jsx`, `src/components/InstallPrompt/InstallPrompt.jsx`, `src/pages/Quiz/Quiz.jsx`, `src/pages/TakeAiQuiz/TakeAiQuiz.jsx`, `src/pages/Subjects/Subjects.jsx`, `src/pages/SubjectPapers/SubjectPapers.jsx`, `src/pages/AiQuizGenerator/AiQuizGenerator.jsx`):
   - Preserved `<MotionConfig reducedMotion="user">` at the root in `src/main.jsx` and wrapped `<App />` in `<LazyMotion features={domAnimation}>`.
   - Replaced full `motion.*` imports with `m.*` across all UI consumers and replaced `ToastProvider`'s `mode="popLayout"` + `layout` prop with `mode="sync"` transform/opacity transitions so `domMax` layout projection is not bundled.
2. **Synchronous Deep-Link Route Initialization & View Transitions Cleanup** (`src/App.jsx`, `src/index.css`):
   - Initialized `activePath` synchronously from `isPasswordRecoveryUrl(...)` / `normalizeRoute(currentRoute())` instead of defaulting to `'home'` and syncing in an effect, eliminating unnecessary `<Home />` renders and Home Supabase catalog requests on direct hash deep links (verified in `tests/ui-perf.test.jsx` and cold `#gpa` browser audit).
   - Bypassed `<AnimatePresence>` exit delays whenever native `document.startViewTransition` (`!reduceMotion`) or `prefers-reduced-motion: reduce` handles route switching synchronously inside `flushSync`, eliminating transient dual-`<h1>` DOM states during hash switches and keeping fallback opacity transitions at `180 ms`.
3. **Scroll & Viewport CLS Elimination** (`src/App.css`, `src/pages/PaperView/PaperView.jsx`):
   - Reserved viewport height on `.main-content` (`min-height: calc(100dvh - var(--nav-height))`) and `.route-loading-grid` (`min-height: calc(100dvh - var(--nav-height) - 5rem)`), preventing `.app-footer` from jumping downward as lazy route chunks mount (reducing lazy-route CLS from `0.11–0.26` to `0.00` across all 7 secondary routes measured).
   - Added `heading="h1"` to `PaperView`'s `EmptyState` (`No past paper selected`) so direct `#paper-view` loads without a selected paper retain a valid single `<h1>` landmark.
4. **`MathText` Memoization** (`src/components/MathText/MathText.jsx`):
   - Exported `React.memo(MathText)` so toggling `PaperView` workspace controls (zoom, Warm Paper surface, Focus Mode, bookmarks, notes, question outline) does not re-parse or re-render unchanged KaTeX/Markdown trees, while preserving strict KaTeX and Mermaid security configurations (`trust: false`, `maxSize: 10`, `maxExpand: 1000`, `throwOnError: true`, `securityLevel: 'strict'`).
5. **Home Showcase Deferral Preserved** (`src/pages/Home/Home.jsx`):
   - Verified `ExamLoopPlayer` (`388.51 kB` minified / `122.22 kB` gzip) and `MathText`/`KaTeX`/`Mermaid` remain dynamically split and are never fetched on initial mobile `360 px` Home visits prior to intersection/user activation.

### Build & Initial Transfer Comparison (Phase 1 vs Phase 9)

| Asset / Metric | Phase 1 Baseline | Phase 9 Optimized | Delta / Budget |
| --- | ---: | ---: | --- |
| `vendor-motion` JS (minified) | 129.14 kB | 81.58 kB (79.67 KiB) | **−36.8%** |
| `vendor-motion` JS (gzip) | 42.45 kB (Vite) | 28.69 kB (Vite) / 27.99 KiB (gz-9) | **−32.4%** |
| Entry JS (Vite gzip) | 46.88 kB | 45.83 kB (44.63 KiB gz-9) | Within budget |
| Entry CSS (Vite gzip / gz-9) | 12.41 kB | 13.06 KiB (gz-9) | ≤ 14.0 kB |
| **HTML-linked 5-file total (Vite gzip)** | **200.70 kB** | **~186.54 kB (182.11 KiB gz-9)** | **≤ 205.0 kB** |
| Fresh 360 px Home eager assets | 5 shell + showcase | **5 shell assets only (`ExamLoopPlayer` = false, math = false)** | Deferred |

---

## 2. Liquid Glass & Compositing Audit

All `backdrop-filter` call sites in `src/` were inspected (`src/index.css`, `Navbar.css`, `Home.css`, `Subjects.css`, `SubjectPapers.css`, `PaperView.css`):
- **Single-layer discipline**: Only top-level sticky/floating navigation surfaces, hero unified search, sticky explorer toolbars (`>= 768 px`), and the PaperView toolbar use `backdrop-filter: var(--glass-filter)` (with matching `-webkit-backdrop-filter` added to `Home.css`, `Subjects.css`, and `SubjectPapers.css`). Cards, panels, modals, and dialog scrims never stack glass-on-glass layers.
- **Zero animated backdrop filters or ambient particle canvases**: All frosted regions remain static `blur(12px)`.
- **Low-cost & preference fallbacks**: `:root` defaults to `--glass-filter: none` with opaque `--nav-glass-bg: var(--surface-elevated)` and `--nav-mobile-bg: var(--code-bg)`. Blur activates only inside `@supports` + `@media (prefers-reduced-transparency: no-preference) and (forced-colors: none) and (update: fast)` while `:root:not(:has(dialog[open]))`. Verified programmatically in headless Chrome: `prefers-reduced-transparency: reduce` resolves `--glass-filter` to `'none'`.

---

## 3. Motion Standardization & Reduced Motion

- **Consistent duration scale (`150–250 ms`)**: Updated `.reveal` (`0.55 s` → `var(--dur-base)` `220 ms`), `.reveal-fade` (`0.60 s` → `var(--dur-base)` `220 ms`), `.reveal:nth-child(n)` stagger delays (capped at `160 ms`), `InstallPrompt` (`0.35 s` → `0.20 s`), `CookieNotice` (`0.22 s` → `0.18 s`), fallback route fade (`0.22 s` → `0.18 s`), and `::view-transition-*(root)` (`160 ms` via `--dur-fast`) in `src/index.css`, `src/App.jsx`, `CookieNotice.jsx`, and `InstallPrompt.jsx`.
- **GPU-composited properties**: Animations transform `opacity` and `transform` (`y`, `scale`).
- **Progressive View Transitions & Reduced Motion**: `<MotionConfig reducedMotion="user">` wraps all Framer Motion trees, `window.scrollTo` uses `'instant'` when `reduceMotion` is true, `@media (prefers-reduced-motion: reduce)` clamps CSS transitions/animations and `::view-transition-*` animations to `0.01 ms` / `none`, verified in Chrome (`transitionDuration <= 0.001 s`).

---

## 4. Web Vitals, Interaction Probes & WCAG 2.2 AA Verification

Measured via `UI_AUDIT_PERF=1` (`tests/ui-perf-a11y-audit.mjs`) on headless Chrome `159.0.8154.59` against loopback `vite preview` (`390×844` unless noted):

### Cold-Navigation PerformanceObserver Metrics
| Route (390×844 light) | FCP (ms) | LCP (ms) | CLS | Long Tasks | Target Status |
| --- | ---: | ---: | ---: | ---: | --- |
| `home` | 588 | 588 | 0.0238 | 2 | LCP ≤ 2.5 s, CLS ≤ 0.1 |
| `subjects` | 468 | 748 | 0.0000 | 3 | LCP ≤ 2.5 s, CLS ≤ 0.1 |
| `subject-papers?code=CSC211` | 468 | 596 | 0.0000 | 1 | LCP ≤ 2.5 s, CLS ≤ 0.1 |
| `paper-view` | 452 | 556 | 0.0000 | 1 | LCP ≤ 2.5 s, CLS ≤ 0.1 |
| `quiz` | 440 | 628 | 0.0000 | 1 | LCP ≤ 2.5 s, CLS ≤ 0.1 |
| `study-hub` | 488 | 488 | 0.0000 | 1 | LCP ≤ 2.5 s, CLS ≤ 0.1 |
| `gpa` | 392 | 464 | 0.0000 | 1 | LCP ≤ 2.5 s, CLS ≤ 0.1 |
| `dashboard` | 420 | 512 | 0.0000 | 1 | LCP ≤ 2.5 s, CLS ≤ 0.1 |

- **Synthetic interactions**: GPA tab switch = **`14.9 ms`** (`< 100 ms` target); Subjects search filter = **`246.5 ms`** (includes intentional `180 ms` typing debounce).
- **Responsive & WCAG 2.2 AA matrix (`102/102` checks passed, `0` console errors, `0` exceptions)**:
  - `320, 360, 390, 768, 1024, 1280, 1536 px` × light/dark across `home`, `subjects`, `paper-view`, `quiz`, `gpa`, `dashboard`: single `<h1>` in `<main>`, semantic `<header>`/`<main>`/`<nav>` landmarks, `0` document-level horizontal overflow, `0` standalone interactive controls `< 44×44 px`.
  - Contrast: light mode `16.80:1` body / `8.72:1` primary CTA; dark mode `18.42:1` body / `7.02:1` primary CTA (both exceed WCAG AA `4.5:1`).
  - Verified skip link (`#main-content` focus without hash mutation), keyboard Command Palette open + `Escape` focus restoration, `200%` text-size reflow (`0` overflow at `1280 px`), Urdu RTL `.quiz-step-box.urdu-explanation[dir="rtl"]` rendering, `prefers-reduced-motion`, and `prefers-reduced-transparency`.

---

## 5. Cross-Browser Notes & Honest Limitations

- **Lighthouse CLI & real-user CrUX telemetry**: Neither `lighthouse` CLI nor production CrUX/RUM INP telemetry was available in this offline local environment. Therefore Lighthouse Performance (`>= 90`) and Accessibility (`>= 95`) numeric scores and field `INP <= 200 ms` targets cannot be claimed as executed measurements; only synthetic DOM interaction timings, Chrome `PerformanceObserver` traces, and automated WCAG checks were run.
- **Browser coverage**: Headless **Chrome 159.0.8154.59** was fully executed across all widths and checks. **Firefox** is not installed on the machine. **Safari/WebKit** (`safaridriver`) exists on macOS but interactive WebDriver cross-browser automation was not executed here; Safari compatibility relies on WebKit prefix parity (`-webkit-backdrop-filter`) and standard CSS/DOM behavior.
- **Deferred large dependency chunks**: Mermaid (`mermaid.core` `654.66 kB` / `156.67 kB` gzip) and its optional `ELK` diagram layout engine (`1,475.71 kB` / `454.16 kB` gzip) still trigger Vite's >500 kB chunk warning during build, though they load strictly on demand only when a paper contains a diagram.
