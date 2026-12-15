# UI upgrade progress

## Phase 10 · Final QA & production readiness, 15 December 2026

**Conditionally Ready for Preview/Production Deployment — awaiting release approval.** Executed the end-to-end Phase 10 QA, regression, security, visual-comparison, and release-documentation audit across Phases 1–10 on the final production bundle with zero design feature additions.

- **Deliverables created/updated**: [Final QA Report](docs/v2/FINAL_QA_REPORT.md) · [Release Notes](docs/v2/RELEASE_NOTES.md) · [Deployment Checklist](docs/v2/DEPLOYMENT_CHECKLIST.md) · [Known Limitations](docs/v2/KNOWN_LIMITATIONS.md) · [Phase 9 Optimization](docs/v2/PHASE_09_OPTIMIZATION.md) · [README.md](README.md) · [QA_SMOKE_CHECKLIST.md](QA_SMOKE_CHECKLIST.md).
- **Final automated & browser verification**: `npm run lint` clean, `npm test` (`88/88`), `npm run test:security` (`6/6` files / `30/30` tests), `npx vitest run` (`14/14` files / `61/61` tests), and **398/398** Chrome checks across `UI_AUDIT_PERF=1` (`102/102`, `docs/v2/phase-09/`), `UI_AUDIT_GUEST=1` (`43/43`, `docs/v2/phase-10/guest/`), `UI_AUDIT_NAV=1` (`22/22`, `docs/v2/phase-10/nav/`), `UI_AUDIT_COMPARE=1` (`70/70`, `docs/v2/phase-10/compare/`), and `UI_AUDIT_STUDY=1` (`161/161`, `docs/v2/phase-10/study/`) with `0` failures, `0` console errors, and `0` exceptions.
- **Security & release readiness**: Confirmed `api/` fail-closed guards, zero tracked secrets/keys, strict `vercel.json` CSP/HSTS/cache headers, and offline `npm run audit:deps` failure (`ENOTFOUND registry.npmjs.org`) + live Supabase/AI/OCR/Lighthouse/Safari/Firefox limitations logged explicitly for pre-production preview verification.

## Phase 9 · Performance, motion & accessibility, 15 December 2026

Optimized bundle delivery, Liquid Glass fallbacks, View Transitions & motion timings, `MathText` memoization, and WCAG 2.2 AA compliance across `320–1536 px` in both themes. See [docs/v2/PHASE_09_OPTIMIZATION.md](docs/v2/PHASE_09_OPTIMIZATION.md) for full before/after metrics and limitations.

### Decisions and affected files

| Area | Summary and files |
| --- | --- |
| `LazyMotion` tree-shaking & toast simplification | Wrapped root in `<LazyMotion features={domAnimation}>` (`src/main.jsx`, keeping `<MotionConfig reducedMotion="user">`) and converted all UI consumers (`src/App.jsx`, `src/utils/toast.jsx`, `CookieNotice.jsx`, `InstallPrompt.jsx`, `Quiz.jsx`, `TakeAiQuiz.jsx`, `Subjects.jsx`, `SubjectPapers.jsx`, `AiQuizGenerator.jsx`) to `m.*`, shrinking `vendor-motion` from `129.14 kB` (`42.45 kB` gzip) to `81.58 kB` (`28.69 kB` Vite gzip / `27.99 KiB` gz-9) and HTML-linked 5-file total from `200.70 kB` (Phase 1 baseline) to `~186.54 kB` (`182.11 KiB` gz-9). |
| Deep-link route init & CLS elimination | Initialized `activePath` synchronously from `currentRoute()` and bypassed `AnimatePresence` exit wrappers when native `document.startViewTransition` or `reduceMotion` is active (`src/App.jsx`). Reserved viewport `min-height` on `.main-content` and `.route-loading-grid` (`src/App.css`), eliminating lazy-route footer CLS (`0.11–0.26` → `0.00` across secondary routes). |
| Motion standardization, Liquid Glass & `MathText` | Standardized `.reveal`, `.reveal-fade`, `::view-transition-*(root)`, and modal/banner timings to `160–220 ms` (`src/index.css`), added `-webkit-backdrop-filter` parity (`Home.css`, `Subjects.css`, `SubjectPapers.css`), added `heading="h1"` to `PaperView.jsx` no-paper fallback, and memoized `MathText` (`React.memo(MathText)`). |
| Automated regression & a11y harness | Added `tests/ui-perf.test.jsx` (`vitest.config.js`) and `tests/ui-perf-a11y-audit.mjs` wired via `UI_AUDIT_PERF=1` in `tests/.ui-audit-browser.mjs`. |

### Verification & limitations

- `npx vitest run`: `14/14` test files (`61` tests) passed; `UI_AUDIT_PERF=1`: `102/102` checks passed (`FCP 392–588 ms`, `LCP 464–748 ms`, `CLS <= 0.0238`, GPA tab switch `14.9 ms`, `0` overflow/undersized controls `320–1536 px`, light/dark CTA & body contrast `>= 7.02:1`, `200%` zoom, reduced motion/transparency, skip link, focus return, Urdu RTL).
- Lighthouse CLI (`>= 90`/`>= 95` numeric scores), field INP CrUX telemetry, Firefox, and live Safari WebDriver execution remain unexecuted locally (details in [PHASE_09_OPTIMIZATION.md](docs/v2/PHASE_09_OPTIMIZATION.md)).

## Phase 8 · Study Hub, Dashboard & remaining pages, 15 December 2026

Extended the COMSATSPrepHub design system across the remaining application routes and secondary workflows while preserving guest-first persistence, spaced-repetition study rules, Supabase authentication, and server-side security boundaries.

### Decisions and affected files

| Area | Summary and files |
| --- | --- |
| Dashboard & Study Hub | Refined `src/pages/Dashboard/Dashboard.{jsx,css}` and `src/pages/StudyHub/StudyHub.{jsx,css}` to separate local guest data from synced account activity, guard against cross-workspace stale reads and channel leaks, preserve empty/honest states without fabricated metrics, and refine flashcard/daily-challenge/cheat-sheet/exam-planner cards across light and dark modes. |
| Auth & Account | Updated `src/pages/Account/Account.{jsx,css}`, `src/pages/Auth/Auth.{jsx,css}`, and `src/App.jsx` (`AdminGuardView`, password-recovery preservation, dialog focus return on `data-clear` cancellation, theme/campus preferences) without relaxing Supabase session or RLS rules. |
| Secondary, Contribution, Legal & System routes | Aligned `src/pages/Upload/Upload.{jsx,css}` (explicit invalid-file feedback and local-only request state disclosure), `src/pages/FaqContact/FaqContact.{jsx,css}`, `src/pages/About/About.{jsx,css}`, `src/pages/Terms/Terms.{jsx,css}`, `src/pages/AdminGenerateQuizzes/AdminGenerateQuizzes.{jsx,css}`, `src/pages/AdminPaste/AdminPaste.{jsx,css}`, `src/components/ErrorBoundary/ErrorBoundary.jsx`, and `404` fallback styling under shared design tokens and `>= 44 px` interactive controls. |
| Regression & browser suites | Extended `tests/app.test.mjs` (`88` suites total), added `tests/ui-study.test.jsx` (registered in `vitest.config.js`), and added `tests/ui-study-audit.mjs` wired via `UI_AUDIT_STUDY=1` in `tests/.ui-audit-browser.mjs`. Captures saved in `docs/v2/phase-08/before/` and `docs/v2/phase-08/after/`. |

### Verification & untested workflows

