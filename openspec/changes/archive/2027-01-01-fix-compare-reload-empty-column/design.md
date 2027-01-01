# Design — Compare view: empty search column follows the comparison state (KIL-4)

## Context

See proposal.md — Why. The current state that shapes the approach (line
references into `app.js`, verified 2026-12-31):

- `emptyColumns` (the count of empty search columns) is initialized at boot
  to `COMPARE_EMPTY_DEFAULT = 1` (lines 127–135) and **never persisted** —
  `kilo-models-compare:v1` stores only `{ids, view, sort}`
  (`loadCompareState` lines 90–114, `saveCompare` lines 146–152). `renderCompare`
  emits `emptyColumns` search columns after the model columns (lines
  1066–1068).
- The common path to the bug: 0 models + 1 empty → `selectCompareModel`
  pushes the id and decrements `emptyColumns` (lines 1271–1272) → 1 model +
  0 empty → reload → boot re-initializes `emptyColumns` to 1 → the search
  column is back.
- `compareIds` mutation sites (complete set): boot (133), `clearCompare` →
  `[]` (685, resets `emptyColumns` to the default — lines 684–690),
  `toggleCompare` push/splice (1128–1129, list-view toggle), `removeCompare`
  splice (1140, header `×`), `filterCompareIds` reassignment (1171–1175,
  drops ids unknown to the loaded model set — called **only** from the fetch
  callback, line 1822), `selectCompareModel` replacement splice (1266,
  in-place swap) and push (1271), `moveCompareColumn` splice/splice (1333–
  1334, drag/keyboard reorder — length-preserving).
- `refreshCompare()` (lines 1163–1167) — save + render both views — is the
  chokepoint every `compareIds` mutation flows through ("Every compareIds
  mutation saves and refreshes both views through the established re-render
  pattern", line 1161). `removeEmptyColumn` (1289–1293) already guards the
  lone empty column with no models.
- The compare grid renders only after the fetch resolves (`init()` calls
  `renderCompare` in the `.then`, line 1824); `switchView` can render it
  during loading (line 668), but with `MODELS = []` no saved id resolves to
  a column either way — the loading box is what the user sees pre-fetch.

## Goals / Non-Goals

**Goals:**

- The restored empty-column state is a pure function of the persisted ids:
  `ids.length === 0 ? 1 : 0`.
- An empty comparison — from **any** path (boot, header `×`, list-view
  toggle, ghost-id drop, Clear all) — always shows its add affordance: at
  least one empty search column, session-added `+` columns included
  (decision 2).
- A list-view add lands on the reload state: adding a model via the
  list-view toggle removes every empty search column (decision 3).
- Every other compare interaction behaves byte-identically; the storage
  shape is untouched.

**Non-Goals:**

- No change to `+` / `×` / Clear all / replace-in-place / reorder / sort /
  min-max semantics; no list-view change; no `styles.css`, `index.html` or
  `serve.py` change.
- No new persisted field or localStorage key (contract hard limit).
- No KIL-5 scope (max-widths / overflows / layout).

## Decisions

### 1. Derive the initial count at boot from the persisted ids

Replace the boot initialization `var emptyColumns = COMPARE_EMPTY_DEFAULT;`
(line 135) with a derivation from the loaded state:

```js
var emptyColumns = compareStored.ids.length === 0 ? COMPARE_EMPTY_DEFAULT : 0;
```

The persisted ids are the only restored comparison state, so the restored
empty-column state is fully determined by them — persistence of the count
would be redundant (and is forbidden by the contract). `COMPARE_EMPTY_DEFAULT`
keeps its meaning: the count for an empty comparison.

*Alternatives rejected:* keeping the constant default (the bug itself);
persisting the count (new field/key — contract violation, and redundant);
deriving once at boot with no invariant afterwards (breaks on the ghost-id
edge — decision 2).

### 2. Maintain the empty-comparison invariant at the points where the comparison becomes empty

Add one small helper — call it `ensureEmptyColumn()`:

```js
// The empty search column is shown only when no model is compared: an empty
// comparison never renders without its add affordance.
function ensureEmptyColumn() {
  if (compareIds.length === 0 && emptyColumns === 0) {
    emptyColumns = COMPARE_EMPTY_DEFAULT;
  }
}
```

Call it at exactly the two places that are not already covered:

1. **Inside `refreshCompare()`, before rendering** — the chokepoint every
   `compareIds` mutation flows through. This covers `removeCompare` (header
   `×`), `toggleCompare` (list-view toggle, both add and remove) and any
   future mutation path with one call site. `clearCompare` keeps its explicit
   reset to the default (already correct; the invariant is a no-op after it).
2. **After `filterCompareIds()` in the fetch callback** (line 1822) — the
   ghost-drop path is the one mutation site that does **not** flow through
   `refreshCompare`. If every saved id is unknown to the loaded model set,
   `compareIds` becomes `[]` after the fetch while a boot-time one-shot
   derivation would have set the count to 0 (ids were non-empty at boot) —
   the helper restores the one empty search column, so the rule holds on the
   loaded state, not just the stored one.

The mutation sites that only grow or preserve `compareIds`
(`selectCompareModel`, replacement splice, `moveCompareColumn`) need no
call: the invariant's condition is false there, and the existing
`emptyColumns`-decrement in `selectCompareModel` (filling an empty column
consumes it) stays as is.

The semantics are **"ensure at least one", not "set exactly one"**: session-
added `+` columns survive the last model's removal (e.g. 1 model + 2 empty
via `+`, remove the model → 0 models + 2 empty — the user's session state is
kept; the rule guarantees the add affordance exists, not a count). This also
matches the existing `removeEmptyColumn` guard, which never lets an empty
comparison drop below one column.

