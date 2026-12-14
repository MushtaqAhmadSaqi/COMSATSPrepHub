# COMSATSPrepHub UI Audit

## Phase 1 · 14 December 2026

Use this section for v2 planning. The December 3 and November entries below are historical. The app at `2bef400` already has responsive tokens, route splitting, native dialogs, a sticky timed quiz header, a quiz status legend and policy prioritization. Retain those improvements. This pass changes only audit tooling and documentation.

### Creative direction

**Make the next study action visible.** A student looking for CSC211 should be able to search, open a paper, work through a question and return to their notes without learning a different interface at each step. Keep the navy and sky palette, the existing mark, Space Grotesk headings and Inter body. Reserve monospace for course identifiers and code. Use tabular figures in results, credits and timers. Keep Urdu text in its existing RTL face with room for its line height.

| Student task | Hierarchy and behavior | Acceptance check for the owning phase |
| --- | --- | --- |
| Find a course | On Home lead with the course field, a short code example and one browse action. Place relevant recent work ahead of the showcase. In the shell use the existing palette and mobile navigation. | Search for CSC211 by keyboard, open a paper, return with Back and launch regular practice without hunting through feature cards. No fabricated progress for new visitors. |
| Read a paper | Align title, exam and marks above a single reading surface. Move secondary metadata and keyboard help out of the first reading position. Keep zoom, notes and bookmark reachable. | At 360 px bring the first question closer to the top. Keep prose within 65ch, allow wide math to scroll locally, preserve print output, and verify focus after closing notes or a report. |
| Practise and review | Let the question and options dominate. Show source once. Keep result, explanation and retry together. Reserve strong warning treatment for genuine exam risk. | Distinguish answered, current, flagged and incorrect without relying on color. Verify keyboard setup through retry and actual expiry. Announce the reason for a fallback without interrupting play. |
| Plan a semester | Lead with credits, grade and live result. Keep optional import secondary and use subtle inset styling on editable fields only. | On a small phone show a manual entry field before import instructions. Use one reachable chooser per active tool. Verify review before adding scanned marks and unchanged calculations after errors. |
| Resume study | Use simple lists and explicit counts for work due, saved and completed. Use small illustrations sparingly in genuinely empty states. | A star leaves the current card available. A rating moves the due queue forward. Daily score and saved work survive a refresh. |

Use opaque surfaces and dividers for long sessions, restrained translucency only on navigation or overlays, and a solid fallback behind text. Align related fields using the existing 4 px spacing scale. Prefer small control radii and one clear section boundary over nested panels. Keep animation tied to navigation or feedback and honor reduced motion. No new framework, font, icon library or paid service is needed.

### Findings and ownership

