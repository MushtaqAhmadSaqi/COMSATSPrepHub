# COMSATSPrepHub v2 · Design direction

14 December 2026 · Phase 1 proposal · [Evidence](PHASE_01_AUDIT.md) · [Implementation order](IMPLEMENTATION_ROADMAP.md)

## An academic workspace that opens on the task

A student has ten minutes before class. They type “CSC 211”, choose a midterm, attempt the first question, check the solution and save a note. **The course code, paper title and current question should remain recognizable at every step.** Build hierarchy around those anchors. Use a quiet navy heading, an obvious next action, and a clear text label for progress or provenance. Let the next question, course row or saved item follow naturally down the page.

Retain the logo and recognizable navy, sky and amber palette. Give Home more breathing room than the tools. Use the same left edge for headings, search, results and feedback. Group a region once and separate its rows with whitespace or rules. A short phone viewport should contain something a student can act on. Evaluate density by how quickly a student reaches that action.

## Research applied to this product

| Pattern studied | Application and boundary |
| --- | --- |
| [Linear’s redesign account](https://linear.app/now/how-we-redesigned-the-linear-ui) describes aligning headers, tabs and panels while lowering the visual weight of navigation. | Align the breadcrumb, course title and first result. Remove the repeated introductory panel. Keep the existing hash navigation. |
| [Raycast search](https://manual.raycast.com/search-bar) and [contextual actions](https://manual.raycast.com/action-panel) emphasize quick retrieval, keyboard movement and recent choices. | Show recent courses on an empty query. Rank exact codes above partial names. Give each row one predictable Enter destination. Keep a visible search trigger for touch. |
| [Apple’s material guidance](https://developer.apple.com/design/human-interface-guidelines/materials) separates floating controls from content. | Put restrained translucency on the shell or a floating reader toolbar. Keep questions, results and modal reading surfaces opaque. |
| [Vercel Geist colors](https://vercel.com/geist/colors) organizes colors by interface purpose and avoids doubled dividers. | Define separate text, fill, line and focus roles. A border belongs to one side of a row boundary. |
| [Mobbin’s screen and flow library](https://mobbin.com/) supports comparing sequences across products. | Review search → filter → paper → Back as a sequence. Include no results, stale network, retry and restored state in each comparison. Public reference only. |
| [Brilliant](https://brilliant.org/) uses guided practice and hints. | Lead with a solvable prompt. Keep a hint optional, reveal the rationale following submission, then offer revision or retry. Keep existing academic content. |
| [GOV.UK layout guidance](https://design-system.service.gov.uk/styles/layout/) and [Nielsen Norman Group on scanning](https://www.nngroup.com/articles/how-users-read-on-the-web/) connect line length with readable, scannable content. | Use a 65ch prose measure, descriptive headings and aligned marks. Equations, diagrams and tables may use the full sheet width. No edit to the wording of a question. |

These are original applications of the references. No external visual assets, new design library or paid API are required.

## Color contract

Use `src/index.css` as the source of truth. Keep the existing names below. Values are proposed defaults for v2 and match current tokens except the three additions. Keep specialized math, code, print, footer and scrim roles. Avoid importing the different Tailwind palette into page CSS.

| Semantic role | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#F7F8FA` | `#090E1A` | Canvas |
| `--surface` | `#FFFFFF` | `#111827` | Reading sheet, dialog and form |
| `--surface-2` / `--surface-3` | `#F1F5F9` / `#E2E8F0` | `#1E293B` / `#334155` | Inset area and pressed state |
| `--border` | `#E2E8F0` | white at 9% | Decorative divider only |
| `--text` / `--paper-ink` | `#0F172A` | `#F8FAFC` | Main text, 17.85 / 16.96 against surface |
| `--text-muted` | `#334155` | `#CBD5E1` | Secondary explanation |
| `--text-subtle` | `#475569` | `#94A3B8` | Metadata |
| `--brand` / `--on-brand` | `#1E40AF` / `#FFFFFF` | `#60A5FA` / `#0F172A` | Filled primary action, 8.72 / 7.02 |
| `--success-ink` | `#047857` | `#6EE7B7` | Correct answer or saved state |
| `--accent-ink` | `#B45309` | `#FCD34D` | Review flag and advance warning |
| `--danger-ink` | `#991B1B` | `#FCA5A5` | Error or imminent expiry |
| New `--field-edge` | `#64748B` | `#94A3B8` | Boundary where needed to identify input |
| New `--placeholder` | `var(--text-subtle)` | `var(--text-subtle)` | Full opacity, 7.58 / 6.92 on surface |
| New `--focus-outline` | `var(--brand)` | `var(--brand)` | Visible outline with contrasting separation |

Ratios use sRGB relative luminance for solid pairs. Recheck composited colors for soft states, hover, disabled context, gradients and glass. A white label against the sky endpoint of the current button gradient is only 2.77:1. Prefer the solid primary pair. Keep the soft ring as a secondary cue and use a contrasting inner edge where the surrounding surface matches the outline.

## Type and font delivery

| Role | Proposed CSS size / line height | Face and weight |
| --- | --- | --- |
| Home title | `clamp(2rem, 5vw, 4rem)` / 1.08 | Space Grotesk 700 |
| Page title | `clamp(1.625rem, 3vw, 2rem)` / 1.2 | Space Grotesk 700 |
| Section heading | `--fs-heading` 1.25rem / 1.3 | Space Grotesk 600 or 700 |
| Question, prose, phone inputs | 1rem / 1.6 for reading, 1.4 for fields | Inter 400 or 500 |
| Tool text / control | `--fs-body` 0.9375rem / 1.5 | Inter 400 or 600 |
| Label / dense metadata | `--fs-sm` 0.875rem / 1.45 and `--fs-data` 0.8125rem / 1.4 | Inter 500 or 600, 13 px floor at default zoom |
| Course code / code block | 0.875rem / 1.55 | JetBrains Mono 500, system mono fallback |
| Bilingual explanation | ≥1rem / 2.15 | Noto Nastaliq Urdu 400 or 600, `lang="ur"`, `dir="rtl"`, isolate Latin fragments |

Keep the existing `index.html` stylesheet, preconnects, swap display and system fallbacks for the foundation pass. Align heading weights with the requested font files. Measure actual font requests on English, Urdu and math routes before removing any weight. At Phase 9 compare a smaller request or licensed local subsets if available. Keep KaTeX faces with the math renderer. Never gate text on font loading. Check long titles with fallback fonts, zoom and missing network. Timers, marks, grades and counts use tabular numbers with units in normal text.

## Geometry, materials and movement

- **Spacing.** Reuse `--space-1/2/3/4/5/6/8/10/12/16` for 4/8/12/16/20/24/32/40/48/64 px. Use 4–8 between label and value, 12 between controls, 16–24 inside a region and 24–40 between sections. Keep each question close to its options.
- **Shape and depth.** Use existing 8 px corners on fields and small buttons, 14 px on grouped panels and at most 20 px on an overlay. Keep circles for icon controls. Use flat lists by default, `--shadow-1` on raised actions, `--shadow-2` for menus, `--shadow-3` for dialogs. Preserve the base/sticky/nav/popover/toast order 1/40/60/80/100 and native dialog top layer. Keep dialog errors inside the open dialog.
- **Navigation glass.** Use existing navigation colors and one blur layer, proposed 12 px maximum. Use opaque fallback for missing support, reduced transparency or forced colors. Give the last item scroll clearance above the bar and safe area.
- **Tactile inputs.** Use a faint inset edge for numeric entry, a crisp border and an explicit unit. Keep native editing, paste and credit validation. Avoid shadow-only affordances.
- **Illustration.** Reserve a compact, softly shaded existing SVG for a meaningful first-use or completion state. Include a sentence and an existing action only if applicable. Avoid ornamental badges.
- **Paper.** One opaque sheet, modest top rule and aligned question numbers, marks and solutions. Use whitespace for separation. Preserve local overflow and print styles. No texture behind formulas.
- **Exam alert.** Below 30 seconds use a solid high-contrast edge, clock icon and one short warning alongside a stable timer. Announce the threshold once and expiry once. Avoid flashing, continuous pulsing or live updates every second.
- **Motion.** Aim for 120–180 ms feedback and ≤240 ms route feedback. Keep content operable during transitions. Under reduced motion use immediate state changes, static skeletons, instant scrolling and a paused showcase. Test Framer, CSS, timers and the player separately.

## Responsive structure

| CSS viewport | Composition | Required check |
| --- | --- | --- |
| 320–389, including 360 | 16 px gutters, one column, compact header, five mobile destinations. Collapse secondary filters behind a named control with count. | No cut-off edge labels. Show a course result or manual GPA field before a long explanation. |
| 390–767 | Retain the single task column. Let short actions share a row only when both labels fit. | Test 390 px, software keyboard, safe areas and rotated view. |
| 768–1023 | 24 px gutters, wrapping toolbars and two-column filters when the container fits. Keep mobile navigation through 1023. | Print, GPA tabs and disclosure controls stay reachable at 768. No stranded result rail. |
| 1024–1279 | Desktop shell when labels fit. Keep low-frequency actions in the existing palette. Use a second column only when the form retains adequate width. | Test 1024 and long labels. No navigation collision. |
| 1280 and 1536 | Center within `--container-max: 80rem`, 32 px gutters. Use approximately 2:1 form and result columns, 48rem quiz width, 65ch reading text. | Secondary width goes to margins and supporting context. Keep the task near the top. |

Use existing container queries for component wrapping. The breakpoint is a starting point. Allow intrinsic wrapping at text zoom and test 320 CSS px reflow. [The roadmap](IMPLEMENTATION_ROADMAP.md) assigns components and routes. [The performance baseline](PERFORMANCE_BASELINE.md) defines measurement and accessibility gates.
