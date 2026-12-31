# Contributing

Thanks for your interest in improving Kilo AI Models!

## Licensing of contributions

Kilo AI Models is released under the GNU General Public License Version 3
(see the [LICENSE](LICENSE) file). Unless you explicitly state otherwise,
any contribution you intentionally submit for inclusion in the project —
patches, pull requests, code in issues, etc. — is provided by you under the
terms and conditions of that license, without any additional terms or
conditions.

## Ground rules

- Follow the project's conventions and quality gates — see
  [AGENTS.md](AGENTS.md) (stack, commands, verification tiers).
- **Planning is OpenSpec**: every non-trivial change is proposed, reviewed
  and archived through `openspec/` — see [AGENTS.md](AGENTS.md) "Workflow"
  and [docs/development.md](docs/development.md). Trivial changes (docs,
  copy, one-liners) skip the ceremony.
- Durable architectural decisions are proposed as ADRs
  ([docs/adr/README.md](docs/adr/README.md)); decisions for a single change
  live in the change's `design.md`.
- **Zero dependencies** (ADR-00003): vanilla HTML/CSS/JS, no build step, no
  packages — discuss any exception in an issue first; it needs an explicit
  maintainer decision and an ADR.
- Dark theme only, classic scripts only, every API string escaped — see
  [AGENTS.md](AGENTS.md) "Constraints".

## Commit messages

This project uses [Conventional
Commits](https://www.conventionalcommits.org/), enforced by a git hook
(`.githooks/commit-msg`) — a commit whose message doesn't match is
rejected:

```
feat(scope): add the thing
└┬──┘ └──┬─┘ └───────┬────────┘
type   scope   subject (≤ 100 chars)
```

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
  `build`, `ci`, `chore`, `revert`. The scope (module name) is optional.
- Use the message body for the what & why; breaking changes need a
  `BREAKING CHANGE:` footer or a `!` after the type/scope.
- These messages generate [CHANGELOG.md](CHANGELOG.md) — a free-form
  message never reaches it. Keep them meaningful, one commit = one change.

## Branches & pull requests

- Branch off `main` and keep it short-lived — one feature or fix per
  branch, ideally merged within a day. Naming: `feat/<topic>`,
  `fix/<topic>`, `agent/<ticket-slug>`.
- **The PR title becomes the changelog entry** (squash-merge): it must be
  a valid Conventional Commit header, e.g.
  `feat(viewer): add hold-last-frame swaps`.
- Run the appropriate verification tier before opening a PR (see
  [AGENTS.md](AGENTS.md) "Verification").
- PRs are squash-merged ("one feature, one commit"); the branch is deleted
  after merging.

## Issues and feature requests

Open an issue with what you expected, what happened, and steps to
reproduce. For feature requests, describe the problem first and the
proposed solution second — the OpenSpec proposal that follows will need
both.
