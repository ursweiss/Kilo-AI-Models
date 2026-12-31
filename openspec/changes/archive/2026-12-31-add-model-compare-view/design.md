# Design

## Context

See proposal.md — Why, and the two spec deltas for the requirements. What
shapes the approach is the current code, not new machinery:

- `app.js` is one classic-script IIFE: `MODELS` holds the normalized model
  set, `state` + `loadState`/`saveState` persist `{sortField, sortDir,
  search, age}` under `kilo-models-table:v1`, `render()` rebuilds the table
  from `state` + `MODELS`, and `escapeHtml`/`attr` guard every DOM insertion.
  Formatting helpers (`priceLineHtml`, `extraPricing`, `extraValueText`,
  `formatPerM`, `modList`, `badgesHtml`, `createdNum`, `expiresStr`,
  `formatDate`, `formatContext`) are reusable as-is.
- `index.html` already proves the sticky-in-a-scroll-container pattern
  (`.table-wrapper` + sticky `thead th`), and `styles.css` already has the
  pill-button styling (`.age-filter-buttons`) the switcher must mirror.
- ADR-00003 binds: everything below is hand-rolled vanilla HTML/CSS/JS — no
  package, no build step, no ES module; the `file://` path must keep working.

## Goals / Non-Goals

**Goals:**

- One aligned grid whose rows stay aligned across columns for free (table
  semantics), with sticky field labels, sticky model names and a fixed
  corner cell on both scroll axes.
- Column order as the single source of truth (`compareIds` array), shared by
  both views, persisted under its own key, with the list view's toggle and
  the grid's controls always in sync.
- Mouse + touch drag reordering with a real keyboard alternative.

**Non-Goals:**

