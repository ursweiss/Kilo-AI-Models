# Spec Delta — models-table

## ADDED Requirements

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
