# AGENTS.md — Kilo AI Models

Kilo AI Models is a single-page, zero-dependency web app that lists every
LLM model from the Kilo AI gateway (`https://ai-gateway.kilo.ai/api/v1/models`,
no auth) in a sortable, searchable, dark-theme table. It is for anyone who
wants a live view of the gateway's models without an API key, a build
toolchain or a server. It must never add a dependency, a build step or a
framework (ADR-00003), never insert an unescaped API string into the DOM,
and never break the `file://` path.

## Stack

- **Frontend**: vanilla HTML/CSS/JS — classic scripts only, no ES modules,
  no bundler, zero dependencies, no lockfile (ADR-00003).
- **Server**: Python 3 stdlib only (`serve.py` — static files +
  `/api/v1/models` reverse proxy); zero dependencies.
- **Container**: Docker — non-root image with a `HEALTHCHECK`
  (`Dockerfile`, `docker-compose.yaml`).
- Version policy: nothing to pin — the project has no dependencies at any
  layer (ADR-00003).

## Commands

The single source of truth for how to build, run and verify. Agents
copy-paste these — keep them exact and runnable from the repo root. There is
no test framework; verification is the syntax checks and the manual
checklist below.

```bash
# Serve locally (static files + /api/v1/models proxy)
python3 serve.py          # serves on http://127.0.0.1:8765
python3 serve.py 9000     # custom port
python3 serve.py --port 9000 --host 0.0.0.0   # flags (override positional)
HOST=0.0.0.0 PORT=9000 python3 serve.py       # env vars

# Run in a container (binds 0.0.0.0:8765, see README.md)
docker compose up --build

# Syntax checks (no test framework exists)
node --check app.js
python3 -m py_compile serve.py

# Regenerate CHANGELOG.md from Conventional Commits
scripts/generate-changelog.sh
```

