# Development runbook — Kilo AI Models

The step-by-step procedure for working on this repository — written for AI
agents, valid for humans. The model and policy behind these steps live in
[workflow.md](workflow.md); the rules every agent must respect live in
[AGENTS.md](../AGENTS.md). Planning is OpenSpec (ADR-00001); durable
decisions live in [docs/adr/](adr/README.md).

## Session model — who runs which step

Agent context is a budget, and a planning or implementation conversation
burns it fast. The rule: **sessions are disposable; the worktree and the
Tuff task are the handoff media.** Never hand work to the next session as
conversation history — hand it as files (code, `openspec/changes/<name>/`,
`tasks.md`) and a Tuff comment. The steps below assume three roles:

- **Coordinator** — the session on the main checkout. Creates the worktree
  (step 1), spawns the phase sessions, relays the maintainer's decisions at
  the approval points, updates the Tuff task, and drives steps 5–6. It
  never implements or authors change artifacts (Tier 0 trivial changes on
  explicit maintainer instruction aside).
- **Proposal session** — a fresh session in the change worktree; runs step 2
  and iterates with the maintainer until the plan is approved. Its
  conversation is disposable: the approved artifacts and the Tuff comment
  ("plan approved", naming the change) carry everything the next session
  needs.
- **Implementation session** — a fresh session in the same worktree; runs
  steps 3–4 and pauses at phase gates. It bootstraps from AGENTS.md + the
  change folder only — never from the proposal conversation. Phase gates
  are the natural moments for a restart or a maintainer-initiated
  `/compact`.

**Launch rule — paths, not content.** Any session that launches another —
the coordinator spawning a proposal session, a proposal session spawning
the implementation session, any restart — writes the bootstrap brief to a
file and passes only a short prompt naming its path. A prompt never pastes
brief content: a long inline prompt string can break the launch, and the
orca-cli skill gives `--prompt` no file form for the same reason.

**Restart rule.** When a session approaches the context budget (≈500K by
default) or visibly struggles, it stops **at a task boundary**: write a
handoff note into `tasks.md` (done / tried-and-failed / next) and a Tuff
comment, then a fresh session in the same worktree continues from
`tasks.md`. A task that fails verification twice stops and hands off
instead of retry-looping. Tasks flagged risky in `tasks.md` may be given
their own fresh session from the start. Restart from disk beats compaction:
code, artifacts and Tuff survive a restart; a summary of a bloated session
does not.

## 0. Setup (once per clone)

```bash
scripts/setup-hooks.sh        # enable .githooks (pre-commit + commit-msg)
```

Read, in order: `AGENTS.md`, then this file. Before designing anything,
read the ADR index (`docs/adr/README.md`) — every Accepted ADR binds.

## 1. Worktree + branch, before any edit

**An `Incomplete` Tuff task is refined before this step.** If the task
carries the `Incomplete` label, stop: refine its description and get the
maintainer's approval first, changing no files until then (AGENTS.md
"Working a KIL task" step 2). Only an approved task reaches the steps below.

**`main` must be up to date before anything starts.** Fetch and
fast-forward the main checkout first; if it will not fast-forward (local
commits, divergence), stop and report — never branch from a stale `main`,
never force.

```bash
git fetch origin
git merge --ff-only origin/main    # in the main checkout
```

Then create the worktree with Orca so the work is visible in Orca
(AGENTS.md "Workflow" — other mechanisms only where Orca's are not
usable):

```bash
orca worktree create --name <topic> --parent-worktree active   # add --agent/--prompt to launch the proposal session
```

- Branch naming: `feat/<topic>`, `fix/<topic>`, `agent/<ticket-slug>`.
- One worktree = one branch = one unit of work. The main checkout stays on
  clean, up-to-date `main`.
- `--parent-worktree active` makes the change worktree an explicit **child
  of the main checkout** in Orca — change worktrees are always bound to
  main, never detached. Parentage is Orca lineage only: the Git base stays
  the repo default (`main`); never pass `--base-branch` unless deliberately
  stacking branches. `--no-parent` severs the lineage — for genuinely
  independent work only, never a change worktree.
- Trivial changes (Tier 0: docs, copy, formatting, one-liners) skip the
  worktree and the planning steps — direct to `main` only on explicit
  maintainer instruction, hooks on, and update the affected spec in the
  same commit if behavior changes.

## 2. Plan as an OpenSpec change, in the worktree

Run in a **fresh proposal session** (session model above). Use the
`openspec-propose` skill: proposal, spec deltas, design, tasks. The
proposal session is the only author of these artifacts: a maintainer
asking the coordinator to start work on a task authorizes the coordinator's
session-model actions (worktree, launch, relay) — never the coordinator
writing the artifacts itself.

- The change may carry spec deltas for more than one capability.
- Design decisions that depend on a library's capabilities cite a Context7
  lookup (AGENTS.md "MCPs") — not training-data memory.
- `tasks.md` groups tasks under `## N. <phase>` headings — 2–5 coherent,
  cumulatively verifiable phases (a small change may have one). Each phase
  is a quality-gate unit (step 3); the plan review approves the phase
  breakdown too.