- `npm run lint` passed across `68` client files, `3` API files, `4` scripts, `35` syntax checks, and `7` SQL migrations.
- `npm test` (`node tests/app.test.mjs`): `88/88` suites passed.
- Vitest (`npx vitest run`): `13/13` test files (`59` tests, including `30` security tests and `tests/ui-study.test.jsx`) passed.
- Chrome secondary-route audit (`docs/v2/phase-08/after/results.json`): `161/161` checks passed (`13` routes × `6` widths `320–1536 px` × `2` themes + `5` interactive guest/dashboard/upload/account/admin-guard checks; `0` console errors, `0` exceptions).
- **Mocked / unexecuted live workflows**: Live authenticated Supabase account synchronization, OAuth/password-reset email delivery, and live authorized administrator uploads/generation require valid credentials and were not exercised against production Supabase; workspace isolation and admin sign-in guards were verified via mocked Supabase clients and browser guest audits.

## Phase 7 · COMSATS GPA & CGPA calculator, 14 December 2026

**Implemented locally. Phase 8 awaits approval.** Redesigned the COMSATS GPA, CGPA, target projection, sessional marks estimator, and NTS NAT calculator into a responsive numeric planning workspace while keeping `src/services/gpaEngine.js`, `src/utils/studyTracker.js`, and `api/analyze-screenshot.js` unchanged as the single source of truth. No new runtime dependencies, schema edits, or deployment.

### Decisions and affected files

| Area | Summary and files |
| --- | --- |
| Workspace layout & mobile priority | Reordered `Semester courses` in `src/pages/GpaCalculator/GpaCalculator.{jsx,css}` so manual course entry (`Add course`) appears before screenshot import, added a compact `.grade-workspace__mobile-summary` live strip below `960 px` without hiding inputs, cleared the sticky desktop Navbar (`top: calc(5.5rem + env(safe-area-inset-top, 0px))`), widened the Grade `<select>` column (`9.75rem` desktop, `8.5rem minmax(0, 1fr)` mobile) so option labels fit cleanly, and added `Export JSON` alongside `Print / PDF`. |
| Tactile numeric controls | Applied `--shadow-inset` neumorphic treatments to the `.grade-workspace__tablist` rail (`44 px` tabs) and functional per-row `.grade-workspace__credit-stepper` controls (`-` / direct `<input type="number">` / `+`, all `>= 44×44 px`), alongside `>= 44×44 px` retake grade selectors, disclosure summaries, and history switches. Zero hardcoded hex colors in `GpaCalculator.css`. |
| Safe OCR staging & recovery | Updated `handleSessionalImageScan` in `src/pages/GpaCalculator/GpaCalculator.jsx` so OCR scan payloads stage in `pendingScan` for explicit review (`Add subject to semester`, `Apply marks to estimator`, or `Discard`) without overwriting existing courses or estimator inputs, paired with inline `role="alert"` error banners with `Dismiss`. |
| Grade scale & history derivation | Expanded the COMSATS grading scale reference cells (`GRADING_SCALE`) to show `{percentMin}–{percentMax}%` bands with grade points, derived saved semester summary stats (`savedHistoryStats`, `savedHistoryCgpa`) with one-click `Use saved history in CGPA`, and refined `@media print` exclusions. |
| Regression & browser suites | Extended `tests/app.test.mjs` with `GPA Engine: COMSATS scale boundaries, projections, NAT weights, and sessional rounding` (all 11 grading bands, credit limits, target statuses, NTS NAT weights, sessional+lab); added `tests/ui-gpa.test.jsx` (registered in `vitest.config.js`); added `tests/ui-gpa-audit.mjs` wired via `UI_AUDIT_GPA=1` in `tests/.ui-audit-browser.mjs`. Captures saved in `docs/v2/phase-07/`. |

### Bundle & 360 px mobile geometry comparison

| Metric | Phase 7 Before | Phase 7 After | Budget / Target |
| --- | ---: | ---: | ---: |
| Entry CSS gzip | — | 13.04 kB | ≤14.0 kB |
| HTML-linked total gzip (5 files) | — | 195.31 kB | ≤205.0 kB |
| First `.grade-workspace__course-row` top (360 px) | 935 px | 462 px | <600 px |

### Verification & untested workflows

- `npm run lint` passed across 68 client files, 3 API files, 4 scripts, 35 syntax checks, and 7 SQL migrations.
- `npm test` (`node tests/app.test.mjs`): all 86 test suites passed, including single-course, unequal-credit (`3 cr A + 1 cr B = 3.75`), retake (`3 cr D→A` across `30` prior credits @ `2.50` → `2.80` CGPA), target projection (`feasible`, `impossible`, `achieved`), NAT aggregate (`990/1100`, `880/1100`, `80/100` → `81.00%`), and sessional+lab (`85% → A / 4.00`) fixtures.
- `npm run test:security`: all 6 test files (30 tests) passed.
- Vitest UI suites (`tests/ui-foundation.test.jsx`, `tests/ui-home.test.jsx`, `tests/ui-papers.test.jsx`, `tests/ui-quiz.test.jsx`, `tests/ui-gpa.test.jsx`): 5 test files, 26 tests passed.
- Chrome production-preview audits against `http://127.0.0.1:4173`:
  - `UI_AUDIT_GPA=1` (`after`): 14/14 checks passed across light/dark at `360`, `390`, `768`, `1280`, and `1536 px`, plus interactive stepper/SGPA/retake, tab switching, saved-history persistence, and keyboard arrow checks (`docs/v2/phase-07/after/` vs `docs/v2/phase-07/before/`).
  - `UI_AUDIT_GUEST=1`: 43/43 checks passed (`docs/v2/phase-07/guest/`).
  - `UI_AUDIT_NAV=1` (`after`): 22/22 checks passed (`docs/v2/phase-07/nav/`).
  - `UI_AUDIT_COMPARE=1`: 70/70 checks passed (`docs/v2/phase-07/compare/`).
- **Mocked / unexecuted live workflows**: Live CUOnline screenshot OCR analysis via `/api/analyze-screenshot` and upstream Gemini vision credentials was not executed against a live backend; upload validation, HTTP `503` error recovery with `Dismiss`, `pendingScan` confirmation, and `Discard` preservation were verified using deterministic mocked `fetch` responses in `tests/ui-gpa.test.jsx` and network-isolated Chrome guest audit (`UI_AUDIT_GUEST=1`).

### Current checkout verification · 15 December 2026

The Phase 7 follow-up makes `src/services/gpaEngine.js` the source for semester and cumulative GPA. It extracts the existing formulas from `src/pages/GpaCalculator/GpaCalculator.jsx`, including course credit validation, weighting, retake replacement, and existing CGPA bounds. The grade scale and display and storage rounding are preserved. The saved history view uses weighted CGPA, accepts legacy numeric strings, and excludes malformed records from the chart and totals while preserving stored history. At 320 px, the credit stepper and native grade selector stack.

- A deterministic comparison against `4dca248` matched 2,048 varied scenarios exactly for SGPA, CGPA, credits, quality points, retake credits and completion flags. Permanent fixtures cover single and unequal-credit courses, multiple semesters, retakes, two-decimal rounding, invalid grades, zero and fractional credits, legacy history and empty states.
- Lint, all 88 application suites, 58 Vitest tests including 30 security tests, and the production build passed. The initial Vitest run overlapped the build and its artifact check ran before `dist/assets` was ready. The post-build run passed. HTML-linked assets total 200.65 kB gzip. Vite retained the existing diagram-chunk warning.
- Chrome passed all 16 checks in light and dark at 320, 360, 390, 768, 1280 and 1536 CSS px. It exercised native grade selection, the credit stepper, weighted SGPA, retake CGPA, tab keyboard navigation and saved history recovery. The comparison used the local production build. OCR approval and recovery used mock responses. Live OCR and physical phones were not exercised.

