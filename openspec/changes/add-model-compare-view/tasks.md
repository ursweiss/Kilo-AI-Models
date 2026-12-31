# Tasks

Verification tier for this change: **Tier 2** (the highest that applies —
feature-level: new logic and a cross-cutting change to the app; no lower
tier covers it). There is no test framework: the AGENTS.md **manual
validation checklist is the test suite** — each phase adds the checklist
items its own behavior calls for (docs never lag the code), and phase 5 runs
the whole suite plus the syntax checks and the Docker smoke test the tier
table requires.

Each `## N.` section is a phase and ends at a **quality gate**: run the
phase's `Verify:` lines, post a compact gate report as a Tuff comment on
KIL-2 (tasks done, verification results, deviations from `design.md`, open
questions, recommended next action), and wait for the maintainer's approval
before the next phase (docs/development.md step 3). Tasks flagged **risky**
may get their own fresh session per the restart rule.

## 1. Navigation and grid skeleton

- [x] 1.1 Add the Models/Compare switcher and the view containers. In
  `index.html`: a view switcher (two pill buttons with `data-view`,
  `aria-pressed`) as the right-hand flex child of the header; wrap the
  existing `.controls` in `#models-controls` and the table in
  `#models-view`; add a hidden `#compare-view` (toolbar + `.compare-wrapper`
  + `.compare-table` scaffold); keep `#status-area` shared (design
  decision 1). In `app.js`: `switchView(view)` toggles `hidden` on the
  containers and switcher states and renders the target from the
  already-loaded `MODELS` — no fetch; `setStatusArea` shows the
  empty-state box only while the models view is active. In `styles.css`:
  the switcher reuses the age-filter pill styling (shared selector or
  class — no duplicated rules).
  Verify (Tier 2): the switcher renders at the top right of the header,
  same height as the header, styled like the release-date filter buttons;
  clicking toggles views instantly with no new network request (the
  status line's fetched time is unchanged across switches); the active
  button shows the highlight + `aria-pressed="true"` and the other
  `"false"`; loading and error states are visible from both views; console
  clean at `http://127.0.0.1:8765`; the page still opens from `file://`.

- [x] 1.2 Build the sticky grid scaffold and the empty-column state
  machine (design decisions 2–3): `.compare-table` with
  `table-layout: fixed` + `<colgroup>` (label column 160 px, model/empty
  columns 260 px, trailing `+` column ~44 px), `border-collapse: separate`
  with per-cell borders; sticky model-name header row (`top: 0`), sticky
  field-label column (`left: 0`), sticky corner cell (both axes, higher
  `z-index`, opaque backgrounds); the compare toolbar with "N models
  compared" and a **Clear all** button (hidden at 0 model columns); state
  machine: 0 model columns → exactly one empty column with a search field
  on top, `+` appends another empty column, Clear all returns to the single
  empty-column state. Add the switcher + sticky-grid manual-checklist
  items to AGENTS.md in this task.
  Verify (Tier 2): with models loaded, Compare shows one empty column with
  a search field on top; `+` adds another; Clear all returns to one;
  horizontal scroll keeps the field-label column fixed and vertical scroll
  keeps the header row fixed, with the corner cell fixed on both axes and
  no borders disappearing while scrolling; every column ≤ ~280 px wide;
  rows align across columns; console clean.

## 2. Model columns and the list-view add path

- [x] 2.1 Add the per-row compare toggle to the list view (models-table
  delta; design decision 8): a third icon button in each row's
  `.name-actions` beside the copy icon (`data-compare="<id>"`, delegated
  click handler next to `[data-copy]`), two states — added/removed — with
  `aria-pressed` and escaped name/id labels; clicking adds the model to
  `compareIds` (appended) or removes it, saves, and refreshes both views'
  toggle states via the existing `render()` pattern. Adding does not
  auto-switch views. Add the toggle checklist items to AGENTS.md in this
  task.
  Verify (Tier 2): clicking a row's symbol adds the model to the
  comparison and the symbol reflects the added state; clicking again
  removes it; the symbol state stays correct after compare changes made in
  the Compare view; the toggle works while a search/age filter is active
  (a model outside the window still joins the comparison); every other
  list-view behavior is unchanged (existing checklist items still pass);
  console clean.

- [x] 2.2 Render model columns with full row content (design decision 7):
  from `compareIds`, each model becomes a column whose sticky header shows
  the name, free/paid dot and id; field rows top→bottom — Description
  (full inline text, wrapped cell, "—" when missing), Input and Output
  pricing (always; list-view formatting via the existing helpers), the
  conditional extra-pricing rows (union of `extraPricing()` keys across
  compared models, zero discount hidden, alphabetical by label), Context,
  input/output modality badges, Created, Expires (+ Deprecated badge);
  every API string through `escapeHtml`/`attr`, defensive field access
  throughout. Add the row-content checklist items to AGENTS.md in this
  task.
  Verify (Tier 2): a toggled-in model renders as a column with every row
  populated per the spec scenarios; spot checks against real models — a
  `:free` model (green dot, "$0.00/M"), `kilo-auto/efficient` (dynamic
  chip, "unknown" created), a model with `expiration_date` (Deprecated
  badge), a model with extra pricing keys (rows appear exactly for keys at
  least one compared model has; they disappear when no compared model has
  one); a long description stretches the row for all columns with every
  column staying aligned; hostile/long names render escaped; the list
  view's combined IN/OUT + "+N" tooltip is unchanged; console clean.

- [x] 2.3 Wire header `×` removal and the toolbar count: `×` in a model
  header removes that column (save + re-render both views); the toolbar
  count reflects the current number of model columns; Clear all (from 1.2)
  now removes real columns.
  Verify (Tier 2): `×` removes the column with all its row values and the
  list-view toggle state updates; the count line matches the visible
  columns; Clear all empties the comparison and returns the grid to the
  single empty-column state; console clean.

## 3. Autocomplete and persistence

- [x] 3.1 Implement the autocomplete search field per empty column (design
  decision 5): ARIA combobox pattern — input `role="combobox"` with
  `aria-expanded`/`aria-controls`/`aria-activedescendant`, popup
  `role="listbox"` (max-height + scroll), items `role="option"`; opens on
  focus and input; empty query lists all models (name ascending); typing
  filters by case-insensitive substring across name/id/description (the
  list-search predicate); already-compared ids excluded from every popup;
  ArrowDown/Up move the active option, Enter adds it, Escape closes
  without changing the comparison, click adds; selecting replaces the
  empty column's slot with the model id; suggestion text escaped. Add the
  autocomplete checklist items to AGENTS.md in this task.
  Verify (Tier 2): typing narrows suggestions by name/id/description
  (each field matches independently); an already-compared model never
  appears in suggestions; a mouse click adds the model (column fills,
  position preserved); Arrow keys + Enter add via keyboard; Escape closes
  the popup without adding; clicking away closes it; console clean.

- [x] 3.2 Land comparison persistence under `kilo-models-compare:v1`
  (design decision 6): `loadCompareState`/`saveCompare` mirroring the
  table key's guards (try/catch, object/shape validation, string-only ids,
  duplicates collapsed first-wins); after `MODELS` loads, saved ids are
  filtered against the loaded model set (unknown dropped, order kept);
  every `compareIds` mutation saves. Update AGENTS.md's persistence
  constraint in this task: two keys — `kilo-models-table:v1` (unchanged
  shape) and `kilo-models-compare:v1` (`{ids}`, column order), both
  try/catch-guarded. Add the persistence checklist items to AGENTS.md in
  this task.
  Verify (Tier 2): add models (toggle + autocomplete), reload — columns
  restore in the saved order; a saved id that no longer exists in the
  model set is dropped on load with the rest keeping order; corrupt or
  wrong-shape stored value → empty comparison, no crash; localStorage
  blocked → the app still works; `kilo-models-table:v1`'s value and shape
  are untouched by any compare operation; console clean.

