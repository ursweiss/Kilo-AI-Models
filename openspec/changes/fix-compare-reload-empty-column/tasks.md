# Tasks — fix-compare-reload-empty-column (KIL-4)

Verification tier: **Tier 1 — small/local** (single-file change: `app.js`;
no `serve.py`/`Dockerfile`/compose change, so no container smoke test).
There is no test framework: the AGENTS.md manual validation checklist is the
suite — "tests passing" means the affected items pass via `python3 serve.py`.
Each phase is a quality-gate unit — work its tasks, run its verification,
post the gate report, wait for maintainer approval (docs/development.md
step 3).

Reference: `proposal.md` (what/why), `specs/model-comparison/spec.md`
(behavior contract — the modified "Empty columns, add and clear controls"
requirement and its scenarios), `design.md` (decisions 1–6; the derivation
point and the invariant hook are settled there; the two judgment calls —
decisions 2–3, the toggle-removal generalization and the "at least one"
semantics — were confirmed by the maintainer at plan review, 2026-12-31,
and the plan is approved). Decision 3 was revised on 2027-01-01 by
maintainer decision: a list-view add removes every empty search column
(task 1.4); the 2026-12-31 "adding leaves shown empty columns untouched"
clause is superseded. Decision 7 was added on 2027-01-01 at the
maintainer's request: `+` focuses the new column's search field (task 1.5).

## 1. Implement the fix and land its docs — one commit

- [x] 1.1 Derive the initial empty-column count at boot (design decision 1):
  replace `var emptyColumns = COMPARE_EMPTY_DEFAULT;` (app.js line ~135) with
  `var emptyColumns = compareStored.ids.length === 0 ? COMPARE_EMPTY_DEFAULT : 0;`
  — the restored empty-column state becomes a pure function of the persisted
  ids; `loadCompareState`/`saveCompare` and the `{ids, view, sort}` shape are
  untouched (design decision 4). Verify: `node --check app.js` passes; with
  ≥ 1 model compared (no empty column) a reload shows no search column and
  models/order/sort are intact; with an empty comparison (fresh, or after
  Clear all) a reload shows exactly one empty search column.
- [x] 1.2 Add the `ensureEmptyColumn()` helper and its two call sites (design
  decision 2): the helper restores `COMPARE_EMPTY_DEFAULT` when
  `compareIds.length === 0 && emptyColumns === 0`; call it inside
  `refreshCompare()` before rendering (covers `removeCompare` — the header
  `×` — and `toggleCompare`, the list-view toggle, and any future mutation
  path) and after `filterCompareIds()` in the fetch callback (the ghost-drop
  path). `clearCompare` keeps its explicit reset; `selectCompareModel`'s
  decrement and the `removeEmptyColumn` lone-column guard stay as is
  (design decisions 2–3). Verify: `node --check app.js` passes; removing the
  last model column with the header `×` shows the one empty search column
  (same via the list-view toggle); removing the last model via the toggle
  while a `+`-added empty column is shown keeps that column; adding a model
  via the toggle while an empty column is shown leaves it untouched; with all
  saved ids unknown to the loaded model set, the loaded empty comparison shows
  exactly one empty search column.
- [x] 1.3 Reword the AGENTS.md "Compare grid scaffold" manual-checklist item
  (design decision 6): it describes the old always-show behavior — reword it
  to the new rule (the empty search column is restored only when no model is
  compared; removing the last model column shows the one empty search column;
  `+`-added columns are session-only) and add the reload/last-column-removal
  acceptance points from the KIL-4 contract. The "Column replacement" item's
  "the lone empty column with no models stays" stays valid — leave it. Land
  1.1–1.3 in **one commit** with the behavior change (spec-drift rule),
  conventional subject citing KIL-4. Verify: the reworded item is present in
  AGENTS.md and maps to a spec scenario in the delta; `git show --stat` shows
  `app.js` + `AGENTS.md` in the same commit.