[Before screenshots](docs/v2/phase-07/before/) · [Latest screenshots](docs/v2/phase-07/verified/) · [Browser results](docs/v2/phase-07/verified/results.json)

## Phase 6 · Quiz engine & AI quiz experience, 14 December 2026

**Implemented locally. Phase 7 awaits approval.** Upgraded quiz discovery, timed examination and practice workspaces, AI quiz generator forms, error recovery, provenance clarity, and results/review across both quiz flows while preserving scoring rules (`src/utils/quizSession.js`), AI proxy security (`api/generate-quiz.js`, `api/_lib/security.js`, `src/services/aiQuizService.js`), and offline curated question banks (`src/services/geminiService.js`). No new runtime dependencies, schema edits, or deployment.

### Decisions and affected files

| Area | Summary and files |
| --- | --- |
| Shared quiz provenance & analytics | Added `src/utils/quizProvenance.js` (`resolveQuizSource`, `buildQuizAnalytics`) deriving honest `Curated Bank` vs live AI provider metadata without guessing which upstream provider failed, plus verified completion, accuracy, missed, and conditional real topic counts (never fabricating topic analytics when tags are absent). |
| Practice & timed quiz engine | Updated `src/App.jsx` (`preferredLang={lang}`) and rewrote `src/pages/Quiz/Quiz.{jsx,css}`. Added department icon filter chips (`getDepartmentIcon`), explicit Practice vs Exam mode descriptions, `AbortController` loading cancellation, preference-synced Urdu/English explanation language (fixing the `.quiz-step-box.urdu-explanation[dir="rtl"]` RTL selector), non-color option tags (`Selected`, `Recorded`, `Correct`, `Incorrect`), neutral locked/answered states preventing premature reveals in Timed Exam mode, visible `Low time` urgent timer label (`< 30s`), `Previous`/`Next` footer buttons, proportional result breakdown bar, review filters (`All`, `Missed`, `Correct`, `Flagged`), and missed-question retry. |
| AI quiz generator | Updated `src/pages/AiQuizGenerator/AiQuizGenerator.{jsx,css}` removing the decorative header badge, adding live topic character counts (`/120`), `aria-expanded` on suggested topics, truthful `AI or Curated Bank` summary provenance, and `44 px` touch targets across course search clear controls. |
| AI quiz player & error recovery | Rewrote `src/pages/TakeAiQuiz/TakeAiQuiz.{jsx,css}` around `quizSession` helpers (`scoreAnswers`, `canSubmitAnswer`, `getAnswerState`) and `quizProvenance`, adding `AbortController` `Cancel` during loading, targeted `401` (sign-in prompt via `onRequireAuth`) and `429` (quota limit prompt + curated fallback shortcut) recovery, `Curated Bank` fallback banner, header `Flag` control + `F` shortcut, `Previous`/`Next` buttons, `44 px` wrapping navigator pills with non-color status legend, verified summary metrics, JSON export provenance metadata, and `Retry Missed Questions`. |
| Regression & browser suites | Extended `tests/app.test.mjs` with `Quiz provenance & analytics` tests; added `tests/ui-quiz.test.jsx` (registered in `vitest.config.js`) covering 5/10/15/20 setups, `30 -> 29s` urgent timer and `0:00` auto-submission, exam non-premature reveal, Urdu RTL sync, empty topic validation, `200`/`401`/`429`/`503`/malformed HTTP fixtures, cancellation, keyboard shortcuts, Revision Deck stars, and history persistence; added `tests/ui-quiz-audit.mjs` wired via `UI_AUDIT_QUIZ=1` in `tests/.ui-audit-browser.mjs`. |

### Bundle budgets

| Metric | Phase 6 After | Budget / Target |
| --- | ---: | ---: |
| Entry CSS gzip | 13.10 kB | ≤14.0 kB |
| HTML-linked total gzip (5 files) | 195.83 kB | ≤205.0 kB |

### Verification & untested workflows

- `npm run lint` passed across client files, API files, scripts, syntax checks, and SQL migrations.
- `npm test` (`node tests/app.test.mjs`): all 85 test suites passed.
- `npm run test:security`: all 6 test files (30 tests) passed.
- Vitest UI suites (`tests/ui-foundation.test.jsx`, `tests/ui-home.test.jsx`, `tests/ui-papers.test.jsx`, `tests/ui-quiz.test.jsx`): 4 test files, 21 tests passed.
- Chrome production-preview audits against `http://127.0.0.1:4173`:
  - `UI_AUDIT_QUIZ=1` (`after`): 33/33 checks passed across light/dark at `360`, `390`, `768`, `1280`, and `1536 px`, plus interactive Practice keyboard completion, Timed Exam non-premature reveal + chrome hiding, and AI generator + `TakeAiQuiz` provenance/44 px pill checks (33 screenshots in `docs/v2/phase-06/after/`, compared against 30/30 baseline PNGs in `docs/v2/phase-06/before/`).
  - `UI_AUDIT_GUEST=1`: 43/43 checks passed.
  - `UI_AUDIT_NAV=1`: 22/22 checks passed.
  - `UI_AUDIT_COMPARE=1`: 70/70 checks passed.
- **Mocked / unexecuted live workflows**: Live authenticated/paid Gemini API generation and live server-side Supabase quota consumption (`401`/`429` in production) were not exercised against live credentials to avoid spending live API quota; they were verified using deterministic mocked HTTP fixtures (`200`, `401`, `429`, `503`, malformed JSON, and `AbortError`) in `tests/ui-quiz.test.jsx` alongside server security suites in `tests/security/aiQuizService.security.test.js`.

### Current checkout verification · 15 December 2026

Phase 6's quiz redesign was implemented in `3653dc1`. This pass updated `Quiz.jsx`, `TakeAiQuiz.jsx` and `quizProvenance.js`. Both players ignore shortcuts during text composition or while a modal is open. Quiz generation ignores a cancelled request's late failure, and AI completion writes one attempt per run. Review and new history entries use genuine topic tags where available. Untagged questions still contribute to the score and review. The scoring helpers, defaults, examination rules, AI API and curated banks retain their existing behavior.

- Lint, all 87 application suites, all 57 Vitest tests including 30 security tests, and the production build passed. The existing large diagram-chunk warning remains.
- Chrome passed 34/34 checks at 360, 390, 768, 1280 and 1536 CSS px in light and dark. It verified keyboard completion, flagging, Previous/Next, timed answer concealment and partial submission, curated labels, 44 px AI question navigation, review and same-tab recovery of AI setup. Reload restores the setup and starts a new attempt. In-progress answers are not persisted by the existing implementation.
- Timer threshold and expiry, saved attempts, retry and HTTP 200, 401, 429, 503, malformed-response and cancellation cases ran in deterministic tests. The local browser intercepted 14 requests to exercise the curated path. Live provider calls, account quotas, and physical-device use remain unverified.

[Phase 6 before captures](docs/v2/phase-06/before/) · [Current quiz captures](docs/v2/phase-06/verified/) · [Browser results](docs/v2/phase-06/verified/results.json)

## Phase 5 · Past papers explorer & reader, 14 December 2026

**Implemented locally. Phase 6 awaits approval.** Upgraded the complete department discovery, past-paper explorer, signature reader workspace, and mathematical/diagram rendering accessibility on top of the Phase 2–4 design system without modifying academic data, mathematical expressions, or security parsers. No new runtime dependencies, schema edits, or deployment.