Both judgment calls raised at report time — hooking the invariant in
`refreshCompare` so the list-view toggle-removal path gets the live rule
alongside the header `×`, and the "at least one" semantics above — were
confirmed by the maintainer at plan review, 2026-12-31.

*Alternatives rejected:* enforcing at render time inside `renderCompare`
(`if (compareIds.length === 0) …`) — `renderCompare` must stay a pure
projection of state; mutating state in the renderer hides divergence and
complicates the `+`/`×` state machine; hooking `removeCompare` and
`toggleCompare` individually — duplicates the call and misses future paths
that `refreshCompare` would otherwise cover for free.

### 3. A list-view add retires every empty search column (revised 2027-01-01)

The invariant (decision 2) fires when the comparison **becomes empty**. The
add direction is ruled too, by maintainer decision 2027-01-01 — revising
the plan-review decision of 2026-12-31, which left shown empty columns
untouched: **adding a model via the list-view toggle sets the empty-column
count to 0.** Every empty search column is removed — the grid holds the
model columns and the trailing `+` column only, exactly the state a reload
would restore (the boot derivation yields 0 whenever the ids are
non-empty). The maintainer reported the leftover derived column reading as
a bug — the session state must match the reload state — and made the
removal unconditional: all empty columns go, including any added via `+`.

Implementation: in `toggleCompare`'s add branch (the `push` path), set
`emptyColumns = 0` before `refreshCompare()`. The remove branch, the
`ensureEmptyColumn` invariant, `selectCompareModel` and
`removeEmptyColumn` are unchanged.

