# Proposal — Layout widths and overflows improvement (KIL-5)

## Why

Five related layout/overflow defects polish both views (approved scope
contract of Tuff task **KIL-5**, refined and approved by the maintainer
2026-12-31 — the task description is the contract this change implements
exactly):

1. **List-view width** — `.app { max-width: 1280px }` is too narrow on wide
   displays; the maintainer decided the list-view cap moves to **1600px**.
2. **Compare width** — `.app` wraps both views, so the compare grid is capped
   at 1280px even on 4K screens; columns are fixed ~280px, so more container
   width means more columns fit before horizontal scrolling.
3. **Scrollbar theming** — the scrollbars are unstyled OS defaults (white on
   black) in `.table-wrapper`, `.compare-wrapper`, `.compare-listbox` and the
   other scrollable areas; no scrollbar styling exists anywhere in
   `styles.css` today.
4. **Permanent page scrollbar** — the magic `calc(100vh - 190px)` wrapper
   heights under-subtract the real chrome (~210–230px of
   padding/header/toolbar/footer), so the page always exceeds the viewport by
   ~20–35px and grows a vertical scrollbar even when everything fits.
5. **Sticky-label shift** — the field-label column (and the corner cell)
   slides ~10px left at the start of a horizontal scroll: `border-spacing:
   10px 0` puts the first cell 10px inside the scrollport, while
   `position: sticky; left: 0` sticks it at 0.

