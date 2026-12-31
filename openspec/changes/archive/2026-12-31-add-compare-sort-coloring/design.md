# Design — Compare row sorting + min/max coloring (KIL-3)

## Context

See proposal.md — Why. The current state that shapes the approach:

- The compare grid is fully rendered by `renderCompare()` in `app.js`: it
  maps `compareIds` (manual column order) → `models`, builds column `entries`
  (model columns, search columns, the drag slot), and renders the header row
  and body via `compareHeadHtml` / `compareBodyHtml` / `compareRowHtml`.
  Field rows are built imperatively top→bottom (Description, Input, Output,
  extra-pricing rows from `compareExtraKeys`, Context, modalities, Created,
  Expires) with per-row heights locked during drags.
- Value helpers already exist and are reused: `numOrNull`, `priceNum`
  (treats `"-1"`/non-finite/negative as null), `createdNum` (`0` → null),
  `expiresStr` (`YYYY-MM-DD` or null), `formatContext`, `priceLineHtml`,
  `extraPricing`/`findExtra`/`extraLabel` (zero `discount` never enters extra
  pricing).
- Compare state: `kilo-models-compare:v1` = `{ids, view}` via
  `loadCompareState`/`saveCompare`, try/catch-guarded with shape validation.
  `compareIds` is the single source of truth for column order.
- The list view already has the sort-symbol pattern to mirror: `<th>` with
  `aria-sort` + a `.sort-indicator` span whose ▲/▼ glyphs come from CSS
  (`styles.css` lines ~349–356).
- Drag-reorder lives in the `pointerdown/pointermove/pointerup/pointercancel`
  handlers on `compareView` plus the ArrowLeft/ArrowRight keydown handler;
  both funnel into `moveCompareColumn(id, targetIndex)`, which splices
  `compareIds` and re-renders. `dragState.active` flips true only after the
  4 px threshold; `dragPreview` + `dragRowHeights` lock the grid during the
  drag.
- Theme variables `--green`/`--red` already exist (used by badges/chips).

## Goals / Non-Goals

**Goals:**

- Mark best/worst defined values per meaningful row (≥ 2 models), with
  ties, undefined and dynamic-price rules exactly per the KIL-3 contract.
- Sort columns by any colored row or by model name, as a persisted overlay
  that never rewrites the stored manual order.
- Keep every existing compare interaction working: drag-reorder,
  replace-in-place, Clear all, empty-column state machine, sticky header and
  label column, listbox popups, list-view toggle.

**Non-Goals:**

- No changes to the list view, `serve.py`, `index.html` structure, the
  storage keys, or anything outside `app.js` / `styles.css` / docs.
- No sorting of empty columns, the `+` column or the drop slot.

## Decisions

### 1. Row-key vocabulary and per-row comparable value extraction

A single `SORT_FIELDS` list names every sortable row; each field maps to an
extraction function returning a comparable value or `null` (undefined):

| Field (stored key) | Value | Notes |
| --- | --- | --- |
| `name` | model name (fallback id), lowercased string | the "Models" corner sort |
| `input` / `output` | `priceNum(pricing.prompt / .completion)` | `null` for missing, `"-1"`, non-finite |
| `request`, `image`, `web_search`, `internal_reasoning`, `input_cache_read`, `input_cache_write` | `priceNum(findExtra(m, key).raw)` | raw pricing keys — the extra rows map 1:1 to them |
| `context` | `numOrNull(context_length)` | |
| `created` | `createdNum(model)` | unix seconds, `0`/invalid → null |
| `expires` | `expiresStr(model)` as an ISO string | ISO `YYYY-MM-DD` compares lexicographically; no parsing needed |

`discount` is never a sort field and never colored. A row whose field is not
in `SORT_FIELDS` gets no extraction, no symbol, no marking — Description and
modality rows stay out by construction.

*Alternative rejected:* deriving values from the rendered cell text — parsing
display strings back to numbers is fragile and duplicates the helpers above.

### 2. Min/max marking rules

