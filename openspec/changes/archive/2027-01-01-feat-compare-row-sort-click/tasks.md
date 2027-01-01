# Tasks — feat-compare-row-sort-click (KIL-6)

Verification tier: **Tier 2 — feature-level** (new interaction logic touching
both `app.js` and `styles.css` — more than one file, so the highest applicable
tier): the full AGENTS.md manual validation checklist via `python3 serve.py`
plus the `docker compose up --build` smoke test; `node --check app.js` as
hygiene. The Tuff done-criteria are the core contract: `node --check app.js`
clean; the AGENTS.md compare row-sorting checklist items pass; spec updated in
the same commit; `openspec validate feat-compare-row-sort-click --strict`
passes. There is no test framework: the AGENTS.md manual validation checklist
is the suite — "tests passing" means the items pass. Each phase is a
quality-gate unit — work its tasks, run its verification, post the gate report
as a Tuff comment (tasks done, verification results, deviations from
`design.md`, open questions, recommended next action), wait for maintainer
approval before the next phase (docs/development.md step 3).

Reference: `proposal.md` (what/why), `specs/` (behavior deltas), `design.md`
(decisions 1–6 — every mechanism is settled there; D1–D3 are
maintainer-approved 2027-01-01; implement the design as written and report any
deviation at the gate, never improvise). Expected file footprint: `app.js` +
`styles.css` + `AGENTS.md` (checklist item lands in the same commit as the
behavior — spec-drift rule). **No phase is flagged risky** — the change
touches one render function, one CSS block and one checklist item; no
pointer-drag, storage or lifecycle code. A task that fails verification twice
stops and hands off per the restart rule. Plan approved by the maintainer
2027-01-01 (decisions 1–6 confirmed, including the flagged hover-background
change — see design.md "Plan Review"); the plan is locked — implement as
written, never improvise.

## 1. Whole-header sort control (design decisions 1–4)

- [x] 1.1 Rework `compareSortHeadHtml` (app.js ~876) to render the
  whole-header button control (design decision 1): one
  `<button type="button" class="compare-row-sort-btn"
  data-compare-sort="<field>">` wrapping `<span class="compare-row-label">`
  + the existing `<span class="compare-sort-indicator" aria-hidden="true">`;
  keep the `th`'s `aria-sort` and the "Sort by <label> — <action>"
  title/aria-label; remove the `.compare-row-head` div and the
  `.compare-sort-btn` button; keep the non-sortable / below-two-models
  branch returning the plain label. The corner cell ("Models") needs no code
  change — same function, field `"name"`. Verify: `node --check app.js`
  clean; with ≥ 2 models compared, clicking anywhere on a sortable row
  header — the name, the empty space beside it, the indicator — cycles
  ascending → descending → none; the "Models" corner cell sorts by name; the
  third click returns the columns to the stored manual order; one row sorts
  at a time; below 2 models no control renders.
- [x] 1.2 Confirm the handler and cycle are untouched (design decision 2):
  the `[data-compare-sort]` lookup (app.js ~1677) and `toggleCompareSort`
  (~1166) must not change — the attribute simply moves onto the new control.
  Verify: `git diff` shows no change to those functions; the lifecycle
  behaves exactly as on main — reload restores the sort; Clear all clears;
  drag/arrow reorder clears; selecting a model re-applies.
- [x] 1.3 Rewrite the row-sort CSS block (styles.css ~1052–1121) per design
  decision 3: `.compare-row-sort-btn` (full-width flex, `gap: 6px`,
  `padding: 0`, `background: none`, `border: none`, `font: inherit`,
  `color: inherit`, `text-align: left`, `cursor: pointer`,
  `min-height: 22px`); hover → accent color; focus-visible → 2px accent
  outline (offset −2px); re-target the active-row accent rule at the new
  class; keep `.compare-row-label`, the `.compare-sort-indicator` glyph
  rules (⇅/▲/▼ via `aria-sort`) and the corner label override; remove the
  `.compare-row-head` and `.compare-sort-btn` rules. Verify: hover highlights
  the whole header control (accent label + indicator); Tab reaches each
  sortable header control and Enter/Space cycles; the focus-visible outline
  is visible; `aria-sort` tracks the state; the indicator stays
  `aria-hidden`; row heights are unchanged vs. main (rows align across
  columns, grid geometry identical); the corner cell look is unchanged; the
  sticky field-label column and corner cell stay pixel-stable while
  scrolling.
