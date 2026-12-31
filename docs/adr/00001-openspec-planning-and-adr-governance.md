# ADR-00001 — Planning is OpenSpec; durable decisions are ADRs

**Status**: Accepted

*Recorded as part of this repository template; the decision applies to
every project derived from it.*

## Context

Repositories developed with AI agents need a planning and decision record
that survives between sessions, agents and contributors. Ad-hoc plan docs
are inconsistent (naming, structure and depth vary), usually local-only,
and vanish at worktree cleanup; chat history is not a record. Two distinct
needs emerged:

1. **A per-change planning lifecycle** — propose, review, implement,
   verify, archive — with an accumulating record of what the system does
   *today*.
2. **A durable record of decisions that outlive a single change** — the
   "why" behind lasting shapes (stack policies, workflow rules, structural
   constraints).

## Decision

- **Planning is OpenSpec.** Every non-trivial change is proposed, reviewed,
  implemented, verified and archived through OpenSpec:
  `openspec/specs/` records current behavior per capability;
  `openspec/changes/<name>/` holds one planned change (proposal, spec
  deltas, design, tasks) as a committed artifact that travels with the
  branch; archived changes merge their deltas into the specs.
- **Durable decisions live in `docs/adr/`** (this directory), following
  its format rules: five-digit numbering, supersede-never-edit, no
  versions. Per-change decisions live in the change's `design.md`.
- **Trivial changes** (docs, copy, formatting, one-liners) skip the
  planning ceremony but keep the spec-drift rule: a behavior change
  updates the affected spec in the same commit.
- The OpenSpec artifact rules and ADR-consultation steps are encoded in
  `openspec/config.yaml`, so generated proposals, designs and tasks inherit
  them.

## Consequences

- Plan history is committed and durable — every change leaves a permanent
  record (proposal → archive), visible to any clone or agent.
- Specs never lag behavior (spec-drift rule), so `openspec/specs/` is a
  trustworthy map of the current system.
- Agents get a mechanical workflow: skill-per-step, approval points at
  plan review and git writes, validation before archive.
- Cost: a planning ceremony for non-trivial work; offset by the
  standardized structure ad-hoc plans lacked, and by the trivial-change
  escape hatch.

## Alternatives considered

- **Custom per-project plan docs** (a `plans/` directory): worked but
  inconsistent, local-only, and coupled to worktree-cleanup workarounds.
  Rejected — this is exactly the gap OpenSpec fills.
- **Issue trackers alone**: good for task state, no structure for
  proposals/spec deltas/designs, and no accumulating behavior contracts.
  Rejected as the planning record (can coexist as the task tracker).
- **ADRs only, without specs**: records decisions but keeps no accumulating
  record of current behavior and no per-change plan lifecycle. Rejected.
- **No formal process** (chat + README): unreproducible across agents and
  sessions; decisions evaporate. Rejected.