Open http://127.0.0.1:8765 in a browser. `serve.py` serves the static files
and reverse-proxies `GET /api/v1/models` to the gateway (same-origin,
bypassing the gateway's lack of CORS). The app can also be opened directly
from `file://`: it will attempt a direct fetch and show a friendly error
state if the gateway does not send CORS headers (today it does not, KI-1).

`HOST` (default `127.0.0.1`) and `PORT` (default `8765`) are also read from
the environment; `--port`/`-p` and `--host`/`-H` flags override them, and
the positional port argument is overridden by `--port`. In Docker the image
sets `HOST=0.0.0.0` so the port can be published.

## Verification

| Tier | When | What to run |
| --- | --- | --- |
| 0 — trivial | docs, copy, formatting, one-liners | none (or the syntax check of the touched file) |
| 1 — small/local | one-file change (`app.js` / `styles.css` / `serve.py`) | syntax check of the touched file (`node --check app.js`, `python3 -m py_compile serve.py`) + the affected manual-checklist items via `python3 serve.py` |
| 2 — feature-level | new logic, cross-cutting changes, `Dockerfile`/`docker-compose.yaml` changes | full manual validation checklist below + `docker compose up --build` smoke test |

Rules of thumb:

- When a change matches more than one tier, use the highest one that applies.
- There is no test framework: the **Manual validation checklist** below is
  the project's test suite — "tests passing" means those items pass.
- Any commit that changes behavior updates the affected capability spec
  (`openspec/specs/`) in the same commit — specs must not lag the code.

## Skills — the OpenSpec workflow

Planning is OpenSpec (ADR-00001). Load the skill that matches the step —
never re-derive the workflow by hand:

| Step | Skill |
| --- | --- |
| Status / routing / "where do I stand?" | `openspec` |
| Think a change through before deciding | `openspec-explore` |
| Propose (proposal + spec deltas + design + tasks) | `openspec-propose` |
| Revise an existing plan | `openspec-update-change` |
| Implement the change's tasks | `openspec-apply-change` |
| Update main specs without archiving | `openspec-sync-specs` |
| Archive a finished change | `openspec-archive-change` |

The verify step has no skill: it is manual — check the code against the
change's specs and tasks, then `openspec validate <change>`.

## Workflow

`main` is the only long-lived branch; every non-trivial change is proposed,
reviewed, implemented, verified and archived through OpenSpec. Condensed
flow — the canonical runbook with approval points and failure paths lives
in **docs/development.md**; the branch/commit/PR model lives in
**docs/workflow.md**:

1. **Worktree + branch before any edit** — one worktree = one branch = one
   unit of work. **`main` must be up to date before anything starts**:
   fetch the remote and fast-forward the main checkout first — never
   branch from a stale `main`; a main that will not fast-forward (local
   commits, divergence) is a stop-and-report situation. Then create the
   worktree with Orca as an explicit **child of the main checkout**
   (`orca worktree create --parent-worktree active`; exact command and
   flags in docs/development.md step 1) so the work is visible in Orca;
   other worktree mechanisms only where Orca's are not usable. An
   `Incomplete` Tuff task is refined and approved before the worktree
   exists (Task management below). Branch naming: `feat/<topic>`,
   `fix/<topic>`, `agent/<ticket-slug>`. Trivial changes (Tier 0) may go
   straight to an up-to-date `main` on explicit maintainer instruction.
2. **Plan as an OpenSpec change** — in a **fresh proposal session** in the
   worktree (session model below), via `openspec-propose`: proposal, spec
   deltas, design, tasks. The design consults the ADRs
   (`docs/adr/README.md`) and states whether a new or superseding ADR is
   needed. **The plan review is an approval point** — the maintainer
   approves before any implementation.
3. **Implement** — in a **fresh implementation session** in the same
   worktree (`openspec-apply-change`), per the change's tasks and the
   conventions below; verify per the tier table above. `tasks.md` groups
   tasks into phases; each phase end is a quality gate (development.md
   step 3).
4. **Verify + archive on the branch** — `openspec validate <change>`, then
   `openspec-archive-change` (spec deltas merge into `openspec/specs/`, the
   change moves to `openspec/changes/archive/`). ADRs the change introduced
   or superseded land in the same commit (index included).
5. **Commit, push, PR** — conventional commit messages (below), hooks on,
   PR with a **conventional title** (it becomes the squash-merge commit and
   the changelog entry). Commit / push / PR / merge are approval points
   unless the instruction pre-authorizes the runbook.
6. **Merge + cleanup** — squash-merge only; close the Tuff task (the merge
   is the trigger — Task management below); then remove the worktree, prune
   and delete the branch — only `main` remains.

### Session model — fresh sessions are mandatory

Sessions are disposable. The worktree (files on disk) and the Tuff task are
the only handoff media — never a session's conversation history.

**Every change gets a fresh proposal session and a fresh implementation
session, in its worktree — no exceptions.** The requirement is
unconditional: it never depends on the context budget, and it holds even
when the design context is already in the current session. Its single
exception is **Tier 0 trivial changes** (docs, copy, formatting,
one-liners) — committed straight to `main` on explicit maintainer
instruction, no worktree, no OpenSpec change; everything else goes through
the session model. Each step is exclusive to its session:

- The **proposal session** (fresh, in the change worktree) is the only
  author of the OpenSpec change artifacts — proposal, spec deltas, design,
  tasks — and iterates with the maintainer until the plan is approved.
  Launching the implementation session follows the same launch rule: pass
  the brief's path in the prompt, never its content
  (docs/development.md "Launch rule").
- The **implementation session** (fresh, in the same worktree) is the only
  writer of code. It bootstraps from AGENTS.md + the change folder only —
  never from the proposal conversation — and keeps `tasks.md` current as it
  goes; that file is the resume point.
- The **coordinator** (main checkout) never authors change artifacts and
  never writes code outside the Tier 0 exception above — "writing the
  proposal myself" **is** the violation, even when it would be quicker —
  and never moves its session into a worktree. On "work on KIL-<n>" the
  coordinator's actions are exactly: read the task and move it per the KIL
  lifecycle (refine an `Incomplete` task before anything else), bring `main`
  up to date with the remote (fetch, fast-forward), create the Orca worktree
  as a child of main, launch the proposal session with Orca's tools
  (`orca worktree create --agent --prompt` in the same command that creates
  the worktree; `orca agent launch --worktree` starts a later session in an
  existing worktree — per the orca-cli skill, the prompt passes paths, not
  content), relay the maintainer's decisions at the approval points, update
  the Tuff task, and drive the commit/PR/merge steps.

Before the first write in any session, check the role: which one am I, and
may this session write the file I am about to write?

When a session approaches the context budget (≈500K by default) or visibly
struggles, it stops at a task boundary, writes a handoff note (done / tried
and failed / next) into `tasks.md` and Tuff, and a fresh session continues;
a task that fails verification twice hands off instead of retry-looping, and
tasks flagged risky in `tasks.md` may get their own fresh session. Restart
from disk beats compaction — a summary of a bloated session is lossy; code,
artifacts and Tuff survive. Full lifecycle: docs/development.md "Session
model".

## Task management

Work is tracked in **Tuff** — the task-management system — on an external
server, not in GitHub issues.

- Project: **Kilo AI Models** — found through the Tuff MCP connection
  (`list_projects`); per the docs-hygiene convention its URL is not written
  here.
- Identifiers: task handles `KIL-<number>` (e.g. `KIL-3`); cite the handle
  in commit subjects, PR titles and OpenSpec proposals.
- Lists and people: Backlog, Todo, In Progress, In Review, Done, Canceled.
  A task carries one assignee, or several where the project allows it
  (`several_assignees` in `read_project` — it does here); once a task is
  picked up, the working agent is among its assignees. The `Incomplete`
  label marks a user-written brief: it must be refined and approved before
  any work starts (lifecycle step 2).
- Availability: tasks are reachable through the Tuff API (MCP tools when
  connected). If the server is unreachable, planning continues locally in
  OpenSpec — changes remain the planning record either way.

### Working a KIL task (agent lifecycle)

When asked to work on a task (e.g. "work on KIL-3"):

1. **Read it first** — the task's description is the scope contract (what
   it is for, what it needs, how to know it is done) plus its comments. If
   the description is stale or the scope shifted, update it (`update_task`,
   with its `base_updated_at`) before starting — the contract lives in the
   description, never only in a comment.
