# Spec Delta

## ADDED Requirements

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
