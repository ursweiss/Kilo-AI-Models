# Tasks — fix-layout-widths-overflow (KIL-5)

Verification tier: **Tier 2 — feature-level** (cross-cutting `styles.css`
change affecting the served app; the highest applicable tier): the full
AGENTS.md manual validation checklist via `python3 serve.py` plus the
`docker compose up --build` smoke test; `node --check app.js` as hygiene even
though no JS behavior change is expected. There is no test framework: the
AGENTS.md manual validation checklist is the suite — "tests passing" means the
items pass. Each phase is a quality-gate unit — work its tasks, run its
verification, post the gate report as a Tuff comment (tasks done, verification
results, deviations from `design.md`, open questions, recommended next
action), wait for maintainer approval before the next phase
(docs/development.md step 3).

Reference: `proposal.md` (what/why), `specs/` (behavior deltas), `design.md`
(decisions 1–7 — every mechanism is settled there; implement the design as
written and report any deviation at the gate, never improvise). Expected file
footprint: `styles.css` (+ a comment-only touch in `app.js` for the sync
comment, task 3.1) + `AGENTS.md` checklist updates landing in the same
commits as the behaviors (spec-drift rule). **Phase 2 is flagged risky** —
per the restart rule it may get its own fresh session; a task that fails
verification twice stops and hands off instead of retry-looping. Plan
approved by the maintainer 2027-01-01 (decisions 1–7 confirmed, including
the three flagged decision points — see design.md "Plan Review"); the plan
is locked — implement as written, never improvise.

## 1. Widths and dark scrollbars (sub-issues 1–3)

- [x] 1.1 Raise the list-view container cap to 1600px (design decision 1):
  `.app { max-width: 1600px }` (styles.css:41). Verify: at a viewport wider
  than 1600px the Models view container is 1600px wide and centered (table
  and controls do not stretch beyond it); at ≤ 1600px — including ≤ 1280px —
  the container fills the viewport exactly as before; console clean.
- [x] 1.2 Lift the cap while the Compare view is active (design decision 1):
  add `body:has(#compare-view:not([hidden])) .app { max-width: none; }`.
  Verify: with Compare active at a wide viewport (e.g. 2560px), the compare
  scrollport spans the full width and more ~280px columns fit before
  horizontal scrolling (compare the fit count against the Models view /
  narrow viewport with the same compared models); switching Models ⇄ Compare
  changes the cap instantly (no refetch, status line time unchanged); at
  ≤ 1280px and at the 720px breakpoint the compare layout is unchanged; the
  view switcher still renders at the top right of the header; `:has()`
  failure mode check — the cap lift is inert and the grid keeps working if
  the rule does not apply.
- [x] 1.3 Add the global dark scrollbar baseline (design decision 3): one
  block near the `:root` variables — `html { scrollbar-color:
  var(--border-strong) transparent; scrollbar-width: thin; }` plus
  `::-webkit-scrollbar { width: 10px; height: 10px }`, transparent track,
  `--border-strong` thumb with `--text-muted` hover. Verify: scrollbars
  render dark (not OS white-on-black) in every scrollable area — the page,
  `.table-wrapper` (vertical overflow), `.compare-wrapper` (both axes),
  `.compare-listbox` (open the popup with more suggestions than its 280px
  max-height), `.age-filter-buttons` overflow at ≤ 720px, and the pricing
  tooltip; document per-browser results at the gate (graceful degradation
  acceptable; note any engine that cannot be themed).
- [x] 1.4 Land phase 1's checklist update in the same commit (design
  decision 7): add the wide-viewport AGENTS.md checklist item (list cap
  1600px centered; compare cap lifted — more columns fit before horizontal
  scrolling at ≥2560px; ≤1280px and 720px unchanged; view switcher still top
  right of the header) and commit 1.1–1.4 as **one** conventional commit
  citing KIL-5 (subject ≤ 100 chars, hooks on — never `--no-verify`).
  Verify: `git show --stat` shows `styles.css` + `AGENTS.md` in the same
  commit; the new checklist item maps to the `models-table` container-width
  scenarios in the delta.

