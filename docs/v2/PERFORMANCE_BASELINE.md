# Performance and accessibility baseline

14 December 2026 · [Audit](PHASE_01_AUDIT.md) · [Roadmap](IMPLEMENTATION_ROADMAP.md) · [140 measurements](baseline/matrix.csv)

## What was measured

The checkout moved from `2bef400` to `c9b5bc7` during this audit. That commit contains only earlier documentation, captures and harness changes. The application sources and build configuration are identical. macOS x86-64, Node 26.15.0, npm 11.21.3, Vite 5.4.21, isolated headless Chrome 158.0.8127.109. Local production preview served over loopback. [Public deployment](https://comsatsprephub.vercel.app/) served over HTTPS.

Seven routes × five widths × two themes × two origins. Each profile visits Home first, then navigates to fresh documents at 1,000 CSS px height, DPR 1, with desktop browser emulation. No CPU/network throttling. The runs share machine resources. Assets can be warm, the service worker can take control and fonts can be cached. API and third-party data calls were intercepted to compare the same guest samples. Only app files and Google Fonts passed through in this matrix. The public run intercepted 152 catalog or question requests, producing deliberate 503 and failed-fetch events. The unconfigured local client used defaults directly. No uncaught exceptions or application console errors in the final comparison. A separate live catalog read is described in the audit.

The first run sometimes captured the reader skeleton. The final pass waited for an actual question, subject entry animations, the Home player and mobile bar to settle. Use the final CSV. Each row records the width, document geometry, h1 count within main, visible control count from the harness, first contentful paint in ms, SHA-256 of whitespace-normalized main text and PNG digest. Geometry cells are rounded **top, width, height** in CSS pixels. Blank means the item was absent or hidden. The vertical scrollbar can subtract 6 px from usable width. The harness checks the document against that usable width.

### First contentful paint

| Route | Local median ms | Public median ms |
| --- | ---: | ---: |
| Home | 132 | 408 |
| Subjects | 118 | 418 |
| Course papers | 124 | 394 |
| Reader | 126 | 412 |
| Practice selection | 134 | 428 |
| Study Hub | 112 | 412 |
| GPA | 120 | 414 |
| All 70 visits per origin | 124 | 412 |

Local range 92–824 ms, public range 364–1,052 ms. Nearest-rank 75th percentiles were 152 and 456 ms. Each route median pools ten different width/theme states. The first paint may be shell or loading text. These numbers describe the harness environment. They cannot establish public network speed, time to the first usable question or a regression between builds.

### Interaction probes

At 390×844 on the local preview, after the 27-course fallback loaded, alternate CSC211 and MTH104 five times per theme starting with CSC211. Time from dispatching the input event to the first animation frame with both the new hash query and matching first course card. For GPA, alternate Target CGPA and Semester GPA starting on Semester, timing each click to the next frame with its panel mounted. Values in milliseconds.

| Probe | Light samples | Dark samples | Combined median |
| --- | --- | --- | ---: |
| Subject filter | 212, 200, 199, 190, 183 | 195, 185, 197, 185, 199 | 196 |
| GPA tab | 14, 17, 18, 16, 16 | 10, 17, 17, 17, 17 | 17 |

The subject list has an intentional 180 ms debounce. Separate immediate typing feedback from delayed filtering before optimizing. The GPA switch was inexpensive here. These synthetic DOM probes do not measure INP or painted pixels. No field telemetry, Lighthouse scores, mobile-device traces or live provider timings were collected.

## Build and loading cost

Vite decimal kB for the local build. Each component row sums its own named JS and CSS only. Shared imports, fonts, images and asynchronous dependencies are separate. The first five rows make up the HTML-linked total.

| Asset | Minified kB | Gzip kB |
| --- | ---: | ---: |
| Entry JS | 146.67 | 46.88 |
| Entry CSS | 67.16 | 12.41 |
| React vendor | 141.96 | 45.49 |
| Supabase vendor | 207.09 | 53.47 |
| Motion vendor | 129.14 | 42.45 |
| **HTML-linked total** | **692.02** | **200.70** |
| Home showcase | 390.26 | 122.84 |
| Subjects | 19.49 | 5.69 |
| Course papers | 16.09 | 4.85 |
| Paper reader | 32.98 | 8.31 |
| MathText | 342.84 | 105.14 |
| Quiz | 45.65 | 11.44 |
| AI generator | 34.56 | 10.54 |
| AI player | 17.11 | 5.64 |
| GPA | 70.18 | 15.30 |
| Study Hub | 23.79 | 7.66 |
| Dashboard | 32.25 | 7.87 |
| Mermaid core JS | 654.66 | 156.68 |
| Cynefin diagram JS | 657.30 | 139.84 |
| ELK diagram JS | 1,475.71 | 454.16 |

A separate fresh 360 px Home probe recorded 200,690 encoded bytes for the five initial files and **122,845 more** for the showcase before any scroll. Seven requests totaled 323,535 encoded bytes and 325,635 transfer bytes including browser overhead. Gzip sums above use rounded rows. Moving showcase acquisition to approach or intent could remove about 38% of those initial encoded bytes. Recheck loading on a deep link because App starts on Home before route synchronization.

The three large diagram files trigger Vite’s warning. Mermaid is dynamically imported when a diagram mounts. Do not add those sizes to every Home visit. Check a long paper with several rendered diagrams before considering work on parsing, theme observers or chunk boundaries. Keep strict rendering and visible fallback. The optional bundle visualizer is absent. Use build output and the browser network panel.

## Proposed release budgets

| Metric | Target | How to decide |
| --- | --- | --- |
| HTML-linked JS and CSS | ≤205 kB gzip total, ≤14 kB CSS within that | Compare the five linked files or their replacements on every build. Investigate new preload dependencies. |
| Fresh mobile Home | ≤210 kB encoded app JS/CSS before approach or activation by Phase 4 | Fresh profile at 360 px. Inspect all same-origin JS and CSS after idle, verify no player fetch and no jump when it mounts. Measure fonts separately. |
| Route cost | ≤10% growth over named route JS/CSS gzip above | Include moved shared dependencies in review. No eager diagram or math engine on Home. |
| Interaction | ≤100 ms immediate feedback, ≤250 ms local filter completion, ≤100 ms GPA panel mount | Repeat the synthetic probes, then profile actual keyboard and touch input on a representative midrange phone. Investigate main-thread tasks above 50 ms. |
| Field experience | LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 at p75, mobile and desktop separately | Apply [Web Vitals guidance](https://web.dev/articles/vitals). Report missing field data honestly. Use existing consent rules and free local tools. |
| Accessibility | WCAG 2.2 AA, 4.5:1 normal text, 3:1 large text and required non-text contrast, visible keyboard focus with no hidden focused action | Audit primary and error states in both themes. Check keyboard, screen reader, forced colors, reduced motion, 200% text and 320 px reflow. Allow local scrolling for inherently wide content. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| Touch | 44×44 CSS px project target for standalone actions | Check actual clickable area including associated labels. AA has a 24 px minimum with exceptions. [W3C target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) |
| Offline | Saved history returns on a warmed route, same-origin shell assets resolve, no private API responses cached | Test with a controlled worker, browser HTTP cache disabled, offline probe, new navigation, reconnect and version update. Record cold-route limitations separately. |

## Reproduction

From the repository root, use a clean guest environment without service keys. Install from the lockfile if dependencies are missing. The browser harness requires a Node version with global WebSocket and a Chromium-family browser.

```sh
npm ci --no-audit --no-fund
npm run lint
npm test
npm run build
npm run test:security
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

In a second shell, run each comparison using a separate output directory. The default is a fresh temporary folder. Set `UI_AUDIT_BROWSER` for a non-default browser path. Keep the guest persistence run on loopback.

```sh
export UI_AUDIT_STAGE=before
UI_AUDIT_BASE_URL=http://127.0.0.1:4173 UI_AUDIT_COMPARE=1 node tests/.ui-audit-browser.mjs
UI_AUDIT_BASE_URL=https://comsatsprephub.vercel.app UI_AUDIT_COMPARE=1 node tests/.ui-audit-browser.mjs
UI_AUDIT_BASE_URL=http://127.0.0.1:4173 UI_AUDIT_GUEST=1 node tests/.ui-audit-browser.mjs
```

Pair `results.json` measurements by route, width and theme. Compare positions and text hashes alongside screenshots. Review warnings, blocked requests, exceptions and geometry even when the process succeeds. Use `UI_AUDIT_STAGE=after` on a separately approved implementation. Adapt the Home readiness check to the reserved player placeholder once deferred mounting lands. The broader `UI_AUDIT_ROUTES=1` suite retains its historical 1440 px endpoint. See [the manual checklist](../../QA_SMOKE_CHECKLIST.md) for uncovered interactions.
