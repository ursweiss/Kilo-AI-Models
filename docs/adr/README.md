# Architecture Decision Records (ADRs)

Durable architectural decisions for Kilo AI Models: short, immutable
records of **why** the system is shaped the way it is.

How the pieces relate:

- **Specs** (`openspec/specs/`) — what the system does today (behavior
  contracts).
- **ADRs** (this directory) — why lasting decisions were made, and which
  alternatives lost.
- **Change designs** (`openspec/changes/<name>/design.md`) — decisions for
  a single change, archived with it. An ADR is only for decisions that
  outlive one change.

## Format

- File: `NNNNN-short-slug.md` — five-digit number, sequential, never
  reused.
- Sections: **Status** · **Context** · **Decision** · **Consequences** ·
  **Alternatives considered**.
- Status: `Accepted` · `Superseded by ADR-NNNNN` · `Deprecated`.
- One decision per ADR. Supersede, never edit history — the only allowed
  later edit is the Status line of a superseded ADR.
- Keep it short (half a page to a page): rationale over mechanics.
- A change that affects a decision updates the ADRs only by superseding;
  per-change decisions stay in the change's `design.md`.
- Blank template: the [Template](#template) section below — copy it to
  `NNNNN-short-slug.md` and fill in.

### No versions in ADRs

An ADR **may** name the chosen technology; it **must not** name versions —
versions age with every update and would force stale records or pointless
supersessions. Current versions and pins live in the maintained files:
`AGENTS.md`, the project's manifests/lockfiles, release docs.

## Template

```markdown
# ADR-NNNNN — <title>

**Status**: Accepted

<!-- Status is one of: Accepted · Superseded by ADR-NNNNN · Deprecated.
If recorded retrospectively, say so, e.g.:
*Recorded retrospectively (<date>); the decision has been in effect since <origin>.* -->

## Context

<forces that made a decision necessary: constraints, environment, history —
what is true today that makes this decision non-obvious>

## Decision

<the choice, stated plainly — one decision per ADR>

## Consequences

<what follows: obligations, trade-offs, what gets easier/harder — include
the costs; a consequences section without costs is a marketing doc>

## Alternatives considered

<options that lost, and why — this section is mandatory; an ADR without
lost alternatives cannot be meaningfully superseded later>
```

## Index

<!-- Keep in sync: one row per ADR, newest at the bottom. The template's
own governance ADRs (00001, 00002) apply to every project derived from
this template — keep them; projects add 00003 onwards. -->

| # | Title | Status | Gist |
| --- | --- | --- | --- |
| [00001](00001-openspec-planning-and-adr-governance.md) | Planning is OpenSpec; decisions are ADRs | Accepted | Spec-driven planning for every non-trivial change; durable decisions recorded here |
| [00002](00002-conventional-commits-generated-changelog.md) | Conventional Commits with a generated changelog | Accepted | Commit messages + PR titles generate CHANGELOG.md; squash-merge-only |
| [00003](00003-zero-dependency-vanilla-stack.md) | Zero-dependency vanilla stack | Accepted | Vanilla HTML/CSS/JS + Python-stdlib server; no build step, no packages, no lockfile; superseded only by explicit maintainer decision |
