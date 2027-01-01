# Design — Compare row sort: row-header click target (KIL-6)

## Context

See proposal.md — Why. The current state (main @ 2013b25) that shapes the
approach:

- `compareSortHeadHtml(label, field)` (app.js ~876) renders a sortable row
  header as `<div class="compare-row-head">` (flex, gap 6px) containing
  `<span class="compare-row-label">` (flex: 1, min-width: 0) and a
  right-aligned 22×22 `<button class="compare-sort-btn"
  data-compare-sort="<field>">` wrapping the `<span
  class="compare-sort-indicator" aria-hidden="true">` glyph. The `<th>`
  carries `aria-sort`; the tiny button is the only click target today. The
  function is called from `compareRowHtml` (field rows) and — with label
  "Models", field `"name"` — from the corner cell (app.js ~1118). Its
  non-sortable / below-two-models branch (`!field || !SORT_FIELDS[field]`)
  returns the plain label with no controls.
- The delegated click handler on `#compare-view` (app.js ~1677) matches
  `target.closest("[data-compare-sort]")` and calls
  `toggleCompareSort(field)` (~1166), which owns the asc → desc → none cycle
  (D2 — untouched by this change).
- The list-view pattern to mirror: `index.html` thead cells render
  `<th … aria-sort><button type="button" class="th-btn" data-sort="…">Name
  <span class="sort-indicator" aria-hidden="true"></span></button></th>`;
  `.th-btn` (styles.css 386–409) is a full-width flex button — background
  none, border none, `cursor: pointer`, hover → accent color, focus-visible
  → 2px accent outline (offset −2px) — and the glyph is a pure
  `aria-hidden` indicator.
- Compare row-header CSS (styles.css ~1052–1121): `.compare-row-head`,
  `.compare-row-label`, `.compare-sort-btn` (22×22 box, muted, hover accent
  **plus a `--surface-3` background**, focus-visible outline),
  `.compare-sort-indicator` (⇅/▲/▼ from the `th`'s `aria-sort`,
  `color: inherit` — follows the button), the active-row accent rule, and
  the corner label override
  (`.compare-table thead th.compare-corner .compare-row-label` —
  11px/700/uppercase/muted, the "Models" look). Row headers are sticky-left
  (`tbody th[scope="row"]`, styles.css 731–741 — padding 8px 12px, muted
  11px/700/uppercase); the corner cell is sticky on both axes (z-index 3);
  cell padding comes from the generic `.compare-table th, .compare-table td`
  rule (styles.css 707–716).
- Prior art: `openspec/changes/archive/2026-12-31-add-compare-sort-coloring/`
  design decision 7 introduced the current control. This change refines only
  its click-target mechanism; that change's cycle, lifecycle, persistence
  and corner-cell decisions stand.

**Approved decisions (maintainer, 2027-01-01 — do not re-litigate):**

- **D1** — whole header cell as the click target (list-view `.th-btn`
  pattern), not just the name text.
- **D2** — keep the 3-state cycle asc → desc → none; the list view's
  2-state cycle is NOT adopted — the none state is load-bearing for the
  lifecycle (Clear all, drag/arrow reorder clearing).
- **D3** — keep a native `<button>` wrapping label + indicator so keyboard
  operation stays native (Tab + Enter/Space); no new ARIA roles; the `th`
  keeps `aria-sort`; the indicator stays `aria-hidden="true"`; the control
  keeps its "Sort by <label> — <action>" label. Hover/focus styling moves
  from the tiny button to the whole header control, mirroring `.th-btn`.

## Goals / Non-Goals

**Goals:**

- Clicking anywhere on a sortable row header — or the "Models" corner cell
  — activates/cycles the sort; the indicator becomes a pure display element.
- A pixel-stable grid: the change must not alter row heights, sticky
  behavior, or any lifecycle behavior.

**Non-Goals:**

- No changes to `toggleCompareSort`, persistence, the ≥2-models gate,
  min/max coloring, lifecycle (Clear all / drag / arrow reorder / re-apply
  on add), non-sortable rows (Description, modalities, Discount), the
  `thead` column headers (name-replace button, `×`, grips), the list view,
  `serve.py`, `index.html`, storage keys or theming.

## Decisions

### 1. One whole-header button control (D1 + D3) — replaces the div + tiny button

`compareSortHeadHtml` renders, for a sortable field:

```html
<th scope="row" aria-sort="…">
  <button type="button" class="compare-row-sort-btn" data-compare-sort="<field>"
          title="Sort by <label> — <action>" aria-label="Sort by <label> — <action>">
    <span class="compare-row-label"><label></span>
    <span class="compare-sort-indicator" aria-hidden="true"></span>
  </button>
</th>
```