- The design consults the ADRs and states whether a new or superseding ADR
  is needed (per `openspec/config.yaml` rules). If yes, write it in the
  same change (`docs/adr/NNNNN-*.md` + index update).
- Check the project's task tracker (if one is configured — see AGENTS.md)
  for related open work and cite it in the proposal; never duplicate.
- Changes are committed artifacts that travel with the branch.

**The plan review is an approval point**: the maintainer approves the
proposal/design/tasks before any implementation.

## 3. Implement

Run in a **fresh implementation session** (session model above), launched
in the **same worktree** as the proposal session. Per the session model's
launch rule, the brief goes in a file and the prompt only names its path —
never paste brief content into `--prompt`, whose long inline string can
break the launch:

```bash
# 1. write the implementation brief to a file (your file tool)
# 2. launch with a one-line prompt naming the path
orca agent launch --worktree <selector> --agent <agent> \
  --prompt 'Read <brief-file-path> and implement the change tasks in order.'
```

The restart rule's fresh session uses the same command. Use the
`openspec-apply-change` skill: work the change's tasks in order.

- Before a task touches a library API, look it up: Context7
  (resolve-library-id → `query-docs`) for library docs, DeepWiki for a
  dependency's internals; web search only as fallback (AGENTS.md "MCPs").
- Keep `tasks.md` status current as you go — it is the resume point for
  restarts.
- **Phase gates** — the `## N.` sections of `tasks.md` are phases. Work a
  phase's tasks back-to-back, then **pause at the phase end**: run the
  phase's verifications (its tasks' `Verify:` lines), post a compact gate
  report as a Tuff comment (tasks done, verification results, deviations
  from `design.md`, open questions, recommended next action), and wait for
  the maintainer's approval before the next phase. Hard gate by default;
  the maintainer may pre-authorize back-to-back phases for a specific
  change ("gate only on triggers"). Pause automatically within a phase on
  a twice-failed verification, a plan error or scope deviation (revise via
  `openspec-update-change` + re-approval), or the context budget
  approaching (restart rule above).
- Follow AGENTS.md conventions (naming, module layout, error handling).
- Verify per the verification tier that matches the change size (AGENTS.md
  "Verification"; when more than one tier applies, use the highest).
- Any commit that changes behavior updates the affected capability spec
  (`openspec/specs/`) in the same commit.

## 4. Verify + archive on the branch

- **Verify** (manual — no skill): check the code against the change's
  specs and tasks; run `openspec validate <change>`.
- **Archive** (`openspec-archive-change`): spec deltas merge into
  `openspec/specs/`, the change moves to `openspec/changes/archive/`.
  Archive happens **on the feature branch, before the PR** — never after
  merge. If the change added or superseded an ADR, the ADR index
  (`docs/adr/README.md`) is updated in the same commit.

## 5. Commit, push, PR — approval points

- Commit with a conventional message (ticket handle in the subject where a
  tracker exists), hooks on — never `--no-verify`.
- **Agents never push to `main`.** Push the branch, open the PR with a
  **conventional title** (it becomes the squash-merge commit = the
  changelog entry).
- Propose and wait unless the instruction pre-authorizes the runbook.

## 6. CI green → merge → cleanup

- Wait for CI (`gh pr checks <n> --watch`).
- Merge: `gh pr merge <n> --squash --delete-branch`.
- Close the Tuff task — the merge is the trigger, whoever performs it
  (AGENTS.md "Working a KIL task" step 6): move it to **Done** and post the
  delivery comment. A merged PR whose task still sits in In Progress or
  In Review is drift; fix it, do not walk past it.
- Clean up from the main checkout until **only `main` remains**:
  `git worktree remove <path>` (path from `git worktree list` — Orca drops
  the workspace entry automatically when its checkout goes),
  `git fetch --prune`, `git branch -D <branch>` (a squash-merge makes `-d`
  refuse). Sessions are disposable and leave nothing behind: their record
  is `tasks.md` + the Tuff task, never the session itself.
- Confirm `main` contains the change — and that `git worktree list` shows
  only the main checkout.

## Failure paths

- **A session grows heavy or a task loops** — follow the restart rule
  (session model): handoff note into `tasks.md` + Tuff, fresh session,
  continue. Never retry-loop past two failed verifications, and never
  treat a compaction summary as a handoff.
- **A task in the plan turns out to be wrong** — don't improvise: revise
  the change (`openspec-update-change`), get re-approval, then continue.
- **Verification fails and the fix is out of scope** — stop, report what
  fails and why; do not widen the change silently.
- **A decision surfaces mid-implementation that outlives the change** —
  write the ADR in the same change (step 2's rule applies retroactively).
- **Hooks block a legitimate commit** — fix the cause; `--no-verify` is
  forbidden (AGENTS.md "Forbidden patterns"). If the hook itself is wrong,
  change the hook in its own reviewed change.

## Trivial changes (Tier 0)

Docs, copy, formatting, one-liners: direct to `main` on explicit maintainer
instruction, no worktree, no OpenSpec change — the session model's single
exception. The spec-drift rule still applies: a behavior change updates the
affected capability spec in the same commit, whatever the tier.
