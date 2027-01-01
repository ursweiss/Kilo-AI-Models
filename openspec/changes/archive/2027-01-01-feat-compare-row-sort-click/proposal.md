# Proposal — feat-compare-row-sort-click (KIL-6)

## Why

In the Compare view, row sorting is activated only by clicking the small
right-aligned symbol button (`.compare-sort-btn`) inside each sortable row
header — the row name itself does nothing. The list view does the opposite:
the whole header cell (name + indicator) is one `.th-btn` button and the sort
glyph is a pure `aria-hidden` indicator. Aligning the compare row sort with
the list view's interaction — clicking the row name (anywhere on the sortable
row header) cycles the sort; the symbol becomes an indicator only — makes
sorting more discoverable and gives users one consistent mental model across
both views. Pure UX consistency: sort semantics, persistence and lifecycle
stay exactly as they are.

## What Changes

- Each sortable row header (Input, Output, present extra-pricing rows except
  Discount, Context, Created, Expires) and the "Models" corner cell renders
  label + sort indicator inside a single whole-header `<button>` — the
  list-view `.th-btn` pattern — so clicking anywhere on the header activates
  the sort cycle.
- The dedicated `.compare-sort-btn` click target goes away; the indicator
  (⇅/▲/▼) becomes a pure right-aligned `aria-hidden` indicator, glyphs
  unchanged.
- Hover/focus styling (accent color, focus-visible outline) moves from the
  tiny button to the whole header control, mirroring `.th-btn`.
- **No behavior change beyond the click target**: the 3-state cycle
  asc → desc → none, the ≥2-models gate, min/max coloring, undefined-value
  ordering, tie-breaks, persistence (`{field, dir}` in
  `kilo-models-compare:v1`), Clear-all/reorder/selection lifecycle,
  drag-clears-sort and the non-sortable rows (Description, modalities,
  Discount) are all untouched.
- Docs in the same commit (spec-drift rule): `openspec/specs/model-comparison/spec.md`
  — the "Row sorting" and "Sort controls and lifecycle" requirements and
  their "clicks the … sort symbol" scenarios reworded to activation via the
  row header — plus the AGENTS.md "Row sorting" manual-checklist item.

**ADR impact: none.** No new or superseding ADR. This is an interaction
refinement inside the existing zero-dependency vanilla stack (ADR-00003
unaffected); the list-view `.th-btn` pattern is an existing in-repo
precedent, and the change's decisions (approved D1–D3) are per-change and
live in `design.md` (ADR-00001).

**Out of scope:** sort semantics and the cycle, storage shape, lifecycle
(Clear all, drag/arrow-reorder clearing, re-apply on selection), min/max
coloring rules, the ≥2-models gate, non-sortable rows, the `thead` column
headers' name-replace button and `×`, the list view, `serve.py`,
`index.html` structure, storage keys, and theming (dark theme only).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `model-comparison`: the "Row sorting" and "Sort controls and lifecycle"
  requirements change their activation wording — the sort is activated by
  clicking anywhere on the sortable row header (row name / whole header
  cell), and the sort symbol becomes a pure indicator. Everything else
  (cycle, ordering, coloring, lifecycle, persistence) is unchanged.

## Impact

- `app.js` — `compareSortHeadHtml()` renders the new whole-header button
  control (label + indicator inside one `<button data-compare-sort>`); the
  delegated compare click handler's `[data-compare-sort]` lookup keeps
  working unchanged because the attribute moves onto the new control.
  `toggleCompareSort`, persistence and lifecycle code are untouched.
- `styles.css` — the `.compare-sort-btn` block is replaced by whole-header
  control styling mirroring `.th-btn`; `.compare-sort-indicator` glyph rules
  stay.
- Docs — the AGENTS.md "Row sorting" manual-checklist item; the spec delta
  in this change (merged into `openspec/specs/model-comparison/spec.md` at
  archive time on the branch).
- No dependencies, no build step, no new ARIA roles, no storage changes;
  the `file://` path is unaffected.
- Tracker: KIL-6 (Tuff, In Progress) is the only open task — cited here, no
  duplication.