### Decisions and affected files

| Area | Summary and files |
| --- | --- |
| Explorer helpers & prefs | Added `src/utils/paperExplorer.js` (`DEPARTMENT_ICONS`, `getDepartmentIcon`, `ACADEMIC_LEVELS`, `getCourseLevel`, `formatLevelLabel`, `filterSubjectsCatalog`, `readReaderPrefs`, `saveReaderPrefs`) for department icons, 100–400 course level filtering, and persistent Warm Paper + zoom (`85%`–`135%`) settings in `pph_reader_prefs`. |
| Department & subject discovery | Rewrote `src/pages/Subjects/Subjects.{jsx,css}` with `PageHeader`, a sticky `>= 768px` filter toolbar, department chips with icons and course counts, academic level filter chips, active filter chips, Card/List layout toggle with `>= 44px` targets (`--target-size`), and a URL-synchronized 5-facet global papers explorer (`Course`, `Exam type`, `Department`, `Semester`, `Year`) with card and table views. |
| Course paper discovery | Rewrote `src/pages/SubjectPapers/SubjectPapers.{jsx,css}` with a search-first toolbar, collapsible mobile secondary filters (`Filters`), List/Card layout toggle, URL-synchronized filters (`exam`, `sem`, `year`, `teacher`, `sort`, `q`, `view`), result counts, active filter reset chips, and touch-safe `Breadcrumbs` links (`min-width: 2.75rem` in `src/components/Breadcrumbs/Breadcrumbs.css`). |
| Signature past paper reader | Rewrote `src/pages/PaperView/PaperView.{jsx,css}` around a `56rem` sheet (`65ch` prose measure) with a single `<h1>` real paper title, compact inline metadata strip, contextual `Breadcrumbs`, collapsible mobile tools drawer, tactile `--shadow-inset` font zoom controls that remain active at mobile widths, Warm Paper surface mode (`--paper-surface` / `--paper-ink`), Focus Mode (`html[data-reader-focus="true"]` with cleanup and `Escape` exit), desktop sticky and mobile toggleable Question Outline jump navigation, optional `hint` and solution disclosures, device-local bookmarks (`Boolean(res?.bookmarked)`) and notes, moderation reporting (`await sync` + `result.ok`), and clean `@media print` styling. |
| App shell & MathText accessibility | Added Focus Mode shell hiding and global `@media print` chrome suppression in `src/App.css`. Added `tabIndex={0}` to `.math-display-container` and `.mermaid-svg-container` in `src/components/MathText/MathText.jsx`, plus `overflow-x: clip`, `:focus-visible` outlines, `44px` `.btn-copy-code` targets, Urdu/RTL KaTeX isolation (`direction: ltr; unicode-bidi: isolate;`), and print page-break containment in `src/components/MathText/MathText.css`. Preserved KaTeX (`trust: false`, `maxSize: 10`, `maxExpand: 1000`, `throwOnError: true`) and Mermaid (`securityLevel: 'strict'`) security rules. |
| Regression & browser suites | Extended `tests/app.test.mjs` with `Paper explorer` unit checks, added `tests/ui-papers.test.jsx` (registered in `vitest.config.js`) covering explorer filtering, Warm Paper, zoom, Focus Mode, Outline, `scripts/sample-paper.json`, matrices, fractions, integrals, `cases`, tables, strict Mermaid diagrams, code blocks, malformed LaTeX fallback, and Urdu RTL + math; added `tests/ui-papers-audit.mjs` wired via `UI_AUDIT_PAPERS=1` in `tests/.ui-audit-browser.mjs`. |

### Bundle & 360 px mobile geometry comparison

| Metric | Phase 5 Before | Phase 5 After | Budget / Target |
| --- | ---: | ---: | ---: |
| Entry CSS gzip | — | 13.10 kB | ≤14.0 kB |
| HTML-linked total gzip (5 files) | — | 195.80 kB | ≤205.0 kB |
| `subject-papers` first `.btn-bookmark-paper` top (360 px) | 1023 px | 462 px | <700 px |
| `paper-view` `<h1>` count (360 px) | 0 | 1 | 1 |
| `paper-view` first `.paperview-question-card` top (360 px) | 1438 px | 476 px | <760 px |

### Verification

- `npm run lint` passed across client files, API files, scripts, syntax checks, and SQL migrations.
- `npm test` (`node tests/app.test.mjs`): all 84 test suites passed.
- `npm run test:security`: all 6 test files (30 tests) passed.
- Vitest UI suites (`tests/ui-foundation.test.jsx`, `tests/ui-home.test.jsx`, `tests/ui-papers.test.jsx`): all tests passed (verified before final docs update and re-run below).
- Chrome production-preview audits against `http://127.0.0.1:4173`:
  - `UI_AUDIT_PAPERS=1`: 35/35 checks passed across light/dark at `360`, `390`, `768`, `1280`, and `1536 px`, plus URL filter persistence, Warm Paper + mobile zoom scaling, Focus mode + Outline jump + `Escape`, wide math scroll isolation, and print media checks (33 screenshots captured in `docs/v2/phase-05/after/`).
  - `UI_AUDIT_NAV=1`: 22/22 checks passed (including contextual paper breadcrumbs).
  - `UI_AUDIT_COMPARE=1`: 70/70 baseline checks passed.
  - `UI_AUDIT_GUEST=1`: 43/43 guest workflow checks passed.
- Visual captures compared between `docs/v2/phase-05/before/` (`before` baseline: 30/30 checks, 30 PNGs) and `docs/v2/phase-05/after/`.

### Current checkout verification · 15 December 2026

Phase 5's explorer and reader were implemented in `5e55234`. This pass aligned the global and course-specific search predicate so a query like `CSC211 Fall 2025` requires every term to match. Display equations have one focusable scrolling container. Mermaid uses SVG text labels so the existing SVG sanitizer preserves them. The print stylesheet uses dark reading ink even when the device uses dark mode, and open dialogs take precedence over reader shortcuts.

- Lint, 87 application suites, 57 Vitest tests, and the production build passed. Vite retained its large diagram-chunk warning.
- Chrome passed 30 layout checks at 360, 390, 768, 1280 and 1536 CSS px in both themes. A separate reader run passed all six interactions. The initial wide Math fixture used a compact row separator that triggered the existing KaTeX source fallback. The rerun used a space after the row separator and verified actual overflow inside the focused 360 px matrix container, a sanitized Mermaid SVG with both node labels, a table, code and Urdu text. KaTeX limits and Mermaid strict security are unchanged.
- Browser checks covered filter reload, warm paper and zoom, focus and outline navigation, persisted bookmarks and notes, and print-media chrome suppression with black question text. Vitest additionally covered the sample JSON, fractions, integrals, superscripts, subscripts, malformed LaTeX fallback and Urdu RTL isolation. Live Supabase catalog contents, physical devices, physical print and legacy structured graph round-trip remain unverified.

[Original before captures](docs/v2/phase-05/before/) · [Latest reader captures](docs/v2/phase-05/verified/) · [Layout and interaction results](docs/v2/phase-05/verified/results.json)

## Phase 4 · Home & landing experience, 14 December 2026

**Implemented locally. Phase 5 awaits approval.** Redesigned the COMSATSPrepHub Home and landing experience on top of the Phase 2–3 design system (`src/index.css`, `DESIGN.md`) and navigation shell. Started from `aeecbbd`. No new runtime dependencies, schema edits, or deployment.

### Decisions and affected files