- [x] 3.3 Rework per the maintainer's 2026-12-31 gate review (spec delta,
  design decisions 1/2/6 and the proposal updated with the same change): fix
  the clipped autocomplete popup (the compare wrapper becomes full height so
  the absolutely-positioned popup is never cut and the wrapper never grows a
  scrollbar for it); persist the active view across reloads under
  `kilo-models-compare:v1` (`{ids, view}`); give the column boxes a minimal
  height while no model is selected; make an empty column's box the same
  height as the model columns' boxes (rowspan body cell).
  Verify (Tier 2): opening Compare with no model selected and typing shows
  the full suggestion popup unclipped, with no stray scrollbar; reloading
  while Compare is active returns to Compare, and while Models is active
  returns to Models; with no model selected the boxes carry a minimal height;
  with models selected an empty column's box matches the model columns' box
  height; console clean.

## 4. Column reordering

- [x] 4.1 **(Risky — pointer drag; may get its own fresh session per the
  restart rule.)** Implement pointer-drag column reordering (design
  decision 4): a focusable grip button per model header with a static
  six-dot SVG, `cursor: grab`/`grabbing`, `touch-action: none`;
  `pointerdown` + `setPointerCapture` with a ~4 px activation threshold;
  floating clone under the pointer; insertion indicator computed from
  pointer x against column boundaries; `pointerup` moves the id in
  `compareIds` to the target index, saves, re-renders, and focuses the
  moved column's grip. Add the drag checklist items to AGENTS.md in this
  task.
  Verify (Tier 2): dragging a header with the mouse reorders columns and
  the new order is kept; the same works by touch (devtools touch
  emulation — the page scrolls, not the column, when dragging outside the
  grip); the grip symbol is visible and cursors are grab/grabbing; a
  sub-threshold press does not reorder; after a drag the order survives a
  reload; console clean.

