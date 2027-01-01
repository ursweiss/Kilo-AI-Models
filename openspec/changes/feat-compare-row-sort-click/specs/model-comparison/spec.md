# Spec Delta — model-comparison (feat-compare-row-sort-click, KIL-6)

## MODIFIED Requirements

### Requirement: Row sorting

With at least two models compared, each colored row's header plus the grid
header (corner cell labeled "Models", sorting by name) SHALL carry a
right-aligned sort symbol. Clicking the active row's header cycles the
sort through ascending → descending → none; only one row is sortable at
a time. Ascending SHALL put green (best) first, descending red (worst)
first; ties break by model name ascending. The sort reorders the visible
columns only — the stored column order remains the manual order.

#### Scenario: Sortable rows

- **WHEN** at least two models are compared
- **THEN** the Input, Output, present extra-pricing rows (Discount excluded),
  Context, Created and Expires rows and the grid header each show a sort
  symbol, while the Description and modality rows show none

#### Scenario: Whole-header click target

- **WHEN** the user clicks anywhere on a sortable row header — the row name,
  the empty space beside it, or the sort symbol —
- **THEN** the sort activates, or cycles when the row is the active sort:
  the whole header is one button control and the sort symbol is a pure
  display element, never a separate control

#### Scenario: Models header sorts by name

- **WHEN** the user clicks the grid header (corner cell labeled "Models")
- **THEN** the columns reorder by model name, ascending putting the
  alphabetically first name first

#### Scenario: Direction cycle

- **WHEN** the user clicks the active row's header again
- **THEN** the row cycles ascending → descending → none: the columns
  re-sort ascending, then descending, and the third click returns them to
  the stored manual order

#### Scenario: Single active sort

- **WHEN** the user clicks a different row's header while another sort is
  active
- **THEN** the previous row's symbol returns to its inactive state and
  only the newly activated row sorts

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
- **THEN** no sort symbol renders, no row header acts as a sort control
  and the grid behaves exactly as before

### Requirement: Sort controls and lifecycle

Cycling the active row's sort to its none state by clicking its header
SHALL clear the sort. Clearing the comparison (Clear all) SHALL clear the
sort. A manual reorder — dragging a grip, or moving a focused column with
the arrow keys — while a sort is active SHALL clear the sort and reorder
manually. Selecting a model while a sort is active SHALL re-apply the sort
as soon as the model joins the comparison.

#### Scenario: Cycling to none clears the sort

- **WHEN** a sort is active and the user clicks the active row's header
  until the sort reaches its none state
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