- [x] 1.4 List-view toggle add removes every empty search column (revised
  design decision 3, maintainer decision 2027-01-01 — supersedes the
  "adding leaves shown empty columns untouched" clause of the 2026-12-31
  plan review): in `toggleCompare`'s add branch set `emptyColumns = 0`
  after the push, so the session result matches the reload state — model
  columns + the trailing `+` column, no search columns; the remove branch,
  `ensureEmptyColumn`, `selectCompareModel`'s fill-consumes-one and
  `removeEmptyColumn`'s guard stay as is. Reword the AGENTS.md "Compare grid
  scaffold" clause "adding a model while an empty column is shown leaves it
  untouched" to the new rule. Verify: `node --check app.js` passes; empty
  comparison (one derived or two `+` columns) → list-view toggle add → no
  search column, model column(s) + `+` column only; the same grid after a
  reload; models present + one `+` column → toggle add → the `+` column is
  removed; toggle-removing the last model afterwards → the one empty search
  column returns; autocomplete fill still consumes the column it fills.
- [x] 1.5 `+` focuses the new column's search field (maintainer request,
  2027-01-01 — rides KIL-4 per the maintainer; design decision 7): after
  `renderCompare()` in the `+` click handler, focus the last
  `.compare-search-input` in the head row — the popup opening on focus is
  the existing focusin behavior, no new popup logic. Reword the AGENTS.md
  "Compare grid scaffold" clause "`+` appends another empty column" to
  include the focus. Land 1.5 + the AGENTS.md reword in one commit
  (conventional subject citing KIL-4). Verify: `node --check app.js`
  passes; clicking `+` focuses the new column's search field
  (`document.activeElement` is the new input) and a focusin on the focused
  field renders its suggestions; every other `+` behavior (column count,
  session-only) is unchanged.

Verify: `node --check app.js` clean; the manual checks named in tasks
1.1–1.5 pass via `python3 serve.py`; console clean; each behavior change
lands with its AGENTS.md checklist update (spec-drift rule), artifact
revisions in separate `docs(openspec)` commits.

## 2. Verification — affected and regression items

Integration checks only — the implementation phase landed its own docs and
per-task verification.

- [ ] 2.1 Run the affected manual-checklist items via `python3 serve.py`
  (Tier 1): the reworded "Compare grid scaffold" item; "Column replacement"
  (replace-in-place, cancel, the lone empty column stays); "Comparison
  persistence" (reload restores columns in saved order; unknown ids dropped
  with the rest keeping order; corrupt state → empty comparison with one
  search column, no crash); "List-view compare toggle" (toggle state correct
  after compare changes; add/remove paths incl. last-column removal);
  `file://` mode still opens with a friendly error state and the compare
  view still switches and renders there. Verify: every item passes; console
  clean.
- [ ] 2.2 Regression: re-run the full existing compare checklist set —
  `+`/`×`/Clear all, empty-column removal guard, header remove, autocomplete
  (open/filter/keyboard/mouse/Escape), column reordering (drag + keyboard +
  drop seam), row sorting (cycle, single active sort, re-apply on add),
  min/max coloring, independence from list filters — plus `node --check
  app.js` and `python3 -m py_compile serve.py`. Verify: every existing item
  still passes verbatim; the stored `kilo-models-compare:v1` value and shape
  (`{ids, view, sort}`) are unchanged by any compare operation.

Verify: 2.1–2.2 all green; the branch is ready for commit/PR (coordinator
owns those approval points).

## Workflow follow-up

- Archive the change on the branch with `openspec-archive-change` (after the
  maintainer approves the gate reports): the `model-comparison` spec delta
  merges into `openspec/specs/model-comparison/spec.md` (spec-drift rule —
  specs record the shipped behavior), the change moves to
  `openspec/changes/archive/`. Run `openspec validate
  fix-compare-reload-empty-column --strict` before archiving.
- No ADR was added or superseded (design decision 5) — `docs/adr/README.md`
  needs no update at archive time.
