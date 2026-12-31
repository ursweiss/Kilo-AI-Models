# Model Comparison Specification

## Purpose

Behavior contract for the Compare view: an aligned, sticky-header grid that
lets users inspect several gateway models side by side — added via
per-column autocomplete or the list view's per-row toggle, reorderable by
drag and keyboard, and persisted under its own localStorage key.

## Requirements

### Requirement: Models / Compare view switching

The app SHALL offer a **Models** / **Compare** page switcher at the top right
of the header (same height as the header), styled like the release-date
filter buttons, with `aria-pressed` marking the active button. Switching
SHALL happen in-app within the single page — instant, with no refetch of the
model list — and SHALL keep the `file://` path intact. The active view SHALL
persist across reloads (maintainer gate decision, 2026-12-31).

#### Scenario: Active button state

- **WHEN** a view is active
- **THEN** its switcher button shows the active highlight and
  `aria-pressed="true"` while the other shows `aria-pressed="false"`

#### Scenario: Instant switch, no refetch

- **WHEN** the user switches between Models and Compare
- **THEN** the target view renders immediately from the already-loaded model
  set — no new network request is made and the status line's fetch time is
  unchanged

#### Scenario: Shared loading and error states

- **WHEN** models are still loading or the load has failed
- **THEN** both views show the same loading state or error state with Retry
  (one fetch serves both views)

#### Scenario: Switching works from file://

- **WHEN** the page is opened via `file://`
- **THEN** view switching still works without a server (the Compare view
  renders from the same in-memory model set)

#### Scenario: Active view persists across reloads

- **WHEN** the page reloads while a view is active
- **THEN** the same view is active again from page load (the active view is
  stored in `kilo-models-compare:v1`, try/catch-guarded)

### Requirement: Aligned comparison grid

The Compare view SHALL render compared models as columns and fields as rows,
with every row aligned across all columns. Field labels SHALL appear once in
a frozen (sticky) left column, and model names SHALL sit in a frozen (sticky)
top header row — each header carrying the model name, free/paid indicator,
id and a `×` remove control. The top-left corner cell SHALL be fixed on both
scroll axes.

#### Scenario: Field labels sticky on horizontal scroll

- **WHEN** more models than fit on screen and the user scrolls the grid
  horizontally
- **THEN** the field-label column stays fixed and visible

#### Scenario: Model names sticky on vertical scroll

- **WHEN** the user scrolls the grid vertically
- **THEN** the model-name header row stays fixed and visible

#### Scenario: Corner cell fixed both ways

- **WHEN** the user scrolls horizontally and vertically
- **THEN** the top-left corner cell stays visible

#### Scenario: Rows aligned across columns

- **WHEN** one column's cell is taller (e.g. a long description)
- **THEN** the row grows for all columns and every column stays aligned on
  the same row boundaries

#### Scenario: Header carries identity and removal

- **WHEN** a model column renders
- **THEN** its header shows the model name, free/paid indicator, id and a
  `×` control that removes the column

### Requirement: Column width and horizontal scrolling

Comparison columns SHALL be at most ~280 px wide, the grid SHALL scroll
horizontally when columns exceed the available width, and there SHALL be no
limit on the number of columns.

#### Scenario: Column width cap

- **WHEN** a model column renders
- **THEN** its width stays at or below ~280 px

#### Scenario: Horizontal scrolling with many columns

- **WHEN** more models are compared than fit on screen
- **THEN** the grid scrolls horizontally to reach them, with no cap on the
  number of columns

### Requirement: Empty columns, add and clear controls

When no model is selected, the grid SHALL show one empty column with a search
field on top. A `+` button right of the last column SHALL add another empty
column with a search field. A **Clear all** button SHALL remove every model
column, returning the grid to the single empty-column state; a header `×`
control SHALL remove just that model's column. Every empty column SHALL carry
the same `×` control and remove just that empty column.

#### Scenario: Initial empty state

- **WHEN** no model is selected
- **THEN** exactly one empty column with a search field on top is shown

#### Scenario: Plus button adds empty column

- **WHEN** the user clicks `+`
- **THEN** another empty column with a search field appears right of the last
  column

