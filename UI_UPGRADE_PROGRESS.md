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

- Pending the fresh guest walkthrough at 360, 768, and 1280 px in both themes and the live-site comparison.
- Start with the 360 px timed-quiz scroll, then recheck the rest of the November audit against the current branch. The planning-pass browser harness timed out and the live site was unreachable. Retry before classifying any browser-dependent issue.
- Design decision: retain the existing visual identity and shared components. Reuse current browser fixtures to check saved data, fallback behavior, long equations, and GPA entry.
