# models-table Specification

## Purpose

Behavior contract for the browser app: it fetches the model list from the Kilo
AI gateway, normalizes it shape-tolerantly, and renders it as a sortable,
searchable, release-age-filtered dark-theme table with escaped output, pricing
tooltips, clipboard copy and persisted UI state.

## Requirements

### Requirement: Shape-tolerant gateway response normalization

The app SHALL normalize the gateway response into model rows for any of three
shapes — `{"data":[…]}`, a bare array of model objects, or the legacy
`[{"data":[…]}]` wrapper — dropping every entry that is not an object with a
non-empty `id`. Any other shape SHALL be treated as a load failure.

#### Scenario: Object with a data array

- **WHEN** the response is `{"data":[ … ]}`
- **THEN** rows are taken from the `data` array

#### Scenario: Bare array

- **WHEN** the response is a bare array of model objects
- **THEN** rows are taken from that array

#### Scenario: Legacy wrapper

- **WHEN** the response is a one-element array whose element holds a `data`
  array
- **THEN** rows are taken from the nested `data` array

#### Scenario: Unrecognized shape

- **WHEN** the response matches none of the three shapes
- **THEN** loading fails into the error state with an unexpected-shape cause

#### Scenario: Entries without id are dropped

- **WHEN** an entry is not an object or has no `id`
- **THEN** it is excluded from the rows (and from the rendered count)

### Requirement: Fetch via local proxy with degraded file:// path

The app SHALL fetch models from `./api/v1/models` (same-origin, served by
`serve.py`) and SHALL report "via local proxy" on success. Opened via
`file://`, it SHALL additionally attempt a direct fetch of the gateway and
SHALL report "direct" when that succeeds. When every attempt fails, the app
SHALL show a friendly error state with the cause, instructions to run
`python3 serve.py`, and a Retry button — never a crash.

#### Scenario: Served through the proxy

- **WHEN** the page loads over http and the proxy responds
- **THEN** the table renders and the status line includes "via local proxy"

#### Scenario: file:// loads via the direct fetch

