# ADR-00003 — Zero-dependency vanilla stack

**Status**: Accepted

*Recorded retrospectively (2026-12-31); the decision has been in effect
since the project's origin.*

## Context

The app is a single-page table of the LLM models on the Kilo AI gateway. It
must work when opened directly from `file://` (no server at all), from the
stdlib-only Python server (`serve.py`), and inside a minimal Docker
container. Every feature so far — fetching, normalizing, sorting, filtering,
rendering, tooltips, clipboard — has been hand-implemented in vanilla
HTML/CSS/JS with no build step, no package manager and no lockfile. The
maintainer has kept that property through every change; the template
onboarding (2026-12-31) made it explicit durable policy.

## Decision

- **Zero dependencies at every layer**: vanilla HTML/CSS/JS on the frontend;
  Python 3 stdlib only in `serve.py`; no package is added at any layer.
- **No build step, no bundler, no ES modules**: classic scripts only, so the
  `file://` path keeps working.
- **No lockfile** — there is nothing to lock; new functionality is
  implemented by hand.
- A change that would introduce a dependency, a build step or a framework
  needs an explicit maintainer decision and a superseding ADR (AGENTS.md
  "Forbidden patterns").

## Consequences

- Total portability: the app runs from `file://`, from any Python 3, or in
  any container — nothing to install before it works.
- A small supply-chain surface, and the repo tooling (hooks, changelog
  generator) stays runnable without any language toolchain.
- Costs: no ecosystem libraries — everything is hand-rolled, and features a
  framework would give for free must be written by hand.
- The `file://` path must survive every change; when the gateway's missing
  CORS headers block a direct fetch, the app degrades to a friendly error
  state with instructions and Retry (KI-1), never a crash.

## Alternatives considered

- **Frontend framework + bundler** (React/Vue + Vite/esbuild): rejected —
  a build step and module imports break the `file://` path, add packages and
  a lockfile, and one table over one endpoint does not justify them.
- **Python web framework** (Flask/FastAPI) for the server: rejected —
  `http.server` plus a small proxy handler cover static files and one
  upstream endpoint; a framework adds an install step for no gain.
- **Node tooling or a dev server**: rejected — the project ships no build
  artifacts; Python 3 stdlib is already present for serving.
- **Leave the policy implicit** (AGENTS.md constraints only): rejected
  during onboarding — a durable decision belongs in a durable record;
  AGENTS.md now references this ADR.
