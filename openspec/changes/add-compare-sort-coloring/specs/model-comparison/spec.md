# Spec Delta — model-comparison

## ADDED Requirements

### Requirement: Min/max value marking

When at least two models are compared, the grid SHALL mark the best and worst
value of every meaningful field row: price rows (Input, Output and every
extra-pricing row present, Discount excluded) — best cheapest; Context — best
biggest; Created — best newest; Expires — best farthest in the future. Best
cells SHALL render green and worst cells red, both bolder than unmarked
values. Values that are undefined (missing key, "—"/"unknown" placeholder,
dynamic `-1` price) SHALL never be marked.

#### Scenario: Price rows marked

- **WHEN** at least two models are compared
- **THEN** in the Input, Output and present extra-pricing rows (Discount
  excluded), the cheapest defined value renders green and bold and the most
  expensive defined value renders red and bold

#### Scenario: Context, Created and Expires marked

- **WHEN** at least two models are compared
- **THEN** the biggest context renders green/bold and the smallest red/bold;
  the newest created date green/bold and the oldest red/bold; the farthest
  expiration green/bold and the closest-to-now expiration red/bold

#### Scenario: Ties all marked

- **WHEN** several cells share the row's best (or worst) defined value
- **THEN** every one of them renders with the green (respectively red)
  marking

#### Scenario: Undefined values never marked

- **WHEN** a cell's value is undefined — a missing key, a "—"/"unknown"
  placeholder or a dynamic `-1` price
- **THEN** it renders in normal color and weight and is never marked green
  or red

#### Scenario: Discount excluded

- **WHEN** the Discount row renders
- **THEN** its cells are never marked — a discount is a percentage, not a
  price

#### Scenario: No coloring below two models

- **WHEN** zero or one model is compared
- **THEN** no cell is marked and the grid renders exactly as before

#### Scenario: Marked values bolder

- **WHEN** a value is marked green or red
- **THEN** it renders bolder than unmarked values (dark theme, no light
  variant)

### Requirement: Row sorting

With at least two models compared, each colored row's header plus the grid
header (corner cell labeled "Models", sorting by name) SHALL carry a
right-aligned sort symbol; clicking the active row's symbol cycles it
through ascending → descending → none, and only one row is sortable at a
time. Ascending SHALL put green (best) first, descending red (worst) first;
ties break by model name ascending. The sort reorders the visible columns
only — the stored column order remains the manual order.

#### Scenario: Sortable rows

- **WHEN** at least two models are compared
- **THEN** the Input, Output, present extra-pricing rows (Discount excluded),
  Context, Created and Expires rows and the grid header each show a sort
  symbol, while the Description and modality rows show none

#### Scenario: Models header sorts by name

- **WHEN** the user activates the grid header's sort symbol (corner cell
  labeled "Models")
- **THEN** the columns reorder by model name, ascending putting the
  alphabetically first name first

#### Scenario: Direction cycle

- **WHEN** the user clicks the active row's sort symbol again
- **THEN** the row cycles ascending → descending → none: the columns
  re-sort ascending, then descending, and the third click returns them to
  the stored manual order

#### Scenario: Single active sort

- **WHEN** the user activates a different row's sort while another sort is
  active
- **THEN** the previous row's symbol returns to its inactive state and only
  the newly activated row sorts

#### Scenario: Ascending puts best first

- **WHEN** a row is sorted ascending
- **THEN** the green (best) cells come first — biggest context, newest
  created date, farthest expiration and cheapest prices lead

#### Scenario: Descending puts worst first

- **WHEN** a row is sorted descending
- **THEN** the red (worst) cells come first

#### Scenario: Undefined values last when ascending

- **WHEN** a row with undefined values (missing, "—"/"unknown", dynamic
  `-1`) is sorted ascending
- **THEN** the undefined cells sort after every defined value

#### Scenario: Undefined values first when descending

- **WHEN** a row with undefined values is sorted descending
- **THEN** the undefined cells sort first, with the red (worst) group

#### Scenario: Ties break by name

- **WHEN** two columns hold equal values in the sorted row — or both hold
  undefined values
- **THEN** they order by model name ascending

#### Scenario: Sort overlays the manual order

- **WHEN** a sort is active
- **THEN** the visible columns follow the sorted order while the stored
  column order (`kilo-models-compare:v1` `ids`) keeps the manual order

#### Scenario: No sort symbols below two models

- **WHEN** zero or one model is compared
- **THEN** no sort symbol renders and the grid behaves exactly as before

### Requirement: Sort controls and lifecycle

Cycling the active row's sort symbol to its none state SHALL clear the
sort. Clearing the comparison (Clear all) SHALL clear the sort. A manual
reorder — dragging a grip, or moving a focused column with the arrow keys —
while a sort is active SHALL clear the sort and reorder manually. Selecting
a model while a sort is active SHALL re-apply the sort as soon as the model
joins the comparison.

#### Scenario: Cycling to none clears the sort

- **WHEN** a sort is active and the user clicks the active row's sort
  symbol until it reaches its none state
- **THEN** the sort clears, the columns return to the stored manual order
  and no row shows an active direction

#### Scenario: Clear all clears the sort

- **WHEN** the user clicks Clear all while a sort is active
- **THEN** the comparison empties to the single empty-column state and the
  sort is cleared

#### Scenario: Drag clears the sort

- **WHEN** the user drags a column grip to a new position while a sort is
  active
- **THEN** the sort clears and the column reorders manually in the stored
  order

#### Scenario: Keyboard reorder clears the sort

- **WHEN** the user moves a focused column with ArrowLeft or ArrowRight
  while a sort is active
- **THEN** the sort clears and the column reorders manually

#### Scenario: Adding a model re-applies the sort

- **WHEN** a model is selected — via an autocomplete suggestion or the
  list-view toggle — while a sort is active
- **THEN** the sort re-applies immediately and the new model joins the
  sorted order

## MODIFIED Requirements

### Requirement: Comparison persistence

The selected model ids SHALL persist in column order under the localStorage
key `kilo-models-compare:v1`, try/catch-guarded. Ids unknown to the loaded
model set SHALL be dropped on load. The stored value SHALL additionally carry
the active row sort as a `sort` field (known row key + direction "asc"/"desc"),
or nothing when unsorted. Corrupt or unknown sort values degrade to unsorted
on load without dropping the rest of the stored state. The key
`kilo-models-table:v1` SHALL remain untouched.

#### Scenario: Restored on reload

- **WHEN** the page reloads with saved ids
- **THEN** the Compare view restores the columns in the saved order

#### Scenario: Unknown ids dropped

- **WHEN** a saved id does not exist in the loaded model set
- **THEN** it is dropped on load and the rest keep their order

#### Scenario: Sort restored on reload

- **WHEN** the page reloads while a row sort is active
- **THEN** the Compare view re-applies the same sort field and direction

#### Scenario: Corrupt sort degrades to unsorted

- **WHEN** the stored sort value is malformed — unknown row key, unknown
  direction or wrong shape — while ids and view are valid
- **THEN** the comparison loads with the saved column order and is unsorted,
  without crashing

#### Scenario: Corrupt state falls back

- **WHEN** the stored value is not valid JSON or has an unexpected shape
- **THEN** the app starts with an empty comparison instead of failing

#### Scenario: Storage unavailable

- **WHEN** localStorage throws
- **THEN** the app still works with an empty comparison and never crashes

#### Scenario: Table key untouched

- **WHEN** comparison state is saved
- **THEN** `kilo-models-table:v1`'s value and shape are unchanged
