# Spec Delta — model-comparison

## MODIFIED Requirements

### Requirement: Aligned comparison grid

The Compare view SHALL render compared models as columns and fields as rows,
every row aligned across all columns. Field labels SHALL appear once in a
frozen (sticky) left column; model names in a frozen (sticky) top header row
carrying name, free/paid indicator, id and a `×` remove control. The top-left
corner cell SHALL be fixed on both scroll axes. Frozen cells SHALL stay
pixel-stable during scrolling and cell borders SHALL never disappear while
scrolling.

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

#### Scenario: Frozen cells pixel-stable during horizontal scroll

- **WHEN** the user scrolls the grid horizontally from rest
- **THEN** the field-label column and the corner cell stay pixel-stable —
  they hold their position from the first scroll pixel and never slide

#### Scenario: Borders survive scrolling

- **WHEN** the user scrolls the grid in either direction
- **THEN** cell borders do not disappear — the frozen cells and the
  scrolled-past cells keep their borders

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

#### Scenario: Wide viewports fit more columns

- **WHEN** the viewport is wide enough for the Compare view's container to
  span the full width (e.g. 2560 px or wider)
- **THEN** the grid's available width extends to that full width and more
  model columns fit before horizontal scrolling; columns stay at most ~280 px
  and viewports of 1280 px or below — including the 720 px breakpoint —
  render unchanged
