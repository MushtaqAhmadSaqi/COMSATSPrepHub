# Smoke test checklist

Run against the local production preview after each UI phase (or post-deploy against Vercel Preview). Use an isolated profile, sample guest data, light and dark themes, and 320, 360, 768 and 1280 px viewports. See [Final QA Report](docs/v2/FINAL_QA_REPORT.md), [Deployment Checklist](docs/v2/DEPLOYMENT_CHECKLIST.md), and [the audit procedure](UI_AUDIT.md#repeat-the-audit) for the automated subset (`UI_AUDIT_PERF=1`, `UI_AUDIT_GUEST=1`, `UI_AUDIT_NAV=1`, `UI_AUDIT_COMPARE=1`, `UI_AUDIT_STUDY=1`). Record manual and credentialed gaps separately.

## Core student tasks

- Open Home, search for a course by code, and use the keyboard to open a suggestion. Check the command palette with Ctrl/Cmd+K and Escape.
- Browse `#subjects`, open `#subject-papers?code=CSC211`, filter, clear and refresh. Open a paper from the results. Check the no-selection recovery path in a new tab.
- In `#paper-view`, reveal solutions, scroll wide equations, print, and reload after bookmarking and saving a note. Verify the guest preview limit where applicable.
- At `#quiz`, complete practice and timed attempts, flag a question, confirm submission, review answers and retry missed questions. Check timer visibility, expiry and restoration of navigation.
- From `#ai-quiz-generator`, verify a simulated outage takes the student through a clearly attributed curated quiz, results and review. Keep external share actions unsent.
- In `#gpa`, verify a three-credit A and a one-credit B give 3.75. Check history after reload, retakes, target CGPA, marks and NAT. Confirm invalid or unavailable screenshot import leaves manual work intact.
- At `#study-hub`, star the first card in a fresh guest workspace, check the due queue, reveal and rate a card, complete the daily challenge, then reload and verify progress.
- Open `#dashboard` as a guest. Verify local history and bookmarks remain accessible and distinct from synced activity.

## Security and authentication

- Open `#admin-paste` and `#admin-generate` as a guest. Both should show a sign-in guard. Check restricted access with an authorized non-admin test account when available.
- Check account switching and recovery only with designated test accounts. Verify workspace isolation. Keep the existing auth and database protections in place.
- Check text-safe rendering of quiz and paper content, strict Mermaid rendering and math fallbacks. Run `npm run test:security` after building.

## Layout, accessibility and resilience

- Verify visible keyboard focus, logical tab order, dialog focus return, announced status changes, readable Urdu RTL text, reduced motion, reduced transparency (`backdrop-filter: none`), `320 px` reflow, and `200%` text scaling.
- Confirm cold deep links (`/#gpa`, `/#subjects`) mount without flashing Home and initial Home (`360 px`) defers `ExamLoopPlayer` and `MathText`/`KaTeX`/`Mermaid`.
- Check header and mobile navigation clearance while scrolling and typing. The active timed exam hides the shell. Practice keeps navigation available.
- Test touch targets (`>= 44×44 px` standalone controls) and swipe gestures on a touch device. Check that equations can scroll independently without widening the page.
- Revisit a previously loaded route offline with the service worker active, then reconnect. Check saved work, the banner and shell assets. Test an uncached route separately.
