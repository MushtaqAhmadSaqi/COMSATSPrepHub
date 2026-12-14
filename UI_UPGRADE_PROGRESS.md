# UI upgrade progress

## Phase 1 · v2 audit package, 14 December 2026

**Ready for review. Phase 2 awaits approval.** The application tree matches `2bef400`. Commit `c9b5bc7` contains the preceding audit work. This extension changes documentation, baseline evidence and the browser harness only.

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