| Area | Summary and files |
| --- | --- |
| Workspace logic | Added `src/utils/homeWorkspace.js` (`buildHomeSearchSuggestions`, `buildContinueStudyingItems`, `buildHomeStatistics`, `buildDepartmentSummaries`). Reuses `getCommandPaletteResults` from `src/utils/fuzzySearch.js`, derives Continue Studying strictly from genuine local/remote activity without fabrication, and distinguishes live Supabase catalog counts from the built-in catalog preview. Added `.js` extension in `src/constants/platformStats.js` for Node ESM compatibility. |
| Hero & unified search | Updated `src/pages/Home/Home.{jsx,css}` with a shorter student-focused headline (`COMSATS Past Papers & Exam Prep`), subtle static ambient gradients, a glass-framed combobox reusing the global search index (lazy paper loading after 2+ typed characters), quick-jump course chips (`CSC211`, `MTH104`, `CSC241`, `CSC371`), and direct Browse / Quick Switcher actions. Wired `onSelectPaper` from `src/App.jsx`. |
| Bento grid & Continue Studying | Replaced repetitive feature cards with a 12-column responsive `@container` bento layout (`Past Paper Vault`, `Continue studying`, `Smart Quiz Arena`, `COMSATS GPA Calculator`) featuring restrained custom inline SVG illustrations. Returning students resume real papers, quizzes, AI sessions, revision cards, saved GPA terms, or recent courses; new guests see an honest empty state. |
| Discovery, resources & deferred showcase | Added dynamic department summary cards, exam/semester discovery filters, Study Hub & Cheat Sheets links, Contribute & Support links, and gated `ExamLoopPlayer` behind an `IntersectionObserver` and explicit `"Load workflow preview"` button inside a reserved `16:9` stage. |
| Entry bundle & shell polish | Lazy-loaded `geminiService` offline fallback inside `src/services/papersService.js` (`loadOfflineExamQuestions`) to keep the entry bundle under budget. Fixed a query-reset race on `Escape` and selection in `src/components/CommandPalette/CommandPalette.jsx`. Refined typography, focus outline contrast, and link targets in `src/components/Footer/Footer.css`. |
| Regression coverage | Extended `tests/app.test.mjs` (+3 Home workspace suites), added `tests/ui-home.test.jsx` (4 Vitest integration tests registered in `vitest.config.js`), and added `tests/ui-home-audit.mjs` (`UI_AUDIT_HOME=1` in `tests/.ui-audit-browser.mjs`). |

### Bundle & performance comparison

| Metric | Phase 4 Before (`aeecbbd`) | Phase 4 After | Budget / Target |
| --- | ---: | ---: | ---: |
| Entry JS gzip | 49.96 kB | 45.66 kB (45,602 B) | — |
| Entry CSS gzip | 13.56 kB (13,557 B) | 13.32 kB (13,318 B) | ≤14.0 kB |
| HTML-linked total gzip | 204.93 kB | 200.39 kB (200,228 B) | ≤205.0 kB |
| Fresh 360 px Home encoded JS/CSS | 328,299 B (eager `ExamLoopPlayer`) | 200,919 B (showcase deferred) | ≤210 kB |
| Dark search placeholder contrast (360 px) | 6.92:1 | 7.04:1 | ≥4.5:1 |

### Verification

- `npm run lint` passed across 66 client files, 3 API files, 4 scripts, 33 syntax checks, and 7 SQL migrations.
- `npm test` passed 83/83 suites (`tests/app.test.mjs`).
- `npm run test:security` passed 30/30 tests across 6 files.
- `npx vitest run tests/ui-foundation.test.jsx tests/ui-home.test.jsx` passed 8/8 tests.
- `npm run build` passed cleanly; `git diff --check` passed.
- Headless Chrome 158 against local production preview (`http://127.0.0.1:4173`):
  - `UI_AUDIT_HOME=1`: 14/14 passed (`360×640`, `390×844`, `768×900`, `1280×900`, `1536×900` in light & dark, zero overflowing/undersized controls, deferred showcase height delta `< 2 px`, unified search `csc 211` → `#subject-papers?code=CSC211`, returning-guest paper resume → `#paper-view`).
  - `UI_AUDIT_NAV=1`: 22/22 passed (36 screenshots, 0 errors).
  - `UI_AUDIT_COMPARE=1`: 70/70 passed (70 screenshots, 0 errors).
  - `UI_AUDIT_GUEST=1`: 43/43 passed (13 screenshots, 0 errors).
- **Authenticated & live catalog scope:** Empty-guest, returning-guest, and JSDOM authenticated/workspace-switch states (`user` prop + `setStudentWorkspaceOwner`) were verified locally. Live Supabase sign-in and live catalog reads were not exercised in headless Chrome because no local `.env` credentials exist.

### Verification on the current checkout · 15 December 2026

The Home redesign shipped in `8c2c5fa`. The follow-up in `8d945c7` keeps the shared search ranking, closes suggestions when focus leaves, omits unverified counts from dropdown rows, and limits remote activity to the current account. Resume cards use a real paper ID and retain available bookmark metadata. Quiz history links open the course setup for a new attempt. Fully live sign-in, catalog completeness, and physical-device behavior remain unverified. The signed-in workspace view and owner switch were exercised locally.

- Lint, 86 application suites, 57 Vitest tests including 30 security tests, and the production build passed. The existing large-chunk warning remains.
- Chrome/159.0.8154.59 passed all 15 Home checks at 360, 390, 768, 1280 and 1536 CSS px in both themes. The 360 px search was fully visible, dark placeholder contrast measured 7.04:1, and returning guests could reopen a paper and reach the correct quiz setup. The showcase stayed deferred on initial load and mounted with less than 2 px of stage height change.
- A fresh 360 px load transferred 201,182 encoded bytes of app JS and CSS. The five HTML-linked assets total 200.63 kB gzip, including 13.42 kB CSS. Both remain within the Phase 4 budgets.
- Reproduce with a local production preview using `UI_AUDIT_BASE_URL=http://127.0.0.1:4184 UI_AUDIT_HOME=1 node tests/.ui-audit-browser.mjs`. The [current results](docs/v2/phase-04/verified/results.json) include responsive measurements. The [mobile](docs/v2/phase-04/verified/home-light-360-after.png), [tablet](docs/v2/phase-04/verified/home-dark-768-after.png), [desktop](docs/v2/phase-04/verified/home-light-1280-after.png) and [returning-guest](docs/v2/phase-04/verified/home-returning-dark-1280-after.png) captures show the verified checkout.

### Matched screenshots

| View | Before | After |
| --- | --- | --- |
| Home · light 360×640 | [Before](docs/v2/phase-04/before/home-light-360-before.png) | [After](docs/v2/phase-04/after/home-light-360-after.png) |
| Home · dark 360×640 | [Before](docs/v2/phase-04/before/home-dark-360-before.png) | [After](docs/v2/phase-04/after/home-dark-360-after.png) |
| Home · light 768×900 | [Before](docs/v2/phase-04/before/home-light-768-before.png) | [After](docs/v2/phase-04/after/home-light-768-after.png) |
| Home · dark 1280×900 | [Before](docs/v2/phase-04/before/home-dark-1280-before.png) | [After](docs/v2/phase-04/after/home-dark-1280-after.png) |
| Home · dark 1536×900 | [Before](docs/v2/phase-04/before/home-dark-1536-before.png) | [After](docs/v2/phase-04/after/home-dark-1536-after.png) |
| Returning guest · light 360 | — | [After](docs/v2/phase-04/after/home-returning-light-360-after.png) |
| Returning guest · dark 1280 | — | [After](docs/v2/phase-04/after/home-returning-dark-1280-after.png) |

