# UI upgrade progress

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

## Phase 1 · Current app audit

- Completed: 126 production preview route-state renders at 360, 768, and 1280 px in both themes. No document-level horizontal overflow, browser exceptions, or console errors in this sweep.
- Completed: 360 px timed-quiz scroll, curated-bank provenance, eight-course GPA layout and numeric credit inputs, and long-maths page containment. The curated-bank explanation is still absent. Kept 16 representative [before captures](docs/ui-upgrade/before).
- Completed: practice and timed guest quizzes both reached results and review at 360 px in light mode. Setup used pointer controls, and answering and advancing used keyboard shortcuts.
- Completed: public deployment comparison for Home, Subjects, and GPA at 360 px in both themes. The deployment and local preview use different entry JS assets.
- Updated the browser harness for current combobox, native dialog, Study Hub tab, and GPA markup. The keyboard run confirmed Home search, auth opener restoration, command palette navigation, reduced-motion scrolling, AI form radios, and Study Hub tabs. A generic modal reverse-Tab test lost document focus in headless Edge. A later repeated AI-route navigation timed out. Recheck both in a normal browser before changing the UI.
- Still pending: full interactive guest walkthrough at all widths and themes. Open coverage includes keyboard-only quiz setup, missed-question retry, paper bookmark and notes persistence, completing a fallback quiz, flashcard and daily activity persistence, GPA save and OCR recovery, and actual browser offline recovery. Signed-in and admin workflows require a test account.
- Validation: audit script syntax, npm lint, all 78 test suites, and the production build passed.
- Design decision: retain the existing visual identity and shared components. Reuse current browser fixtures to check saved data, fallback behavior, long equations, and GPA entry.
