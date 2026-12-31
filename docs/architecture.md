# Architecture — Kilo AI Models

> Status: current as of 2026-12-31. This file describes the system as it is
> **today**; proposed behavior lives in OpenSpec changes
> (`openspec/changes/`), behavior contracts in `openspec/specs/`.

## Overview

A single-page web app that lists every LLM model on the Kilo AI gateway in
a sortable, searchable, dark-theme table. The shape of the solution is
dictated by two properties: **zero dependencies** (vanilla HTML/CSS/JS,
Python-stdlib server — ADR-00003) and **portability** (it runs from
`file://`, from any Python 3, or in a minimal Docker container). Fetching,
normalizing, sorting, filtering, rendering, tooltips and clipboard are all
hand-implemented in one classic script; there is no build step.

## Components

- **`serve.py`** — stdlib HTTP server: serves the static files and
  reverse-proxies `GET /api/v1/models` to the gateway (same-origin,
  bypassing the gateway's missing CORS). Also the CLI surface: `HOST`/`PORT`
  env vars, `--host`/`-H` and `--port`/`-p` flags (flags override env vars
  and the positional port argument). Unavailable → the app still runs from
  `file://` in its degraded error state.
- **`index.html`** — markup: header, search box, age-filter buttons, table
  skeleton, status areas; loads `app.js` as a classic script (`defer`).
- **`app.js`** — all app logic: fetch and normalize (tolerates
  `{"data":[…]}`, a bare array and the legacy `[{"data":[…]}]` wrapper),
  sort, search, release-age filter, render (every API string through
  `escapeHtml()`), pricing tooltips, clipboard copy, localStorage
  persistence.
- **`styles.css`** — dark theme via CSS custom properties; the only theme.
- **`Dockerfile` / `docker-compose.yaml`** — container image (non-root,
  `HOST=0.0.0.0`, `PORT=8765`, `HEALTHCHECK`) and the compose service
  publishing `8765:8765`.
- **`scripts/`** — repo tooling: `generate-changelog.sh` (CHANGELOG from
  Conventional Commits) and `setup-hooks.sh` (enable `.githooks/` once per
  clone).

## Data flow

1. Page load → `app.js` fetches `/api/v1/models` (same-origin via
   `serve.py`; a direct gateway fetch from `file://` fails without CORS →
   friendly error state with Retry, KI-1).
2. Response → normalizer (shape-tolerant, defensive field access —
   model-specific keys appear and disappear) → model rows.
3. UI state (`sortField`, `sortDir`, `search`, `age`) → filter → sort
   (unknown values last in both directions) → render into the table (all
   strings through `escapeHtml()`).
4. State changes → persisted to `localStorage` under
   `kilo-models-table:v1`; restored on load.

## Data & persistence

- **UI state**: JSON in `localStorage` under the single key
  `kilo-models-table:v1` — `{sortField, sortDir, search, age}`;
  try/catch-guarded; restored on load. `age` is one of `any`, `1w`, `1m`,
  `3m`, `6m`, `1y`; a non-`any` window keeps only models whose `created`
  (unix seconds) falls inside it (7 / 30 / 90 / 180 / 365 days), excluding
  unknown `created`.
- **No server-side state**: models are fetched live from the gateway on
  every page load; nothing is cached or stored server-side.

## External dependencies

- **Kilo AI gateway** (`https://ai-gateway.kilo.ai/api/v1/models`, no
  auth): the only data source. Unavailable → the proxy answers with an
  understandable JSON error and the browser shows a friendly error state.
  The gateway sends no CORS headers (KI-1) → the `file://` direct-fetch
  path degrades to an error state; `serve.py`'s same-origin proxy is the
  working path.

## Key decisions

<!-- Pointers, not content: the ADRs that shaped the architecture.
     Keep this list in sync with docs/adr/README.md. -->

- [ADR-00001](adr/00001-openspec-planning-and-adr-governance.md) — planning
  is OpenSpec; durable decisions are ADRs
- [ADR-00002](adr/00002-conventional-commits-generated-changelog.md) —
  Conventional Commits with a generated changelog
- [ADR-00003](adr/00003-zero-dependency-vanilla-stack.md) — zero-dependency
  vanilla stack

## Known limitations

See [known-issues.md](known-issues.md) — platform limitations, workarounds
and revisit tracking live there, not here.
