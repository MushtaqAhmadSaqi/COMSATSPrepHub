# Implementation roadmap · Phases 2–10

[Audit](PHASE_01_AUDIT.md) · [Design direction](DESIGN_DIRECTION.md) · [Budgets and checks](PERFORMANCE_BASELINE.md)

**Proposal only.** Each phase depends on explicit approval and the previous phase’s report. Inspect status, applicable instructions, design and product docs and the latest screenshots first. Work in the existing React, CSS and Vite stack. Preserve hashes, query keys, storage keys, data shapes and signed-in permissions. Keep each set of changes independently reviewable.

Paths below are repository-relative. A pair written `Name.{jsx,css}` means the existing component and matching stylesheet. Proposed new files are identified explicitly. Edit only the listed files that need a change. Tests in the last section apply to every phase.

## 2 · Design system and component foundation

**Depends on** the approved token table, paired captures and baseline checks. This is the first proposed implementation phase.

- `src/index.css` and `src/App.css` own light/dark roles, typography, spacing, layers, outlines, reduced motion, safe-area padding and scroll margins. Add the three proposed field/focus tokens. Preserve old names. Start with shared classes for common targets and labels. Avoid a blanket minimum size on every input, link or checkbox.
- `src/components/PageHeader/PageHeader.{jsx,css}` owns page title, description, alignment and actions. Match actual font weights. Keep `src/components/Breadcrumbs/Breadcrumbs.{jsx,css}` wrapping and current-page semantics. Preserve the existing 44 px links.
- `src/components/ui/AppIcon.jsx`, `EmptyState.jsx`, `ErrorState.jsx`, `StateDisplay.css`, `Skeleton.{jsx,css}` and `Modal.{jsx,css}` under that same UI directory own icons, actionable state messages, loading and native dialogs. Retain existing props, callbacks and accessibility names. Use heading semantics for full-page empty states. Keep `src/utils/toast.jsx` and `src/utils/toast.css` for global feedback. Keep field errors adjacent to the field.
- Proposed new `src/components/ui/IconButton.jsx` only for repeated standalone icon actions. Use a native button with explicit name, type, disabled and optional pressed states. Keep the icon decorative inside the named control. Leave special combobox, tab and quiz keyboard logic in its owner.

**Accept when** shared controls have a visible 2 px or stronger outline and 44 px targets, label and placeholder contrast passes in both themes, 320 px reflow works, and dialogs dismiss to the opener. No changed route behavior, new runtime dependency or global stylesheet reset. Test long titles, loading, retry, empty and disabled states.

## 3 · Navigation and global search

**Depends on** Phase 2 focus, targets and layers. Keep `src/App.jsx` as the history and navigation owner. Preserve startup path fallback, aliases, recovery handling, `pushState`, `popstate`, `hashchange`, selected subject/paper and quiz parameters. Keep `src/utils/routeState.js` for pure route parsing and `src/utils/seo.js` for metadata.

- In `src/components/Navbar/Navbar.{jsx,css}` keep the existing destination set accessible. Proposed mobile order is Papers, Practice, Study, GPA and Dashboard. Practice opens a compact choice of regular practice or AI generation, with both routes reflected in selection. Desktop can show the same choice. Keep Home on the logo and retain the visible search opener. Keep direct links in `src/components/Footer/Footer.{jsx,css}`. Validate this extra AI tap against a direct Home shortcut.
- In `src/components/CommandPalette/CommandPalette.{jsx,css}` retain the native dialog, grouped listbox, active descendant and one focused search input. Verify reopen while the first catalog fetch is pending. The current loaded flag can outlive a canceled effect. Retry on reopen without issuing duplicate concurrent requests.
- In `src/utils/fuzzySearch.js` reuse normalization from `src/utils/paperSearch.js`. Prefer exact code, code prefix, name, then metadata matches. Keep empty-query recency, actions and session-aware entries. Reuse `src/services/papersService.js` caching. No second catalog cache or external search.
- In `src/pages/StudyHub/StudyHub.jsx`, accept explicit tab intent from `App.jsx` so `#flashcards`, the palette action and browser history select the intended panel. Keep `#daily-challenge`, `#study-helper`, `#ai-quiz` and `#team` resolvable. Save major Study Hub design work for Phase 8.

**Accept when** both quiz types take at most two activations from the shell, `CSC211` and `csc 211` lead to the intended course, Back/Forward restores the route, and a refreshed flashcard link opens Flashcards. Verify Ctrl/Cmd+K, arrows, Home/End, Enter, Escape, no results, slow reopen, touch and visible selection. No extra shell during a timed exam.

## 4 · Home and landing

**Depends on** stable Phase 3 destinations and query handling.