#### Scenario: Clear all removes every column

- **WHEN** the user clicks **Clear all**
- **THEN** every model column is removed and the grid returns to the single
  empty-column state

#### Scenario: Empty column removal

- **WHEN** the user clicks an empty column's `×`
- **THEN** that empty column is removed, while the single empty column that
  exists with no model selected stays

#### Scenario: Header remove

- **WHEN** the user clicks a header's `×`
- **THEN** that model's column is removed with all its row values

### Requirement: Replace a column's model from the header

Clicking a model column's name SHALL turn that column into the autocomplete
search field in place; selecting a model SHALL swap it into the same column
position; a cancel control SHALL revert the column without changing the
comparison. Dragging and keyboard reordering SHALL be inactive while a column
is in replacement mode.

#### Scenario: Name click opens search in place

- **WHEN** the user clicks a model column's name
- **THEN** that column shows the autocomplete search field in place and the
  other columns stay unchanged

#### Scenario: Selection swaps in place

- **WHEN** a model is chosen in a column's replacement search field
- **THEN** the new model takes that column's position and the old model
  leaves the comparison

#### Scenario: Cancel reverts

- **WHEN** the user cancels the replacement
- **THEN** the column shows its original model again and the comparison is
  unchanged

### Requirement: Inline full-text description

The grid SHALL show each compared model's description as full inline text in
its Description row — no overlay, tooltip or truncation — and SHALL show a
muted "—" when the model has no description.

#### Scenario: Full text inline

- **WHEN** a compared model has a description
- **THEN** it renders inline in full in the Description row (HTML-escaped),
  with no overlay

#### Scenario: Missing description

- **WHEN** a compared model has no description
- **THEN** its Description cell shows "—"

### Requirement: Split pricing rows

The grid SHALL split pricing into one row per key: **Input** and **Output**
always; **Request**, **Image**, **Web search**, **Internal reasoning**,
**Input cache read**, **Input cache write** and **Discount** as rows only
when at least one compared model has a value. Values SHALL be formatted as
in the list view; missing values show "—". The list view SHALL keep its
combined IN/OUT display with the "+N" tooltip.

#### Scenario: Input and Output always present

- **WHEN** at least one model is compared
- **THEN** Input and Output pricing rows exist for every column

#### Scenario: Extra keys conditional

- **WHEN** at least one compared model has a value for an extra pricing key
- **THEN** that key appears as a labeled row across the grid; when no
  compared model has it, no row is rendered

#### Scenario: List-view formatting reused

- **WHEN** a pricing value renders
- **THEN** it matches the list view's format — "$0.00/M" for "0", a dynamic
  chip for "-1", the per-million price otherwise, discount as a percentage,
  and a zero discount hidden

#### Scenario: Missing shows placeholder

- **WHEN** a compared model lacks a pricing value
- **THEN** its cell shows a muted "—"

#### Scenario: List view unchanged

- **WHEN** the list view renders
- **THEN** its combined IN/OUT pricing lines and "+N" tooltip are unchanged
  by the Compare view's existence

### Requirement: Context, modality, created and expires rows

The grid SHALL show context length, input and output modality badges, created
date, and expiration as field rows — formatted as in the list view (formatted
number, deduplicated sorted badges, "unknown" for missing created, red
Deprecated badge on a real `expiration_date`) with muted "—" for missing
values.

#### Scenario: Context row

- **WHEN** a compared model has `context_length`
- **THEN** the row shows it formatted as in the list view, otherwise "—"

#### Scenario: Modality badges

- **WHEN** a compared model has input or output modalities
- **THEN** the rows show them as deduplicated, alphabetically sorted badges,
  otherwise "—"

#### Scenario: Created row

- **WHEN** `created` is a real unix timestamp
- **THEN** the row shows the date, otherwise "unknown"

#### Scenario: Expires row

- **WHEN** `expiration_date` is a real date
- **THEN** the row shows it with a red Deprecated badge, otherwise "—"

### Requirement: Autocomplete model search

