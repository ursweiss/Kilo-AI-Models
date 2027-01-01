# Design — Layout widths and overflows improvement (KIL-5)

## Context

See proposal.md — Why. The current state that shapes the approach (line
references into the tree at `13fde4b`, verified by this session):

- **Container width**: `styles.css:40-44` — `.app { max-width: 1280px;
  margin: 0 auto; padding: 24px 20px 32px; }`. `.app` wraps the header,
  controls, status area, **both views** and the footer — one cap governs
  both views.
- **Compare grid width math**: `app.js:128-131` — `LABEL_COL_WIDTH = 160`,
  `MODEL_COL_WIDTH = 280`, `ADD_COL_WIDTH = 44`, `COL_GAP = 10` ("must match
  border-spacing in styles.css"); `renderCompare` (app.js:1074-1096) sets
  `compareTable.style.width` explicitly (label + entries + trailing `+` +
  `COL_GAP * (columnCount + 1)` — both edge gaps included). The table
  shrink-wraps; the scrollport (`.compare-wrapper`) is what limits how many
  ~280px columns fit before horizontal scrolling.
- **Wrapper heights**: `styles.css:296-303` — `.table-wrapper { overflow:
  auto; max-height: calc(100vh - 190px); … }`; `styles.css:597-603` —
  `.compare-wrapper { overflow: auto; height: calc(100vh - 190px); }` with
  the comment that full height (not max-height) keeps the
  absolutely-positioned autocomplete popup unclipped — **the popup lives
  inside this scroll container and any layout change must preserve that**.
  The 720px media query (`styles.css:1104-1113`) overrides
  `.table-wrapper` to `calc(100vh - 160px)` — two already-drifted constants.
  Real chrome ≈ 210–230px (coordinator-verified orientation: 24px top
  padding + header ~76px + controls ~56px / compare toolbar ~42px + footer
  ~21px + 32px bottom padding), so the page exceeds the viewport by ~20–35px
  whenever a wrapper sits at its constant height → the permanent page
  scrollbar. The implementation re-verifies the chrome budget at the phase
  gate; the constants are not trusted.
- **Sticky geometry**: `.compare-table { table-layout: fixed;
  border-collapse: separate; border-spacing: 10px 0; }`
  (`styles.css:612-617`) — the horizontal spacing lands **on the table's
  left edge too**, so at rest the first cell (label column / corner cell)
  sits 10px inside the scrollport. `tbody th[scope="row"] { position:
  sticky; left: 0 }` (`styles.css:643-653`) and
  `thead th.compare-corner { top: 0; left: 0; z-index: 3 }`
  (`styles.css:798-804`) stick at 0: for the first 10px of horizontal
  scroll the frozen cells move with the content (natural position 10px → 0)
  and only then stick — the reported ~10px slide. The vertical axis has no
  mismatch (border-spacing vertical component is 0 → static top = 0 =
  sticky threshold), so the bug is horizontal-only. The corner cell is
  affected on the horizontal axis too.
- **View visibility**: `switchView` (app.js:663-677) and `applyInitialView`
  (app.js:681-686) toggle the `hidden` attribute on `#models-controls`,
  `#models-view` and `#compare-view` — the **only** visibility mechanism,
  also the boot hook. So "Compare view active" ⇔ `#compare-view` has no
  `hidden` attribute.
- **`:has()` precedent**: `styles.css:942` — `.name-actions:has(> .compared)
  { opacity: 1; }`. The stylesheet already depends on `:has()`, so the
  capability envelope for decision 1 is proven by the codebase.
- **No scrollbar styling exists anywhere** in `styles.css` (grep-verified by
  the coordinator and this session). Scrollable areas: the page,
  `.table-wrapper`, `.compare-wrapper`, `.compare-listbox`
  (`overflow-y: auto`), `.age-filter-buttons` (`overflow-x: auto` under the
  720px media query) and `.tooltip` (`overflow-y: auto`, covered for free by
  a global rule).
- **Specs**: neither `openspec/specs/models-table/spec.md` nor
  `openspec/specs/model-comparison/spec.md` carries any container/max-width
  claim today (grep-verified) — the container behavior is newly specified by
  this change's deltas.

## Goals / Non-Goals

**Goals (design-level):**

- One cap per view, decided by the active view: Models view capped at 1600px;
  Compare view uses the full available width (cap lifted).
- A page-height model where the wrappers absorb the remaining viewport
  height and scroll internally — no magic constants left to drift, no
  permanent page scrollbar.
- Scrollbar theming as **one global baseline** covering every scrollable
  area (including the tooltip) — no per-container rules to keep in sync.
- Sticky frozen cells whose rest position equals their sticky threshold —
  pixel-stable by construction, not by compensation.
- CSS-only where the mechanisms allow it; no change to `app.js`,
  `index.html` or `serve.py` expected.

**Non-Goals:**

- No behavior change to any list/compare interaction (sorting, search, age
  filter, tooltips, copy, add/remove/reorder/sort/coloring).
- No storage change (`kilo-models-table:v1`, `kilo-models-compare:v1`
  untouched).
- No centering of the compare grid when narrower than its scrollport (the
  grid stays left-aligned as today), no new visual language (palette, cards
  and spacing language unchanged — dark theme only).
- Per-engine scrollbar pixel parity beyond graceful degradation (the task
  explicitly tolerates browser variance).

## Decisions

### 1. Compare width — view-dependent cap lift on `.app`, via `:has()`

When the Compare view is active, the container's width cap is lifted:

```css
body:has(#compare-view:not([hidden])) .app { max-width: none; }
```

and the list cap rises to 1600px (`styles.css:41` — `.app { max-width:
1600px; }`). Rationale:

- `.app` wraps both views (one cap governs both), so the cap must depend on
  the active view — the task's "view-dependent cap on `.app`" option, which
  is full-bleed for the compare view in effect: the compare scrollport gets
  the whole viewport (minus `.app` padding), so more ~280px columns fit
  before horizontal scrolling (the acceptance goal at 2560/3840px).
- The `hidden` attribute is the app's only view-visibility mechanism
  (`switchView`/`applyInitialView`), toggled on every switch and at boot —
  `:has()` tracks it with zero JS and zero new sync points.
- `:has()` is already used by this stylesheet (`.name-actions:has(>
  .compared)`) — the capability envelope is proven in this codebase.
- Header, toolbar, controls and footer span the full width while Compare is
  active too (they live in the same container) — a coherent full-width
  compare workspace; the view switcher stays "at the top right of the
  header" (its checklist clause holds at any container width).
- At ≤ 1600px viewports the cap never binds — list and compare render exactly
  as today (no regression at ≤ 1280px or at the 720px media query). The cap
  lift also costs nothing in the flex layout of decision 2 (width axis only).
- Degradation: an engine without `:has()` keeps the 1600px cap for compare —
  the grid still works, just capped (graceful).

The compare table's own width math (`renderCompare`, app.js:1074-1096) is
untouched: columns stay ≤ ~280px (`table-layout: fixed` + colgroup), the
table still shrink-wraps, and the grid still scrolls horizontally when it
exceeds the (now wider) scrollport.

*Alternatives rejected:*

- **Viewport-relative or large fixed cap** (e.g. `max-width: 2400px` for
  compare) — arbitrary number, still wastes width beyond it on 4K; the task
  asks for the available width.
- **Full-bleed compare container inside a capped `.app`** (negative-margin
  tricks, `100vw` width) — `100vw` vs scrollbar-width trap (horizontal page
  overflow when a page scrollbar exists — e.g. the extreme-short-viewport
  floor of decision 2), fiddly negative margins; the cap lift achieves the
  same scrollport with one rule.
- **JS body attribute/class in `switchView`** — works, but adds JS and a new
  sync point for something `:has()` gives for free, against the
  "prefer CSS-only" constraint (the codebase's `:has()` precedent makes the
  robustness argument moot here).
- **Centering the grid when narrower than the scrollport** — out of scope
  (changes the rest look further; the grid is left-aligned as today), and it
  would fight decision 4's margin (below).

### 2. Page height — flex column chain with a floored wrapper (RISKY — own phase)

Replace both `calc(100vh - 190px)` constants with a flexible layout: the page
becomes a flex column in which the wrappers absorb the remaining height.

```css
body {
  height: 100vh;              /* was min-height: 100vh */
  display: flex;
  flex-direction: column;
}

.app {
  flex: 1;                    /* absorb the viewport; keep default min-height
                                 (auto) so the app never shrinks below its chrome */
  display: flex;
  flex-direction: column;
}

#models-view,
#compare-view {
  flex: 1;
  display: flex;              /* no min-height: 0 — the section box must contain
                                 toolbar + wrapper floor (no footer overlap) */
  flex-direction: column;
}

.table-wrapper {
  flex: 1 1 0px;              /* definite-length basis — see the finding below */
  min-height: 160px;          /* the floor — replaces max-height: calc(...) */
  /* overflow: auto, border, radius, background unchanged */
}

.compare-wrapper {
  flex: 1 1 0px;              /* definite-length basis — see the finding below */
  min-height: 160px;          /* replaces height: calc(100vh - 190px) */
  /* overflow: auto unchanged — definite height from flex, popup stays unclipped */
}
```

and the 720px media query's `.table-wrapper { max-height: calc(100vh -
160px) }` override is **removed** (flex measures the real chrome — which is
exactly why two drifting constants existed; the age-filter
`overflow-x: auto` override stays).

Why the chain works:

- `body { height: 100vh }` makes the page box definite; `.app { flex: 1 }`
  fills it. `.app` keeps its automatic minimum (content minimum = chrome),
  so the app never shrinks below its chrome — at very short viewports the
  content exceeds the viewport and the page scrolls (graceful, below).
- The view sections are `flex: 1` flex columns that **keep their automatic
  minimum**: the section box always contains its content (compare toolbar +
  floored wrapper), so the footer — laid out after the section — can never
  overlap scrolled content.
- The wrapper's explicit `min-height: 160px` **replaces the automatic content
  minimum** (the hundreds of table rows would otherwise force page scroll
  instead of internal scroll): the wrapper absorbs the remaining height
  (`flex: 1 1 0px`), never drops below 160px, and scrolls internally via the
  unchanged `overflow: auto`. At normal viewports the floor never binds. The
  definite-length basis is load-bearing — see the implementation finding below.
- The compare wrapper keeps a **definite height as a scroll container** —
  the KIL-2 constraint for the absolutely-positioned autocomplete popup
  (`styles.css:599-602` comment) — the popup stays inside a tall,
  definite-height scrollport, unclipped. The new wrapper is ~30px shorter
  than today's `calc(100vh - 190px)` (it subtracts the real chrome); the
  popup (≤ 280px, opening below a field at the wrapper's top) still fits with
  wide margin — verified at the phase gate, including at the 160px floor
  (there the open popup extends past the wrapper and is reachable by the
  wrapper's own scroll — same behavior class as today's calc height at
  equally short viewports).
- `#models-view[hidden]` / `#compare-view[hidden]` (`display: none`,
  ID+attribute specificity) keep winning over the new `display: flex` rules
  — no conflict with the existing hidden rules.