- `src/pages/Home/Home.{jsx,css}` owns a shorter title, one course search and an obvious browse action. Keep recent items conditional on real workspace data. Move them before the showcase. Reduce repeated capability cards and retain working routes to quiz, GPA, Study Hub, contribution and support.
- Keep `src/constants/subjects.js`, `src/constants/platformStats.js`, `src/utils/useCounter.js` and the existing paper service as inputs. Distinguish fallback counts from live availability. Preserve submit-to-`#subjects?q=…` and direct suggestion selection.
- Gate the existing lazy `src/components/ExamLoopPlayer/ExamLoopPlayer.{jsx,css}` by proximity or explicit activation. Reserve its aspect ratio, keep chapter controls and reduced-motion poster. Preserve `src/remotion/PrepHubShowcase.tsx` and existing sound assets.

**Accept when** search is fully visible and operable at 360×640, the dark placeholder meets 4.5:1, the student can reach course papers with one selected suggestion, and no showcase chunk loads on a fresh 360 px Home visit before approach or activation. Recheck layout shift, returning guests and empty history.

## 5 · Past papers explorer and reader

**Depends on** Phase 3 search, routing and shared controls. Establish parser and print fixtures before visual edits.

- `src/pages/Subjects/Subjects.{jsx,css}` keeps department controls, debounced query, paper facets, active chips and shareable filters. Use compact, aligned code/name/count rows where wrapping cards impede scanning.
- `src/pages/SubjectPapers/SubjectPapers.{jsx,css}` puts search, active filters and count ahead of results. Collapse secondary filters on phones. Preserve teacher facet, sort, pagination, query serialization and bookmarks. Keep `src/utils/paperSelection.js` identity and existing cache behavior.
- `src/pages/PaperView/PaperView.{jsx,css}` gives the real paper title an h1, shortens metadata, keeps provenance visible, moves secondary actions into a reachable toolbar and brings question one forward. Keep the two-question guest limit, auth return, original download, notes, reporting, zoom and print. Describe device-local saves accurately.
- `src/components/MathText/MathText.css` owns containment. Edit `MathText.jsx` only for demonstrated semantic or focus gaps. Preserve `mathRenderSafety.js`, KaTeX options, Mermaid strict mode, SVG sanitization and raw-text fallback. Test `scripts/sample-paper.json`, escaped formulas, malformed input, subparts, options, wide tables, graphs and code. Resolve the structured graph contract with an authentic fixture before proposing any data changes.

**Accept when** the 360 px sample has its first bookmark above y=700 and first question above y=760, controls are ≥44 px, and both fit above the resting 1,000 px viewport’s bottom bar. Verify filters and restoration across reload, keyboard J/K/E/B/N, internal equation scrolling, printed solutions, notes and bookmark persistence. Compare question order, marks, text and diagram output with baseline fixtures.

## 6 · Quiz engine and AI experience

**Depends on** Phase 3 entry points and Phase 5 paper handoff.

- `src/pages/Quiz/Quiz.{jsx,css}` keeps mode, difficulty, count, answer locking, flags, stable timer, review legend and retry. Connect the urgent treatment to the actual timer class. Show the state in words as well as color. Synchronize explanation language with the preference while preserving independent control and RTL markup.
- `src/pages/AiQuizGenerator/AiQuizGenerator.{jsx,css}` keeps course/subject search, topics, presets, radios and summary. `src/pages/TakeAiQuiz/TakeAiQuiz.{jsx,css}` keeps cancellation, hints, navigation, revision stars and export. Derive a single source label and explanation from actual result metadata for player, review, export and share. Explain curated fallback without guessing which provider failed.
- Treat `src/utils/quizSession.js`, `src/services/aiQuizService.js`, `src/services/geminiService.js`, `api/generate-quiz.js` and `api/_lib/security.js` as unchanged contracts. Share presentational pieces only after proving both players’ behaviors separately.

**Accept when** 5/10/15/20 setups, timed and practice attempts, flags, blank submissions, expiry, review, retry and duplicate prevention match the existing scoring rules. Test 30→29 seconds and 0:00, 44 px navigation, 401/429, abort, 503 and malformed generation output. Confirm successful responses with fixtures. Never spend live generation quota just to test styling.

## 7 · GPA and CGPA

**Depends on** shared field and feedback patterns and a locked set of arithmetic fixtures.

- `src/pages/GpaCalculator/GpaCalculator.{jsx,css}` owns course evaluation, combined credit and quality-point logic, tabs, results, screenshot UI and print. Make manual entry first, keep the live summary nearby, and scope generic field CSS away from file inputs. Keep a single operable chooser per active tool. Expose selected file, progress, review and recovery before applying any values.
- Preserve `src/services/gpaEngine.js`, `src/utils/studyTracker.js` history and `api/analyze-screenshot.js` validation. No arithmetic migration into shared inputs.

**Accept when** first course starts by y=600 at 360 px, eight rows and a long label fit, and keyboard selection, invalid file, 503 and synthetic valid OCR review leave previous work intact until confirmation. Verify 3 credits A + 1 credit B = 3.75. Verify a 3-credit D replaced by A within 30 prior credits at 2.50 yields 2.80 cumulative. Cover all grade thresholds, invalid 0/7 credits, lab weighting, target feasibility, NAT, save/reload and print.