Boundary — the autocomplete path keeps its existing behavior: filling a
search column consumes that column (`selectCompareModel`'s decrement); any
other empty columns shown are the user's explicit `+` session state and
stay. With one empty column (the derived one) the autocomplete fill already
lands on the reload state; only multi-empty-column sessions keep columns a
reload would drop — the accepted `+` session-only semantics (scenario
"Plus-added columns are session-only"). Maintainer-approved with the
revision, 2027-01-01.

*Alternatives rejected:* consuming a single empty column per list-add
(mirroring the autocomplete fill) — leaves the multi-column case and the
reload asymmetry the maintainer reported; retiring empty columns only on
the empty→non-empty transition — a second rule branch for the same visible
result; leaving the count untouched (the 2026-12-31 decision) — the
reported bug itself.

### 4. No persistence change

`loadCompareState` / `saveCompare` and the `{ids, view, sort}` shape are
untouched; no new key; `kilo-models-table:v1` untouched. The derivation
(decision 1) makes the count a pure function of the ids, so nothing new needs
to be stored. `ensureEmptyColumn` mutates only the in-memory `emptyColumns`
— never persisted, never saved.

### 5. ADR impact — none

Per `docs/adr/README.md` and `openspec/config.yaml`: **no new or superseding
ADR is required.** This is a state-initialization fix — a per-change decision
that lives in this `design.md` (ADR-00001: per-change decisions stay in the
change's design; an ADR is only for decisions that outlive the change).
ADR-00003 (zero-dependency vanilla stack) is unaffected — everything here is
hand-rolled vanilla JS. ADR-00002 (commits/changelog) is unaffected.

**Context7:** no lookup needed — the change introduces no library, framework
or external API; every primitive (`localStorage` try/catch, the render
pipeline) is already used by this codebase.

### 6. Docs land with the behavior change

The AGENTS.md "Compare grid scaffold" manual-checklist item describes the old
always-show behavior and is reworded in the implementation commit that ships
the fix (spec-drift rule); the "Column replacement" item's "the lone empty
column with no models stays" stays valid. The `model-comparison` spec delta
merges into `openspec/specs/` at archive time on this branch.

### 7. `+` focuses the new column's search field (maintainer request, 2027-01-01)

Clicking `+` appends an empty column and moves focus to that column's
search field — it saves one click and lets the user type immediately.
Implementation: after `renderCompare()` in the `+` click handler, focus the
last `.compare-search-input` in the head row — empty columns render after
the model columns, so the last one is the new column. Focusing fires the
existing focusin handler, so the new field's suggestion popup opens exactly
as it would on any focus — no new popup logic; a popup open on another
field closes first (existing behavior).

*Alternatives rejected:* focusing inside `renderCompare` whenever an empty
column appears — the wrong trigger: focus should move on the explicit `+`
action only, not on reloads, removals or any other re-render.

## Risks / Trade-offs

- **[Invariant runs on every `refreshCompare`, incl. sort toggles and
  no-op paths]** → the condition is false whenever `compareIds` is
  non-empty; with an empty comparison the sort symbols do not render (≥ 2
  models gate), so no UI path triggers it there — and if it ever did,
  restoring the one empty column is exactly the rule. Harmless by
  construction.
- **[Ghost-drop path bypasses `refreshCompare`]** → decision 2's explicit
  call after `filterCompareIds` covers it; the spec scenario "Saved ids
  unknown to the model set restore an empty comparison" pins the behavior.
- **["At least one" leaves > 1 empty column after the last model's
  removal]** → intended: session-added `+` columns belong to the user; the
  rule guarantees the add affordance, not a count. Consistent with the
  `removeEmptyColumn` guard and the spec scenarios.
- **[Pre-fetch transient with the Compare view active]** → during loading no
  saved id resolves to a column either way (`MODELS = []` — same as today);
  the loading box is what the user sees, and the post-fetch render is the
  contract. The boot derivation uses pre-filter ids; the post-fetch helper
  re-checks the loaded state.
- **[Shared state touched by drag/sort/persistence]** → the invariant only
  ever changes `emptyColumns`, and only when the comparison is empty; drag,
  sort and persistence operate on model columns and the stored shape. The
  existing manual-checklist compare items are re-run in verification.
- **[List-add clears `+` columns too]** → intended: the 2027-01-01
  maintainer decision removes every empty column unconditionally, so the
  session result always matches the reload state; the `+` button still
  re-adds columns on demand.

## Migration Plan

None. No data moves and no storage-shape change — old stored state loads as
today except for the fixed empty-column derivation. Rollback = revert the
commit; no forward/backward storage hazard (the shape is unchanged, so a
rollback client reads the same `{ids, view, sort}` value).
