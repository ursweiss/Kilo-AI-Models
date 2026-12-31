# ADR-00002 — Conventional Commits with a generated changelog

**Status**: Accepted

*Recorded as part of this repository template; the decision applies to
every project derived from it.*

## Context

Agent-driven projects produce many small commits across many sessions and
branches. A changelog maintained by hand drifts (or gets abandoned);
free-form commit messages carry no machine-readable structure. At the same
time, the merge strategy determines what actually lands on `main`: with
squash-merges, the PR title *is* the commit — and therefore the changelog
entry.

## Decision

- **Conventional Commits** for every commit and every PR title:
  `<type>(<optional scope>)!: <subject>`, types `feat`, `fix`, `docs`,
  `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`;
  breaking changes marked with `!` or a `BREAKING CHANGE:` footer.
  Enforced by the `.githooks/commit-msg` hook (pure bash — no toolchain
  required).
- **`CHANGELOG.md` is generated, never hand-edited**, from the
  conventional history by `scripts/generate-changelog.sh` (Keep a Changelog
  format; one dated section per `v*` tag; everything else under
  `[Unreleased]`).
- **Squash-merge only** — one feature, one commit on `main`; the PR title
  becomes that commit and the changelog entry.

## Consequences

- The changelog, the SemVer bump signal (breaking → major) and the release
  notes all derive from the same structured source; a free-form message
  never reaches them.
- Commit discipline becomes a hard, local requirement (hook) instead of a
  convention that decays.
- Cost: authors must learn the type vocabulary; the hook's error message
  points at AGENTS.md "Conventions" to keep that cheap.
- Projects that outgrow the zero-dependency generator can switch to
  git-cliff (or similar) without changing the commit rules — only the
  generator's config.

## Alternatives considered

- **Hand-maintained changelog**: always stale or abandoned in fast-moving
  agent workflows. Rejected.
- **Semantic-release-style automation** (version bump + publish driven by
  commits): powerful but couples the changelog to a release pipeline the
  project may not have yet; it also demands a language toolchain. Rejected
  as the baseline — a project can adopt it later on top of these commit
  rules.
- **Free-form messages + a curated release-notes doc**: human-readable but
  ungeneratable and unlintable; curation cost grows with every release.
  Rejected.
- **Merge commits instead of squash**: preserves branch topology but puts
  many small, sometimes non-conventional commits on `main`, making the
  changelog noisy. Rejected — the workflow model (docs/workflow.md) prefers
  one clean commit per unit of work.
