# Release Notes — COMSATSPrepHub v2.0

15 December 2026 · Phases 1–10 UI Architecture, Accessibility & Performance Upgrade

## Highlights

- **Design System & Navigation Shell (Phases 2–3)**: Unified light and dark academic palettes, semantic spacing/elevation/typography tokens, `>= 44×44 px` standalone interactive targets, subtle single-layer Liquid Glass headers and toolbars with high-contrast solid fallbacks, and accessible modal/command-palette keyboard navigation (`Ctrl/Cmd+K`, focus return on `Escape`).
- **Focused Home Workspace (Phase 4)**: Replaced generic SaaS boilerplate with unified course-code/past-paper search, an editorial academic bento layout, derived course/sheet statistics without fabricated numbers, honest local Continue Studying resumption, and intersection-deferred loading of the interactive `ExamLoopPlayer`.
- **Past Papers Explorer & Signature Reader (Phase 5)**: Added department icon filters, academic level (`100–400`) filters, Card/List views, URL-synchronized 5-facet explorer state, distraction-free `56 rem` paper reader (`Warm Paper` mode, font zoom `85–135%`, Focus Mode, Question Outline jump nav, persistent bookmarks/notes, print CSS), and isolated overflow containers preserving KaTeX, strict Mermaid diagrams, code blocks, and Urdu RTL prose.
- **Quiz Engine & AI Generator (Phase 6)**: Preserved exact examination rules (no premature feedback in Timed Exam mode, urgent `< 30 s` timer warning, auto-submit at `0:00`) while adding non-color status badges (`Selected`, `Recorded`, `Correct`, `Incorrect`), keyboard shortcuts (`1–4`, `Enter`, `F`, arrows isolated from text/IME/modals), `AbortController` loading cancellation, honest `Curated Bank` vs AI provider provenance, and targeted `401`/`429`/`503` recovery.
- **COMSATS GPA & CGPA Calculator (Phase 7)**: Reordered `Semester courses` for immediate `360 px` manual entry (`935 px` → `462 px`), added tactile `-` / input / `+` credit steppers, compact mobile summary strip, safe OCR `pendingScan` confirmation/discard staging, `{percentMin}–{percentMax}%` grading scale display, multi-semester weighted CGPA history loading, and JSON/print export while preserving `src/services/gpaEngine.js` formulas cleanly (`2,048` matched parity scenarios).
- **Dashboard, Study Hub & Secondary Routes (Phase 8)**: Scoped student activity cleanly per workspace (separating local guest data from synced Supabase activity with realtime channel cleanup), aligned Study Hub (Leitner flashcards, daily challenge, cheat-sheets, revision deck), Upload/Request forms, Auth/Account settings, Admin guards, Legal/FAQ/About pages, and 404/ErrorBoundary states across `320–1536 px` light and dark modes.
- **Performance, Motion & WCAG 2.2 AA Optimization (Phase 9)**:
  - Converted Framer Motion consumers to `<LazyMotion features={domAnimation}>` + `m.*`, trimming `vendor-motion` by **36.8% minified** (`129.14 kB` → `81.58 kB`) and **32.4% gzip** (`42.45 kB` → `28.69 kB` Vite / `27.99 KiB` gz-9) and lowering the 5-file HTML-linked shell from **`200.70 kB`** to **`~186.54 kB` Vite gzip (`182.11 KiB` gz-9)**.
  - Initialized deep-linked hash routes synchronously (`src/App.jsx`), eliminated lazy-route footer CLS (`0.11–0.26` → `0.00`) via viewport `min-height` reservation (`src/App.css`), standardized `160–220 ms` View Transitions / reveals, added `heading="h1"` on `#paper-view` no-selection state, and memoized `MathText` (`React.memo`).

## Known Limitations

See [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) for credential-gated backend workflows, absent Lighthouse/CrUX/Firefox tooling, and deferred Mermaid/ELK chunk notes.