For each colored row with ≥ 2 models: extract values, collect the defined
ones, compute min and max. Mark every cell whose value equals the min
("worst" per the row's quality direction — see decision 3) red and every cell
equal to the max ("best") green; **ties mark every sharing cell**. All-equal
defined values (min === max): every defined cell is marked green only — a
cell cannot be both colors, and "best" is the contract's primary marking
(maintainer-confirmed at plan review, 2026-12-31). All-undefined rows: nothing marked. Undefined values
(missing key, "—"/"unknown", dynamic `-1` via `priceNum`) are never marked
and never count toward min/max. Discount row: never marked.

Marking is applied at render time by passing a per-model mark
(`"best"`/`"worst"`/`null`) into the row builders; `compareRowHtml` puts the
mark as a class on each `<td>` (`compare-best` / `compare-worst`). CSS:
`color: var(--green)` / `var(--red)` plus `font-weight: 600` — bolder than
unmarked values, dark theme only (no light variant exists). The Expires row's
Deprecated badge keeps its own badge styling; the class colors the cell text.

### 3. Direction semantics — one "best-first" order per row

Each sortable field has a quality direction: for prices best = smallest
(value ascending); for Context, Created, Expires best = largest/latest
(value descending); for `name` ascending = A→Z. Sorting **ascending puts the
green (best) cells first**, descending the red (worst) first. Implementation:
one comparator per field (`bestFirst: true|false` flips the raw comparison),
then:

- Defined vs undefined: ascending places undefined **after** all defined
  values; descending places them **first** (with the red group) — matching
  the contract's "green-first when ascending, red-first when descending".
- Ties (equal values, or both undefined): **model name ascending, always** —
  so descending is *not* a plain reverse of ascending.
- The sort reorders a **copy** of the model list; `compareIds` is never
  touched by sorting.

### 4. Sort as a persisted overlay — storage shape and fallback

`kilo-models-compare:v1` becomes `{ids, view, sort}` where `sort` is
`{field: <SORT_FIELDS key>, dir: "asc"|"desc"}` or `null` when unsorted:

```json
{"ids":["a","b"],"view":"compare","sort":{"field":"input","dir":"asc"}}
```

- `saveCompare` writes the field always (`null` when no sort).
- `loadCompareState` validates `sort` independently of `ids`/`view`: it is
  kept only when it is an object whose `field` is in `SORT_FIELDS` and whose
  `dir` is `"asc"`/`"desc"`; anything else (unknown field, bad direction,
  wrong shape, absent) → `null` → **unsorted, with ids and view still
  restored**. Fully corrupt values keep today's empty-comparison fallback.
- Old stored values (`{ids, view}` without `sort`) load as unsorted — no
  migration step.
- No new key; `kilo-models-table:v1` untouched. The AGENTS.md constraint
  line describing the compare key's shape is updated in the same commit that
  ships the behavior (spec-drift rule; the `openspec/specs/` merge happens at
  archive time on this branch).

*Alternative rejected:* storing the sort as two flat fields (`sortField`,
`sortDir`) mirroring `kilo-models-table:v1` — a nested object keeps
"no sort" as one `null` and validates as one unit; flat fields would need
two-sided consistency checks.

### 5. Sort application point and interaction with column indices

`renderCompare` applies the sort where it builds `models` from `compareIds`
(a sorted copy, only when ≥ 2 models and the sort's row renders — an extra
pricing row that no compared model has is not rendered, and a sort on it has
no visible effect but is kept in state). All downstream rendering (header,
rows, heights) then follows the sorted order unchanged, because rows keep
their top→bottom order and only cells move.

Two existing index-based interactions need care while a sort is active:

- **Replace-in-place**: `replaceSlotIndex` is a position; with a sorted
  visible order a manual-position index would target the wrong column. The
  design resolves the replacement target **by model id** (store the id, or
  map id → visible index at render), so name-click replacement hits the
  column the user clicked.
- **Grip aria / announcements**: "position N of M" in grip labels and the
  live region reflects the **visible** order while a sort is active (what
  the user sees), switching back to manual positions once the sort is
  cleared.

### 6. Drag and keyboard reordering clear the sort

Any manual reorder dissolves the sort first, then operates in manual-order
space:

- **Drag**: when `dragState.active` flips true (4 px threshold passed), the
  sort clears and `compareIds` keeps the manual order; the preview renders
  from then on in manual order, so `computeDropIndex`/`moveCompareColumn`
  indices stay consistent. A press below the threshold never clears; a drag
  that activates and is then cancelled leaves the sort cleared (the manual
  intent already happened) but moves nothing.
- **Keyboard**: ArrowLeft/ArrowRight on a focused grip clear the sort first,
  then move the column one position in the manual order (existing
  `moveCompareColumn` path); focus and the live-region announcement follow
  as today. The contract names dragging explicitly; arrow keys go through
  the same manual-reorder path, so clearing there is the consistent reading
  (maintainer-confirmed at plan review, 2026-12-31).
- Row heights locked for the drag (`dragRowHeights`) stay valid: sorting
  reorders columns, not rows, so row measurements are order-independent.

*Alternative rejected:* dissolving the sort into the current visible order at
drag start — more intuitive at first glance, but it rewrites `compareIds` on
every drag (including cancelled ones) and breaks the "stored order is the
manual order" invariant mid-gesture.

**This decision touches the existing drag code and is flagged risky in
tasks.md** — it may get its own fresh session.

### 7. Sort controls — symbols, cycle, lifecycle

- Each sortable row header (`<th scope="row">`) and the corner cell get a
  `<button type="button" class="compare-sort-btn" data-compare-sort="<field>">`
  with a right-aligned glyph; the corner cell additionally renders the label
  **"Models"**. Rendered only when ≥ 2 models are compared.
- **Accessibility** mirrors the list view's established pattern: the `<th>`
  carries `aria-sort="ascending|descending|none"`; the button carries an
  `aria-label`/`title` naming the row and the action ("Sort by Input —
  cheapest first"); the glyph span is `aria-hidden`. Buttons are natively
  keyboard-operable (Tab + Enter/Space). No new ARIA or DOM API is
  introduced — the same `aria-sort` + indicator pattern the list view uses
  since the sort feature shipped.
- The neutral state renders a visible up/down glyph (⇅) so every sortable
  row carries a symbol; the active row's glyph is ▲/▼ per direction
  (maintainer review, 2026-12-31).
- Clicking the button **cycles the active row** through `asc → desc →
  none` (maintainer decision, 2026-12-31, replacing the earlier
  direction-toggle + separate clear-sort ×); activating a **different**
  row's button replaces the sort and starts at `asc` (only one active row
  at a time — the previous symbol returns to its neutral state). `none`
  sets `sort = null`: one control carries both sorting and clearing, and
  the symbol's click target never moves beside a second button.
- **Clear all** (`clearCompare`) sets `sort = null` alongside emptying
  `compareIds`.
- **Adding a model** (autocomplete selection or list-view toggle) needs no
  special code: `refreshCompare` → `renderCompare` re-applies the active sort
  as soon as the model joins, satisfying "re-sort on model add".
- Removing a column (×) does **not** clear the sort; with ≤ 1 model the
  symbols simply do not render, and the sort re-applies when a second model
  is added (consistent with "cleared only by explicit clear actions").
- The sort is saved on every change through the existing `saveCompare` call
  path (`refreshCompare`), so persistence needs no new save site.

*Alternative rejected:* a separate clear-sort × button beside the active
row's symbol — implemented first, then removed at maintainer review
(2026-12-31): its placement next to the symbol made the second click of a
direction toggle land on the × and clear the sort, and one control doing
both jobs is simpler.

### 8. ADR impact — none

Per `openspec/config.yaml` and `docs/adr/README.md`: **no new or superseding
ADR is required.** The storage-shape change (`kilo-models-compare:v1` gains a
`sort` field) is a per-change decision that lives in this `design.md`
(ADR-00001: per-change decisions stay in the change's design); it does not
outlive the change as a durable architectural decision. ADR-00003
(zero-dependency vanilla stack) is unaffected — everything here is hand-rolled
vanilla JS/CSS. ADR-00002 (commits/changelog) is unaffected.

**Context7:** no lookup needed — the change introduces no library, framework
or external API. Every primitive used (DOM rendering, `localStorage`
try/catch, `aria-sort`, CSS custom properties) is already used by this
codebase, and the sort-symbol pattern is copied from the existing list-view
implementation rather than newly grounded.

## Risks / Trade-offs

- **[Drag-clears-sort touches the existing pointer-drag handlers]** →
  flagged risky in tasks.md (own phase, own fresh session if needed); the
  clear happens exactly once at `dragState.active` flip, before any preview
  re-render, so index math stays in one order space; the existing manual
  checklist's drag items are re-run verbatim.
- **[Replace-in-place targets the wrong column while sorted]** → decision 5
  resolves the replacement target by id; the manual checklist's
  column-replacement items are re-run with a sort active.
- **[All-equal row marking was a judgment call]** → green-only marking
  (decision 2), confirmed by the maintainer at plan review (2026-12-31);
  behavior is one branch in the marking computation, cheap to flip.
- **[Keyboard-clears-sort extends the contract wording]** → same manual
  reorder path as drag (decision 6), confirmed by the maintainer at plan
  review (2026-12-31); without it, arrow moves would be visually overwritten
  by the re-sort, which is worse than the contract's silence.
- **[Sort on a non-rendered extra row is invisible]** → kept in state per
  decision 5; the symbol reappears with its row when a model with that key is
  added. Documented behavior, not a bug.
- **[Heights/flapping during drag]** → unaffected: sorting moves columns,
  not rows; `dragRowHeights` remains valid. Re-verified in the manual
  checklist drag items.

## Migration Plan

None. Old stored compare state (`{ids, view}`) loads as unsorted; no data
move, no version bump of the key (the key's shape is extended additively and
the loader is shape-validating). Rollback = revert the commit; a rollback
client reading a `{ids, view, sort}` value simply ignores `sort` (its loader
validates known fields only) — no crash forward or backward.
