# Tasks

No code is implemented in this change: the tracked work is the cross-check
of every requirement against the actual code and the running app, fixing
delta discrepancies (code wins — see design.md decision 2), and verifying
the change. Verification tier for all cross-check tasks: **Tier 2** (the
full manual validation checklist in AGENTS.md is the suite; no test
framework exists). Each phase end is a quality gate: run the phase's
verifications, post the gate report as a Tuff comment, wait for the
maintainer's approval (docs/development.md step 3).

## 1. Cross-check `models-table` against code and the running app

- [x] 1.1 Cross-check the data-layer requirements (shape-tolerant
  normalization, proxy fetch + `file://` degraded path/KI-1, escaped
  rendering, defensive field access) in
  `openspec/changes/bootstrap-specs-baseline/specs/models-table/spec.md`
  against `app.js` and the running app (`python3 serve.py`). Verify (Tier
  2): the manual-checklist data items pass — `curl
  http://127.0.0.1:8765/api/v1/models | jq '.data|length'` matches the
  direct endpoint count and the rendered row count; console clean; status
  shows "via local proxy"; `file://` mode shows the friendly error state
  with instructions and Retry. Any requirement not true of the code is
  fixed in the delta file (code wins) or recorded as a discrepancy in the
  gate report.
- [x] 1.2 Cross-check the display and interaction requirements (row
  display, pricing/description tooltips, "+N" extra-pricing tooltip,
  tooltip viewport clamping, sorting with unknowns last both directions,
  search, release-age filter, clipboard copy + execCommand fallback,
  `kilo-models-table:v1` persistence, empty state, status line, single
  dark theme) against `app.js`, `index.html`, `styles.css` and the running
  app. Verify (Tier 2): every remaining manual-checklist app item passes —
  sort asc/desc per column with unknowns last both directions and reload
  restoring field+direction; search one match each in name/id/description,
  count updates, Escape clears, reload restores; age buttons with
  `aria-pressed`, window applied, unknown `created` excluded, count/empty
  message include the window, selection persists, clear resets search +
  age together; copy icon puts the `id` on the clipboard; tooltips stay in
  viewport and the "+N" tooltip lists labeled rows sorted alphabetically
  with zero `discount` hidden; spot checks for `kilo-auto/efficient`
  (dynamic pricing, "unknown" created), a `:free` model ("$0.00/M") and a
  model with `expiration_date` (Deprecated badge + date). Discrepancies
  are fixed in the delta file (code wins) or recorded in the gate report.

## 2. Cross-check `dev-server` and `container`

- [ ] 2.1 Cross-check the `dev-server` requirements in
  `specs/dev-server/spec.md` against `serve.py` and the running server.
  Verify (Tier 2): with `python3 serve.py` running — static 200 with the
  right content types; 404 for a missing static and for a traversal path
  (`/../etc/passwd` style); `Cache-Control: no-store` present; HEAD on a
  static path returns headers without a body; POST/PUT/DELETE/PATCH/OPTIONS
  on any path (including `/api/v1/models`) return 405 with
  `Allow: GET, HEAD`; HEAD on `/api/v1/models` returns 405; the proxy count
  matches the direct endpoint count. CLI precedence: `--port` overrides the
  positional argument and `PORT`; `--host` overrides `HOST`; invalid `PORT`
  exits 2 with an error; a second instance on a busy port prints the
  in-use message and exits 1. For the 502 upstream-unreachable path, run a
  scratch copy of `serve.py` with `UPSTREAM_URL` pointed at an unreachable
  host (never committed) and verify the JSON `error`/`detail`/`hint`
  body. Upstream HTTP-error forwarding and gzip decoding: verify by code
  reading against the requirement (no controllable upstream in the
  checklist). Discrepancies: fix in the delta file (code wins) or record.
- [ ] 2.2 Cross-check the `container` requirements in
  `specs/container/spec.md` against `Dockerfile` and `docker-compose.yaml`
  with a live build. Verify (Tier 2): `docker compose up --build` serves
  the app on `http://127.0.0.1:8765` with the same `/api/v1/models` proxy
  (checklist row count matches); the server process runs as non-root
  (`docker compose exec app id`); the container reports healthy
  (`docker inspect --format '{{.State.Health.Status}}'`). If no docker
  daemon is available, fall back to verifying the image config from the
  Dockerfile (USER, ENV, EXPOSE, HEALTHCHECK) and state plainly in the gate
  report what could not be run live.

## 3. Verify the change

- [ ] 3.1 Run `openspec validate bootstrap-specs-baseline --strict` and
  fix every error and warning it reports. Verify: the command exits 0 with
  no warnings.
- [ ] 3.2 Coverage cross-check: walk the AGENTS.md manual validation
  checklist item by item and confirm each maps to at least one scenario in
  the three delta files; note any gap in the gate report (do not patch the
  checklist itself — out of scope). Verify: a written mapping in the gate
  report with no unmapped checklist item.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill **on
  `feat/bootstrap-specs`, before the PR** — never after merge (config
  archive guidance): spec deltas merge into `openspec/specs/`, the change
  moves to `openspec/changes/archive/`.
- After archiving: `openspec validate --all` passes and
  `openspec list --specs` shows `models-table`, `dev-server` and
  `container` (the task's "how to know it is done" criteria).
- Commit the fixups and the archive with conventional messages citing
  `KIL-1`, hooks on, never `--no-verify`.
- Hand off to the coordinator session: push, PR and merge are steps 5–6 of
  docs/development.md and are coordinator-driven — do not push, open a PR
  or merge from the implementation session.
