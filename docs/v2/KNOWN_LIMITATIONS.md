# Known Limitations — COMSATSPrepHub v2.0

15 December 2026

The following items could not be executed locally or represent intentional scope boundaries in v2.0:

1. **Live Authenticated Supabase & Admin Workflows**:
   - Sign-in, OAuth, email confirmation, password-recovery email delivery, live synced dashboard activity reads/writes, and authorized admin uploads (`AdminPaste`) / quiz seeding (`AdminGenerateQuizzes`) were not run against live Supabase production credentials.
   - Instead, guest flows, workspace isolation (`tests/ui-study.test.jsx`), fail-closed API/auth guards, and mocked remote state merges (`tests/app.test.mjs`) were verified locally.

2. **Live AI Provider & CUOnline OCR Execution**:
   - Live requests to `/api/generate-quiz` (Gemini/Groq/OpenRouter) and `/api/analyze-screenshot` (CUOnline marks OCR) were not executed against paid provider API keys or live Upstash Redis rate limiters.
   - HTTP `200`, `401`, `429`, `503`, malformed JSON, `AbortController` cancellation, curated fallback behavior, `pendingScan` confirmation, and `Discard` preservation were verified using deterministic mocked fetches and fail-closed API unit tests (`tests/security/aiQuizService.security.test.js`, `tests/ui-quiz.test.jsx`, `tests/ui-gpa.test.jsx`).

3. **Offline Dependency Security Audit (`npm run audit:deps`)**:
   - Running `npm audit --omit=dev --audit-level=high` inside the network-isolated workspace failed with `getaddrinfo ENOTFOUND registry.npmjs.org`. Run `npm run audit:deps` in a networked CI step prior to release.

4. **Lighthouse CLI & Real-User Web Vitals Telemetry (CrUX / Field INP)**:
   - `lighthouse` CLI is not installed in this environment, and no production CrUX/RUM field telemetry exists locally.
   - Performance (`FCP 392–588 ms`, `LCP 464–748 ms`, `CLS 0.000–0.0238`), synthetic interaction timings (`GPA tab 14.9 ms`, `Subjects filter 246.5 ms`), and `102/102` WCAG 2.2 AA browser checks come from headless Chrome `159.0.8154.59` against local `vite preview` rather than throttled mid-tier Android hardware or field telemetry.

5. **Cross-Browser & Physical Device Coverage**:
   - All browser matrices (`320–1536 px`, light/dark) ran in **Chrome `159.0.8154.59`** with desktop emulation.
   - **Firefox** is not installed on this machine, **Safari/WebKit** (`safaridriver`) was not interactively driven, and physical iOS/Android mobile devices were not tested. Safari support relies on `-webkit-backdrop-filter` vendor parity and standard DOM/CSS APIs.

6. **Large On-Demand Diagram Dependencies**:
   - `mermaid.core` (`654.66 kB` / `156.67 kB` gzip) and its optional `elk` diagram layout chunk (`1,475.71 kB` / `454.16 kB` gzip) continue to trigger Vite's `> 500 kB` chunk warning during build. Both are dynamically imported only when a past paper renders a diagram and are excluded from the initial Home/app shell payload.
