# Kilo AI Models — Local Model Table

A single-page, zero-dependency web app that lists every LLM model from the
Kilo AI gateway (`https://ai-gateway.kilo.ai/api/v1/models`, no auth) in a
sortable, searchable, dark-theme table. Vanilla HTML/CSS/JS — no build step,
no frameworks, no packages.

## How to run

```sh
python3 serve.py          # serves on http://127.0.0.1:8765
python3 serve.py 9000     # custom port
python3 serve.py --port 9000 --host 0.0.0.0   # flags (override positional)
HOST=0.0.0.0 PORT=9000 python3 serve.py       # env vars
docker compose up --build  # container (binds 0.0.0.0:8765, see README.md)
```

Open http://127.0.0.1:8765 in a browser. `serve.py` serves the static files
and reverse-proxies `GET /api/v1/models` to the gateway (same-origin, bypassing
the gateway's lack of CORS). The app can also be opened directly from
`file://`: it will attempt a direct fetch and show a friendly error state if
the gateway does not send CORS headers (today it does not).

`HOST` (default `127.0.0.1`) and `PORT` (default `8765`) are also read from the
environment; `--port`/`-p` and `--host`/`-H` flags override them, and the
positional port argument is overridden by `--port`. In Docker the image sets
`HOST=0.0.0.0` so the port can be published.

## Constraints

- Zero dependencies / build / frameworks; vanilla HTML/CSS/JS.
- Classic scripts only — no ES modules, no bundlers. This keeps the `file://`
  path alive. Do not add a bundler or module imports.
- Dark theme only — do not add a light theme or theme toggle.
- All API strings pass through `escapeHtml()` before insertion.
- Defensive field access everywhere (model-specific keys appear/disappear).
- Persist state under the single localStorage key `kilo-models-table:v1`
  (`{sortField, sortDir, search, age}`), try/catch-guarded.
- Release-age filter: `age` is one of `any`, `1w`, `1m`, `3m`, `6m`, `1y`.
  Non-`any` values keep only models whose `created` (unix seconds) falls
  inside the window (7 / 30 / 90 / 180 / 365 days); models with unknown
  `created` are excluded. Filter state is part of the persisted state.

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

## File map

| File | Purpose |
|---|---|
| `serve.py` | Stdlib HTTP server: static files + `/api/v1/models` reverse proxy |
| `index.html` | Markup: header, search, age filter, table skeleton, status areas |
| `styles.css` | Dark theme (CSS custom properties) |
| `app.js` | All app logic (classic script, `defer`) |
| `Dockerfile` | Container image (non-root, `HOST=0.0.0.0`, `PORT=8765`, healthcheck) |
| `docker-compose.yaml` | Compose: builds the image, publishes `8765:8765` |
| `.dockerignore` | Keeps Docker build context to the app files |
| `README.md` | User-facing description and run instructions |

## Manual validation checklist

- `curl http://127.0.0.1:8765/api/v1/models | jq '.data|length'` matches the
  direct endpoint count; rendered row count equal.
- App at `http://127.0.0.1:8765`: console clean; status shows "via local proxy".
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
- `serve.py`: 404 for missing statics, 405 for POST-to-proxy, upstream outage
  → understandable JSON error, port-in-use message.
- Docker: `docker compose up --build` serves the app on `http://127.0.0.1:8765`
  with the same `/api/v1/models` proxy; container runs as non-root.
