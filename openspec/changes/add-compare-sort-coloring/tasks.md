# Tasks — add-compare-sort-coloring (KIL-3)

Verification tier: **Tier 2 — feature-level** (new logic + cross-cutting
interactions). There is no test framework: the AGENTS.md manual validation
checklist is the suite. Each phase is a quality-gate unit — work its tasks,
run its `Verify:` line, post the gate report, wait for maintainer approval
(docs/development.md step 3).

Reference: `proposal.md` (what/why), `specs/model-comparison/spec.md`
(behavior contract), `design.md` (decisions 1–8; the two judgment calls —
decisions 2 and 6 — were confirmed by the maintainer at plan review,
2026-12-31).

## 1. Min/max value marking

- [x] 1.1 Add the per-row marking computation in `app.js`: for each colored
  row (Input, Output, present extra-pricing rows except Discount, Context,
  Created, Expires) extract defined values via the design-1 extraction
  helpers, compute min/max, and pass a per-model mark (`best`/`worst`/null)
  into `compareRowHtml`/`compareBodyHtml` so each `<td>` carries
  `compare-best`/`compare-worst`; all-equal defined values mark green only;
  ties mark every sharing cell; undefined values (missing, "—"/"unknown",
  dynamic `-1`) never marked; gate the whole feature on ≥ 2 models. Verify:
  `node --check app.js` passes; with ≥ 2 models compared, coloring appears
  per field (cheapest green / dearest red, biggest context green, newest
  created green, farthest expiry green) and no cell outside the contract's
  rows is marked.
- [x] 1.2 Add `.compare-best` / `.compare-worst` rules in `styles.css`:
  `var(--green)` / `var(--red)` with `font-weight: 600`, dark theme only;
  the Expires row's Deprecated badge keeps its own styling. Verify: marked
  values render visibly bolder than unmarked ones in the same row; colors
  match the existing `--green`/`--red` variables; no light-theme rule
  exists.
- [x] 1.3 Add the AGENTS.md manual-checklist items for coloring: per-field
  coloring incl. ties, missing/dynamic values unmarked, bolder marked
  values, features off at 0/1 models. Verify: the items are present in
  AGENTS.md and each maps to a spec scenario in the delta.

Verify: `node --check app.js`; manual — with 2+ models every colored row
shows green best / red worst incl. ties, undefined and dynamic cells stay
normal, Discount never marked, 0/1 models render exactly as before, console
clean; AGENTS.md checklist items landed.

## 2. Row sorting — state, persistence, controls, overlay

- [x] 2.1 Add the `SORT_FIELDS` vocabulary and per-field comparable-value
  extraction (design 1), the `compareSort` runtime state, and extend
  `loadCompareState`/`saveCompare`: `kilo-models-compare:v1` gains
  `{field, dir}` or `null`; loader keeps `sort` only when `field` is a known
  key and `dir` is `"asc"`/`"desc"`, otherwise `null` with `ids`/`view`
  still restored; old `{ids, view}` values load unsorted; try/catch guards
  unchanged; `kilo-models-table:v1` untouched. Update the AGENTS.md
  constraint line describing the compare key's shape in the same commit.
  Verify: `node --check app.js` passes; crafted localStorage values confirm
  — valid sort restored on reload, unknown field / bad dir / wrong shape →
  unsorted with columns intact, corrupt whole value → empty comparison, no
  crash.
- [x] 2.2 Render the sort controls in `app.js` + `styles.css`: right-aligned
  sort symbol button on every colored row header plus the corner cell
  (labeled "Models", sorts by name); `aria-sort` on the `<th>`, descriptive
  `aria-label`/`title` on the button, `aria-hidden` glyph (list-view
  pattern); the neutral state shows a visible up/down glyph (⇅) and the
  active row ▲/▼; click cycles the active row asc → desc → none (none
  clears the sort); activating another row replaces the sort starting at
  asc; all symbols render only with ≥ 2 models. Verify: `node --check
  app.js`; manual — every sortable row shows a symbol, Description/modality
  rows never do, direction cycles and none returns to the manual order,
  single active sort, keyboard (Tab + Enter/Space) operates the buttons.
