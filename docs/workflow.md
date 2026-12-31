# Workflow — Kilo AI Models

How code gets onto `main`, and how `main` ships. This file is the model and
policy: branching, commits, PRs and releases. The step-by-step procedure
agents follow (worktree-first runbook, session model, approval points,
failure paths, cleanup) lives in [development.md](development.md);
planning is OpenSpec — see [AGENTS.md](../AGENTS.md) "Workflow".

<!-- Note: this model is deliberately generic (single maintainer + AI
agents, small code base). Adapt it — branch model, merge strategy, CI
gates — as the project grows; every adaptation that outlives a single
change belongs in an ADR (docs/adr/). -->

## The model

1. **`main` is the only long-lived branch** — releasable at any time.
2. **Non-trivial work happens on short-lived branches** —
   `feat/<topic>`, `fix/<topic>`, `agent/<ticket-slug>` — ideally merged
   within a day. **One worktree = one branch = one unit of work, planned
   as one OpenSpec change** ([development.md](development.md) step 2).
3. **Trivial changes (docs, copy, one-liners) go straight to `main`** — no
   ceremony where none is needed. Any commit that changes behavior still
   updates the affected capability spec in the same commit.
4. **PRs are the gate for contributor code** (and available to the
   maintainer for anything they want reviewed): the PR title and the
   branch commits are linted, the PR is squash-merged, the branch is
   deleted after merging.
5. **Releases are tag-driven** — a `vX.Y.Z` tag on `main` is the release;
   `CHANGELOG.md` is generated from the conventional history between tags
   (`scripts/generate-changelog.sh`).

## Branch conventions

- **Naming**: `feat/<topic>`, `fix/<topic>`, `agent/<ticket-slug>` —
  kebab-case topic; where a ticket system exists, the slug derives from the
  ticket handle.
- **Lifetime**: short — ideally merged within a day. Work that lives longer
  gets split; that is a signal to split the work, not to introduce a second
  permanent branch.
- **AI-agent worktrees**: a git worktree *is* a branch with a directory —
  one unit of work per worktree/branch; the maintainer merges in sequence.
  The main checkout stays on clean `main`.

## Commits & pull requests

- **Conventional Commits** everywhere — enforced locally by the
  `commit-msg` hook (`.githooks/commit-msg`) and by the PR title lint
  (see AGENTS.md "Conventions").
- **The PR title is the changelog entry**: the squash-merge puts the PR
  title on `main`, and the changelog generator turns it into a dated entry.
  A free-form PR title produces a free-form (or missing) changelog entry —
  get it right at creation.
- **Squash-merge only** — one feature, one commit on `main`; the branch is
  deleted after merging (`gh pr merge --squash --delete-branch`).
- **Hooks stay on** — never `--no-verify`.

## Releases

- Tag `main` with `vX.Y.Z` (SemVer: `feat` → minor, `fix` → patch,
  breaking change → major — the changelog groups make the bump visible).
- Regenerate the changelog before tagging
  (`scripts/generate-changelog.sh`), commit it as `chore(release): vX.Y.Z`,
  then tag that commit.
- Release tooling (CI publish, signing, packaging) is a project decision —
  when chosen, document it here and in a runbook `docs/release.md`, and
  record the policy in an ADR.

## CI

CI configuration is a project decision (language, runners, gates). When
added, it should at minimum:

- lint PR titles and branch commits (Conventional Commits),
- validate OpenSpec artifacts (`openspec validate --all`),
- run the verification tiers defined in AGENTS.md appropriate to the
  branch (full tiers on PRs; cheap gates on every push).

Keep CI actions pinned and permissions least-privilege — record the policy
in an ADR if it is durable.
