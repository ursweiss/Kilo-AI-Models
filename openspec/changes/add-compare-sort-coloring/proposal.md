# Proposal — Compare row sorting + min/max coloring (KIL-3)

## Why

The Compare view renders every value identically, so finding the cheapest,
biggest or newest model means scanning each row cell by cell. With two or
more models compared, the grid should mark the best and worst value of every
meaningful row (min/max coloring) and let the user reorder the model columns
by any of those fields (row sorting) — with the active sort persisting across
reloads. This is the approved scope contract of Tuff task **KIL-3**
(refined and approved by the maintainer on 2026-12-31; the task's description
is the contract this change implements exactly).

## What Changes

- **Min/max coloring** (only with ≥ 2 models compared): in every meaningful
  field row — Input/Output price, every extra-pricing row present except
  `discount`, Context, Created, Expires — the best value renders green and
  the worst red, both bolder than normal values. Undefined values (missing
  key, "—"/"unknown", dynamic `-1` price) are never marked; ties mark every
  cell sharing the min/max value.
- **Row sorting** (only with ≥ 2 models compared): each sortable row header
  (the colored rows plus the header row, whose corner cell is labeled
  "Models" and sorts by model name) carries a right-aligned sort symbol;
  clicking the active row cycles it ascending → descending → none (none
  clears the sort); only one row is sortable at a time.
  Ascending = green (best) first, descending = red (worst) first; undefined
  values follow the green/red rule per direction; ties break by model name
  ascending.
- The sort reorders the **visible** columns as a **persisted overlay** on the
  stored manual column order: `compareIds` (and thus `kilo-models-compare:v1`
  `ids`) keeps the manual order; a new sort field `{field, dir}` is added to
  the same key (no new key), validated on load, corrupt/unknown values
  degrade to unsorted.
- **Interactions**: clicking the active row's sort symbol cycles it
  ascending → descending → none (none clears the sort); dragging a grip
  while a sort is active clears the sort and reorders manually; Clear all
  clears the sort; adding a model while a sort is active re-applies the
  sort as soon as the model is selected.
- At 0 or 1 models compared: no coloring, no sort symbols — current behavior.
- Spec/docs updates in the same behavior change: `model-comparison` spec
  delta (merged at archive time on this branch), the AGENTS.md manual
  checklist additions and the `kilo-models-compare:v1` shape constraint.

Not breaking: no storage key is added or renamed, `kilo-models-table:v1` is
untouched, the list view is unchanged, and existing stored compare state
loads as today (unsorted).

## Capabilities

### New Capabilities

- none.

### Modified Capabilities

- `model-comparison`: new requirements for min/max value marking and row
  sorting (including the "Models" name sort and the sort-direction cycle),
  and the persistence requirement extended with the sort field in
  `kilo-models-compare:v1` (validated, corrupt → unsorted). The column
  reordering, empty-column, replace, autocomplete and removal requirements
  are unchanged except for the drag-clears-sort and Clear-all-clears-sort
  interactions they gain.

## Impact

- **Code**: `app.js` (compare rendering — `compareRowHtml`/`compareBodyHtml`/
  `renderCompare` — plus a compare sort state, per-row comparable-value
  extraction, min/max marking, sort persistence in `loadCompareState`/
  `saveCompare`, clear-sort/drag/clear-all/add interactions) and
  `styles.css` (green/red marking with bolder weight, sort symbols — dark
  theme only, reusing the existing `--green`/`--red` variables). No
  `index.html` structural change expected (the grid is fully JS-rendered);
  no `serve.py` change.
- **Docs**: AGENTS.md manual-checklist additions and the
  `kilo-models-compare:v1` constraint line, updated with the behavior change.
- **Dependencies**: none — vanilla JS/CSS only (ADR-00003 respected).
- **ADR impact**: **none** — no new, modified or superseded ADR. The
  persistence-shape change is a per-change decision living in this change's
  `design.md`; ADR-00003 (zero dependencies) is unaffected (see design.md).
- **Task tracker**: implements KIL-3. Checked Tuff for related open work:
  KIL-3 is the only open task in the project — nothing to duplicate or cite
  beyond the task itself.
- **Verification**: Tier 2 feature-level (new logic + cross-cutting
  interactions): syntax checks, the affected manual-checklist items plus the
  new ones, `docker compose up --build` smoke test, `openspec validate`.

## Out of scope

- Description and modality rows: no coloring, no sort symbol.
- `discount`: never colored, never sortable (a percentage, not a price).
- New localStorage keys (only the existing `kilo-models-compare:v1` gains a
  field).
- List-view changes of any kind (its sort/filter/tooltip behavior is
  unchanged).
- Light theme or theme toggle (dark theme only).
- Sorting of empty columns, the `+` column or the drop slot.