- Persisting the active view (contract specifies persistence for the model
  ids only), URL sharing/routing, mobile layout beyond horizontal scroll,
  any change to the list view's combined pricing + `+N` tooltip, the README
  (not in the contract's doc list), and the recommended KI-1 reconciliation.

## Decisions

### 1. In-app view switching: two containers, one shared fetch, shared status boxes

`index.html` gains a **view switcher** in `.app-header` (a flex child at the
right — header keeps `justify-content: space-between`), two pill buttons
**Models** / **Compare** with `data-view`, `aria-pressed` on the active one,
styled with the same CSS as `.age-filter-buttons` (a shared pill-group class
or an extended selector — no duplicated rules). DOM layout becomes:

```
header (+ switcher)
#models-controls   (.controls — search, age filter, status line; hidden in Compare)
#status-area       (loading / error / empty boxes — unchanged position, shared)
#models-view       (main.table-wrapper — hidden in Compare)
#compare-view      (toolbar + grid; hidden by default)
```

`switchView(view)` toggles `hidden` on the containers and the switcher
states, then renders the target view from the already-loaded `MODELS` — no
fetch, so switching is instant and the `file://` path is untouched. The
loading and error boxes stay **view-independent** (one fetch, one data
state); the empty-state box (list-filter driven) is only shown while the
models view is active — `setStatusArea` gains that one condition. The active
view is persisted alongside the comparison (decision 6, `view` field) — the
maintainer's 2026-12-31 gate decision makes a reload return to the same
view.

Alternatives considered:

- **Separate compare page**: adds navigation cost, a second fetch or a
  duplicated one, and breaks "instant, no refetch". Rejected.
- **URL hash routing** (`#compare`): the contract puts sharing via URL out of
  scope. Rejected.
- **Duplicating loading/error boxes per view**: two copies to keep in sync.
  Rejected in favour of the shared `#status-area`.

### 2. The grid is an HTML table with sticky cells

Models as columns, fields as rows is exactly a table's shape: row alignment
across columns, `scope="row"`/`scope="col"` semantics and screen-reader
navigation come for free. Sticky mechanism (the app already uses sticky
`thead` inside a scroll wrapper, so the pattern is proven here):

- `.compare-wrapper { overflow: auto; }` — the scroll container, visually
  transparent (no border, background or shadow): the grid reads as a row of
  independent column boxes on the page background, not one wide slab
  (maintainer gate decision, 2026-12-31). It carries a **full height**
  (`height: calc(100vh - 190px)`), so the autocomplete popup — absolutely
  positioned inside the grid — is never clipped by the wrapper's overflow
  and the wrapper never grows a scrollbar for a hidden popup (same gate
  decision).
- Model-name header row: `thead th { position: sticky; top: 0; z-index: 2; }`.
- Field labels: `tbody th[scope="row"] { position: sticky; left: 0; z-index: 1; }`.
- Corner cell: sticky top **and** left, `z-index: 3`.
- Opaque backgrounds (`--surface-2` header, `--surface` labels and cells) so
  scrolled content never shows through.
- `border-collapse: separate` with per-cell borders — collapsed borders
  vanish from sticky cells while scrolling (known pitfall); `border-spacing`
  carries the small horizontal gap between the column boxes (zero vertically,
  so a column stays continuous inside its box); the list table keeps
  `collapse`, the compare grid uses its own class (`.compare-table`), sharing
  the visual language via the CSS variables. Each column's cells carry the
  box's background and edge borders; rounded ends are CSS-only — top corners
  on `thead th`, bottom corners on `tbody tr:last-child` cells, and a
  `compare-table-empty` class (set while no model column exists, so the body
  is empty) closes the header box on all corners.
- `table-layout: fixed` + `<colgroup>` widths: label column 160 px, each
  model/empty column 280 px (the ~280 px cap — widened on the maintainer's
  gate review so model names breathe), trailing `+` column ~44 px. Fixed
  widths guarantee the cap and keep columns uniform; the wrapper scrolls
  horizontally when the sum exceeds the viewport.
- Column-box sizing (maintainer gate decisions, 2026-12-31): empty and `+`
  columns are full-height cards like the model columns — each spans every
  field row through a single `rowspan` body cell, the `+` column staying
  narrower — and with no model selected a single synthetic body row gives
  every column its header part (`--surface-2`) and body part (`--surface`)
  at a minimal height, so the empty state reads like a populated column
  instead of a thin strip.

Alternatives considered:

- **CSS grid / flex columns**: row alignment across columns becomes manual
  (every cell needs equal height per row) and sticky gets harder; table a11y
  semantics are lost. Rejected — the table gives all three for free.
- **Div-based fake table**: same losses, more code. Rejected.

### 3. Column state machine

`compareIds` (array of model ids, column order) is the single source of
truth; both views derive from it:

- 0 model columns → the grid renders **exactly one empty column** with a
  search field on top (initial state, and the state **Clear all** returns
  to — "removes every column" means every *model* column).
- `+` (trailing column, right of the last column) appends another empty
  column; multiple empty columns may coexist, each with its own search
  field.
- Choosing a model in an empty column replaces that column's slot with the
  id (position preserved); `×` in a header removes that id; Clear all
  empties the array.
- Every empty column carries its own `×` and removes just that empty column
  (the lone empty column with no model selected stays, per the
  one-empty-column rule).
- Clicking a model column's name puts that column into **replacement mode**:
  an autocomplete search field in place at the same position; selecting swaps
  the id in place; a `×` cancels; drag and keyboard reordering are inactive
  while replacement mode is open (maintainer gate decisions, 2026-12-31).
- Every mutation saves `kilo-models-compare:v1` and re-renders the grid;
  the list view's toggle states are refreshed by re-running `render()` —
  the established re-render pattern (same cost as a search keystroke).
  Adding from the list view does **not** auto-switch to Compare (contract is
  silent; staying put is the least surprising).

A compare toolbar inside `#compare-view` shows "N models compared" and the
**Clear all** button (hidden when 0 model columns).

### 4. Reordering: Pointer Events drag + arrow-key alternative

The contract requires mouse **and** touch. HTML5 drag-and-drop does not fire
on touch, so reordering is hand-rolled on **Pointer Events** (mouse/touch/pen
unified, zero dependencies):

- Each model header carries a focusable **grip button** with a static
  six-dot SVG (two columns of three dots), `cursor: grab`, `touch-action:
  none` (so touch drags the column instead of scrolling the page), and an
  `aria-label` naming the column and its position.
- `pointerdown` on the grip → `setPointerCapture`, a small movement
  threshold (~4 px) before drag activates (plain clicks/focus stay clean);
  the dragged header gets a `grabbing` cursor and a reduced-opacity clone
  floats under the pointer (`position: fixed`).
- `pointermove` → move the clone; compute the target insertion index from
  the pointer x against the column boundaries; the grid re-renders live with
  the remaining columns reflowed around the dragged column's slot and a
  semi-transparent slot box marking the drop seam between two columns —
  wider than a hairline, with the other boxes' corner radius, a more
  transparent blue fill and a 2 px accent border, one continuous box across
  header and body. While dragging, the field-row labels (including the
  extra-pricing union) stay stable and the rows keep their pre-drag
  heights, so the grid does not flap (maintainer gate decisions,
  2026-12-31 — the earlier accent edge on the header was removed on review).
- `pointerup` → if the drag activated: move the id in `compareIds` to the
  target index, save, re-render, focus the moved column's grip. If it never
  activated, nothing happens.
- **Keyboard alternative**: with the grip focused, ArrowLeft/ArrowRight move
  the column one position (`preventDefault`), focus follows the moved
  header, and a polite `aria-live` region announces the new position.

Trade-off accepted: no auto-scroll at the scroll-container edges while
dragging (users can drop mid-view and drag again; noted, not built).

Alternatives considered:

- **HTML5 draggable/dragover/drop**: simplest for mouse, dead on touch.
  Rejected — the contract requires touch.
- **A reorder library**: forbidden by ADR-00003. Rejected.
- **Move-left/move-right buttons instead of drag**: keyboard-accessible but
  clunky with many columns and not what the contract asks for; the arrow-key
  alternative covers keyboard users. Rejected as the primary mechanism.

### 5. Autocomplete: ARIA combobox pattern

Each empty column's search field is a combobox: input `role="combobox"` with
`aria-expanded`, `aria-controls` and `aria-activedescendant`; popup
`role="listbox"` below the field (max-height + `overflow-y: auto`), items
`role="option"`.

- Opens on focus and on input; an empty query lists all models (name
  ascending); typing filters by case-insensitive substring across
  name/id/description — the same predicate the list search uses — and
  **already-compared ids are excluded** from every popup.
- ArrowDown/ArrowUp move the active option (scrolled into view), Enter adds
  it, Escape closes the popup without changing the comparison, click adds.
- Selecting replaces the empty column's slot with the model id (decision 3).
- All suggestion text (name, id) goes through `escapeHtml`/`attr`.

### 6. Persistence: second key, same guards

`COMPARE_KEY = "kilo-models-compare:v1"` stores `{"ids":[ … ], "view": …}` —
the model ids in column order plus the active view (the maintainer's
2026-12-31 gate decision persists the view too). `loadCompareState()`
mirrors `loadState()`: try/catch around read+parse, object/shape
validation, non-string entries dropped, duplicates collapsed (first wins),
`view` validated against `models`/`compare` (anything unrecognized →
`models`); anything unrecognized → empty ids. After `MODELS` loads, saved
ids are filtered against the loaded model set (unknown ids dropped, order
preserved) — the contract's "dropped on load". Every `compareIds` mutation
and every view switch writes the key (try/catch-guarded, like `saveState`).
`kilo-models-table:v1` keeps its exact shape and behavior.

Alternative considered: folding compare ids into `kilo-models-table:v1` —
rejected: the contract mandates a separate key, and mixing them risks
corrupting table state for compare-state reasons.

### 7. Row content: reuse the list's formatters

Row order top→bottom: **Description** (full inline text, wrapped cell — the
table stretches the row for all columns, keeping alignment), **Input**,
**Output**, then conditional extra-pricing rows, **Context**, input/output
**modality badges**, **Created**, **Expires** (+ Deprecated badge).

- Extra rows: the union of `extraPricing()` keys across compared models
  (zero discount stays hidden and does not count as "has a value", matching
  the list view), rendered in the same alphabetical-by-label order as the
  `+N` tooltip. Each cell uses the existing `priceLineHtml`-style
  formatting (`$x/M`, dynamic chip, discount %); missing → muted "—".
- Context/modality/created/expires cells reuse `formatContext`, `badgesHtml`,
  `createdNum`/`formatDate`, `expiresStr` + the Deprecated badge markup.
- The list view's combined IN/OUT + `+N` tooltip is untouched (its spec
  requirements stay true).