- [x] 2.3 Apply the sort overlay in `renderCompare` (design 5): sorted copy
  of the model list, never touching `compareIds`; gate on ≥ 2 models and on
  the sort's row rendering (a saved extra-pricing sort whose row is absent
  keeps state but has no visible effect); resolve the replace-in-place
  target by model id so name-click replacement hits the clicked column while
  sorted; grip "position N of M" labels and the live region announce visible
  positions while sorted; Clear all (`clearCompare`) sets `sort = null`;
  adding a model re-applies the sort via the existing `refreshCompare`
  path. Verify: `node --check app.js`; manual — sorting per row with the
  direction cycle (asc → desc → none), name tie-break ascending, undefined
  last when ascending / first when descending, "Models" header sorts A→Z,
  stored manual order survives in `kilo-models-compare:v1` while sorted,
  reload restores the sort, Clear all clears it, selecting a model from
  autocomplete or the list toggle re-sorts immediately, replace-in-place
  still targets the clicked column, `file://` still works, console clean.
- [x] 2.4 Add the AGENTS.md manual-checklist items for sorting: sorting per
  row with the asc → desc → none cycle, single active sort, name tie-break,
  undefined placement per the green/red rule, "Models" header sort, none
  clearing the sort, sort cleared by Clear all, re-sort on model add,
  persistence across reloads incl. corrupt-value fallback, features off at
  0/1 models. Verify: items present in AGENTS.md and mapped to spec
  scenarios.

Verify: `node --check app.js`; the manual items above; localStorage
inspection confirms the `{ids, view, sort}` shape and the corrupt-sort
fallback; AGENTS.md constraint line and checklist items landed.

## 3. Drag and keyboard reordering clear the sort — ⚠ RISKY

Touches the existing pointer-drag and arrow-key reorder code (design 6).
Flagged per the proposal brief: if it struggles, hand off and give it its
own fresh session (restart rule, docs/development.md).

- [ ] 3.1 Clear the active sort at drag activation: when `dragState.active`
  flips true (4 px threshold), set `compareSort = null` before the first
  preview re-render so `computeDropIndex`/`moveCompareColumn` stay in
  manual-order space; a sub-threshold press never clears; a cancelled drag
  leaves the sort cleared but moves nothing; `dragRowHeights` remain valid
  (sorting moves columns, not rows). Verify: `node --check app.js`; manual —
  dragging a grip while sorted clears the sort and reorders manually, the
  drop-slot preview and live reflow still work, no grid flapping, touch drag
  behaves like mouse, a sub-threshold press changes nothing, the new manual
  order survives a reload.
- [ ] 3.2 Clear the active sort on ArrowLeft/ArrowRight grip moves (design
  6, maintainer-confirmed at plan review): clear `compareSort` first, then move the
  column one position in the manual order via the existing
  `moveCompareColumn` path; focus and the live-region announcement follow as
  today. Verify: `node --check app.js`; manual — arrow-moving a focused
  column while sorted clears the sort, the move applies in manual order,
  focus lands on the moved header, the announcement is correct.
- [ ] 3.3 Add the AGENTS.md manual-checklist items for the clear interactions:
  sort cleared by drag and by keyboard reorder, drag preview unchanged,
  manual order persists after a drag. Verify: items present in AGENTS.md.

Verify: `node --check app.js`; the manual drag/keyboard items above; the
full existing drag-reorder checklist items still pass verbatim.

## 4. Final verification and archive

Integration checks only — every phase above landed its own docs and
verification.

- [ ] 4.1 Run the syntax checks and the container smoke test: `node --check
  app.js`, `python3 -m py_compile serve.py`, `docker compose up --build`
  serving the app on http://127.0.0.1:8765 with the proxy. Verify: all three
  pass; the compare view with sorting + coloring works through the container.
- [ ] 4.2 Re-run the full AGENTS.md manual validation checklist (existing
  items + all new ones from phases 1–3), including `file://` mode and a
  clean console. Verify: every item passes.
- [ ] 4.3 Run `openspec validate add-compare-sort-coloring`. Verify: it
  passes without errors.
- [ ] 4.4 Archive the change on the branch with `openspec-archive-change`:
  the `model-comparison` spec deltas merge into
  `openspec/specs/model-comparison/spec.md` (spec-drift rule — specs record
  the shipped behavior), the change moves to `openspec/changes/archive/`.
  Verify: the merged main spec contains the marking, sorting and persistence
  requirements; `openspec list --specs` shows `model-comparison` with the
  updated requirement count.

Verify: 4.1–4.4 all green; the branch is ready for commit/PR (coordinator
owns those approval points).