- The `.compare-row-head` div and the `.compare-sort-btn` button go away;
  the new `.compare-row-sort-btn` replaces both. **Class renamed** — the old
  name meant "the tiny symbol button"; keeping it for a different widget
  would carry the old semantics into the new geometry, and the CSS block is
  rewritten anyway. The `data-compare-sort` attribute is unchanged.
- The corner cell ("Models", field `"name"`) gets the identical control
  through the same function — no corner-specific branch.
- Escaping stays as today: `escapeHtml(field)` in the attribute, `attr(aria)`
  for title/aria-label, `escapeHtml(label)` inside — every API-derived string
  through `escapeHtml()` (AGENTS.md output-safety rule).
- The non-sortable / below-two-models branch keeps returning the plain
  label — no control, exactly as today (the ≥2-models gate is untouched).

*Alternatives rejected:*

- Keep the `.compare-row-head` div and make the whole div clickable via the
  delegated handler — a div is not keyboard-operable (violates D3) and
  diverges from the list-view pattern the maintainer approved (D1).
- Put `data-compare-sort` on the `<th>` and match it from the handler —
  clicks work, but keyboard operation would land on a non-button element;
  D3 requires a native `<button>`.
- Reuse the class name `.compare-sort-btn` for the whole-header control —
  zero churn, but the name preserves the old tiny-button semantics.

### 2. Delegated handler and cycle: untouched (D2)

The compare-view click handler matches `target.closest("[data-compare-sort]")`.
The attribute moves onto the whole-header button; a click on the label or the
indicator (spans inside the button) resolves to the button via `closest()`,
so the handler needs no code change. `toggleCompareSort(field)` and the
asc → desc → none cycle stay byte-identical — the third click still clears
(D2: the none state is load-bearing for Clear all and reorder clearing).

### 3. CSS: whole-header control mirroring `.th-btn`, geometry preserved

Rewrite the row-sort block (styles.css ~1052–1121):

- `.compare-row-sort-btn`: `display: flex; align-items: center; gap: 6px;
  width: 100%; padding: 0; background: none; border: none; font: inherit;
  color: inherit; text-align: left; cursor: pointer;` plus
  `min-height: 22px` — preserving the 22px symbol box the current control
  occupies, so row-header heights (and therefore grid geometry) are
  unchanged. `font: inherit` is the one property that must be set
  explicitly: buttons do not inherit font by default. Row headers then
  inherit the `th`'s muted 11px/700/uppercase look; the corner button
  inherits the `thead th` font and the corner label override still gives
  "Models" its row-label look.
- **Gate revision (2027-01-01, maintainer directive at the phase 1 gate):**
  the control must also declare `text-transform: uppercase;` and
  `letter-spacing: 0.06em;` explicitly — mirroring `.th-btn`, which declares
  both. The browser's form-control UA styles reset `text-transform` and
  `letter-spacing` on `<button>` (measured on the phase 1 build: the row
  `th` computes uppercase/0.66px while the button without these
  declarations computes none/normal, so the label rendered mixed-case);
  `font: inherit` and `color: inherit` cover the font and color resets,
  these two need their own. On main the label was a direct child of the
  `th` and inherited both; the list view's `.th-btn` declares both
  explicitly. The maintainer required the row-label formatting to match the
  previous look (same as the list view). Consequence for the geometry risk
  below: the phase 1 gate measured 11px-shorter rows for labels that
  stopped wrapping (e.g. "Input cache read") — that was a symptom of the
  missing uppercase (mixed-case text is narrower), not of the control's
  height; with the declarations restored the labels wrap as on main and
  row heights match main.
- `.compare-row-sort-btn:hover { color: var(--accent); }` and
  `:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }`
  — mirroring `.th-btn` (D3). The old `--surface-3` hover background is
  dropped (`.th-btn` has no hover background); label and indicator pick up
  the accent through `color: inherit`.
- The active-row accent rule re-targets the new class:
  `.compare-table th[aria-sort="ascending"] .compare-row-sort-btn,
  .compare-table th[aria-sort="descending"] .compare-row-sort-btn
  { color: var(--accent); }` — the indicator inherits.
- Kept unchanged: `.compare-row-label { flex: 1; min-width: 0 }`, the
  `.compare-sort-indicator` rules (⇅/▲/▼ via `aria-sort`, min-width 12px,
  font-size 9px, `color: inherit`), and the corner label override — the
  spans still exist, now inside the button.
- Removed: `.compare-row-head` and `.compare-sort-btn` (base, hover,
  focus-visible) — the div and the tiny button are gone.

### 4. Sticky, drag and replacement interactions: none

