# Spec Delta — model-comparison

## MODIFIED Requirements

### Requirement: Empty columns, add and clear controls

When no model is selected, the grid SHALL show one empty column with a search
field on top; the count is derived from the persisted ids on load. A `+`
button right of the last column SHALL add another empty column with a search
field. A **Clear all** button SHALL remove every model column, returning the
grid to the single empty-column state; a header `×` control SHALL remove just
that model's column. Every empty column SHALL carry the same `×` control and
remove just that empty column.

#### Scenario: Initial empty state

- **WHEN** no model is selected
- **THEN** exactly one empty column with a search field on top is shown

#### Scenario: Plus button adds empty column

- **WHEN** the user clicks `+`
- **THEN** another empty column with a search field appears right of the last
  column

#### Scenario: Plus focuses the new search field

- **WHEN** the user clicks `+`
- **THEN** the new empty column's search field receives focus, and its
  suggestion popup opens as it would on any focus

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

#### Scenario: Reload with compared models shows no search column

- **WHEN** the page reloads while at least one model is compared (persisted
  ids non-empty)
- **THEN** no empty search column is shown — the restored grid holds exactly
  the compared model columns, in the saved order with the saved sort applied,
  and no search column re-appears

#### Scenario: Reload with an empty comparison shows one search column

- **WHEN** the page reloads with no persisted model ids (fresh start, or the
  comparison was emptied — e.g. Clear all — before the reload)
- **THEN** exactly one empty column with a search field on top is shown

#### Scenario: Last model column removal shows the search column

- **WHEN** the user removes the last model column — with the header `×` or
  the list-view compare toggle — leaving no model compared
- **THEN** the one empty search column appears

#### Scenario: Saved ids unknown to the model set restore an empty comparison

- **WHEN** every saved id is unknown to the loaded model set, so the
  comparison empties on load
- **THEN** exactly one empty search column is shown — the empty-comparison
  rule applies to the loaded state, not just the stored one

#### Scenario: Plus-added columns are session-only

- **WHEN** the user adds empty columns via `+` and then reloads the page
- **THEN** those `+`-added columns are gone; the restored empty-column count
  follows the persisted ids — none when at least one model is compared, one
  when the comparison is empty

## ADDED Requirements

### Requirement: List-view add removes empty columns

Adding a model from the list view SHALL remove every empty search column —
the grid holds the model columns and the `+` column only, the state a reload
would restore.

#### Scenario: A list-view add removes the shown empty columns

- **WHEN** a model is added via the list-view compare toggle while one or
  more empty columns are shown
- **THEN** every empty search column is removed — the grid holds the model
  columns and the `+` column only, the state a reload would restore