- **WHEN** the page is opened from `file://` and the gateway answers the
  direct fetch with CORS headers (today: `Access-Control-Allow-Origin: *` —
  KI-1's revisit trigger has fired)
- **THEN** the table renders and the status line includes "direct"

#### Scenario: file:// degrades to a friendly error when every attempt fails

- **WHEN** the page is opened from `file://` and every fetch attempt fails
  (the proxy is down, or the gateway blocks CORS again)
- **THEN** the error state shows the cause, the instructions (open a
  terminal, run `python3 serve.py`, open
  `http://127.0.0.1:8765`) and a Retry button

#### Scenario: Retry re-fetches

- **WHEN** the user clicks Retry
- **THEN** the app fetches again and renders the table or shows the error
  state again

### Requirement: Escaped rendering

The app SHALL pass every API-provided string through HTML escaping before
inserting it into the DOM, including attribute contexts (tooltips,
aria-labels).

#### Scenario: Hostile model name

- **WHEN** a model name contains HTML metacharacters
- **THEN** it renders as literal text and is never executed or injected

#### Scenario: Attribute contexts are escaped

- **WHEN** an API string is placed into an attribute
- **THEN** it is escaped for attributes as well as element content

### Requirement: Defensive field access

The app SHALL tolerate missing, null or malformed model fields instead of
failing: absent values show a muted "—" placeholder (or "unknown" for the
created date), and malformed strings render as escaped text.

#### Scenario: Missing context length

- **WHEN** `context_length` is missing or not a finite number
- **THEN** the Context cell shows "—"

#### Scenario: Unknown created date

- **WHEN** `created` is missing or `0`
- **THEN** the Created cell shows "unknown"

### Requirement: Model row display

The table SHALL show one row per model: name (falling back to the id when the
name is empty), a free/paid indicator, input/output pricing per million
tokens, context length, input and output modality badges, created date and
expiration.

#### Scenario: Pricing formats

- **WHEN** a pricing value is `"0"` THEN it shows "$0.00/M"; `"-1"` shows a
  "dynamic" chip; any other finite numeric value shows the per-million price —
  "$X.XX/M" at $1/M and above, and up to four decimals with trailing zeros
  stripped below $1/M (e.g. "$0.3/M"); a missing or empty value shows a muted
  "—" and a non-numeric string shows as escaped raw text
- **THEN** the IN and OUT lines reflect the prompt and completion prices

#### Scenario: Free model

- **WHEN** `isFree` is true THEN the row shows the free indicator titled
  "Free model"; otherwise the paid indicator

#### Scenario: Modality badges

- **WHEN** `architecture.input_modalities` (or output) contains duplicates
- **THEN** they are deduplicated, sorted alphabetically and shown as badges

#### Scenario: Deprecated model

- **WHEN** `expiration_date` is a real date THEN the Expires cell shows the
  date with a red "Deprecated" badge; when it is null THEN "—"

### Requirement: Extra pricing tooltip

The app SHALL show a "+N" chip on rows whose pricing object carries extra
pricing keys (`request`, `image`, `web_search`, `internal_reasoning`,
`input_cache_read`, `input_cache_write`, `discount`); its tooltip SHALL list
each key as a labeled row sorted alphabetically by human-readable label,
SHALL hide a zero `discount`, and SHALL show no chip when nothing remains.

#### Scenario: Extra keys listed

- **WHEN** pricing carries extra keys with values
- **THEN** the chip shows "+N" and the tooltip lists labeled rows (label,
  value) sorted alphabetically by label

#### Scenario: Zero discount hidden

- **WHEN** `discount` is `"0"` THEN no row is shown; a non-zero discount is
  shown as a percentage

#### Scenario: No chip when nothing remains

- **WHEN** every extra key is empty, null or a zero discount
- **THEN** no "+N" chip is rendered for the row

### Requirement: Description tooltip

The app SHALL show an info button on rows that have a description, whose
tooltip contains the full description text.

#### Scenario: Description shown on hover and focus

- **WHEN** the user hovers or focuses the info button
- **THEN** the tooltip shows the model's description

#### Scenario: No button without a description

- **WHEN** a model has no description
- **THEN** no info button is rendered for that row

### Requirement: Tooltips stay in viewport and dismiss

Tooltips SHALL be positioned clamped inside the viewport with an 8px margin,
and SHALL be hidden on scroll, resize, mouse-out, focus-out and Escape.

#### Scenario: Clamped at the viewport edge

- **WHEN** the tooltip target is near a viewport edge
- **THEN** the tooltip shifts to remain fully visible

#### Scenario: Escape dismisses

- **WHEN** the user presses Escape while a tooltip is open
- **THEN** the tooltip hides

### Requirement: Column sorting

The app SHALL sort by any column when its header is clicked; clicking the
active column SHALL toggle direction. Unknown values SHALL sort last in both
directions, ties SHALL break by model id, and the active header SHALL carry
the matching `aria-sort`.

#### Scenario: Toggle direction

- **WHEN** the user clicks the same column header twice
- **THEN** the first click sorts ascending and the second sorts descending

#### Scenario: Unknowns last both directions

- **WHEN** models lack the sorted field, in either direction
- **THEN** they appear at the end of the list in both ascending and
  descending order

#### Scenario: Pricing sort order

- **WHEN** sorting by pricing
- **THEN** models order by prompt price, then completion price, then id, and
  dynamic (`"-1"`) prices count as unknown

#### Scenario: Header reflects sort state

- **WHEN** the sort field or direction changes
- **THEN** the active header's `aria-sort` is ascending or descending and
  every other header is "none"

### Requirement: Search

The app SHALL filter rows by case-insensitive substring match across name, id
and description; the count line SHALL reflect the filtered count; Escape in
the search box SHALL clear it; the search term SHALL persist across reloads.

#### Scenario: Matches each field

- **WHEN** the query matches a model's name, its id or its description
- **THEN** that model remains visible (each field matches independently)

#### Scenario: Escape clears

- **WHEN** the user presses Escape while the search box is focused
- **THEN** the search is cleared and the full list returns

#### Scenario: Term persists

- **WHEN** the page reloads with a saved search term
- **THEN** the search box and the filtered list restore it

### Requirement: Release-age filter

The app SHALL offer Any / 1 Week / 1 Month / 3 Month / 6 Month / 1 Year
filters. A non-Any window SHALL keep only models whose `created` (unix
seconds) falls inside the window (7 / 30 / 90 / 180 / 365 days), excluding
unknown `created`. The active button SHALL show the active highlight and
`aria-pressed="true"`; the count line and empty-state message SHALL include
the active window; the selection SHALL persist across reloads.

#### Scenario: Window applied

- **WHEN** the user selects "1 Week"
- **THEN** only models released within the last 7 days remain visible

#### Scenario: Unknown created excluded

- **WHEN** a window filter is active and a model's `created` is unknown
- **THEN** that model is excluded

#### Scenario: Active button state

- **WHEN** a window is selected
- **THEN** its button shows the active highlight and `aria-pressed="true"`
  while every other button shows `aria-pressed="false"`

### Requirement: Clipboard copy

Each row's copy button SHALL place the model id on the clipboard using the
async clipboard API, falling back to a hidden-textarea + `execCommand` path
when the API is unavailable or rejects, with brief visual feedback.

#### Scenario: Copy succeeds

- **WHEN** the user clicks a row's copy button
- **THEN** the clipboard contains the model's `id` and the button gives
  short copy feedback

#### Scenario: execCommand fallback

- **WHEN** the clipboard API is unavailable or rejects
- **THEN** the fallback copies the id and still reports the outcome

### Requirement: UI state persistence

The app SHALL persist `{sortField, sortDir, search, age}` under the single
localStorage key `kilo-models-table:v1`, guarded by try/catch, and SHALL
validate restored values against the known fields, directions, age options
and string type — falling back to the defaults (name ascending, empty search,
Any) for anything unrecognized.

#### Scenario: Restored on reload

- **WHEN** the page reloads with a saved state
- **THEN** sort field+direction, search term and age filter are restored

#### Scenario: Corrupt state falls back

- **WHEN** the stored value is not valid JSON or holds unrecognized values
- **THEN** the app starts from the defaults instead of failing

#### Scenario: Storage unavailable

- **WHEN** localStorage throws (unavailable or blocked)
- **THEN** the app still works with defaults and never crashes

### Requirement: Empty state

When no rows match the active search and age filter, the app SHALL show an
empty-state message naming the active filters and a "Clear filters" button
that is shown only when a filter is active; Clear SHALL reset search and age
together and refocus the search box.

#### Scenario: Message names the filters

- **WHEN** the active search and/or age window matches nothing
- **THEN** the empty-state message names the active filters

#### Scenario: Clear resets both

- **WHEN** the user clicks Clear filters
- **THEN** search and age filter are both reset and the full list returns

### Requirement: Status line

The status line SHALL show "N of M models", appending "· released in last
<window>" when an age filter is active, "· fetched HH:MM" with the fetch
time, and "· via local proxy".

#### Scenario: Status after load

- **WHEN** models load through the proxy
- **THEN** the status line reads "N of M models · fetched HH:MM · via local
  proxy", plus the released-in clause when a window is active

### Requirement: Single dark theme

The app SHALL render exactly one dark theme; no light theme or theme toggle
SHALL exist.

#### Scenario: Dark regardless of OS appearance

- **WHEN** the page loads on a system preferring light appearance
- **THEN** it still renders the single dark palette (no toggle is offered)

### Requirement: Per-row compare toggle

Each list row SHALL carry a compare toggle symbol beside the copy icon.
Clicking it adds the model to the comparison (one column, appended in click
order); the symbol SHALL reflect the added state; clicking it again SHALL
remove the model from the comparison. The toggle SHALL work while any search
or age filter is active, and every other list-view behavior SHALL be
unchanged.

#### Scenario: Add from list view

- **WHEN** the user clicks a row's compare symbol
- **THEN** the model joins the comparison (visible as a column in the Compare
  view) and the symbol reflects the added state

#### Scenario: Remove from list view

- **WHEN** the user clicks the symbol of a compared model
- **THEN** the model leaves the comparison and the symbol reflects the
  removed state

#### Scenario: State reflects membership from either view

- **WHEN** the comparison changes in either view
- **THEN** each list row's symbol shows the model's current membership state

#### Scenario: Works under active filters

- **WHEN** a search or age filter is active and the user adds a model
- **THEN** it joins the comparison even if the filter would exclude it from
  the visible list

### Requirement: App container width

The app container SHALL center the app content and cap the Models view at
1600 px wide (maintainer decision, 2026-12-31). While the Compare view is
active the container SHALL lift that cap so the Compare view uses the full
available width — more comparison columns fit before horizontal scrolling.
At viewports of 1600 px or below the cap SHALL not bind and both views SHALL
render as before.

#### Scenario: List view capped at 1600 px on wide viewports

- **WHEN** the viewport is wider than 1600 px and the Models view is active
- **THEN** the app container is 1600 px wide and centered — the table and
  controls do not stretch beyond it

#### Scenario: Compare view lifts the cap

- **WHEN** the Compare view is active on any viewport width
- **THEN** the container spans the full available width (the list-view cap
  does not apply), so the comparison grid can use all of it

#### Scenario: Small viewports unchanged

- **WHEN** the viewport is 1600 px or below — including the 720 px breakpoint
- **THEN** the container fills the viewport width and both views render
  exactly as before

### Requirement: Viewport-height layout

The page SHALL lay out as a full-viewport-height column: the table and
compare wrappers SHALL absorb the height remaining after the header, controls,
toolbar and footer, and SHALL scroll internally when their content overflows.
With content that fits the viewport, no page-level vertical scrollbar SHALL
appear in either view.

#### Scenario: No page scrollbar when content fits

- **WHEN** the app content fits the viewport — in either view
- **THEN** the page shows no page-level vertical scrollbar

#### Scenario: Wrappers scroll internally

- **WHEN** a wrapper's content overflows the remaining height
- **THEN** that wrapper scrolls internally (the table vertically; the compare
  grid on both axes) without the page scrolling

#### Scenario: Very short viewports degrade gracefully

- **WHEN** the viewport is too short for the app chrome plus a usable
  wrapper height
- **THEN** the wrappers keep a minimum usable height and the page scrolls
  instead of collapsing the table to nothing

### Requirement: Dark scrollbar theming

The app SHALL render scrollbars in the dark palette in every scrollable area —
the page, the models-table wrapper, the compare wrapper, the autocomplete
listbox, the mobile age-filter overflow and the tooltips. A browser that
cannot apply the app's scrollbar styling SHALL degrade gracefully to a usable
default (browser variance is tolerated).

#### Scenario: Scrollbars render dark

- **WHEN** a scrollbar appears in any of the app's scrollable areas
- **THEN** it renders in the dark palette (thumb and track from the app's
  colors), not the OS light default on black

#### Scenario: Graceful degradation

- **WHEN** a browser cannot apply the app's scrollbar styling
- **THEN** the scrollbar remains fully usable with the browser's default
  rendering, and the limitation is documented
