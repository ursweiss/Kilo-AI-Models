# Known issues & limitations — Kilo AI Models

Platform limitations, upstream bugs and workarounds that are **known,
accepted and tracked** — so neither humans nor agents re-discover (or
"fix") them by accident.

<!-- Note: keep this file honest. An entry lives here while the limitation
exists; when it is resolved, the entry moves to the changelog (via the
fixing commit's message) and is deleted from here. -->

## How to use it

- **Before designing a change**, scan this file — a limitation may rule out
  an approach outright, or force a workaround into the design.
- **When something turns out to be unfixable-for-now** (platform limit,
  upstream bug), add an entry below in the same change that discovered it.
- **When a limitation is resolved**, remove the entry; the fixing commit
  (conventional message) carries it into the changelog.

## Entry format

```markdown
### KI-<n> — <short title>

- **What**: the limitation, precisely (what fails, under which conditions).
- **Where it comes from**: platform / upstream / design trade-off — with a
  link where possible.
- **Workaround**: what the project does instead (or "none — accepted").
- **Revisit**: what would make it worth re-checking (upstream release,
  platform version, …) — or "never".
- **Tracked**: ticket handle, if a tracker is configured (AGENTS.md).
```

## Entries

<!-- Add entries below, KI-1, KI-2, … — numbers are never reused. -->

### KI-1 — The Kilo AI gateway sends no CORS headers

- **What**: a direct browser fetch of
  `https://ai-gateway.kilo.ai/api/v1/models` from another origin —
  including `file://` — fails; the gateway sends no
  `Access-Control-Allow-Origin`.
- **Where it comes from**: upstream — the gateway's CORS configuration.
- **Workaround**: `serve.py` reverse-proxies the endpoint same-origin (the
  normal path). The `file://` mode attempts the direct fetch and shows a
  friendly error state with instructions and a Retry button.
- **Revisit**: a gateway release that sends CORS headers — the `file://`
  path would then work without the proxy.
- **Tracked**: none.
