# Proposal

## Why

The gateway serves hundreds of LLM models, and the list view shows them one
row at a time — comparing a few candidates (pricing shape, context,
modalities, deprecation) means scanning rows repeatedly and remembering
differences across them (Tuff KIL-2). A **Compare** view that lays selected
models side by side in an aligned grid turns that into a single glance. The
maintainer has approved the scope contract for this in KIL-2's description
(2026-12-31); this change implements it.

## What Changes

- Add a **Compare view** beside the existing Models list view, switched by a
  **Models / Compare switcher** at the top right of the header (styled like
  the release-age filter buttons, `aria-pressed` on the active one). Switching
  is an in-app toggle in the single `index.html` — instant, no refetch; the
  `file://` path stays intact.
- The Compare view renders an **aligned grid**: models are columns, fields
  are rows; field labels live in a sticky left column and model names in a
  sticky top header row (each header carries name, free/paid dot, id and a
  `×` remove control); columns are capped at ~280 px and scroll horizontally.
- **Row content**: full-text inline description; pricing split into one row
  per key (Input and Output always; Request, Image, Web search, Internal
  reasoning, Input cache read, Input cache write and Discount as rows only
  when at least one compared model has a value); context, input/output
  modality badges, created, expires + Deprecated badge. The list view keeps
  its combined IN/OUT pricing + `+N` tooltip unchanged.
- **Adding models**: an autocomplete search field per empty column (mouse +
  keyboard, already-compared models excluded), and a new **per-row compare
  symbol** in the list view beside the copy icon (toggle add/remove, reflects
  added state). One column per model — duplicates prevented. Columns
  **reorder by dragging** the header (mouse and touch, six-dot grip,
  grab/grabbing cursors) with a keyboard-accessible alternative; a **Clear
  all** button removes every column.
- **Persistence**: the selected model ids (in column order) and the active
  view persist under a **new** localStorage key `kilo-models-compare:v1`
  (`{ids, view}`), try/catch-guarded; ids unknown to the loaded model set are
  dropped on load. `kilo-models-table:v1` is untouched. (The active view was
  added to the scope by the maintainer's 2026-12-31 gate review.)
- **Docs**: AGENTS.md updated in the same change — the persistence constraint
  (a second localStorage key) and the manual validation checklist (new
  Compare-view items). No dependencies, no build step, no framework
  (ADR-00003); everything is hand-rolled vanilla HTML/CSS/JS.

No breaking changes.

## Capabilities

### New Capabilities

- `model-comparison`: the Compare view's behavior — the Models/Compare view
  switcher, the aligned grid with sticky field labels and sticky model-name
  headers, split pricing rows with conditional extra keys, adding models
  (per-column autocomplete + the list-view toggle's compare side), column
  reordering (pointer drag + keyboard alternative), Clear all, persistence
  of the column order under `kilo-models-compare:v1`, and independence from
  the list view's search/age filters.

### Modified Capabilities

- `models-table`: one requirement added — a per-row **compare toggle** beside
  the copy icon in each list row: it adds the model to the comparison,
  reflects the added state, and removes it when clicked again. Everything
  else the list view does (combined pricing + `+N` tooltip, sorting, search,
  age filter, copy, persistence under `kilo-models-table:v1`) is unchanged.

## Impact

- **Files**: `index.html` (view containers + switcher), `app.js` (compare
  logic), `styles.css` (grid/sticky/switcher styles), `AGENTS.md`
  (persistence constraint + manual validation checklist), this change folder
  (proposal, two spec deltas, `design.md`, `tasks.md`). Archiving merges the
  deltas into `openspec/specs/` on the feature branch.
- **APIs / dependencies**: none. The app keeps its single fetch of
  `/api/v1/models`; Compare renders from the same in-memory model set. No
  package, build step, bundler or ES module is added (ADR-00003).
- **Persistence**: the app gains a second localStorage key,
  `kilo-models-compare:v1`. AGENTS.md currently says "the single localStorage
  key `kilo-models-table:v1`" — the maintainer-approved KIL-2 scope adds the
  second key, and AGENTS.md is updated in the same change; the table key's
  shape and behavior stay exactly as they are.
- **ADR impact: none** — no new, modified or superseded ADRs. Consulted
  `docs/adr/README.md` and the Accepted ADRs: ADR-00003's zero-dependency /
  hand-rolled policy explicitly covers new frontend features ("new
  functionality is implemented by hand"); this change introduces no
  dependency, build step or framework, and changes no durable decision.
  `design.md` states this after the same consultation.
- **Out of scope**: sharing/comparing via URL; mobile-specific layout tweaks
  beyond horizontal scroll; any change to the list view's combined pricing
  display or tooltip; the recommended KI-1 reconciliation (stale CORS error
  text/checklist — not tasked, separate concern).
- **Tuff**: KIL-2 (this work; https://whity.mooo.com:8787/dev/kilo-ai-models/tasks/2).
  Checked the Kilo AI Models project for related open work: KIL-2 is the only
  open task — nothing is duplicated.