Gate: post the phase 1 gate report (results of 1.1–1.4 incl. the per-browser
scrollbar table and the full-bleed compare workspace observation), wait for
maintainer approval.

## 2. Page-height layout fix (sub-issue 4) — RISKY

- [x] 2.1 Replace the magic wrapper heights with the flex column chain
  (design decision 2, flagged risky): `body { height: 100vh; display: flex;
  flex-direction: column }` (replacing `min-height: 100vh`); `.app { flex: 1;
  display: flex; flex-direction: column }`; `#models-view, #compare-view {
  flex: 1; display: flex; flex-direction: column }` (keep automatic
  minimums — no `min-height: 0`); `.table-wrapper` and
  `.compare-wrapper` each `flex: 1 1 0px; min-height: 160px` (definite-length
  flex basis — see design decision 2's implementation finding) with their
  `overflow: auto` (remove `max-height: calc(100vh - 190px)` and
  `height: calc(100vh - 190px)`); remove the 720px media query's
  `.table-wrapper { max-height: calc(100vh - 160px) }` override (keep the
  age-filter `overflow-x: auto` override). Verify at viewport heights
  ≥1080 / ~800 / ~600px in **both** views with content that fits: no
  page-level vertical scrollbar; wrappers scroll internally when their
  content overflows; the footer sits at the viewport bottom with no
  overlap of wrapper content; the compare autocomplete popup is fully
  visible when opened in the first and in the last compared column
  (KIL-2 constraint — styles.css:599-602); at an extreme-short viewport
  (~400px) the wrappers stay at the 160px floor and the page scrolls
  gracefully instead of collapsing the table; at the 720px breakpoint the
  layout holds; `python3 serve.py` console clean.
- [x] 2.2 Land phase 2's checklist update in the same commit (design
  decision 7): add the page-height checklist item (no page-level vertical
  scrollbar when content fits, either view; wrappers scroll internally;
  extreme-short viewports degrade to a page scroll) and commit 2.1–2.2 as
  **one** conventional commit citing KIL-5. Verify: `git show --stat` shows
  `styles.css` + `AGENTS.md` in the same commit.

**Implementation note (2027-01-01, implementation session).** The chain as
originally drafted (`flex: 1` on the wrappers) was verified broken in Chromium
159 — the shorthand's percentage flex-basis is indefinite during intrinsic
contribution computation, so the wrappers' full min-content height (482 rows
≈ 34675px) propagated into `.app`'s automatic minimum and the page kept its
scrollbar; `min-height: 0` on the sections and `display: contents` did not
fix it. Design decision 2 was revised accordingly (implementation finding +
verified matrix, docs commit `5c6bfb5`) and re-approved by the maintainer.
Applied as revised: wrappers `flex: 1 1 0px; min-height: 160px`, plus
`width: 100%` on `.app` (as a flex item with auto cross margins, stretch
alignment does not apply and width: auto resolved to the max-content width —
the cause of the page-level horizontal overflow seen on wide compares and at
720px). Verified 34/34 (viewport-height matrix 1080/800/600 in both views,
popup fully visible in the first and last compared columns, 160px floor +
graceful page scroll at 340px, 720px breakpoint, few-rows fill, phase-1 cap
regression, console clean). Committed with task 2.2's checklist item.

Gate: post the phase 2 gate report (viewport-height matrix results, popup
check, floor behavior, the few-rows fill and footer-anchor observations),
wait for maintainer approval. If the flex chain misbehaves in a way the
design does not cover, stop and report — do not widen the change silently;
a twice-failed verification hands off per the restart rule.

## 3. Sticky-label pixel stability (sub-issue 5) + full verification

- [x] 3.1 Make the frozen cells pixel-stable (design decision 4): add
  `margin-left: -10px` to `.compare-table` (cancel the left border-spacing
  gap so the sticky label column and corner cell rest at the scrollport's
  left edge = their `left: 0` threshold; sticky rules unchanged), update the
  CSS comment to name all three synced values (`border-spacing`, `COL_GAP`
  in app.js, the margin) and extend the app.js `COL_GAP` sync comment to
  mention the margin (comment-only — no behavior change). Verify with ≥ 2
  models compared and the grid overflowing: scrolling horizontally from rest,
  the field-label column and the corner cell do not shift (pixel-stable from
  the first scroll pixel); the corner cell stays fixed on both axes (scroll
  both directions); no borders disappear while scrolling; the grid's left
  edge aligns with the header/controls content edge (the flush rest look
  approved at plan review — if it was not, stop and apply the design's
  alternative mechanism instead); drag-reorder, sort symbols and the drop
  seam behave exactly as before.