## Phase 3 · Navigation and global search, verified 15 December 2026

The navigation implementation is in `aeecbbd`. Verification resumed on `3653dc1` with existing calculator work in the checkout. The saved before captures predate Phase 3. The after captures also show later Home changes. Compare the shell and search overlay only. No deployment, schema, infrastructure or dependency changes.

### Interaction contract

- `src/components/Navbar/Navbar.{jsx,css}` uses the shared glass and opaque fallback roles. The header switches at 1024 CSS px. Quizzes opens a disclosure with native Tab order, arrows, Home, End, outside dismissal and Escape to the trigger. The mobile dock follows the requested Home, Papers, Quizzes, GPA, Search order. Study Hub and Dashboard remain available from an empty search and the footer. The shell leaves safe-area clearance and the dock hides when an editing control and a reduced visual viewport indicate a keyboard. Timed exams suppress the shell and global shortcut.
- `src/components/CommandPalette/CommandPalette.{jsx,css}` keeps the native dialog, combobox and grouped listbox. Ctrl/Cmd+K opens search. Arrow keys and Home/End change the active result. Enter follows it and Escape restores the opener. Selection follows the result ID as catalog data arrives.
- `src/utils/fuzzySearch.js`, `src/constants/cheatSheets.js` and `src/services/papersService.js` use course and resource metadata, recent courses and session-aware actions. Course codes ignore spaces and hyphens. Exact course matches lead code searches. Titles, departments, teacher, term, semester and year are searchable. After two characters and a 150 ms delay, search requests the existing cached paper list, capped at 400 rows ordered by year. It shares in-flight reads with Subjects. No question bank or file downloads for indexing. Older records beyond that cap may require opening the course. Sample papers remain labeled.
- `src/App.jsx`, `src/utils/{routeState,seo}.js`, `src/components/Breadcrumbs/Breadcrumbs.{jsx,css}` and the matching JSX files in `src/pages/{Subjects,SubjectPapers,PaperView,Quiz,StudyHub}/` preserve filter keys, parent context and browser history. Examples include `#subjects?exam=Midterm`, `#subject-papers?code=CSC211&q=sample`, `#quiz?code=CSC211`, `#flashcards` and `#study-hub?tab=cheatsheets&code=CSC371`. A bare reader hash still relies on stored selection. Share the filtered course URL for a fresh tab.

### Discovery paths

Counts are button activations or Enter selections from Home, excluding typing and scrolling. The two-level quiz choice keeps both modes visible without separate dock slots.

| Destination | Path | Activations |
| --- | --- | ---: |
| Papers or GPA | Header or dock | 1 |
| Practice or AI generator | Quizzes → mode | 2 |
| Study Hub | Desktop header or mobile Search → Study Hub | 1 or 2 |
| Specific course or quiz setup | Search → select CSC211 or CSC211 quiz | 2 |
| Known paper | Search → matching paper | 2 |
| Browse a course before choosing a paper | Search → course → paper | 3 |

### Evidence and checks

| View | Before | After |
| --- | --- | --- |
| Mobile search, 360 light | [Before](docs/v2/phase-03/search-light-360-before.png) | [After](docs/v2/phase-03/search-light-360-after.png) |
| Tablet dock, 768 dark | [Before](docs/v2/phase-03/home-dark-768-before.png) | [After](docs/v2/phase-03/home-dark-768-after.png) |
| Desktop header, 1280 light | [Before](docs/v2/phase-03/home-light-1280-before.png) | [After](docs/v2/phase-03/home-light-1280-after.png) |
| Desktop search, 1536 dark | [Before](docs/v2/phase-03/search-dark-1536-before.png) | [After](docs/v2/phase-03/search-dark-1536-after.png) |
| Quiz disclosure | New interaction | [Mobile](docs/v2/phase-03/quizzes-dark-390-after.png) · [Desktop](docs/v2/phase-03/quizzes-light-1024-after.png) |

- [Chrome 159 verification](docs/v2/phase-03/checks.json) passed 22/22 checks with no recorded console errors, network errors or uncaught exceptions. Verified 360, 390, 768, 1024, 1280 and 1536 px in light and dark, including the five dock actions, 44 px minimum visible header and dock targets, both quiz choices, selection, keyboard dismissal and focus return. Additional flows at 390 light and 1280 dark covered empty search, auth dialog isolation, guest admin guards, direct entry, refresh, quiz setup, Study Hub tabs, paper return, history and preserved filters. Earlier failures included checking menu focus before the next frame and pressing Enter before the selected paper was ready. The final harness waits for the intended UI state.
- `tests/ui-navigation-audit.mjs` runs through `tests/.ui-audit-browser.mjs`. With a production preview on port 4183, run `UI_AUDIT_BASE_URL=http://127.0.0.1:4183 UI_AUDIT_NAV=1 node tests/.ui-audit-browser.mjs`. The isolated run captured 36 screenshots. The table retains ten representative files across both runs.
- `tests/app.test.mjs` covers ranking and route contracts. `tests/ui-navigation.test.jsx`, registered in `vitest.config.js`, checks a delayed catalog response across reopen, the 400-row limit and no early paper request. Lint passed, application suites passed 86/86, Vitest passed 57/57 including all 30 security tests. The separate security run passed 30/30. Production build passed with the existing large-chunk warning. The current five linked assets sum to 200.54 kB gzip including 13.42 kB CSS.
- Scope limits include local guest data, mocked slow service responses and desktop Chrome viewport emulation. Physical devices and mobile keyboard behavior, real signed-in sessions, privileged writes, assistive technology and live catalog completeness remain unverified.

## Phase 2 · Shared design system, 14 December 2026

**Implemented locally. Approved for Phase 3.** Reviewed the four Phase 1 reports, design guidance, existing controls and status first. The checkout advanced from `c9b5bc7` to `e47b82d` during implementation. That commit includes the earlier audit plus the first theme, shell, Account and Tailwind edits. Review the combined changes against `c9b5bc7`, including new files. No dependency, backend, grading, scoring, question data, route or authorization change. No deployment.

### Acceptance and file ownership

| Area | Result and affected files |
| --- | --- |
| Theme | `public/theme-init.js`, `public/sw.js`, `src/utils/theme.js`, `src/App.jsx` and `src/pages/Account/Account.{jsx,css}` share system and explicit choices. Startup and post-mount schemes agreed in Chrome. The synchronous script is available in the offline shell. Existing saved booleans remain valid. |
| Tokens and typography | `src/index.css`, `src/App.css`, `tailwind.config.cjs` and `src/components/PageHeader/PageHeader.css` align semantic roles, focus, numbers, headings, spacing and wrapping. PageHeader uses the loaded 700 face. Retained the approved swap and preconnect strategy. [Design usage](DESIGN.md) |
| Controls and feedback | In `src/components/ui/`, added `IconButton.{jsx,css}` and refined `EmptyState.jsx`, `ErrorState.jsx`, `StateDisplay.css`, `Modal.{jsx,css}` and `Skeleton.css`. Updated `src/utils/toast.{jsx,css}`. Verified disabled and busy activation, keyboard hints, distinct dialog labels, focus return, hidden skeleton decoration and real retry callbacks. |
| Shell | Under `src/components/`, updated `Navbar/Navbar.{jsx,css}`, `AuthModal/AuthModal.{jsx,css}` and `CommandPalette/CommandPalette.css`. Removed layered blur. The first 320 px check found overflowing labels. Five content-sized tracks fixed both themes. Mobile destinations are unchanged. |
| Existing control consumers | Under `src/pages/`, edited the matching stylesheets for Home, Subjects, SubjectPapers, PaperView, AiQuizGenerator, GpaCalculator and Quiz plus `Quiz/Quiz.jsx`. Changes cover the search target, filter and sample states, paper actions, warm sheet, numeric controls, hidden duplicate file picker presentation and the urgent timer. The GPA screenshot button still invokes the original file input. The 360 px search grew from 36 to 44 px and the bookmark from 38 to 44 px. |
| Regression coverage | Updated `tests/app.test.mjs` for shell v4 and five intrinsic tracks after its fixed-column assertion failed. Added `tests/ui-foundation.test.jsx` to `vitest.config.js` and wired `tests/ui-foundation-audit.mjs` into `tests/.ui-audit-browser.mjs`. |