| Phase | Observed evidence and next action |
| --- | --- |
| 2 · Shared foundation | Start in `src/index.css`, `src/App.css`, `src/components/ui/`, `PageHeader/` and `Breadcrumbs/`. Reuse the existing type, status, focus, radius and layer tokens, SVG icons and state components. Check both themes, focus visibility, 44 px project targets, text contrast and reduced motion. Keep compact visual icons inside generous targets. Avoid global rules that change native or hidden file controls. |
| 3–4 · Shell and Home | `components/Navbar/Navbar.jsx` omits practice from both nav arrays. `utils/fuzzySearch.js` already offers it in `CommandPalette`. Desktop primary links measured 40 px tall. At 360 px the Home input measured 36.2 px high. Keep combobox keyboard behavior and check the five mobile labels against the rounded bar edges. |
| 5 · Papers | `pages/SubjectPapers` bookmarks measured 38 × 38 px. Reuse the applied-filter treatment from `Subjects`. In the [360 px reader](docs/ui-upgrade/before/paper-view-dark-360-chrome.png), actions, shortcuts and exam details fill the first 1,000 px. Keep `PaperView`, `MathText` and existing selections and notes connected. The guest sign-in prompt implies that notes and cross-device bookmarks require sign-in. Guest saves worked locally and the current storage contract is device-local. Correct that copy. |
| 6 · Quizzes | The [curated player](docs/ui-upgrade/before/take-ai-quiz-dark-360-chrome.png) shows the bank name without a reason for the switch. Its navigator measured 37.6 × 37.6 px. `TakeAiQuiz.jsx` also hardcodes “AI-generated” in share text. Carry accurate source wording through results and sharing. No share was sent. |
| 7 · GPA | [Two chooser controls](docs/ui-upgrade/before/gpa-light-360-chrome.png) appear before any course input. In `GpaCalculator.css`, the more specific `.grade-workspace input:not([type="checkbox"])` sets block display despite `.grade-workspace__file-input` requesting none. Check the Semester GPA and Subject marks panels. Tool tabs measured 40 px and multiple fields 42 px high. |
| 8 · Study Hub | [First star](docs/ui-upgrade/before/first-star-light-768-before.png) showed zero due and zero reviewed in all six configurations. The card returned with its star after reload. In `studyTracker.js`, an unsaved default queue is recreated with fresh review timestamps on first star. `StudyHub.jsx` refreshes cards but still compares them with its earlier clock value until the next 30 s tick. Recheck immediately after starring, without waiting or reloading. Preserve rating intervals and stored cards. |
| 9 · Performance and PWA | At 360 px on fresh Home, Resource Timing recorded 200,690 encoded bytes of entry JS/CSS plus 122,845 for `ExamLoopPlayer` before interaction or scrolling. The seven assets totaled 325,635 transfer bytes including browser-reported overhead. This excludes HTML, images and fonts. `Home.jsx` mounts the lazy player immediately. Consider reserving its footprint and loading on approach or intent. Recheck first-task bytes and layout shift. |
| 9–10 · Offline and focus | A warmed [offline GPA page](docs/ui-upgrade/before/offline-gpa-dark-1280-before.png) recovered saved history and announced reconnection. Chrome reported offline failures for the theme initializer, logo, manifest and Google Fonts. `public/sw.js` precaches logo and manifest but only handles navigations and hashed assets for these requests. Check same-origin shell recovery without caching API or auth traffic. The actual report dialog moved from Close to Submit with Shift+Tab. Tab then left document focus in headless Chrome. Escape restored the opener. Recheck browser chrome and screen reader behavior before changing native dialog handling. |

Source paths in the table are relative to `src/` unless shown otherwise. Keep `App.jsx` hash aliases, history and session selections, `services/`, `utils/studyTracker.js`, math safety, API validation, admin guards and Supabase policies as compatibility boundaries. The route sweep checked guest guards only. It does not establish authenticated access or database behavior.

### Repeat the audit

Use Node with global WebSocket support (tested on 26.15.0), the locked dependencies and a local production preview. Run the browser commands separately from the preview server. Each invocation uses a new temporary browser profile and prints its output folder. Set `UI_AUDIT_BROWSER` to override the platform executable. The guest mode resets local storage only in that isolated profile. Use an unconfigured guest build.