- [x] 3.2 Land phase 3's checklist update in the same commit (design
  decision 7): reword the "Compare grid scaffold" scroll clauses — the
  field-label column and corner cell stay pixel-stable (no shift from the
  first scroll pixel), borders never disappear while scrolling — and commit
  3.1–3.2 as **one** conventional commit citing KIL-5. Verify: `git show
  --stat` shows `styles.css` (+ `app.js` comment) + `AGENTS.md` in the same
  commit.
- [x] 3.3 Full Tier 2 verification — run the **entire** AGENTS.md manual
  validation checklist via `python3 serve.py`: list-view items (row count vs
  proxy count, sorting, search, age filter, copy, tooltips incl. "+N" rows,
  min/max-free/paid spot checks), all compare items (scaffold incl. the new
  scroll clauses, column replacement, list-view toggle, row content,
  min/max coloring, row sorting, removal, persistence across reloads incl.
  corrupt-state degradation, autocomplete ARIA/keyboard/popup visibility,
  reordering incl. keyboard + live region, sort-clearing on reorder,
  empty-column states incl. the KIL-4 rules), `file://` mode (friendly error
  state + Retry; view switching works), the new page-height, scrollbar and
  wide-viewport items, and the wide-viewport spot check (≥ 2560px if
  available, otherwise a narrow window resized + devtools device emulation —
  document what was checked). Then the container smoke test: `docker compose
  up --build` serves the app on `http://127.0.0.1:8765` with the same proxy
  behavior and a non-root container. Hygiene: `node --check app.js` and
  `python3 -m py_compile serve.py` clean; console clean throughout. Verify:
  every checklist item passes; deviations reported in the gate.

**Implementation note (2027-01-01, implementation session).** Tier 2 run via
headless Chromium 159 over CDP (harness `/tmp/opencode/kil5-verify/`): 3.1
sticky 12/12, list view 25/25, compare 35/35, file/error states 7/7,
persistence edges 5/5 — plus `serve.py` 404/405+Allow/port-in-use and the
502 upstream-outage branch (exercised directly by patching `urlopen`; live
network isolation is not possible in this environment — user namespaces
restricted, docker `--network none` cannot bring loopback up), and the docker
compose smoke test (page + proxy 200, `uid=100(app)`, HEALTHCHECK healthy).
Observations reported at the gate: (a) the `file://` checklist item's error
state no longer occurs because the gateway sends `ACAO: *` (KI-1, untasked) —
file:// renders data and switching works; the error path renders correctly
when a fetch fails (verified by request interception); (b) focusing any
element outside a replacement column's search field ends replacement mode
(documented `focusin` behavior, app.js:1790-1797), so the "keyboard reordering
inactive while replacing" clause is covered by the keydown early-return
(app.js:1472) plus that exit; (c) the age-filter `overflow-x` scrollbar only
appears below a ~397px viewport where the page itself scrolls horizontally —
pre-existing (verified identical at the base commit), out of scope.

Gate: post the final gate report (full checklist results, docker smoke,
regression confirmation), wait for maintainer approval — then archive per
the workflow follow-up.

## Workflow follow-up

- Archive the change on the branch with `openspec-archive-change` (after the
  final gate): the `models-table` and `model-comparison` deltas merge into
  `openspec/specs/` (spec-drift rule — specs record shipped behavior), the
  change moves to `openspec/changes/archive/`. Run `openspec validate
  fix-layout-widths-overflow --strict` before archiving.
- No ADR was added or superseded (design decision 6) — `docs/adr/README.md`
  needs no update at archive time.
- Artifact revisions during plan review / gates land in separate
  `docs(openspec)` commits, never mixed into behavior commits (KIL-4
  precedent).