2. **Refine an `Incomplete` task before touching anything** — the label
   marks a user-written brief whose description is not yet a scope
   contract. Take the task — assign yourself per step 3's rule — then
   work out what it is for, what it needs and how to know it is done,
   asking the maintainer when unclear, and get the refined description
   approved by the maintainer. **Until it is approved, change no files** —
   no worktree, no code, no OpenSpec artifacts; reading and asking is
   all that is allowed — and the task stays where it is (usually Backlog
   or Todo): never move it to In Progress unrefined. After approval:
   write the refined description (`update_task`, with its
   `base_updated_at`), remove the `Incomplete` label, and only then pick
   the task up.
3. **Pick it up** — when work starts (an `Incomplete` task: only after
   its refinement was approved), move it to **In Progress** and ensure
   the assignee is the working agent — the agent actor in Tuff (`Orca Dev`
   in this workspace; ids from `list_people`). An `Incomplete` task is
   already assigned at refine-start (step 2); any other task is assigned
   here. The project allows several assignees, so add the agent beside
   whoever is already assigned (`assignee_ids_add`) — never remove a
   person. The task carries the work across worktrees and sessions.
4. **Comment at milestones, not at every step** — one comment each for:
   plan approved (name the OpenSpec change), implementation done,
   verification results, PR opened, and blockers (what is blocked and what
   unblocks it). Never paste credentials or private URLs into a comment.
5. **Cite the handle** — commit subjects, PR titles and the OpenSpec
   proposal reference `KIL-<n>` (required above; repeated here because it
   is what ties the GitHub record to the Tuff record).
6. **Deliver, review, close** — when the PR is opened, move the task to
   **In Review**. When the PR is merged (or the maintainer declares the
   task done) — including when the session itself performs the merge —
   post a short delivery comment (what shipped, where — PR and/or commit —
   what remains) and move the task to **Done**. If the server was
   unreachable during the work, reconcile as soon as it is reachable
   again: post the missed comments and status updates.

**Whoever sees a merge closes the task — lists drift when sessions end.**
A task can sit in In Progress or In Review after its PR is merged: the
session that merged may have stopped before closing, or a human merged on
GitHub — then the human moves the task, and this rule is the safety net,
not the expectation. Reconcile a task's list with GitHub reality whenever
you read it — PR open → In Review, PR merged → Done with the delivery
comment — and fix the drift instead of continuing past it.

## Architecture decision records (ADRs)

Durable architectural decisions live in `docs/adr/` (index:
`docs/adr/README.md`):