**Implementation finding (2027-01-01, implementation session — verified in
Chromium 159).** The chain as originally drafted (`flex: 1` on the wrappers)
does not work. The `flex: 1` shorthand carries a **percentage** flex-basis
(`0%`), and a percentage basis is indefinite while an ancestor's intrinsic
size is being computed — so the wrapper contributes its **min-content size**
(the full table height) to every flex container's automatic minimum above it.
`.app` then refuses to shrink below its content: measured at a 1080px
viewport, `.app` was 34896px and the wrapper 34675px, and the page scrolled in
both views — the exact defect this phase exists to remove. Setting
`min-height: 0` on the sections or `display: contents` on them does not help
(the propagation runs through the wrapper's contribution, not only the
sections' minimums).

The fix is one property per wrapper: a **definite-length** basis (`flex: 1 1
0px`). The wrapper's contribution becomes 0, clamped by its `min-height:
160px` floor — the sections' automatic minimums stay small at normal
viewports (the chain shrinks, wrappers scroll internally, no page scrollbar),
and at extreme shortness the section's automatic minimum (toolbar + 160px)
keeps the floored wrapper **inside** the section box, preserving the
no-footer-overlap guarantee. Verified matrix (synthetic chain, then the real
app): 1080 / 800 / 600 / 400 / 340px — wrapper = remaining height, internal
scroll, no page scrollbar, footer at the viewport bottom, zero overlap;
280 / 250 / 200px — wrapper at the 160px floor, page scrolls gracefully, zero
overlap (`wrapBottom == sectionBottom == footTop` at every height), in both
the models-view shape (no toolbar) and the compare-view shape (toolbar in the
section).

Consequences accepted:

- The footer becomes viewport-bottom-anchored (today it sits ~20–35px below
  the fold — part of the reported defect).
- With very few rows the table card extends to the viewport bottom (empty
  surface below the rows) — the flex-grow fill; deliberate app-shell look,
  consistent with the compare wrapper's full-height behavior today.
- Mobile `100vh` quirk (URL bar) — unchanged from today; `100dvh` is a
  possible later refinement, not part of this change.

*Alternatives rejected:*

- **Corrected constants** (e.g. `calc(100vh - 230px)`) — fragile: the
  720px override proves the constants already drift (two values exist), and
  `.controls` flex-wraps at mid widths, changing chrome height per viewport.
  The task names the flexible layout as the fix.
- **`min-height: 0` instead of the 160px floor** — at extreme short viewports
  the wrapper collapses toward 0px with no way to reach the rows (the page
  can't scroll either); the floor degrades gracefully to a page scrollbar
  instead of an unusable table.
- **JS-measured heights** (resize listener / ResizeObserver) — extra JS,
  layout thrash; flex solves it declaratively.
- **`body { overflow: hidden }`** — clips content at extreme shortness
  instead of degrading to a page scroll.
- **`min-height: 0` on `.app` and the view sections** (the classic app-shell
  pattern, added during the implementation finding) — collapses the chain, but
  it also removes the sections' automatic minimums: below a ~282px viewport
  height the floored wrapper overflows its section box and paints over the
  footer, breaking the no-overlap guarantee this design keeps.
- **`contain: size` on the wrappers** (added during the implementation
  finding) — also zeroes the contribution and preserves the guarantees, but
  size containment on `.compare-wrapper` would require re-verifying the
  compare grid's sticky header/label cells and scroll behavior; the
  definite-length basis achieves the same with plain flex properties and no
  containment side effects to re-check.
- **Leaving `flex: 1` (percentage basis)** (added during the implementation
  finding) — verified broken: the min-content size propagates through every
  automatic minimum above the wrapper.

This is the task's flagged risky sub-part: **its own phase**, allowed its own
fresh session per the restart rule; verification spans several viewport
heights and both views.

### 3. Scrollbars — one global dark baseline

A single global block in `styles.css` (near the `:root` variables — a
"scrollbars" section), colors from the existing palette:

```css
html {
  scrollbar-color: var(--border-strong) transparent; /* thumb track */
  scrollbar-width: thin;
}

::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb {
  background: var(--border-strong);
  border-radius: 5px;
}
::-webkit-scrollbar-thumb:hover { background: var(--text-muted); }
```

- **Global, not per-container**: `scrollbar-color`/`scrollbar-width` inherit
  and the `::-webkit-*` pseudo-elements apply to every element — the page,
  `.table-wrapper`, `.compare-wrapper`, `.compare-listbox`, the ≤720px
  age-filter overflow **and the tooltip** are covered by one rule set, with
  nothing to keep in sync. The task's container list is the spot-check list,
  not a set of separate rules.
- **Both engines covered**: the standard properties serve Firefox (and any
  engine honoring them); the `::-webkit-*` rules serve WebKit/Chromium
  (where the pseudo-elements win where both exist — same palette colors, so
  engines agree visually). A browser honoring neither keeps its default —
  fully usable, documented as the tolerated variance.
- **Colors**: thumb `--border-strong` (#3b434e) — legible on both `--bg`
  and `--surface`; track transparent — the background behind shows through
  (adaptive: page background outside, card surface inside the table wrapper);
  thumb hover `--text-muted` — the app's existing "interactive" lightening
  language. No new colors.
- **macOS consequence**: styling `::-webkit-scrollbar` switches WebKit to
  legacy (always-visible) scrollbars — the OS white overlay defaults become
  dark legacy bars. That is the task's intent ("unstyled OS defaults (white
  on black)" is the complaint), accepted.
- Size: 10px webkit / `thin` standard — roughly consistent across engines;
  exact width parity is not a goal (variance tolerated).

*Alternatives rejected:* per-container rules (verbose, six+ sync points);
`scrollbar-color` only (older Chromium unthemed); `::-webkit-scrollbar` only
(Firefox unthemed — it ignores the pseudo-elements).

### 4. Sticky labels — make the rest position equal the sticky threshold (flush edge)

Root cause restated: `border-spacing: 10px 0` puts a 10px gap on the table's
left edge (the spacing's purpose is the gap **between** column boxes — the
edge gap is an incidental side effect, not a design decision), while the
frozen cells stick at `left: 0` — a 10px mismatch that slides the label
column and corner cell at the start of every horizontal scroll.

Mechanism: cancel the left edge gap so the frozen cells' **static position
equals their sticky threshold** — stable by construction, no compensation:

```css
.compare-table {
  /* existing rules unchanged */
  margin-left: -10px; /* cancel the table's left border-spacing gap: the sticky
                         label column and corner cell rest exactly at the
                         scrollport's left edge, so left: 0 is pixel-stable
                         from the first scroll pixel. Must match COL_GAP. */
}
```

- The sticky rules (`left: 0` on label cells and corner) stay **unchanged** —
  static position becomes 0 = threshold, so nothing moves at scroll start;
  the vertical axis was already stable (spacing 0).
- The scrollable extent loses exactly the left gap's 10px (empty space
  clipped by the scrollport) — every card stays reachable; the right edge gap
  (inside the table's explicit width) remains for max-scroll end-of-table
  look.
- The JS width math (`COL_GAP * (columnCount + 1)`, both edge gaps) is
  **untouched** — the margin shifts the box; it does not change its width.
- Sync comment updated: `COL_GAP` (app.js), `border-spacing` and the new
  `margin-left` are three values kept equal — the CSS comment names all
  three. (A CSS custom property could collapse two of them; deferred —
  the codebase's established pattern is raw values + the sync comment.)
- **Rest-look difference (the one visible change, flagged for plan review)**:
  the grid's left edge aligns flush with the header/controls/footer content
  edge — today's incidental 10px inset disappears. The alignment becomes
  consistent with everything else on the page; the dark design (palette,
  cards, spacing language) is unchanged.
- Guarantees kept: corner cell fixed on both axes (static = threshold on
  both), per-cell separate borders unchanged → "no borders disappear while
  scrolling" (existing checklist item, spec scenario added by this delta).

*Alternative (fully specified, if the maintainer prefers the rest look
byte-identical at plan review):* keep the 10px inset — set the sticky
offsets to the spacing value (`tbody th[scope="row"] { left: 10px }` and
`thead th.compare-corner { left: 10px }`) and cover the 10px strip at the
scrollport's left edge with a hard leftward shadow on the frozen cells
(`box-shadow: -10px 0 0 0 var(--bg)` — invisible at rest over the page
background, hides scrolled-past content during scroll; the frozen cells'
z-index 1/3 keeps the shadow above the sliding cells). Pixel-stable, but
three more sync points (offset, shadow, spacing) and a paint trick that
depends on the background behind the wrapper staying `--bg`. The margin
fix above is recommended for its simplicity and single sync point.

### 5. No JS changes expected — CSS-only

Every mechanism above is CSS: the cap (two `max-width` rules), the cap lift
(`:has()` on the existing `hidden` attribute), the scrollbars (global rules),
the page height (flex chain), the sticky fix (one margin). `app.js`'s
compare width math needs no change (decision 4); `index.html` and `serve.py`
are untouched. The task explicitly scopes JS-side width changes as allowed
("in scope; otherwise keep the change CSS-only where possible") — if an
implementation finding forces one (e.g. a `:has()` edge case in a supported
browser), it is reported at the phase gate before widening. `node --check
app.js` still runs as Tier 2 hygiene.

### 6. ADR impact — none

Per `docs/adr/README.md` (read this session) and `openspec/config.yaml`:
**no new or superseding ADR is required.** This is layout craft — per-change
decisions that live in this `design.md` (ADR-00001: an ADR is only for
decisions that outlive one change). ADR-00003 (zero-dependency vanilla
stack) is respected — vanilla CSS only, no build step, no dependencies.
ADR-00002 (commits/changelog) is unaffected.

**Context7:** no lookup needed — the change introduces no library, framework
or external API; every primitive (`:has()`, flex `min-height` chains,
`scrollbar-color`/`::-webkit-scrollbar`, sticky offsets) is core CSS, and the
one non-obvious envelope question (`:has()` support) is already answered by
this codebase's existing usage (`styles.css:942`).

### 7. Docs land with the behavior change (spec-drift rule)

- The spec deltas of this change (`specs/models-table/spec.md`,
  `specs/model-comparison/spec.md`) merge into `openspec/specs/` at archive
  time **on this branch** (runbook step 4).
- The AGENTS.md manual-checklist updates land **in the same commits as the
  behaviors they describe** (implementation session):
  - "Compare grid scaffold" — extend the scroll clauses: the field-label
    column and corner cell stay **pixel-stable** (no shift from the first
    scroll pixel); the "no borders disappear while scrolling" clause stays.
  - New checklist items: (a) page height — no page-level vertical scrollbar
    when content fits the viewport (either view), wrappers scroll internally
    when their content overflows, extreme-short viewports degrade to a page
    scroll instead of collapsing the table; (b) dark scrollbars in every
    scrollable area (page, table/compare wrappers, autocomplete listbox,
    ≤720px age-filter overflow, tooltips) with browser variance documented;
    (c) wide viewports — list view capped at 1600px and centered, compare
    view lifts the cap (more columns fit before horizontal scrolling at
    ≥2560px), ≤1280px and 720px unchanged, the view switcher still renders
    at the top right of the header.
  - "View switcher" item: no reword needed — "top right of the header" holds
    at any container width; the implementation verifies it.
- Any commit that changes behavior updates the affected specs in the same
  commit (AGENTS.md) — handled by the archive merge above plus the checklist
  commits.

## Risks / Trade-offs

- **[Flex min-height propagation subtleties]** (risky phase) — resolved
  during implementation: the propagation came from the wrappers' percentage
  flex-basis, not from the minimums (see the implementation finding in
  decision 2). The definite-length basis plus the 160px floor keeps the
  section minimums automatic so the footer can never overlap content; the
  verified matrix covers the viewport heights named here (≥1080, ~800, ~600,
  ~400px and below) in both views, with the popup-visibility and
  footer-overlap checks named in tasks.
- **[Compare wrapper ~30px shorter than today's calc height]** → the popup
  (≤280px, opening below a field at the wrapper's top) still fits; verified
  at the gate, including at the floor (degrades to the wrapper's own scroll
  — same class as today).
- **[Rest-look change in decision 4 — grid flush left instead of 10px
  inset]** → the one visible difference; flagged for plan-review
  confirmation, with the fully-specified alternative (sticky offset + shadow
  cover) ready if the maintainer prefers pixel-identical rest look.
- **[Full-bleed compare workspace on 4K]** (header/footer span the full
  width) → intended ("use available width"); the view switcher clause holds;
  flagged at the phase 1 gate for maintainer sign-off.
- **[Few-rows table card fills to the viewport bottom]** → deliberate
  app-shell look, consistent with the compare wrapper's full-height behavior
  today; at the phase 2 gate.
- **[`border-spacing`/`COL_GAP`/margin sync drift]** → the CSS comment names
  all three values; the existing app.js comment is updated to include the
  margin; the sticky scenarios in the delta pin the observable behavior.
- **[Browser scrollbar variance]** → tolerated by the task; the standard +
  webkit double coverage makes Firefox and Chromium/Safari agree; anything
  else degrades to a usable default and is documented at the gate.
- **[macOS overlay → legacy scrollbars]** → intended (the OS defaults are
  the complaint); accepted consequence of theming.
- **[`:has()` unsupported in some old engine]** → compare keeps the 1600px
  cap (graceful); the codebase already uses `:has()` elsewhere, so the
  envelope is no narrower than today's.

## Migration Plan

None. No data, no storage shape, no API change. Rollback = revert the commit
(the CSS is self-contained). The implementation commits land phase by phase
on the branch; archive happens on the branch before the PR (runbook).

## Open Questions

None — the five mechanisms are settled above. The one plan-review decision
point (flush-left rest look of decision 4 vs the byte-identical alternative)
is flagged in Risks and in the report, with both mechanisms fully specified.

## Plan Review — Approved 2027-01-01

The maintainer approved the plan — decisions 1–7, including the three
flagged decision points: the flush-left rest look of decision 4 (the
recommended margin mechanism, not the byte-identical alternative), the
full-bleed compare workspace of decision 1, and the few-rows card fill of
decision 2. The plan is locked: the implementation session works the tasks
as written and reports any deviation at the phase gate.

## Revision — 2027-01-01 (implementation finding, awaiting re-approval)

The implementation session found that decision 2's chain as drafted
(`flex: 1` on the wrappers) does not work in Chromium 159: the shorthand's
percentage flex-basis is indefinite during intrinsic contribution
computation, so the wrapper's full min-content height propagates into every
automatic minimum above it and the page keeps its scrollbar (see decision 2's
implementation finding, with the verified matrix). Revised: the wrappers take
a definite-length basis (`flex: 1 1 0px`); the rest of the chain — section
automatic minimums, the 160px floor, the removed constants and media-query
override — is unchanged, and the spec deltas' observable behavior is
unchanged. Re-approved by the maintainer 2027-01-01 ("just fix it using a
clean solution. approved") and applied in the phase-2 commit; one further
implementation detail was verified while applying it — `.app` needed
`width: 100%` (as a flex item with auto cross margins, stretch alignment does
not apply and `width: auto` resolved to the max-content width), recorded in
the phase-2 commit's comment and in tasks.md's implementation note.
