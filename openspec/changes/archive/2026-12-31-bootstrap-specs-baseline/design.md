# Design

## Context

See proposal.md — Why. `openspec/specs/` is empty; the system's behavior is
documented only in code, AGENTS.md's manual validation checklist,
`docs/architecture.md` and `docs/known-issues.md` (KI-1). This change
authors the baseline contracts and nothing else — no code is touched. The
behavioral surface is small enough to cross-check completely: `app.js` (all
frontend logic), `serve.py` (server), `index.html`/`styles.css` (UI surface),
`Dockerfile`/`docker-compose.yaml` (deployment).

## Goals / Non-Goals

**Goals:**

- A capability breakdown whose boundaries survive the system's evolution —
  each capability owns one deployable surface's behavior.
- Every requirement traceable to code on this branch, and every item of the
  AGENTS.md manual validation checklist covered by at least one scenario
  (the checklist is the map of the behavioral surface).
- The baseline archived on the feature branch before the PR, so `main` gets
  the specs with the merge.

**Non-Goals:**

- Changing any behavior, or recording any behavior the code does not have
  today (specs are a record, not a wish list).
- Fixing the noted code-vs-checklist discrepancies on either side — they are
  recorded in proposal.md and resolved code-first; a behavior change to
  reconcile them would be its own change.
- New tooling, test frameworks or CI (ADR-00003 and the deferred CI decision
  bind; verification stays the manual checklist).

## Decisions

### 1. Capability breakdown: three capabilities, one per deployable surface

`models-table` (browser app), `dev-server` (`serve.py`), `container`
(Docker). Rationale: the system has three surfaces that can change
independently — the page (`app.js`/`index.html`/`styles.css`), the local
server (`serve.py`), and the image (`Dockerfile`/`docker-compose.yaml`). A
future change to one surface should diff against exactly one spec file, and
the spec-drift rule ("update the affected capability spec in the same
commit") stays unambiguous.

Alternatives considered:

- **One catch-all capability** (`kilo-models`): rejected — it would mix
  browser, server and image behavior into one file, making the drift rule
  noisy and the file a grab-bag (the propose guidance explicitly warns
  against broad catch-alls).
- **Splitting the frontend further** (e.g. `model-data` vs `table-controls`):
  rejected — the normalizer exists only to feed the table; no future change
  touches fetch/normalization without touching the table, so the seam would
  never be used alone. `models-table` is large but cohesive: it owns every
  observable behavior of the page.
- **Folding `container` into `dev-server`**: rejected — the image adds its
  own behavior (non-root user, healthcheck, `HOST=0.0.0.0` default, compose
  publishing) that `serve.py` itself does not have; they are different
  contracts with different verification (checklist Docker items vs server
  items).

### 2. Code wins over checklist; discrepancies are recorded, not fixed

Where AGENTS.md's checklist and the code disagree or the checklist is
narrower (the three cases in proposal.md — 405 on every non-GET/HEAD method,
upstream HTTP errors forwarded vs the 502 JSON error, HEAD on static paths),
the spec describes the code. The checklist stays the verification map; the
discrepancies are noted in proposal.md so a later change can reconcile them
deliberately.

Alternative considered: spec the checklist wording instead — rejected; a
contract that the code does not implement would be aspirational, which
ADR-00001 and AGENTS.md forbid.

### 3. No new or superseding ADR

Consulted `docs/adr/README.md` before deciding, per the config rules:

- ADR-00001 (planning is OpenSpec) — this change *applies* it; it changes
  no decision in it.
- ADR-00002 (conventional commits + generated changelog) — untouched; the
  archive commit follows it.
- ADR-00003 (zero-dependency vanilla stack) — untouched; the specs record
  the zero-dependency behavior as it is, they do not decide it.

The capability breakdown is a per-change decision that does not outlive this
change (a future change may restructure specs by editing them, not by
superseding a decision) — it lives here, per the ADR index's own rule: "An
ADR is only for decisions that outlive one change." **No ADR is written or
superseded by this change.**

### 4. Implementation is cross-check work, not coding

There is no code to implement: the implementation session verifies each
requirement against the actual code and the running app (Tier 2 = the full
manual validation checklist, the highest tier that applies), fixes any delta
discrepancy in the change's spec files, then runs `openspec validate` and
archives on the branch. Phases are grouped by surface (see tasks.md) so each
phase gate reports one verifiable unit.

## Risks / Trade-offs

- [A requirement slips through the cross-check and the baseline records
  something false] → Phase tasks name the code each requirement comes from;
  Tier 2 runs the whole manual checklist against the running app;
  `openspec validate --strict` before archive.
- [The checklist itself has gaps (it was written before the specs)] → every
  requirement was drafted from the code, not the checklist; the checklist
  only verifies. Gaps found during cross-check are noted in the gate report,
  not silently patched into the checklist.
- [KI-1 resolves upstream (gateway adds CORS) and the `file://` spec becomes
  stale] → accepted for now: the spec records today (KI-1 says the proxy is
  the working path); a gateway release that sends CORS headers is exactly
  what `docs/known-issues.md` KI-1 tracks as the revisit trigger, and the
  fix would be its own change diffing this baseline.
- [Docker verification needs a working docker daemon] → the container phase
  falls back to inspecting `docker build` output/config and states plainly
  in the gate report what could not be run live.

## Migration Plan

None — no deployment, no data, no rollback beyond `git revert` of the
archive commit. Order: plan approval → cross-check phases with gates →
`openspec validate` + archive on `feat/bootstrap-specs` → coordinator drives
PR/merge (steps 5–6 of docs/development.md).

## Open Questions

None.