## 8 · Study Hub and remaining pages

**Depends on** correct Phase 3 tab links and working revision and history contracts from Phases 5–7.

| Exact component pairs under `src/pages/` | Intended change and acceptance |
| --- | --- |
| `StudyHub/StudyHub.{jsx,css}` | Keep the four tabs. Refresh the comparison time with the saved queue on first star. Six default due cards remain available immediately after starring one. Rate, reload, unstar, add a custom card, complete Daily and verify a single score. Keep cheat sheets, swipe and keyboard. |
| `Dashboard/Dashboard.{jsx,css}` | Prioritize real upcoming exams, history, saved papers and weak-topic drills. Distinguish default examples, local history and synced activity. Empty areas explain the next action. Verify guest reload, account switching and subscription cleanup. |
| `Account/Account.{jsx,css}`, `Auth/Auth.{jsx,css}` and `src/components/AuthModal/AuthModal.{jsx,css}` | Align errors and focus across sign-in, signup, recovery, preferences, backup and clearing. Test cancel paths and account isolation on disposable data. Keep consent and Google return behavior. |
| `Upload/Upload.{jsx,css}`, `FaqContact/FaqContact.{jsx,css}` | Keep tabs, dropzone, FAQ disclosure and contact actions. Accurately distinguish a queued request, filename metadata, local save and a delivered file. Verify failed validation, duplicate-submit prevention and retry. |
| `AdminPaste/AdminPaste.{jsx,css}`, `AdminGenerateQuizzes/AdminGenerateQuizzes.{jsx,css}` | Preserve guards, repair preview, moderation and batch results. Clearly identify local-only status and generation source. Test with authorized isolated accounts and fixtures. No publishing or live writes. |
| `About/About.{jsx,css}`, `Terms/Terms.{jsx,css}` | Use editorial measure, clear headings and stable image dimensions. Verify About/Team, FAQ/Contact and requested legal section first with all content retained. |

Keep service ownership, `src/utils/adminGuard.js` and SQL unchanged. `src/App.jsx` owns 404 and guard recovery paths. Confirm a keyboard user can return Home or open sign-in. Backend delivery or new storage requires a separate scoped decision.

## 9 · Performance, motion and accessibility

**Depends on** stable task layouts. Profile first. Use [measured budgets](PERFORMANCE_BASELINE.md).

- Review `index.html`, `vite.config.js`, `src/main.jsx`, `src/App.jsx`, `src/App.css`, `src/index.css`, `src/utils/useCounter.js`, `src/utils/usePrefersReducedMotion.js` and `src/utils/confetti.js`. Verify font fallback, module boundaries, reduced motion and route focus. Keep lazy math and diagram imports. Change chunking only when network evidence supports it.
- Check `public/sw.js`, `public/theme-init.js`, `public/site.webmanifest`, `src/components/ui/OfflineBanner.jsx`, `src/components/ui/StateDisplay.css` and the matching JSX/CSS pairs in `src/components/InstallPrompt/`, `CookieNotice/`, `ScrollTop/` and `ErrorBoundary/`. Limit shell caching to explicit same-origin assets. Keep Supabase, API and analytics excluded.

**Accept when** budgets pass, warmed routes survive offline reload with shell assets, a cold unavailable route gives recovery guidance, updates replace stale assets, and focus remains visible through banners and sticky controls. Check keyboard, touch, VoiceOver or NVDA, 200% text scaling, 320 px reflow, forced colors and motion preferences. Document equipment gaps.

## 10 · Final QA and production readiness

**Depends on** approved Phases 2–9 and resolved blockers. Review `QA_SMOKE_CHECKLIST.md`, `tests/.ui-audit-browser.mjs`, `tests/ui-guest-audit.mjs`, `tests/app.test.mjs`, all six files in `tests/security/`, `.github/workflows/ci.yml`, `vercel.json`, `SECURITY.md` and `UI_UPGRADE_PROGRESS.md`. Recheck cache headers, CSP, SPA rewrites, guarded routes and PWA updates. Keep SQL tests for an authorized disposable environment.

**Accept when** every changed flow has matched screenshots, passing automated checks, documented manual results, known limitations with owners and a rollback path. No unresolved loss of student work, incorrect scores, permission changes, inaccessible core task or silent delivery failure. An unavailable credentialed run remains an open sign-off item. Prepare a release report only. Publishing and live infrastructure work require separate explicit approval.

## Evidence required at each stop

Run lint, application suites, build, security suites and the relevant browser cases. Extend the existing tests where contracts change. Include light and dark captures at 360, 390, 768, 1280 and 1536 px. Record the commit, changed files, decisions, metrics, failures and untested items in `UI_UPGRADE_PROGRESS.md`. Compare against the preceding approved phase. Stop for approval.