```sh
npm ci --no-audit --no-fund
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

```sh
export UI_AUDIT_BASE_URL=http://127.0.0.1:4173
export UI_AUDIT_STAGE=before
UI_AUDIT_ROUTES=1 node tests/.ui-audit-browser.mjs
UI_AUDIT_GUEST=1 node tests/.ui-audit-browser.mjs
```

The route pass checks 21 states at 360, 390, 768, 1280 and 1440 px per theme. The guest pass checks seven workflows in six theme/width combinations and one warmed offline recovery. Inputs include sample session selections, simulated 503s, synthetic files and browser network emulation. Inspect `results.json` for measurement warnings even when assertions pass. The first-star measurement is separate from the subsequent reload and persistence checks. For implementation phases rerun with `UI_AUDIT_STAGE=after` and compare the same states. See [the progress log](UI_UPGRADE_PROGRESS.md) for results and [manual checks](QA_SMOKE_CHECKLIST.md) for remaining coverage.

---

## Historical audits

Audit run: 16–17 November 2026

## Baseline · 3 December 2026

Rechecked the production build from `96be60d` in an isolated Edge profile with sample guest data and a simulated API outage. All 126 route-state renders completed (21 routes × three widths × two themes). At 360, 768, and 1280 px there was no document-level horizontal overflow, uncaught exception, or console error. These renders check layout and route availability. Interactive and assistive-technology coverage is tracked separately in [UI_UPGRADE_PROGRESS.md](UI_UPGRADE_PROGRESS.md). Representative local captures are in [the before folder](docs/ui-upgrade/before).

The deployment also rendered Home, Subjects, and GPA at 360 px in both themes. The tested Home layout matched locally, but the deployment served a different entry JS asset. Use the local build for before-and-after measurements on this branch.

| Priority | Finding | Proposed work and verification |
| --- | --- | --- |
| High | **GPA · New since November.** At 768 px in dark mode, screenshot import shows both the native file field and the styled Choose screenshot button. The large import panel also pushes manual entry down. | Present one keyboard-reachable file chooser, keep selected-file and error feedback visible, and put manual entry first. Test keyboard selection, invalid file, service unavailable, and review-before-add. |
| High | **AI quiz · Reproduced.** A 503 opens a five-question quiz labelled Curated Bank, but the player still has no explanation for the change of source. Navigator buttons were about 38 × 38 px at 360 px. | Add one calm explanation at quiz entry and bring the navigator to the project's 44 px target. Verify the notice with a simulated outage and complete the resulting quiz. |
| High | **Course papers · Reproduced.** Bookmark controls are 38 × 38 px at 360 px. The general Subjects screen already exposes applied filters as removable chips. | Expand bookmark hit areas and reuse the visible filter summary for course papers. Check clearing and reloading deep links. |
| Medium | **Home · Partial fix.** Search is prominent and Browse Past Papers fits on the mobile screen. The search input itself measures about 36 px high at 360 px. Regular practice has no primary navigation item and depends on the feature card or another entry. | Enlarge the input hit area while preserving keyboard combobox semantics. Recheck the number of actions from Home and a paper to regular practice. |
| Verified | **Timed quiz · Fixed for the 360 px scroll case.** The timer stayed in view and held its measured 100 px width while scrolling long content. Both practice and timed attempts reached results and review after pointer setup and keyboard answer entry. | Retain these regression checks. Separately verify changes across digit counts, actual expiry, and a keyboard-only attempt from setup onward. |
| Verified | **GPA · Existing layout issues superseded.** Semester GPA leads the current tab layout, Print / PDF is contained at 768 px, and 8 course rows fit at 360 px with numeric credit inputs. | Keep the eight-course check as the screenshot import layout is refined. |
| Verified | **Paper reader · Containment preserved.** The long-maths fixture did not widen the page at 360 px, and the formula container has internal horizontal overflow enabled. | Verify keyboard and touch scrolling with an equation measured wider than its container. |
| Follow-up | **Home showcase · Development diagnostics.** React reported `fetchPriority` and forwarded-ref warnings while rendering the showcase in the development build. | Check the showcase behavior and loading cost during the performance pass. No corresponding console errors were reported in the production route sweep. |

## Scope and method

- Reviewed the existing React/Vite UI, shared components, global styles, page styles, route handling, and current design tokens.
- Preserved the current palette, typography, logo, visual identity, routes, navigation, page structure, features, API behavior, Supabase/auth logic, sanitization, AI validation, and security headers.
- Tested 21 reachable route states in isolated Microsoft Edge at 360, 390, 768, 1280, and 1440 px in light and dark themes: 210 baseline combinations.
- Captured baseline screenshots at 360 and 1440 px, plus interactive scenario screenshots for timed quiz, curated fallback, an eight-course GPA layout, and long display math.
- Tested guest, sample-data, sign-in entry, and protected admin guard states. An authenticated account was not available in the isolated browser profile, so no authentication controls were bypassed and no credentials were invented.
- Expected Supabase and `/api/generate-quiz` requests were deliberately isolated. The sweep produced no console errors or browser exceptions.

Severity labels:

- **bug** — behavior, accessibility, clipping, or content order prevents or materially impairs use.
- **inconsistency** — a working pattern differs from the rest of the product or from an equivalent state.
- **polish** — the experience works but can be clearer, easier to touch, or more coherent.

## Shared shell and foundations

1. **bug — Repeated primary controls miss the 44 px touch-target minimum.** The mobile search, language, theme, and sign-in controls measure 40 × 40 px; the logo button is only 28 px high. This affects every route. **Proposed fix:** retain their visual size while expanding the interactive box to at least 44 × 44 px and preserving existing spacing.
2. **inconsistency — Touch-target sizing varies across equivalent controls.** Buttons, chips, icon actions, form fields, and compact links range from 15 to 43 px high. **Proposed fix:** establish shared 44 px minimums for non-inline interactive elements, with a compact visual treatment inside the larger hit area.
3. **polish — Focus treatment should be consolidated.** Interactive elements use several local styles, making keyboard focus less predictable between pages. **Proposed fix:** apply one high-contrast `:focus-visible` treatment to shared controls and retain component-specific shapes.
4. **polish — Motion safeguards should cover CSS effects as well as Framer Motion.** The app already uses user-preference reduced motion for Framer Motion. **Proposed fix:** ensure shimmer, decorative movement, and smooth scrolling also stop or simplify under `prefers-reduced-motion: reduce`.
5. **verified — Responsive containment is generally strong.** No route produced document-level horizontal scrolling in the 210-combination sweep. Hidden file inputs, hidden responsive labels, native checkbox dimensions, and decorative hero clipping were reviewed as intentional rather than defects.
6. **verified — Theme and font delivery are stable.** Light/dark rendering completed at every target width, and Inter, the display face, and Material Symbols loaded in the isolated browser.

## Home

1. **bug — Hero search controls are undersized on mobile.** The text field is about 31 px high and Explore is 40 px high. **Proposed fix:** make the combined search control at least 44 px high without changing its visual identity.
2. **polish — Suggestion contact actions are just below the target.** Email and WhatsApp actions measure about 42 px high. **Proposed fix:** add minimal vertical padding to reach 44 px.
3. **verified — Decorative clipping is intentional.** The hero’s hidden horizontal overflow contains background decoration and does not create page scrolling.

## About

1. **verified — No page-specific responsive, hierarchy, or overflow defect was found.** Apply only the shared navigation, focus, and touch-target refinements.

## Subjects

1. **bug — Department filter chips are too short for reliable touch input.** Chips measure about 39.5 px high. **Proposed fix:** increase the interactive height to 44 px while keeping the existing selected-state colors and horizontal scrolling behavior.
2. **polish — Subject search is one pixel below the shared target.** The field measures 43 px high. **Proposed fix:** align it with the shared 44 px form-control height.

## Subject papers

1. **bug — Breadcrumb actions have a 16 px-high hit area.** **Proposed fix:** add transparent block padding around each breadcrumb while preserving its compact visual appearance.
2. **bug — Bookmark actions are 38 × 38 px on mobile.** **Proposed fix:** expand each icon-button hit area to 44 × 44 px.
3. **polish — Filter controls are 42 px high.** **Proposed fix:** normalize the search, exam type, semester, year, and sort controls to 44 px.
4. **polish — Applied filters need a clearer mobile summary.** Values are visible inside individual selects, but an active multi-filter state is not obvious at a glance. **Proposed fix:** show a compact applied-filter count and a clear action only while filters are active; preserve the current stacked one-hand layout.
5. **verified — Paper cards remain contained at every tested width.** No mobile document overflow was detected.

## Paper view

1. **bug — Breadcrumb actions have 16 px-high hit areas.** **Proposed fix:** use the shared expanded breadcrumb target.
2. **bug — Zoom actions measure roughly 37–40 px.** **Proposed fix:** increase both controls to 44 × 44 px while retaining their current icons and grouping.
3. **verified — Long display math is contained.** The math container uses internal horizontal overflow and the 360 px scenario produced no document-level horizontal scroll. Preserve this containment while refining surrounding controls.

## Practice quiz

1. **bug — The timed-quiz timer is not visible during long-question review.** At 360 px, the timer begins at 199.5 px but moves to −1195.5 px after scrolling; the timer itself is unchanged at `7:30`, proving it is off-screen rather than expired. **Proposed fix:** make the timer/review header sticky within the quiz flow, account for the global header offset, and keep it readable in both themes.
2. **bug — The timer width is content-dependent.** Its baseline width is about 98.6 px and can shift as digits change. **Proposed fix:** use tabular numerals and a stable minimum inline size.
3. **bug — Question navigator targets are 36 × 36 px.** **Proposed fix:** enlarge them to 44 × 44 px without changing status colors.
4. **bug — Mark for Review is 38 px high.** **Proposed fix:** normalize it to 44 px.
5. **polish — Review states should remain distinguishable without color alone.** Current/answered/incorrect/marked states have useful color differences and accessible labels. **Proposed fix:** strengthen border/icon treatment and add a compact legend so marked and answered states remain immediately clear.

## AI quiz generator

1. **bug — Topic utility controls are undersized.** Random Topic is about 31 px high, Clear Topic is 24 × 24 px, and the suggestion toggle is 36 px high. **Proposed fix:** expand all three hit areas to 44 px while retaining the compact visual treatment.
2. **polish — The topic input reports clipped internal text at 360 px.** This is contained and does not widen the document, but long input is less comfortable to review. **Proposed fix:** reserve clear-button space explicitly and keep the text caret area unobstructed.

## AI quiz taker

1. **bug — Export and Hint controls have extremely small hit areas.** Export measures about 26 px high and the hint toggle about 16 px high. **Proposed fix:** expand each to a 44 px target while preserving the light inline styling.
2. **inconsistency — Curated fallback is identified only by the badge `Curated Bank · Medium`.** The interactive scenario confirmed there is no explanatory notice. **Proposed fix:** add a calm informational notice explaining that cloud generation was unavailable and curated questions were loaded instead; do not style it as an error.
3. **polish — Fallback origin should remain visible without overpowering the quiz.** **Proposed fix:** keep the existing badge and place the explanation once near the quiz heading rather than repeating it per question.

## Study Hub

1. **inconsistency — The no-due-flashcards state is plain centered text.** Other areas use structured cards and next steps. **Proposed fix:** render a compact empty state that confirms the student is caught up and points to adding a custom card or trying the Daily Challenge.
2. **polish — Flashcard interaction already supports Enter and Space.** Preserve the keyboard behavior and ensure the card’s focus ring uses the shared visible-focus treatment.

## Dashboard

1. **bug — Exam-reminder remove buttons are 28 × 28 px.** **Proposed fix:** enlarge the hit area to 44 × 44 px while keeping the icon visually compact.
2. **bug — The exam-title input is 33 px high; date and Add controls are about 42 px.** **Proposed fix:** normalize the reminder form to 44 px controls and maintain its mobile stack.
3. **inconsistency — Quiz History explains the empty state but provides no direct action.** **Proposed fix:** add a clear route to start a practice or AI quiz.
4. **inconsistency — The bookmarks section disappears when empty.** Students cannot tell where saved papers will appear. **Proposed fix:** keep the section visible with explanatory copy and a Browse papers action.
5. **inconsistency — Recent activity has explanatory copy but no next step.** **Proposed fix:** add a context-appropriate action to browse papers or start a quiz.
6. **polish — Guest/sample state communication is already present.** Preserve its clear distinction from synced account data.

## Account and settings

1. **verified — The measured 13 × 13 px native checkbox is not itself a defect because it sits inside a clickable label.** Preserve the full-label activation area and apply shared focus visibility.
2. **polish — Guest and authenticated settings should retain the same spacing rhythm.** This could not be visually compared in a signed-in profile; verify after implementation with an available authenticated test account rather than bypassing auth.

## Upload or request a paper

1. **verified — The 1 × 1 px file input is intentionally screen-reader-only.** Its visible label provides the interaction; no page overflow was found.
2. **polish — Preserve clear drag/drop, keyboard activation, selected-file, validation, and submit states while applying the shared focus treatment.

## FAQ and contact

1. **bug — Contact name/email fields are 37 px high and Send Message is 36 px high.** **Proposed fix:** normalize these controls to at least 44 px.
2. **polish — Keep validation and submission feedback adjacent to the form fields and announce status updates to assistive technology.

## Authentication

1. **bug — Forgot password has a 15 px-high hit area.** **Proposed fix:** expand the button’s block area to at least 44 px while retaining link-like typography.
2. **bug — Password visibility is 28 × 28 px.** **Proposed fix:** enlarge the button target to 44 × 44 px without visually enlarging the eye icon.
3. **bug — The Sign Up mode switch has a 17 px-high hit area.** **Proposed fix:** expand its clickable area to 44 px and preserve inline placement where space allows.
4. **polish — Maintain clear focus movement and announced validation when switching sign-in/sign-up modes.

## Terms, privacy, and disclaimer

1. **inconsistency — Privacy and Disclaimer routes change the page heading but still begin with Terms content.** The selected policy is not prioritized. **Proposed fix:** render the selected route’s section first while retaining all current legal content and route names.
2. **verified — Legal pages remain readable and contained at all tested widths and in both themes.

## Admin guards

1. **bug — The protected-route Sign In action is about 36.7 px high.** **Proposed fix:** normalize it to the shared 44 px button target.
2. **verified — Both admin routes correctly displayed the unauthenticated guard.** No authorization behavior was changed or bypassed.

## GPA calculator

1. **bug — Visual order contradicts the numbered workflow.** CSS places `04 / INTERNAL MARKS ESTIMATOR` before `01 / THIS SEMESTER`, including on desktop and mobile. **Proposed fix:** restore semantic `01 → 04` order and place the optional estimator after the core semester/CGPA workflow.
2. **bug — The header action overflows at 768 px.** The Export PDF / Print tag extends to about 778 px in a 768 px viewport. **Proposed fix:** let the header action wrap beneath the copy before it reaches the viewport edge.
3. **bug — Remove Course is only 36 px wide.** **Proposed fix:** expand it to a 44 × 44 px target.
4. **polish — Add Course and Reset Calculator measure about 41.6 and 42.4 px high.** **Proposed fix:** normalize them to 44 px.
5. **verified — Numeric mobile input is implemented.** All eight course credit inputs in the many-course scenario expose numeric input mode.
6. **verified — Inline validation is implemented.** Invalid credit and previous-GPA fields expose `aria-invalid`, described error text, and inline messages.
7. **verified — The eight-course mobile layout remains usable.** At 360 px, all eight rows remain inside the panel with no document-level horizontal scroll.

## Missing page

1. **bug — Back to Home is about 36.7 px high.** **Proposed fix:** normalize it to 44 px.
2. **polish — Preserve the concise recovery path and recognizable shared shell.

## November implementation order (superseded)

1. Fix functional and responsive bugs: sticky/stable quiz timer, GPA order and 768 px overflow, legal content priority.
2. Apply shared foundations: 44 px targets, visible focus, reduced-motion coverage, and shared breadcrumb/icon-button behavior.
3. Refine page states: curated fallback notice, dashboard/bookmark/activity empty states, Study Hub completion state, quiz review legend, and mobile filter summary.
4. Re-run lint, automated tests, production build, smoke checklist, the 210-combination route sweep, and all four interactive scenarios; capture matching after screenshots.
