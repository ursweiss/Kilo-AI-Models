# Proposal

## Why

`openspec/specs/` is empty — the project has no recorded behavior contracts
(Tuff KIL-1). Per ADR-00001, specs record what the system does **today**, and
every non-trivial change diffs against them; the spec-drift rule ("any commit
that changes behavior updates the affected capability spec in the same commit")
has nothing to update until a baseline exists. Bootstrapping the baseline now,
before feature work accumulates, gives every future change a recorded truth to
change against.

## What Changes

- Add the behavior-contract baseline for the system **as it exists on this
  branch** — this is not a behavior change: no application code is written or
  modified, and no requirement may state anything the code does not do today.
- Record requirements and scenarios for three new capabilities:
  `models-table` (the browser app), `dev-server` (`serve.py`), `container`
  (the Docker deployment). The breakdown and its rationale are justified in
  `design.md`.
- Every requirement is cross-checked against the actual code and the running
  app during implementation (Tier 2 verification = the full manual validation
  checklist in AGENTS.md); the manual checklist is the map of the behavioral
  surface — each of its items corresponds to at least one scenario.

## Capabilities

### New Capabilities

- `models-table`: the browser app's behavior — fetching the gateway response
  and normalizing it shape-tolerantly, rendering the sortable/searchable/
  age-filtered model table with escaped output, pricing tooltips and
  extra-pricing chips, clipboard copy of the model id, UI-state persistence
  under `kilo-models-table:v1`, and the loading / empty / error states
  including the `file://` degraded path (KI-1).
- `dev-server`: `serve.py`'s behavior — static file serving with path-safety,
  the same-origin reverse proxy for `GET /api/v1/models`, HOST/PORT
  configuration precedence (flags over env over positional), and the error
  responses (404, 405, 502 upstream-unreachable, port-in-use).
- `container`: the Docker deployment's behavior — non-root image with a
  `HEALTHCHECK`, `HOST=0.0.0.0` / `PORT=8765` defaults, and the compose
  service publishing `8765:8765`.

### Modified Capabilities

None — `openspec/specs/` is empty; there is nothing to modify.

## Impact

- **Files**: only `openspec/changes/bootstrap-specs-baseline/` (this proposal,
  the three spec deltas, `design.md`, `tasks.md`). Archiving merges the deltas
  into `openspec/specs/` on the feature branch.
- **ADR impact: none** — no new, modified or superseded ADRs. The change
  records today's behavior and changes no durable decision; `design.md`
  states this explicitly after consulting the ADR index.
- **Out of scope**: any behavior change (features, fixes, UX tweaks); edits to
  `app.js`, `serve.py`, `index.html`, `styles.css`, the Docker files, the
  manual validation checklist itself; CI setup; changes to `docs/` outside the
  change folder. Where code and checklist disagree, the code wins — the
  discrepancy is noted here, not silently fixed on either side.
- **Discrepancies noted (code wins)** — no hard contradictions found while
  drafting; three places where the code is broader than the AGENTS.md
  checklist, recorded so the specs describe the code, not the checklist:
  1. `serve.py` answers **every** non-GET/HEAD method with 405 (`Allow:
     GET, HEAD`) on **any** path — the checklist mentions only "405 for
     POST-to-proxy"; `HEAD /api/v1/models` is also 405.
  2. The proxy forwards an upstream **HTTP error** status and body unchanged
     (e.g. an upstream 404); the JSON "upstream unreachable" error (502) is
     produced only for network-level failures (DNS, refused, timeout).
  3. `serve.py` also answers `HEAD` on static paths (headers with
     `Content-Length`, no body) — the checklist covers only `GET`.
- **Tuff**: KIL-1 (this work). Checked for related open work in the
  Kilo AI Models project — none exists; nothing is duplicated.