### Verification

- `npm run lint` passed. `npm test` passed 78/78 suites after correcting the obsolete grid assertion. `npm run test:security` passed 30/30. `npx vitest run tests/ui-foundation.test.jsx` passed 4/4 using the installed Vitest executable. Tailwind configuration resolution and `git diff --check` passed.
- `npm run build` passed in 22.27 s. Entry JS and CSS measured 47.47 and 13.23 kB gzip. The five HTML-linked app assets total 202.11 kB gzip versus 200.70 before, within the 205 kB total and 14 kB CSS budgets. Vite still warns about chunks above 500 kB, including Mermaid and ELK.
- Chrome 158 on the local production preview passed 70/70 comparison states, 210/210 route states, 43/43 isolated guest workflows and 10/10 foundation checks. Suites overlap. No uncaught exceptions or application console errors. All 70 comparison main-text hashes matched Phase 1, with no horizontal document overflow. [After matrix](docs/v2/phase-02/matrix.csv) · [Before matrix](docs/v2/baseline/matrix.csv)
- [34 contrast pairs per scheme](docs/v2/phase-02/contrast.json) passed. Minimum measured text contrast was 4.75 light and 5.71 dark. Disabled text on the second surface measured 6.92 and 5.71. Minimum measured edge or outline contrast was 4.34 and 5.71. These are computed token pairs including composited tints. They do not establish full site WCAG conformance.
- Verified system changes, persistent manual choices, return to System, storage denial, tooltip Escape, modal Escape with focus return, reduced transparency, the exam threshold and expiry. The timer probe simulated interval callbacks in a temporary browser profile. Guest tests included keyboard practice, timed review, GPA persistence, failed imports, notes, bookmarks, revision and warm offline GPA reload. API responses were isolated. Live providers, real accounts, admin writes, physical devices, screen readers and cross-tab timing were not exercised.

### Matched screenshots

| View | Phase 1 | Phase 2 |
| --- | --- | --- |
| Home · light 360 | [Before](docs/v2/baseline/local-home-light-360.png) | [After](docs/v2/phase-02/local-home-light-360.png) |
| Home · dark 1536 | [Before](docs/v2/baseline/local-home-dark-1536.png) | [After](docs/v2/phase-02/local-home-dark-1536.png) |
| Subjects · light 390 | [Before](docs/v2/baseline/local-subjects-light-390.png) | [After](docs/v2/phase-02/local-subjects-light-390.png) |
| Course papers · light 360 | [Before](docs/v2/baseline/local-subject-papers-light-360.png) | [After](docs/v2/phase-02/local-subject-papers-light-360.png) |
| Reader · dark 390 | [Before](docs/v2/baseline/local-paper-view-dark-390.png) | [After](docs/v2/phase-02/local-paper-view-dark-390.png) |
| Practice · dark 390 | [Before](docs/v2/baseline/local-quiz-dark-390.png) | [After](docs/v2/phase-02/local-quiz-dark-390.png) |
| Study Hub · light 1280 | [Before](docs/v2/baseline/local-study-hub-light-1280.png) | [After](docs/v2/phase-02/local-study-hub-light-1280.png) |
| GPA · dark 768 | [Before](docs/v2/baseline/local-gpa-dark-768.png) | [After](docs/v2/phase-02/local-gpa-dark-768.png) |
| Exam warning · 360 | [Before](docs/v2/baseline/exam-warning-360.png) | [Light](docs/v2/phase-02/exam-warning-light-360.png) · [Dark](docs/v2/phase-02/exam-warning-dark-360.png) |
| Account · 320 | Additional coverage | [Light](docs/v2/phase-02/account-light-320.png) · [Dark](docs/v2/phase-02/account-dark-320.png) |

Reproduce with a fresh build and `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`. Run the following separately in another terminal. Each run prints its own output directory.

```sh
export UI_AUDIT_BASE_URL=http://127.0.0.1:4173 UI_AUDIT_STAGE=after
UI_AUDIT_FOUNDATION=1 node tests/.ui-audit-browser.mjs
UI_AUDIT_COMPARE=1 node tests/.ui-audit-browser.mjs
UI_AUDIT_ROUTES=1 node tests/.ui-audit-browser.mjs
UI_AUDIT_GUEST=1 node tests/.ui-audit-browser.mjs
```

**Remaining issues.** The 390 px Home feature-card overflow diagnostic remains for Phase 4. Phase 6 should address 37.6 px AI quiz navigation buttons. Geometry checks also flag visually hidden labels, the hidden upload control and native checkbox glyphs separately from their labels. Review these in context during accessibility QA. The first flashcard star still temporarily emptied the due queue in six guest scenarios. Revision and rating remained reachable. Track this under Phase 8. Page-specific information hierarchy and route intent remain with their approved phases.

## Phase 1 · v2 audit package, 14 December 2026

**Approved for Phase 2.** The application tree matches `2bef400`. Commit `c9b5bc7` contains the preceding audit work. This extension changes documentation, baseline evidence and the browser harness only.

- [Repository and live audit](docs/v2/PHASE_01_AUDIT.md) records the source contracts, completed work, open issues and a paired screenshot gallery.
- [Design direction](docs/v2/DESIGN_DIRECTION.md) applies the research to course search, reading and study tasks. Keep the identity and make the first question or editable field visible sooner.
- [Implementation roadmap](docs/v2/IMPLEMENTATION_ROADMAP.md) assigns file owners, dependencies and acceptance checks to Phases 2–10.
- [Performance baseline](docs/v2/PERFORMANCE_BASELINE.md) includes reproduction commands, load and interaction measurements, budgets and limitations.
- [Comparison mode](tests/.ui-audit-browser.mjs) now records text hashes, settled geometry, first contentful paint and screenshots. [140 measurements](docs/v2/baseline/matrix.csv) and 19 selected PNGs are in `docs/v2/baseline/`. No component redesign or after capture was performed.

### Verification and unresolved work

Both harness syntax checks, lint, 78 application suites, production build and 30 security tests passed. Vite warned about large diagram chunks and Node emitted an experimental localStorage warning. Local and public guest previews passed 70 renders each across 360, 390, 768, 1280 and 1536 px in both themes. A first comparison caught loading states. The final run waited for rendered questions and settled controls. The public read-only catalog showed 30 subjects versus 27 in the local fallback.

Natural five-question expiry produced 0/5 and restored navigation. The urgent timer styling did not activate. The Flashcards alias opened Daily, the dark Home placeholder measured 3.85:1, and the previous queue, GPA, provenance and offline findings remain open. File delivery and structured graph round trips require verification. No authenticated or privileged tests, live AI/OCR calls, submissions, database changes or deployment. Physical devices, assistive technology, cold offline behavior and field performance remain unverified.