- [x] 4.2 Implement the keyboard alternative (design decision 4): with a
  column header's grip focused, ArrowLeft/ArrowRight move the column one
  position (`preventDefault`), focus follows the moved header, and a
  polite `aria-live` region announces the new position ("Moved <name> to
  position N of M").
  Verify (Tier 2): focusing a header grip and pressing ArrowLeft/ArrowRight
  moves the column one position in that direction, focus lands on the
  moved header, and the announcement is made; the move persists across a
  reload; the full drag + keyboard checklist items pass together; console
  clean.

- [x] 4.3 Rework per the maintainer's second gate review: drop the light-blue
  header marking (accent edge on the target header) and replace it with a
  live drag preview — the remaining column boxes shift as the pointer crosses
  boundaries, and a narrow semi-transparent slot marks the drop seam between
  two boxes while dragging. Design decision 4 and the AGENTS.md reordering
  checklist item updated with the same change.
  Verify (Tier 2): during an active drag no `compare-drop-before/after`
  marking exists; the remaining columns reflow live and exactly one narrow
  semi-transparent slot column sits at the seam; the drop applies the
  previewed order and survives a reload; sub-threshold presses and cancelled
  drags leave the grid unchanged; console clean.

- [x] 4.4 Maintainer gate additions (not strictly the reordering topic but
  explicitly requested for this phase): widen model/empty columns to the
  ~280 px cap so names breathe; make the model name clickable so the column
  becomes an in-place search field that swaps the model in place (cancel via
  `×`; drag/keyboard inactive while open); give empty columns and the `+`
  column the full-height card design (empty columns get their own `×`; the
  `+` column stays narrower); with no model selected the columns show
  differently colored header and body parts like a populated column. Spec
  delta, design decisions 2–3 and the AGENTS.md checklist updated with the
  same change.
  Verify (Tier 2): model columns measure 280 px; clicking a name opens the
  search in place and a selection swaps it in place while `×` reverts; empty
  columns remove via `×` (the lone empty column with no models stays); the
  `+` column's box is full height and narrower; with 0 models the header and
  body parts differ in color; drag still reorders while no replacement is
  open; console clean.

## 5. Integration verification

- [ ] 5.1 Run the complete verification suite: the **full** AGENTS.md
  manual validation checklist — every existing item plus every new
  Compare-view item added by phases 1–4 — against `python3 serve.py` at
  `http://127.0.0.1:8765` (the contract's "how to know it is done" list:
  switcher a11y/styling, row alignment, sticky labels + names on both
  axes, empty-state column, autocomplete add via mouse + keyboard,
  add/remove/clear-all from both views, duplicate prevention, drag
  reorder with grip + keyboard alternative, inline full-text description,
  conditional extra-pricing rows, ~280 px column cap, persistence across
  reload, independence from list filters); `node --check app.js` and
  `python3 -m py_compile serve.py` clean; the Tier 2 Docker smoke test
  (`docker compose up --build` serves the app with the same proxy).
  Verify (Tier 2): every checklist item passes with no console errors;
  both syntax checks exit 0; the container serves the app identically.
  Any failure is fixed here or reported at the gate — never widened into
  new scope.

- [ ] 5.2 Run `openspec validate add-model-compare-view` (and `--strict`)
  and fix every error and warning (scenario hashtag levels, requirement
  description lengths, missing WHEN/THEN).
  Verify: both commands exit 0 with no warnings.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill **on
  `feat/model-comparison`, before the PR** — never after merge: the
  `model-comparison` delta becomes `openspec/specs/model-comparison/spec.md`
  and the `models-table` delta merges its ADDED requirement into
  `openspec/specs/models-table/spec.md`; the change moves to
  `openspec/changes/archive/`. No ADR was added, so `docs/adr/README.md`
  is untouched (config archive guidance).
- After archiving: `openspec validate --all` passes and `openspec list
  --specs` shows `model-comparison` alongside `models-table`, `dev-server`
  and `container`.
- Commit the work with conventional messages citing `KIL-2` (e.g.
  `feat(compare): …`), hooks on, never `--no-verify`; the PR title is
  conventional too (it becomes the squash-merge commit and changelog
  entry).
- Hand off to the coordinator session: push, PR and merge are steps 5–6 of
  docs/development.md and are coordinator-driven — the implementation
  session does not push, open a PR or merge.
- Tuff: keep KIL-2 current — a milestone comment at each phase gate (and
  at plan approval, naming this change); on merge, the delivery comment +
  Done move belong to whoever sees the merge (AGENTS.md "Working a KIL
  task").