Row headers are sticky-left cells; the button lives inside the sticky `th`,
so sticky positioning, z-index ordering and the KIL-5 `margin-left: -10px`
fix are untouched. Drag-reorder grips live in the `thead` column headers —
not row headers — and the new button carries no pointer handlers, so it
cannot interfere with drag, ArrowLeft/ArrowRight column moves or
replacement mode. The `thead` column headers' name-replace button and `×`
are untouched (separate functions, separate markup).

### 5. Docs — spec-drift rule (same commit)

- **AGENTS.md "Row sorting" manual-checklist item** — reworded in the same
  commit as the behavior: the row header is the click target (clicking the
  row name / anywhere on the sortable row header cycles; the symbol is a
  pure indicator), keyboard and lifecycle wording unchanged.
- **Spec delta** `specs/model-comparison/spec.md` — MODIFIED "Row sorting" +
  "Sort controls and lifecycle": activation via the row header (the
  established "sort symbol" term stays — scenario names are preserved for
  the archive merge), one new "Whole-header click target" scenario. Merged
  into `openspec/specs/model-comparison/spec.md` at archive time on the
  branch (KIL-3/KIL-5 precedent — the delta lives in the change until then).

### 6. ADR verdict — none required

Read `docs/adr/README.md`; all three Accepted ADRs bind and stand:
ADR-00001 (OpenSpec planning — this change is the planning record),
ADR-00002 (conventional commits), ADR-00003 (zero-dependency vanilla stack —
untouched: no dependency, no build step, classic scripts, the `file://` path
unaffected). **No new or superseding ADR is needed**: this is an interaction
refinement of an existing feature, and the approved D1–D3 are per-change
decisions recorded here (ADR-00001: per-change decisions live in the
change's `design.md`; an ADR is only for decisions that outlive one change).

**Context7:** no lookup needed — the change introduces no library, framework
or external API. Every primitive (delegated click via `closest()`, native
`<button>`, `aria-sort`, CSS flex) is already used by this codebase, and the
pattern is copied from the existing list-view implementation rather than
newly grounded.

## Risks / Trade-offs

- **[Row-header height drift]** → today's 22px `.compare-sort-btn` box sets
  the header's minimum content height; the new control keeps it via
  `min-height: 22px` (decision 3), so grid geometry is unchanged. Checklist:
  rows align across columns; compare the grid against main. (Gate revision:
  the phase 1 measurement against main showed an 11px row-height change for
  one label class — traced to the missing uppercase declarations and fixed
  by decision 3's revision; with the fix, row heights match main.)
- **[Hover background change]** → the tiny button's `--surface-3` hover
  background is dropped in favor of the list view's color-only hover (D3
  "mirroring `.th-btn`"). A deliberate visual change — flagged here for the
  maintainer at plan review.
- **[Click target now covers the whole header]** → nothing else lives in a
  row header (no `×`, no grip — those are `thead`-only), so there is no
  click collision. The checklist's column-replacement and drag items are
  re-run to confirm.
- **[Double-click text selection]** → buttons do not select their text
  content by default; no behavior expected. The interaction checklist items
  cover it.
- **[Corner cell]** → identical control path through the same function; the
  corner's sticky z-index and `--surface-2` background are unaffected (the
  button is transparent). Checklist corner items re-run.

## Migration Plan

None — no storage, no data-shape change. Rollback = revert the commit; the
stored `sort` value (`{field, dir}` in `kilo-models-compare:v1`) is untouched
by this change and a rollback reads it exactly as today.

## Plan Review — Approved 2027-01-01

The maintainer approved the plan — decisions 1–6, including the approved
D1–D3 (whole-header click target, the 3-state asc → desc → none cycle kept,
native `<button>` for keyboard a11y) and the flagged hover-background change
of decision 3 (the tiny button's `--surface-3` hover background drops in
favor of the list view's color-only hover, mirroring `.th-btn`). The plan is
locked: the implementation session works the tasks as written and reports any
deviation at the phase gate.

### Phase 1 gate revision — 2027-01-01

At the phase 1 gate the maintainer reported that the sortable row labels
rendered mixed-case and required the previous formatting back (same as the
list view). Cause: the browser's form-control UA styles reset
`text-transform`/`letter-spacing` on the new whole-header `<button>`; the
fix (decision 3 revision) declares both explicitly, mirroring `.th-btn`.
The phase 1 gate's "row-height change" deviation was a symptom of the same
regression and is resolved by the fix (row heights verified identical to
main). The corner-glyph resting-color observation (gate deviation 2) was
closed at the gate: the maintainer reviewed the rendered result and accepted
it as-is (2027-01-01 — "it looks correct now"); no revision, the resting
glyph-color difference stays.