- [x] 1.4 Land the AGENTS.md "Row sorting" checklist item update in the same
  commit (design decision 5): reword to the row-header click target (clicking
  the row name / anywhere on the sortable row header cycles; the symbol is a
  pure indicator; keyboard wording unchanged) and commit 1.1–1.4 as **one**
  conventional commit citing KIL-6 (subject ≤ 100 chars, hooks on — never
  `--no-verify`). Verify: `git show --stat` shows `app.js` + `styles.css` +
  `AGENTS.md` in the same commit; the item maps to the `model-comparison`
  delta scenarios.
- [x] 1.5 Gate revision (maintainer directive, 2027-01-01): declare
  `text-transform: uppercase` and `letter-spacing: 0.06em` explicitly on
  `.compare-row-sort-btn` (styles.css), mirroring `.th-btn` — the
  form-control UA styles reset both on `<button>`, so the row labels
  rendered mixed-case (design decision 3 revision). Verify: the row-label
  span computes uppercase/0.66px/11px/700/muted; row heights match main on
  the same models and viewport ("Input cache read" row 50px, table 488px);
  the corner cell look is unchanged; console clean; commit citing KIL-6
  (hooks on — never `--no-verify`).

Gate: post the phase 1 gate report (results of 1.1–1.4, deviations from
`design.md`, the dropped hover-background observation), wait for maintainer
approval.

## 2. Full Tier 2 verification

- [x] 2.1 Run the **entire** AGENTS.md manual validation checklist via
  `python3 serve.py` — core: the compare row-sorting items (whole-header
  click target, asc → desc → none cycle, keyboard Tab/Enter/Space +
  focus-visible, corner cell sorts by name, below-2 gate) and the
  lifecycle regressions (reload restores, Clear all clears, drag clears,
  arrow reorder clears, adding a model re-applies, persistence across reloads
  incl. corrupt-state degradation); regression: list-view items (sorting,
  search, age filter, copy, tooltips, spot checks), all other compare items
  (scaffold incl. sticky pixel-stability, column replacement, list-view
  toggle, row content, min/max coloring, removal, autocomplete ARIA/keyboard,
  reordering incl. keyboard + live region, sort-clearing on reorder,
  empty-column states incl. the KIL-4 rules), `file://` mode, and the
  KIL-5 items (page height, scrollbars, wide viewports). Then the container
  smoke test: `docker compose up --build` serves the app on
  `http://127.0.0.1:8765` with the same proxy behavior and a non-root
  container. Hygiene: `node --check app.js` clean; console clean throughout.
  Verify: every checklist item passes; deviations reported in the gate.
- [x] 2.2 `openspec validate feat-compare-row-sort-click --strict` passes
  before archiving.

Gate: post the final gate report (full checklist results, docker smoke,
regression confirmation), wait for maintainer approval — then archive per the
workflow follow-up.

## Workflow follow-up

- Archive the change on the branch with `openspec-archive-change` (after the
  final gate): the `model-comparison` delta merges into
  `openspec/specs/model-comparison/spec.md` (spec-drift rule — specs record
  shipped behavior), the change moves to `openspec/changes/archive/`.
- No ADR was added or superseded (design decision 6) — `docs/adr/README.md`
  needs no update at archive time.
- Artifact revisions during plan review / gates land in separate
  `docs(openspec)` commits, never mixed into behavior commits (KIL-4/KIL-5
  precedent).