## Phase 1 · Repository audit and creative direction, 14 December 2026

**Audit delivered. Phase 2 awaits explicit approval.** Started with a clean `main` at `2bef400`. Reviewed the prior baseline, audit, product, design, security, contribution and CI guidance against the React/Vite source. No application, data, schema, dependency, deployment or infrastructure changes.

### Decisions and changed files

- [UI_AUDIT.md](UI_AUDIT.md) records the design direction, findings, owning phases, source files, acceptance checks and reproduction commands. Keep the navy and sky identity, existing CSS tokens, native dialogs and shared components. Prioritize course search, the paper itself, quiz questions and manual GPA entry. Limit translucent layers to navigation and overlays.
- [QA_SMOKE_CHECKLIST.md](QA_SMOKE_CHECKLIST.md) now describes hash routes, guest Dashboard access, guarded admin pages and timed exam behavior.
- [Browser harness](tests/.ui-audit-browser.mjs) supports platform executables and isolated output directories, sends native Enter activation, waits for rendered guards and checks theme and document width. [Guest audit](tests/ui-guest-audit.mjs) adds repeatable guest interactions and offline emulation. Both use disposable browser profiles.
- This progress log and six [additional baseline captures](docs/ui-upgrade/before) cover the [reader](docs/ui-upgrade/before/paper-view-dark-360-chrome.png), [curated player](docs/ui-upgrade/before/take-ai-quiz-dark-360-chrome.png), [review](docs/ui-upgrade/before/curated-review-light-360-before.png), [GPA import](docs/ui-upgrade/before/gpa-light-360-chrome.png), [first star](docs/ui-upgrade/before/first-star-light-768-before.png) and [offline GPA](docs/ui-upgrade/before/offline-gpa-dark-1280-before.png). These are before captures. The UI is unchanged, so matching after captures belong to the implementation phases.

### Verification

| Check | Result |
| --- | --- |
| Lockfile install, syntax and lint | Node 26.15.0, npm 11.21.3. `npm ci --no-audit --no-fund`, `node --check` on both harness files and `npm run lint` passed. |
| Application and security | `npm test` passed 78 suites. `npm run test:security` passed 30 tests across 6 files. Node warned about experimental localStorage. |
| Production build | `npm run build` passed. Entry assets match Phase 0. Vite still reports chunks above 500 kB, including Mermaid, Cynefin and ELK. |
| Local Chrome 158 route sweep | 210/210 renders passed for 21 guest states × 5 widths × 2 themes. No document overflow, uncaught exceptions or console errors. Both admin routes showed guards. |
| Local Chrome guest workflows | 42/42 workflow checks passed at 360, 768 and 1280 px in both themes. Paper notes and bookmarks, manual GPA save after invalid file and simulated 503, keyboard practice and timed review, four-question missed retries, curated quiz completion, flashcard rating and star persistence after reload, and daily scores were checked. |
| Warm offline recovery | 1/1 additional check passed at 1280 px dark. With the browser HTTP cache disabled, a network probe failed offline, the previously visited calculator reopened with saved 3.66 history, and reconnection was announced. Shell asset failures remain open. |

An initial harness run did not activate native buttons and compared the immediate daily score with the differently formatted stored result. Corrected the keyboard event and score assertion and repeated the matrix. The separate first-star observation persisted.

### Open issues and limits

- Starring the first default card produced a false empty queue in all six combinations. Reloading restored the queue. The persistence assertions pass independently of this defect.
- The app still shows duplicate screenshot controls, unexplained curated fallback, several targets below 44 px and missing offline shell resources. The below-fold Home showcase loaded before interaction. See the audit for measurements.
- Only guest flows and unauthenticated guards were exercised in this earlier pass. The subsequent v2 audit covered timed expiry and a read-only public catalog visit. Headless dialog focus still needs a normal-browser check.


## Phase 0 · Baseline

- Completed 3 December 2026 from clean commit `96be60d` on local branch `ui-upgrade`.
- Toolchain: Node `22.23.2`, npm `10.9.8`, Vite `5.4.21`.
- `npm install --no-audit --no-fund`, `npm run lint`, `npm run test` (78 suites), `npm run build`, and `npm run analyze` passed.
- Both builds reported existing minified chunks above 500 kB. The analyze build produced no `dist/bundle-stats.html` because the optional visualizer is absent. This baseline uses the raw and gzip values printed by Vite.

### Bundle baseline

| Output | Raw kB | Gzip kB |
| --- | ---: | ---: |
| Initial HTML-linked JS and CSS assets | 692.02 | 200.70 |
| Entry JS | 146.67 | 46.88 |
| Entry CSS | 67.16 | 12.41 |
| React vendor JS | 141.96 | 45.49 |
| Supabase vendor JS | 207.09 | 53.47 |
| Motion vendor JS | 129.14 | 42.45 |
| Subjects JS + CSS | 19.49 | 5.69 |
| Subject papers JS + CSS | 16.09 | 4.85 |
| Paper reader JS + CSS | 32.98 | 8.31 |
| MathText JS + CSS | 342.84 | 105.14 |
| Quiz JS + CSS | 45.65 | 11.44 |
| AI quiz generator JS + CSS | 34.56 | 10.54 |
| AI quiz player JS + CSS | 17.11 | 5.64 |
| Study Hub JS + CSS | 23.79 | 7.66 |
| Dashboard JS + CSS | 32.25 | 7.87 |
| GPA calculator JS + CSS | 70.18 | 15.30 |
| Home showcase JS + CSS | 390.26 | 122.84 |
| Mermaid core JS | 654.66 | 156.68 |
| ELK diagram chunk JS | 1,475.71 | 454.16 |

The initial total sums the entry script, stylesheet, and three module preloads in `dist/index.html`. Route rows sum each route's named files. Actual transfer sizes also depend on shared imports, assets, compression, and cache state. Measure first-task network transfers during the browser pass.

## Phase 1 · Initial audit, 3 December 2026

- Completed: 126 production preview route-state renders at 360, 768, and 1280 px in both themes. No document-level horizontal overflow, browser exceptions, or console errors in this sweep.
- Completed: 360 px timed-quiz scroll, curated-bank provenance, eight-course GPA layout and numeric credit inputs, and long-maths page containment. The curated-bank explanation is still absent. Kept 16 representative [before captures](docs/ui-upgrade/before).
- Completed: practice and timed guest quizzes both reached results and review at 360 px in light mode. Setup used pointer controls, and answering and advancing used keyboard shortcuts.
- Completed: public deployment comparison for Home, Subjects, and GPA at 360 px in both themes. The deployment and local preview use different entry JS assets.
- Updated the browser harness for current combobox, native dialog, Study Hub tab, and GPA markup. The keyboard run confirmed Home search, auth opener restoration, command palette navigation, reduced-motion scrolling, AI form radios, and Study Hub tabs. A generic modal reverse-Tab test lost document focus in headless Edge. A later repeated AI-route navigation timed out. Recheck both in a normal browser before changing the UI.
- Pending at the time of this run: full interactive guest walkthrough at all widths and themes. Open coverage includes keyboard-only quiz setup, missed-question retry, paper bookmark and notes persistence, completing a fallback quiz, flashcard and daily activity persistence, GPA save and OCR recovery, and actual browser offline recovery. Signed-in and admin workflows require a test account.
- Validation: audit script syntax, npm lint, all 78 test suites, and the production build passed.
- Design decision: retain the existing visual identity and shared components. Reuse current browser fixtures to check saved data, fallback behavior, long equations, and GPA entry.
