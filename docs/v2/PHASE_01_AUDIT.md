# COMSATSPrepHub v2 · Phase 1 audit

14 December 2026 · Research and technical preparation only  
[Design direction](DESIGN_DIRECTION.md) · [File-level roadmap](IMPLEMENTATION_ROADMAP.md) · [Performance and reproduction](PERFORMANCE_BASELINE.md) · [Progress log](../../UI_UPGRADE_PROGRESS.md)

## Recommendation

**Keep the application architecture and bring academic work forward.** The highest-value change for a student on a phone is to reach the actual paper, question or editable grade sooner. At 360 px the first question began 1,438 px from the top, the first course row at 983 px. The app already has working study tools, persistence, a resilient fallback library and a substantial set of shared controls. Reduce the amount of navigation, explanation and repeated framing a student must pass to use them.

Start with Phase 2 primitives after approval. Fix route intent in Phase 3. Address the exam warning, fallback source and temporary empty flashcard queue with their owning phases. Treat upload delivery and structured graph round trips as separate data-contract questions before claiming end-to-end support.

## What the comparison establishes

Inspected [production](https://comsatsprephub.vercel.app/) and a local Vite production preview. Ran **140 settled renders** across Home, Subjects, Course papers, Reader, Practice selection, Study Hub and GPA. Each origin had 35 light and 35 dark captures. All passed theme and document-width checks with no uncaught exceptions or application console errors. The comparison used the same CSC211 sample selection and simulated unavailable backend on both origins. A separate read-only [online catalog check](baseline/public-online-subjects-light-390.png) allowed the ordinary public data request.

| Observation | Local | Public | Interpretation |
| --- | --- | --- | --- |
| Entry module | `index-fUIO5mFZ.js` | `index-g7NNj7Ox.js` | HTML differed on the module reference. The stylesheet and three vendor preloads matched. The cause of the hash change is unknown. |
| Catalog with normal configuration at 390 px | 27 built-in subjects | 30 online subjects | The deployed catalog can differ from constants. Derive counts from the rendered data. |
| Controlled fallback | 70 states | 70 states | All 70 pairs matched normalized main-text hashes, main h1 counts, sampled control counts and measured rectangles. This is bounded evidence of layout agreement. Authenticated, live-data and pixel parity remain unproven. |

**Positions from the top of the document** in CSS px. The first bookmark is a proxy for the first course-paper action. These figures are for the sample without an embedded PDF. The bar is fixed and users can scroll beneath it.

| Width | Home search top | Bookmark top / size | Question one top | Course row top | Bottom bar top |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 360 | 355 | 1,023 / 38 | 1,438 | 983 | 926 |
| 390 | 317 | 864 / 38 | 1,251 | 933 | 926 |
| 768 | 453 | 724 / 44 | 1,067 | 796 | 926 |
| 1280 | 489 | 651 / 44 | 887 | 738 | Desktop shell |
| 1536 | 489 | 651 / 44 | 887 | 738 | Desktop shell |

### Evidence gallery

The [matrix](baseline/matrix.csv) indexes every measurement and capture digest. Sixteen matched PNGs are retained here with the live catalog and two timer captures. Reproduce all 140 screenshots using the [comparison command](PERFORMANCE_BASELINE.md#reproduction). Earlier interaction captures remain in [the original baseline](../ui-upgrade/before/). There is no after state in this research phase.

| View | Public capture | Local capture |
| --- | --- | --- |
| Home, 360 light | [Public](baseline/public-home-light-360.png) | [Local](baseline/local-home-light-360.png) |
| Home, 1536 dark | [Public](baseline/public-home-dark-1536.png) | [Local](baseline/local-home-dark-1536.png) |
| Subjects, 390 light | [Public](baseline/public-subjects-light-390.png) | [Local](baseline/local-subjects-light-390.png) |
| Course papers, 360 light | [Public](baseline/public-subject-papers-light-360.png) | [Local](baseline/local-subject-papers-light-360.png) |
| Reader, 390 dark | [Public](baseline/public-paper-view-dark-390.png) | [Local](baseline/local-paper-view-dark-390.png) |
| Practice, 390 dark | [Public](baseline/public-quiz-dark-390.png) | [Local](baseline/local-quiz-dark-390.png) |
| Study Hub, 1280 light | [Public](baseline/public-study-hub-light-1280.png) | [Local](baseline/local-study-hub-light-1280.png) |
| GPA, 768 dark | [Public](baseline/public-gpa-dark-768.png) | [Local](baseline/local-gpa-dark-768.png) |

## Priorities with evidence

High indicates misleading academic feedback, a blocked task or a risk to work. Medium indicates sustained friction or an accessibility shortfall. Observations from source alone are labeled separately.

| Priority and phase | Finding | Evidence and user impact |
| --- | --- | --- |
| High · 6 | Exam warning fails to change appearance | A 360×844 light guest exam started at 3:45. At [0:27](baseline/exam-warning-360.png) the urgent class was present but foreground, background and animation were unchanged. CSS expects `.quiz-timer.quiz-timer--urgent` while JSX emits `.quiz-timer-chip`. Width remained 100 px. Natural expiry returned [0/5](baseline/expired-360.png) and restored the shell after about 225 s. Preserve the working timer. |
| High · 8 | Starring can falsely end a study session | On a fresh workspace, star the first default card. All six previous width/theme runs showed [zero due with zero reviewed](../ui-upgrade/before/first-star-light-768-before.png). A reload restored the card and star. The first write rebuilds default timestamps while Study Hub compares the new queue to an older clock. Recheck immediately after starring. |
| High · 3 | The Flashcards link opens Daily | A fresh `#flashcards` visit at 390 px selected `study-tab-daily` in both themes. The router normalizes it to Study Hub, which initializes Daily. The palette action also targets the generic hub. Regular practice exists in the palette but the shell lists AI Quiz alone. |
| High · 5, 6 | Source and save scope can be misunderstood | The reader sign-in prompt suggests notes require login and bookmarks sync across devices. A guest saved both locally. The [503 quiz](../ui-upgrade/before/take-ai-quiz-dark-360-chrome.png) labels the bank without explaining the switch. The share string in `TakeAiQuiz.jsx` always says AI-generated. No message was shared. |
| High · 7 | Two file controls displace grade entry | Native and custom screenshot selectors were visible across all widths. The general input selector in `GpaCalculator.css` overrides the hide rule. Import failure still permitted successful manual A− entry and saved 3.66 history. |
| High · 8, source | Upload delivery is incomplete in the inspected client | `Upload.jsx` validates a file, then passes its name as details. `studyTracker.js` submits metadata. No byte transfer was found on this path. Admin moderation reads and updates its browser queue. Do not describe metadata acceptance as verified file delivery or remote approval. No real file was submitted. |
| High · 5, source | Structured graph support needs a fixture | The read adapter maps graph and answer graph. The reader consumes text, subparts and options. The admin normalization and RPC payload shown in this checkout contain only five question fields. Verify a real structured example before touching this path. Fenced Mermaid in question text is a separate working path. |
| Medium · 2, 4 | Search contrast and touch target | The 15 px Home placeholder resolved to opaque `#757575`. On `#111827` it measures 3.85:1, below [4.5:1 for normal text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Light mode measures 4.61:1. The input itself is about 36 px tall inside a larger shell. |
| Medium · 2, 5 | Headings and reading order | Every sampled reader had zero h1 elements in main. The paper title is a div and the first heading is the questions h2. Breadcrumbs, a grid of actions, desktop shortcuts and an expansive metadata region precede the first task. |
| Medium · 3–5 | Visual hierarchy and density | On desktop the hero repeats the library path through Explore, course pills, browse and a large feature card. Phone Subjects wraps department choices across several rows. Course papers stacks guidance above five filter controls. At 360 px no bookmark appears in the first 1,000 px. Desktop primary links were about 40 px tall. |
| Medium · 2, 8 | Inconsistent rhythm | Dashboard uses literal 42/28 px padding and 17/18/27/34 px sizes alongside tokenized page headers. The header asks for weight 900 while the requested display face stops at 700. Practice repeats large framed tiles for a code, a name and a small count. Group by task and use compact rows for comparisons. |
| Medium · 4, 9 | Early media cost and partial offline recovery | The showcase adds 122,845 encoded bytes before scrolling. A warmed calculator restored history offline, while theme initialization, logo, manifest and external font requests failed. See [measurements and limits](PERFORMANCE_BASELINE.md). |

## Repository map and compatibility boundaries

Reviewed [design rules](../../DESIGN.md), [product intent](../../PRODUCT.md), [earlier audits](../../UI_AUDIT.md), [progress](../../UI_UPGRADE_PROGRESS.md), [smoke checks](../../QA_SMOKE_CHECKLIST.md), README, contribution, security and CI instructions. No repository AGENTS.md was found. The tree began at `2bef400` with prior Phase 1 work in progress. Commit `c9b5bc7` recorded those earlier changes during this pass. No application difference was found between those revisions.

### Shell, routes and presentation

- `package.json` and lockfile define a React 18 SPA on Vite 5. `index.html` supplies metadata, fonts and theme boot. `src/main.jsx` wraps StrictMode and MotionConfig, and registers the production worker. `src/App.jsx` imports Home eagerly and 17 secondary page components lazily. Suspense, SkeletonCard, ErrorBoundary, skip link, ToastProvider, site shell, native dialogs, offline banner and preference-aware transitions already exist. Toast is the explicit app context. Route and auth state use React state, props and service events.
- `src/components/` contains Navbar, Footer, PageHeader, Breadcrumbs, AuthModal, CommandPalette, CookieNotice, InstallPrompt, ScrollTop, ErrorBoundary, MathText, ExamLoopPlayer and shared UI. `src/utils/useCounter.js` uses intersection and animation frames. `usePrefersReducedMotion.js` subscribes to media changes. `src/remotion/` separates player composition, reusable primitives and launch videos. Reuse these boundaries.
- `src/index.css` and component CSS carry the actual design. `tailwind.config.cjs` declares class-based dark mode and form, typography and aspect-ratio plugins. The inspected entry CSS has no Tailwind layer directives. Keep operational CSS tokens authoritative. `src/App.css` reserves mobile clearance and uses clipping compatible with sticky descendants.
- App supports initial path or hash, history state, back/forward and aliases. Home search hands off to Subjects or a selected course. Subjects persists `q/dept/exam/pdept/sem/year`. Course papers persists `code/exam/sem/year/teacher/sort/q`. Selection and AI parameters use session storage. A bare reader hash cannot identify a paper in a fresh tab. Preserve the recovery state. Account recovery and pending-paper return are special paths.
- The [roadmap](IMPLEMENTATION_ROADMAP.md) maps Home, library, both quiz paths, Study Hub, GPA, Dashboard, Upload, Account, Auth, FAQ/Contact, About/Team, policies, both admin views and unknown routes to their files. Keep the existing search palette and Home combobox distinct. One searches across tasks, the other begins course discovery.

### Academic pipelines

- `src/services/papersService.js` aggregates subject counts from `past_papers`, shares pending subject fetches, caches in memory for five minutes with a shorter error fallback for subjects, filters course queries and requests ascending question number order. `src/constants/subjects.js` supplies defaults and `platformStats.js` computes totals. `src/utils/paperSearch.js` owns normalization and facets. `paperSelection.js` keys saves by ID or title. Course papers show eight items initially and add eight per request.
- `src/pages/AdminPaste/AdminPaste.jsx` repairs JSON and normalizes single, multiple and question-only inputs. Preserve question number, text, answer, marks, CLO, original arrays and optional fields. Admin publishing uses `replace_paper_questions` for question replacement. `src/components/MathText/MathText.jsx` repairs escaped LaTeX, parses display and inline math, tables, lists and fenced code. Keep KaTeX trust disabled with expansion limits, `mathRenderSafety.js` text fallback, lazy strict Mermaid, theme handling and DOMPurify SVG sanitization. Preserve the safe PDF path and the two-question guest preview.
- `Quiz.jsx` uses `src/utils/quizSession.js` for answer locking, scoring and return state. Timed mode allocates 45 seconds per question, records a finished attempt once and can retry wrong or blank items. `TakeAiQuiz.jsx` has separate answer and score state. Both use `src/services/aiQuizService.js`. Keep four-option validation, provider metadata, abort handling and revision stars. The curated bank in `geminiService.js` cycles shorter pools. Do not promise that every question is unique or generated.
- `api/generate-quiz.js` validates the request and response and tries configured Gemini, Groq and OpenRouter providers in order. `api/_lib/security.js` handles trusted origin, rate limiting, verified user and quota checks. The client surfaces 401 and 429 and propagates cancellation. Eligible failures including 503 use the curated bank. A configured guest response can differ from an outage. `api/analyze-screenshot.js` has separate type, size, authorization and marks validation. Keep credentials server-side.
- `src/services/gpaEngine.js` defines the eleven bands below. The marks estimator rounds the clamped band input to a whole percent after computing component percentages. Theory weights are 15/10/25/50 and lab weights 25/25/50. A lab carries one credit with at least one theory credit in the existing calculation. NAT uses 10/40/50. Preserve the exact rounding sequence, target planner and 1–6 whole course credits.
- `src/pages/GpaCalculator/GpaCalculator.jsx` also owns arithmetic. SGPA requires all rows complete and divides unrounded quality points by credits. Combined GPA removes replaced quality points and counts repeated credits once, with the existing denominator floor and 0–4 clamp. Keep two-decimal display separate from calculation. Semester history stores a label, SGPA and credits. No new storage schema is proposed.

| Lower mark | 85 | 80 | 75 | 71 | 68 | 64 | 60 | 57 | 53 | 50 | 0 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Grade | A | A− | B+ | B | B− | C+ | C | C− | D+ | D | F |
| Points | 4.00 | 3.66 | 3.33 | 3.00 | 2.66 | 2.33 | 2.00 | 1.67 | 1.33 | 1.00 | 0.00 |

### Accounts, operations and persistence

- `src/services/supabase.js` uses the configured client with session persistence, refresh and URL detection, or the guest adapter. `auth.js` handles email, Google, signup and recovery. `src/utils/adminGuard.js` uses the app metadata role in production and limits the optional email check to development. Database authorization remains independent. Both admin routes displayed guards in the preceding local sweep.
- `src/utils/studyTracker.js` switches owner archives for history, bookmarks, private notes, flashcard scheduling, revision IDs, challenge status, exams, preferences, moderation and semester history. Do not rename or bulk-clear `pph_*` or `pph:archive:*`. Keep the separate theme, recent-course, session selection, consent and Supabase-managed session keys. `Dashboard.jsx` reads and subscribes to user activity. Reader history recording currently checks for a signed-in user. Preserve the difference between browser-only saves and synced events.
- `supabase/migrations/` has six migrations for RLS, activity, submission ownership, atomic question replacement, activity deletion and constraints. `supabase/tests/rls_security_check.sql` is a separate verification script. Neither SQL nor storage changes were applied. `src/utils/analytics.js` checks consent and Do Not Track.
- `public/` includes icons, manifest, theme initializer, worker, SEO files, images and showcase sound. The worker precaches the shell, uses cache-first for hashed assets and network-first for navigation, excluding API, Supabase and analytics traffic. Precaching an asset alone does not handle its subsequent subresource request.
- `vite.config.js` mounts local quiz and OCR routes in development and splits vendor chunks. `vercel.json` controls immutable assets, worker revalidation, no-store APIs, CSP, related headers and SPA rewrites. `scripts/` contains lint, the sample JSON, upload CLI, sound generator and a source-rewriting helper. Only lint was executed there. Existing `tests/` includes app suites, JSDOM security tests under `vitest.config.js`, browser harnesses, design discovery and historical captures. CI uses Node 20 while this local run used 26.

## Preserve completed work and record gaps

Retain working dark mode, reduced-motion support, keyboard search, native dialogs, shareable filters, zoom and print, sticky exam header, review legend, multi-course GPA, four calculator tabs, daily and revision flows, guest Dashboard, auth guards and policy-first ordering. Earlier reports describe several superseded defects. The current reader and alert findings are narrower.

**Checks completed.** Both harness syntax checks, lint, 78 application suites, production build and 30 security tests passed. Vite reported large diagram chunks. The earlier guest pass covered 42 workflow checks and one warmed offline recovery. This extension repeated the five-width comparison, timed expiry and targeted interaction checks. The existing guest matrix was reviewed from its recorded run.

**Open verification.** No authenticated or privileged sessions, real submissions, provider generation, successful OCR, database policy execution or production writes. Test physical touch, assistive technology, native dialog focus in a normal browser, cold offline recovery, print output, live PDF and representative graph data before sign-off. No field Core Web Vitals or cross-browser certification. Phase 2 has not started.