KIL-4 (empty-column behavior) just merged (`13fde4b`, PR #4) — non-overlapping
(state/behavior vs layout/CSS), but its checklist reword is in this branch's
base and the scaffold requirement is touched here. Checked Tuff for related
open work: KIL-5 is the only open task; nothing to duplicate.

## What Changes

- **List-view cap 1600px**: `.app { max-width: 1600px }` (maintainer decision,
  2026-12-31). At ≤ 1280px viewports the cap never bound and nothing changes.
- **Compare-width strategy** (mechanism settled in `design.md` decision 1):
  when the Compare view is active the app container's width cap is lifted, so
  the compare scrollport uses the full available width on wide displays — more
  ~280px columns fit before horizontal scrolling. Model columns stay ≤ ~280px;
  the grid still scrolls horizontally when columns exceed the available width;
  no breakage at ≤ 1280px widths or at the 720px media query.
- **Dark scrollbars in every scrollable area** — page, `.table-wrapper`,
  `.compare-wrapper`, `.compare-listbox`, the mobile age-filter overflow (and
  the tooltip, covered for free): standard `scrollbar-color`/`scrollbar-width`
  plus `::-webkit-scrollbar` rules, colors from the existing palette.
  Graceful degradation is acceptable (the task explicitly tolerates browser
  variance; any browser that cannot be themed is documented).
- **Permanent page scrollbar eliminated** (the risky sub-part — its own
  phase): flexible layout replaces the magic constants — the page becomes a
  flex column in which the table/compare wrappers absorb the remaining height
  (flex column chain with a 160px wrapper floor — mechanism in the change's
  design decision 2) and scroll internally, so with content that fits the
  viewport no page-level vertical scrollbar appears in either view. The
  compare wrapper keeps a definite height as a scroll container — the
  absolutely-positioned autocomplete popup inside it stays unclipped.
- **Pixel-stable sticky labels** (mechanism settled in `design.md` decision 4):
  the field-label column and the corner cell no longer shift during horizontal
  scroll; no borders disappear while scrolling (existing checklist guarantee,
  strengthened — never weakened).
- **Docs in the same commits** (spec-drift rule): the affected `models-table`
  and `model-comparison` requirements are updated by this change's deltas
  (merged at archive time on this branch), and the AGENTS.md manual-checklist
  items are reworded/extended by the implementation commits that ship each
  behavior (the "Compare grid scaffold" scroll clauses; new items for the
  page-height and scrollbar behavior).

Expected to be **CSS-only** (`styles.css`): every mechanism in `design.md`
works without touching `app.js`, `index.html` or `serve.py`. If an
implementation finding forces a JS change (e.g. the compare table's explicit
pixel width in `renderCompare`), it stays within the task's scope
("JS-side width changes are in scope") and is reported at the phase gate.

Not breaking: the compare columns keep their ~280px cap and fixed width math;
rows stay aligned; the field-label column stays fixed on horizontal scroll and
the model-name header row fixed on vertical scroll (guarantees strengthened);
the dark design (palette, cards, spacing language) is unchanged; the `file://`
path, `escapeHtml()` output safety and defensive field access are untouched;
no storage keys change.

## Capabilities

### New Capabilities

- none — no new capability; both touched specs already exist.

### Modified Capabilities

- `models-table` (the app capability): three new requirements —
  **App container width** (1600px list cap; cap lifted while the Compare view
  is active so the compare grid uses the full available width; unchanged at
  small viewports), **Viewport-height layout** (no page-level vertical
  scrollbar when content fits; the wrappers scroll internally; both views),
  and **Dark scrollbar theming** (every scrollable area renders dark
  scrollbars; graceful degradation documented). Existing requirements —
  including "Single dark theme" and the fetch/render contracts — are
  unchanged.
- `model-comparison`: two modified requirements —
  **Aligned comparison grid** gains the pixel-stability guarantee for the
  sticky label column and corner cell (no shift at the start of a horizontal
  scroll) and the "no borders disappear while scrolling" scenario;
  **Column width and horizontal scrolling** gains the wide-viewport scenario
  (more columns fit before horizontal scrolling when the container cap is
  lifted; columns stay ≤ ~280px; small viewports unchanged). All other
  requirements of the capability are unchanged — including "Comparison
  persistence" (storage shape untouched) and every KIL-2/3/4 scenario.

## Impact

- **Code**: `styles.css` only (expected). The container cap, the view-dependent
  cap lift (`body:has(#compare-view:not([hidden]))` — `:has()` is already used
  by this stylesheet, so the capability envelope is proven), the global
  scrollbar rules, the flex-height layout chain and the sticky-offset fix are
  all CSS. `app.js`, `index.html`, `serve.py`: no change expected.
- **Docs**: AGENTS.md manual-checklist updates land in the same commits as the
  behaviors they describe (spec-drift rule); the spec deltas merge into
  `openspec/specs/` at archive time on this branch.
- **Dependencies**: none — vanilla CSS only (ADR-00003 respected). No build
  step, no framework, no ES module concern (no JS change expected).
- **ADR impact**: **none** — no new, modified or superseded ADR. This is layout
  craft, not a decision that outlives the change; the per-change decisions
  (compare-width strategy, page-height approach, scrollbar approach,
  sticky-label mechanism) live in this change's `design.md` (ADR-00001:
  per-change decisions stay in the change's design). ADR-00002
  (commits/changelog) and ADR-00003 (zero dependencies) are unaffected.
- **Task tracker**: implements KIL-5 (In Progress, Bug). Related open work
  checked in Tuff: none — KIL-5 is the only open task. KIL-4 (`13fde4b`, PR
  #4) merged into this branch's base; cited as context where the scaffold
  requirement is touched, never duplicated.
- **Verification**: **Tier 2** — cross-cutting `styles.css` change affecting
  the served app: the full AGENTS.md manual validation checklist via
  `python3 serve.py` plus the `docker compose up --build` smoke test;
  `node --check app.js` as hygiene even though no JS change is expected.

## Out of scope

- Any behavior change to the list view or compare view beyond the five
  layout sub-issues — sorting, search, age filter, tooltips, copy, compare
  add/remove/reorder/sort/coloring semantics are untouched.
- Any change to `kilo-models-table:v1` or `kilo-models-compare:v1` (shapes,
  keys, values) — no persistence change.
- A light theme or theme toggle (dark theme only, hard limit).
- Dependencies, build steps, bundlers, ES modules (ADR-00003).
- `serve.py` / Docker changes beyond the Tier 2 smoke test.
- Browser-engine scrollbar parity beyond graceful degradation — the task
  explicitly tolerates browser variance; per-engine pixel matching is not a
  goal.
- The KI-1 checklist reconciliation noted in the specs (gateway now sends
  `ACAO: *`) — unrelated, still not tasked.
