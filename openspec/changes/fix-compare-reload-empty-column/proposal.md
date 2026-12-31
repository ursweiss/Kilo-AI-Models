# Proposal — Compare view: the empty search column follows the comparison state (KIL-4)

## Why

The compare view's empty search column is the "add a model" affordance. Today
it re-appears on every page load even while models are being compared: the
empty-column count is initialized to `COMPARE_EMPTY_DEFAULT = 1` at boot and
never persisted (`kilo-models-compare:v1` stores only `{ids, view, sort}`), so
a user who left the view with models and no search column — filled the last
empty column, or removed it with `×` — gets the search column back after a
reload. The restored view must follow one rule: **the empty search column is
shown only when no model is being compared.** That aligns the implementation
with the spec the compare view already carries ("When no model is selected,
the grid SHALL show one empty column") plus the maintainer-approved live rule
for removing the last model column. This is the approved scope contract of Tuff
task **KIL-4** (refined and approved by the maintainer on 2026-12-31; the task
description is the contract this change implements exactly).

## What Changes

- **Reload derivation**: on load, the initial empty-column count is derived
  from the persisted ids — `ids.length === 0 ? 1 : 0`. The
  `kilo-models-compare:v1` shape stays unchanged: **no new persisted field,
  no new localStorage key**.
- **Empty-comparison invariant** (live rule, maintainer decision): whenever
  the comparison becomes empty — removing the last model column with the
  header `×`, removing the last model via the list-view toggle, saved ids
  dropped as ghosts after the fetch (all saved ids unknown), or Clear all —
  the one empty search column is shown.
- **List-add retires the empty columns** (maintainer decision, revised
  2027-01-01): adding a model via the list-view toggle removes every empty
  search column — the session result matches the reload state (model
  columns and the `+` column only). Filling a column through its search
  field keeps its existing behavior: the fill consumes that column.
- **`+` focuses the new search field** (maintainer request, 2027-01-01):
  clicking `+` appends an empty column and moves focus to its search
  field — saving one click. The suggestion popup opening on focus is the
  existing focus behavior, unchanged.
- **`+` columns stay session-only**: empty columns added via `+` do not
  survive a reload — unchanged semantics, now explicit and spec-covered.
- **Docs in the same commit**: the AGENTS.md "Compare grid scaffold" manual
  checklist item is reworded (it describes the old always-show behavior); the
  `model-comparison` spec delta merges into `openspec/specs/` at archive time
  on this branch (spec-drift rule).

Not breaking: no storage key is added or renamed, `kilo-models-table:v1` is
untouched, the list view itself is unchanged (the toggle's effect on the
compare view is the rule above), existing stored state loads as today (the
reload behavior is exactly what this change fixes), and every other compare
interaction — `+`, `×`, Clear all, replace-in-place, drag/keyboard
reordering, row sorting, min/max marking — is unchanged.

## Capabilities

### New Capabilities

- none.

### Modified Capabilities

- `model-comparison`: the requirement "Empty columns, add and clear controls"
  gains the reload-derivation rule and the invariant that an empty comparison
  — from any path, including ghost-id drop after load — shows exactly one
  empty search column; new scenarios cover reload with and without compared
  models, last-model-column removal, session-only `+` columns, and the
  ghost-id edge case. A new requirement, "List-view add removes empty
  columns", states the 2027-01-01 rule: adding a model from the list view
  removes every empty search column. All other requirements of the
  capability are unchanged (including "Comparison persistence" — the stored
  shape does not change).

## Impact

- **Code**: `app.js` only — the compare state's initial empty-column count
  (derived from the persisted ids at boot), the invariant hook at the
  points where the comparison can become empty, and the list-view add's
  empty-column reset (decision 3). No `styles.css`, `index.html` or
  `serve.py` change.
- **Docs**: the AGENTS.md manual-checklist item is reworded in the same commit
  as the behavior change (spec-drift rule).
- **Dependencies**: none — vanilla JS only (ADR-00003 respected).
- **ADR impact**: **none** — no new, modified or superseded ADR. This is a
  state-initialization fix, not a decision that outlives the change; the
  per-change decisions live in this change's `design.md` (ADR-00001).
  ADR-00002 (commits/changelog) and ADR-00003 (zero dependencies) are
  unaffected.
- **Task tracker**: implements KIL-4 (In Progress, Bug). Checked Tuff for
  related open work: **KIL-5** "Max-widths and overflows improvement" (Todo)
  is the only other open task — layout/CSS-related, sequenced after this
  change merges. Cited here as related, non-overlapping work; no KIL-5 scope
  is folded in.
- **Verification**: Tier 1 — single-file change (`app.js`): `node --check
  app.js` plus the affected manual-checklist items via `python3 serve.py`;
  spec + checklist updates in the same commit. No Docker smoke test (no
  `serve.py`/`Dockerfile`/compose change).

## Out of scope

- KIL-5's scope: max-widths, overflows and layout/CSS improvements — a
  separate change, sequenced after this one.
- Any change to the `kilo-models-compare:v1` shape or new storage keys.
- Changing `+` / `×` / Clear all / replace-in-place / reordering semantics —
  they keep their current behavior.
- List-view changes of any kind.
- Persisting the empty-column count — the rule derives it from the ids;
  session-added empty columns are intentionally ephemeral.
- Light theme or theme toggle; dependencies, build steps or ES modules
  (ADR-00003).