- Five-digit sequential numbering (`00001-…`), never reused.
- Supersede, never edit history — the only allowed later edit is the
  Status line of a superseded ADR.
- **No versions in ADRs** — current pins live in the maintained files
  (this file, the project's manifests/lockfiles, release docs).
- One decision per ADR; keep it short (half a page to a page): rationale
  over mechanics.
- Per-change decisions live in the change's `design.md` (OpenSpec). An ADR
  is only for decisions that outlive one change.

## Constraints

- Zero dependencies / build / frameworks; vanilla HTML/CSS/JS (ADR-00003).
- Classic scripts only — no ES modules, no bundlers. This keeps the `file://`
  path alive. Do not add a bundler or module imports.
- Dark theme only — do not add a light theme or theme toggle.
- All API strings pass through `escapeHtml()` before insertion.
- Defensive field access everywhere (model-specific keys appear/disappear).
- Persist state under two localStorage keys, both try/catch-guarded:
  `kilo-models-table:v1` (`{sortField, sortDir, search, age}`) and
  `kilo-models-compare:v1` (`{ids, view, sort}` — compared model ids in
  column order + the active view + the active row sort `{field, dir}` or
  `null`; a corrupt or unknown `sort` degrades to unsorted on load with
  `ids`/`view` still restored).
- Release-age filter: `age` is one of `any`, `1w`, `1m`, `3m`, `6m`, `1y`.
  Non-`any` values keep only models whose `created` (unix seconds) falls
  inside the window (7 / 30 / 90 / 180 / 365 days); models with unknown
  `created` are excluded. Filter state is part of the persisted state.

## Conventions

- **Commits**: Conventional Commits (ADR-00002), enforced by the
  `commit-msg` hook — `<type>(<optional scope>): <subject>` ≤ 100 chars.
  Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
  `build`, `ci`, `chore`, `revert`. Breaking changes: `!` marker or a
  `BREAKING CHANGE:` footer — these drive the generated changelog and the
  SemVer major bump.
- **Zero dependencies** (ADR-00003): no package, build step, bundler or ES
  module at any layer without an explicit maintainer decision and a
  superseding ADR.
- **Naming**: markdown docs kebab-case (`docs/development.md`); the app
  keeps its established flat names (`index.html`, `app.js`, `styles.css`,
  `serve.py`); new files follow the same flat, lowercase style.
- **Output safety**: every API string passes through `escapeHtml()` before
  DOM insertion; defensive field access everywhere (model-specific keys
  appear and disappear); `localStorage` access is try/catch-guarded; an
  unreachable gateway degrades to a friendly error state with Retry, never
  a crash.
- **Docs hygiene**: never write credentials or private URLs into any
  document (README, `docs/`, this file, `openspec/`); the Kilo gateway
  endpoint is public and may be documented.
- **Spec drift**: any commit that changes behavior updates the affected
  capability spec in the same commit.
- **Quality gate**: no phase starts without explicit user approval; after
  each phase the maintainer reviews and approves. At implementation time
  "phase" = the `## N.` sections of the change's `tasks.md`; the gate
  mechanics (report, triggers, pre-authorization) live in
  docs/development.md step 3.

## API edge-case notes

- Response shape: `{"data":[ … ]}`; the normalizer also tolerates a bare array
  and the legacy `[{"data":[ … ]}]` wrapper.
- `pricing` values are **strings**; `"-1"` = dynamic (ranked last);
  `"0"` = "$0.00/M"; extra keys (`request`, `image`, `web_search`,
  `internal_reasoning`, `input_cache_read`, `input_cache_write`, `discount`)
  are shown in a tooltip.
- `created` is unix **seconds**; `0` = unknown (sorts last).
- `expiration_date` is `null` or `"YYYY-MM-DD"`; `retires_on` is a strict
  subset — ignore it. A real date shows a red "Deprecated" badge.
- `isFree` boolean; `context_length` may be missing.

## Manual validation checklist

- `curl http://127.0.0.1:8765/api/v1/models | jq '.data|length'` matches the
  direct endpoint count; rendered row count equal.
- App at `http://127.0.0.1:8765`: console clean; status shows "via local proxy".
- Wide viewports: at a viewport wider than 1600px the Models view container is
  1600px wide and centered (table and controls stay inside it); with Compare
  active the cap is lifted — the compare scrollport spans the full width and
  more ~280px columns fit before horizontal scrolling (e.g. 8 of 8 columns fit
  at 2560px vs 3 of 8 at 1280px with the same compared models); at ≤1600px —
  including ≤1280px and the 720px breakpoint — both views render exactly as
  before; the view switcher still renders at the top right of the header in
  both views.
- Dark scrollbars everywhere: every scrollable area — the page, the table
  wrapper (vertical overflow), the compare wrapper (both axes), the
  autocomplete listbox, the age-filter overflow (≤720px) and the pricing
  tooltip — renders a thin dark thumb on a transparent track, never the OS
  white-on-black default; an engine that cannot apply the styling degrades to
  a usable default (documented per engine).
- Page-height layout: with content that fits the viewport, no page-level
  vertical scrollbar in either view; the table and compare wrappers scroll
  internally when their content overflows; the footer sits at the viewport
  bottom without overlapping wrapper content; at extreme-short viewports the
  wrappers keep a usable minimum height (160px) and the page scrolls
  gracefully instead of collapsing the table.
- `file://` mode: friendly error state with instructions; Retry present.
- Spot checks: `kilo-auto/efficient` (dynamic pricing, "unknown" created,
  red `$`); a `:free` model (green `$`, "$0.00/M"); a model with
  `expiration_date` (Deprecated badge + date).
- Sorting per column asc/desc; unknowns last both directions; reload restores
  field+direction.
- Search: one match each in `name`/`id`/`description`; count updates; reload
  restores; Escape clears.
- Age filter: `Any`/`1 Week`/`1 Month`/`3 Month`/`6 Month`/`1 Year` buttons;
  active button shows the accent highlight and `aria-pressed="true"`;
  rows only include models with `created` inside the window (unknown
  `created` excluded); count line and empty-state message include the
  active window; selection persists across reload; clear button resets
  search + age together.
- Copy icon → clipboard contains the `id`; execCommand fallback works.
- Tooltips stay within viewport; pricing "+N" tooltip lists extra keys as labeled rows (human-readable label, right-aligned value), sorted alphabetically; a zero `discount` is hidden, and no button is shown when nothing remains.
- View switcher (Models/Compare): renders at the top right of the header, styled like the release-date filter pills (shared `.pill-group` rules); the active button shows the highlight and `aria-pressed="true"`, the other `"false"`; switching is instant — no network request and the status line's fetched time is unchanged across switches; the active view persists across reloads (stored in `kilo-models-compare:v1`); loading and error states are visible from both views; the page still opens from `file://` and switching works there.
- Compare grid scaffold: with models loaded, Compare restores the empty search column only when no model is compared — the count is derived from the persisted ids on load: a reload with ≥ 1 model compared shows no search column and keeps the saved column order and sort intact, a reload with an empty comparison (fresh start, or the comparison emptied — e.g. by Clear all — before the reload) shows exactly one empty column with a search field on top; removing the last model column — header `×` or list-view compare toggle — shows the one empty search column, including when every saved id is unknown to the loaded model set (ghost ids dropped after the fetch); `+`-added empty columns are session-only and do not survive a reload; adding a model from the list view removes every empty search column (the result matches the reload state — the model columns and the `+` column only); `+` appends another empty column and focuses its search field; Clear all returns to the single empty-column state; horizontal scroll keeps the field-label column fixed and pixel-stable — the field-label column and the corner cell hold their position from the first scroll pixel, never shifting — vertical scroll keeps the model-name header row fixed, and the corner cell stays fixed on both axes; cell borders never disappear while scrolling; every column is ≤ ~280 px wide; rows align across columns; empty and `+` columns are full-height cards with the model columns' corner radius (the `+` column narrower); while no model is selected every column shows a header and a body part with different colors at a minimal height; console clean.
- Column replacement: clicking a model column's name turns that column into the autocomplete search field in place; selecting a model swaps it into the same position; the column's `×` cancels; drag and keyboard reordering are inactive while replacement mode is open. Empty columns carry their own `×` removing just that empty column (the lone empty column with no models stays).
- List-view compare toggle: each row carries a compare symbol beside the copy icon; clicking it adds the model to the comparison (appended in click order) and the symbol shows the added state (accent-filled, `aria-pressed="true"`); clicking it again removes it; the symbol state stays correct after compare changes made in the Compare view; the toggle works while a search or age filter is active (a model outside the window still joins the comparison); adding does not switch views; every other list-view behavior is unchanged.
- Compare row content: a compared model renders as a column whose sticky header shows name, free/paid dot, id and `×`; field rows top→bottom — Description (full inline text, muted "—" when missing), Input and Output pricing (list-view formatting: "$0.00/M", dynamic chip), extra-pricing rows exactly for keys at least one compared model has (alphabetical by label, zero discount hidden, they disappear when no compared model has one), Context, input/output modality badges, Created ("unknown" when missing), Expires (+ red Deprecated badge); a long description stretches the row for all columns with every column staying aligned; hostile/long names render escaped; the list view's combined IN/OUT + "+N" tooltip is unchanged.
- Min/max coloring (with ≥ 2 models compared): Input, Output and every present extra-pricing row (Discount excluded) mark the cheapest value green and the most expensive red; Context marks biggest green / smallest red; Created marks newest green / oldest red; Expires marks farthest-in-the-future green / closest-to-now red; ties mark every sharing cell; missing, "—"/"unknown" and dynamic `-1` cells are never marked and never count toward min/max; marked values render bolder (weight 600) than unmarked ones; at 0/1 models no cell is marked and the grid renders exactly as before.
- Row sorting (with ≥ 2 models compared): the Input, Output and present extra-pricing row headers (Discount excluded), Context, Created and Expires each carry a right-aligned sort symbol (a pure indicator — the whole row header is one button control), and the corner cell labeled "Models" sorts by name; clicking the row name or anywhere on the sortable row header cycles the active row ascending → descending → none (none clears the sort) and activating a different row replaces the sort — only one row sorts at a time; ascending puts green (best) first and descending red (worst) first; undefined values sort after every defined value when ascending and first (with the red group) when descending; ties break by model name ascending, always; the sort reorders the visible columns only — the stored `ids` keep the manual order; Clear all clears the sort; adding a model while sorted re-applies the sort immediately; the sort persists across reloads and a corrupt/unknown stored sort degrades to unsorted with the columns intact; at 0/1 models no sort symbol renders.
- Compare removal: the header `×` removes that column with all its row values and updates the list-view toggle state; the toolbar count matches the visible model columns; Clear all empties the comparison and returns the grid to the single empty-column state.
- Autocomplete search field (per empty column): opens on focus and on input; an empty query lists all models name ascending; typing filters by case-insensitive substring across name/id/description; already-compared models never appear in suggestions; ARIA combobox pattern (input `role="combobox"` with `aria-expanded`/`aria-activedescendant`, popup `role="listbox"`, items `role="option"`); ArrowDown/ArrowUp move the active option (scrolled into view), Enter adds it, Escape closes without adding, mouse click adds and fills the column's slot; clicking away closes the popup; suggestion text escaped; the popup is fully visible — the compare wrapper's full height keeps the absolutely-positioned listbox from being clipped.
- Comparison persistence: the column order persists under `kilo-models-compare:v1` (`{ids}`, column order, try/catch-guarded); a reload restores the columns in the saved order; saved ids unknown to the loaded model set are dropped on load with the rest keeping order; a corrupt or wrong-shape stored value → empty comparison, no crash; localStorage blocked → the app still works; `kilo-models-table:v1`'s value and shape are untouched by any compare operation.
- Column reordering: each model header carries a six-dot grip (grab at rest, grabbing while dragging, `touch-action: none`); dragging it with mouse or touch reorders the columns — while dragging, the remaining columns shift live, the field-row labels stay stable, the grid height stays fixed (no flapping), and a semi-transparent slot box (wider than a hairline, the other boxes' corner radius, 2 px accent border, one continuous box across header and body) marks the drop seam between two columns; a touch drag outside the grip scrolls the page, not the column; a press moving less than ~4 px does not reorder; after a drag the new order survives a reload; with a grip focused, ArrowLeft/ArrowRight move the column one position, focus lands on the moved header, and a polite live region announces "Moved <name> to position N of M".
- Reorder clears the sort: with a sort active, dragging a grip or moving a focused column with ArrowLeft/ArrowRight clears the sort first and reorders manually in the stored order; the drag preview (drop seam, live reflow, locked row heights) behaves exactly as unsorted, a sub-threshold press never clears and a blocked edge move never clears, and the new manual order survives a reload.
- `serve.py`: 404 for missing statics, 405 for POST-to-proxy, upstream outage
  → understandable JSON error, port-in-use message.
- Docker: `docker compose up --build` serves the app on `http://127.0.0.1:8765`
  with the same `/api/v1/models` proxy; container runs as non-root.

## MCPs

Two documentation MCPs are configured (user-level). Call them through
`execute` under `tools["Context7"]` / `tools["DeepWiki"]` — do not
re-derive their content from training data:

- **Context7** — current, version-accurate documentation for libraries:
  API signatures, options, defaults, limits, supported features. Call it
  **before writing any code, configuration or command that uses a
  library, and before stating any fact about a library's API** — even for
  short questions (resolve the library id first, then `query-docs`; pass
  the project's version when known). Skip it for: edits that only use
  APIs already present in the user's code, general concepts or core
  language syntax, small helpers, standard shell/git commands, and docs
  the user pasted or fetched already. Prefer Context7 over web search for
  library docs. After answering a library question from its docs, submit
  feedback once (`submit-docs-feedback`, score 0–5 + short comment).
- **DeepWiki** — AI-generated documentation for GitHub repositories:
  `read_wiki_structure` (topics), `read_wiki_contents` (full docs),
  `ask_wiki_question` (targeted answers about a repo's codebase). Use it
  when investigating an external library's or OSS project's internals or
  architecture — how a dependency is implemented, why a design was
  chosen. Not for this repo's own code (use the files directly).
  Private-mode-only tools (`list_wiki_repos`, `generate_wiki`, `devin_*`)
  are not available.

Web search is the fallback when neither covers the question.

## Changelog

`CHANGELOG.md` is **generated** — never hand-edit it. It is produced from
Conventional Commits by `scripts/generate-changelog.sh` (language-agnostic,
no dependencies beyond git and bash). Preview with
`scripts/generate-changelog.sh --stdout`; the file is written on release
prep and via tagged versions (`vX.Y.Z` tags become dated sections).

## Pre-commit hygiene

A git hook (`.githooks/pre-commit`, enabled once per clone via
`scripts/setup-hooks.sh`) keeps every commit clean:

- **Auto-fixes** (and re-stages): trailing whitespace and missing EOF
  newlines in text files.
- **Blocks** (fails the commit): merge-conflict markers; staged private
  keys / secret files (`*.pem`, `*.p12`, `*.pfx`, `id_rsa*`, `.env`).

A second hook, `.githooks/commit-msg`, validates every commit **message**
against Conventional Commits. Extend both hooks with project checks as the
project grows — they must stay runnable without any language toolchain.

## Forbidden patterns

- Git writes (commit / tag / push / publish) happen only on explicit user
  approval or instruction. Never add or change remotes; never force-push;
  deletions need a dedicated approval.
- Never author OpenSpec change artifacts or implementation code in the
  coordinator session, and never move the coordinator's session into a
  worktree: "writing the proposal myself" is the violation, even when the
  design context is already in-session. Every change is authored in its
  fresh proposal / implementation session (Session model above); the only
  exception is Tier 0 trivial changes on explicit maintainer instruction.
- Never `--no-verify` (skip hooks) and never bypass the plan-review
  approval point.
- Never hand-edit `CHANGELOG.md` or the Status/Decision sections of an
  accepted ADR.
- Never treat `openspec/specs/` as aspirational — it records what the
  system does **today**; proposed behavior lives in
  `openspec/changes/<name>/`.
- Never add a dependency, a build step, a bundler or ES modules (ADR-00003
  — they would break the `file://` path), and never add a light theme or
  theme toggle (dark theme only).
- Never insert an API string into the DOM without `escapeHtml()`.

## Deferred decisions

Deferred items are open **user decisions** — skipped during onboarding
because the answer was not known yet. An agent that encounters a deferred
item (its task touches it, or the item is mentioned) must ask the user to
resolve it: **define it now**, or **remove it permanently**. A deferred
item's marker may never be deleted except by that explicit decision, and
its entry is removed from this list once resolved.

- **CI (GitHub Actions)** — deferred during the 2026-12-31 onboarding
  until the project needs it; no marker; the minimum requirements live in
  docs/workflow.md "CI".