### 8. List-view compare toggle

A third icon button in each row's `.name-actions`, beside the copy icon:
`data-compare="<id>"`, delegated click handler next to `[data-copy]`. Two
states — not added (outline symbol) and added (accent-filled symbol,
`aria-pressed="true"`, label "Remove … from comparison" vs "Add … to
comparison", name/id escaped). Click toggles membership, saves, and refreshes
both views (decision 3). The added-state styling follows the existing
`.icon-btn.copied` feedback pattern.

### 9. No new or superseding ADR

Consulted `docs/adr/README.md` and all Accepted ADRs, per the config rules:

- **ADR-00003 (zero-dependency vanilla stack)** — binds and covers this
  change: every mechanism above (sticky grid, pointer drag, combobox,
  second storage key) is hand-rolled vanilla HTML/CSS/JS; no dependency,
  build step, bundler or ES module is introduced, and the `file://` path is
  preserved (no new fetch, no module scripts).
- **ADR-00002 (conventional commits)** — unaffected by design; the eventual
  PR title/commit follows it (`feat: …` citing KIL-2).
- **ADR-00001 (OpenSpec planning)** — this change *is* the process it
  mandates.

**No ADR is added or superseded.** The decisions above are per-change
decisions and live in this file; nothing here outlives the change as a
durable architectural decision (the grid, drag and autocomplete are feature
mechanics inside the existing single-page app).

## Risks / Trade-offs

- **Sticky cells lose borders under `border-collapse: collapse`** → the
  compare grid uses `separate` + per-cell borders (decision 2); verify
  visually in both scroll directions during the phase gate.
- **Touch drag competing with page scroll** → `touch-action: none` on the
  grip only (not the whole header, so tapping the header still works) plus
  the activation threshold; verify on a touch device or devtools touch
  emulation.
- **Long descriptions make rows tall** → accepted: the contract requires
  full inline text; the table keeps every column aligned regardless.
- **Full list re-render on every compare change** → same cost as the
  existing search re-render (innerHTML of ≤ a few hundred rows); no virtual
  list needed, and none is allowed by ADR-00003's hand-rolled budget anyway.
- **Autocomplete popup with a large model set** → substring filter +
  max-height/scroll popup; no pagination (gateway counts are small enough).
- **Second localStorage key vs AGENTS.md's "single key" constraint** → the
  maintainer-approved KIL-2 scope adds the key; AGENTS.md's constraint and
  checklist are updated in the same change (tasks phase 5), so docs never
  lag the code.
- **`file://` + localStorage** → available in modern browsers even on
  `file://`; all access is try/catch-guarded either way (decision 6).

## Migration Plan

None needed: the new key starts empty and is written only by the Compare
view; `kilo-models-table:v1`, `serve.py` and the Docker files are untouched,
so there is no data migration, no server change and no deploy step — the
change lands with the page itself. Rollback = revert the commit (stored
compare ids are simply ignored again).

## Open Questions

None — everything above is decided; the remaining unknowns (exact grip SVG
shape, hover/active shades) are cosmetic and resolved during implementation
without touching specs or tasks.