Each empty column SHALL have an autocomplete search field that filters models
by name, id or description (case-insensitive substring) while typing, excludes
models already in the comparison, and is keyboard-operable: Arrow keys move
through suggestions, Enter adds the active suggestion, Escape closes the list
without adding.

#### Scenario: Filters while typing

- **WHEN** the user types in an empty column's search field
- **THEN** suggestions narrow to models whose name, id or description
  contains the query (case-insensitive)

#### Scenario: Already-compared excluded

- **WHEN** a model is already compared
- **THEN** it never appears in any empty column's suggestions

#### Scenario: Keyboard add

- **WHEN** the user moves through suggestions with Arrow keys and presses
  Enter
- **THEN** the active model becomes the column's model (the column fills)

#### Scenario: Mouse add

- **WHEN** the user clicks a suggestion
- **THEN** that model becomes the column's model

#### Scenario: Escape closes

- **WHEN** the user presses Escape in the search field
- **THEN** the suggestion list closes without changing the comparison

### Requirement: One column per model

The comparison SHALL hold at most one column per model id. Re-adding a model
that is already compared SHALL be a no-op — no duplicate column — whether the
attempt comes from restored state or from an add path.

#### Scenario: Restored duplicates collapse

- **WHEN** stored ids contain the same id twice
- **THEN** only one column is restored for it

#### Scenario: No duplicate via add paths

- **WHEN** a model is already compared
- **THEN** the autocomplete suggestions exclude it, and the list-view toggle
  removes it instead of adding a second column

### Requirement: Column reordering

Columns SHALL be reorderable by dragging a column header with both mouse and
touch, marked with a six-dot drag-grip symbol and grab/grabbing cursors. A
keyboard-accessible alternative SHALL exist (arrow keys while the header is
focused). The reordered column order SHALL persist across reloads.

#### Scenario: Mouse drag reorders

- **WHEN** the user drags a column header with the mouse to a new position
- **THEN** the columns reorder and the new order is kept

#### Scenario: Touch drag reorders

- **WHEN** the user drags a column header by touch
- **THEN** the same reorder works (the page does not scroll instead)

#### Scenario: Grip symbol and cursors

- **WHEN** a column header renders
- **THEN** it shows the six-dot drag-grip symbol, and the cursor is grab at
  rest and grabbing while dragging

#### Scenario: Keyboard alternative

- **WHEN** a column header is focused and the user presses ArrowLeft or
  ArrowRight
- **THEN** the column moves one position in that direction and focus follows
  the moved header

#### Scenario: Order persists

- **WHEN** the page reloads after a reorder
- **THEN** the restored column order matches the reordered one

### Requirement: Independence from list filters

The Compare view SHALL always offer the full loaded model set — compared
columns and autocomplete suggestions SHALL be independent of the list view's
search term and release-age filter.

#### Scenario: Search does not affect comparison

- **WHEN** a list-view search is active
- **THEN** compared columns and autocomplete suggestions are unaffected by
  it

#### Scenario: Age filter does not affect comparison

- **WHEN** a release-age window is active
- **THEN** compared columns and autocomplete suggestions still include
  models outside the window

### Requirement: Comparison persistence

The selected model ids SHALL persist in column order under the localStorage
key `kilo-models-compare:v1`, try/catch-guarded. Ids unknown to the loaded
model set SHALL be dropped on load. The key `kilo-models-table:v1` SHALL
remain untouched.

#### Scenario: Restored on reload

- **WHEN** the page reloads with saved ids
- **THEN** the Compare view restores the columns in the saved order

#### Scenario: Unknown ids dropped

- **WHEN** a saved id does not exist in the loaded model set
- **THEN** it is dropped on load and the rest keep their order

#### Scenario: Corrupt state falls back

- **WHEN** the stored value is not valid JSON or has an unexpected shape
- **THEN** the app starts with an empty comparison instead of failing

#### Scenario: Storage unavailable

- **WHEN** localStorage throws
- **THEN** the app still works with an empty comparison and never crashes

#### Scenario: Table key untouched

- **WHEN** comparison state is saved
- **THEN** `kilo-models-table:v1`'s value and shape are unchanged
