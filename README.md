# Kilo AI Models

A single-page, zero-dependency web app that lists every LLM model on the Kilo AI
gateway (`https://ai-gateway.kilo.ai/api/v1/models`, no auth) in a sortable,
searchable, dark-theme table. Vanilla HTML/CSS/JS — no build step, no frameworks,
no packages.

## Features

- Sortable columns (name, pricing, context, input/output modalities, created,
  expires) with unknown values sorted last in both directions
- Live search across name, id and description
- Release-age filter (Any / 1 Week / 1 Month / 3 Month / 6 Month / 1 Year),
  with the selection persisted in `localStorage`
- Per-model pricing (input/output) with a "+N" chip for extra pricing keys,
  shown as a labeled tooltip (sorted alphabetically; zero `discount` hidden)
- Free/paid indicator, deprecated badge for expiring models, copy-to-clipboard
  for the model id, description tooltip
- Graceful `file://` fallback: tries a direct fetch and shows a friendly error
  state with instructions (the gateway does not send CORS headers today)

## Run locally

Requires Python 3 (stdlib only). From the project folder:

```sh
python3 serve.py          # http://127.0.0.1:8765
python3 serve.py 9000     # custom port
```

`serve.py` serves the static files and reverse-proxies `GET /api/v1/models` to
the gateway (same-origin, bypassing the gateway's lack of CORS).

Configuration: `HOST` / `PORT` environment variables (defaults `127.0.0.1` /
`8765`), or `--host`/`-H` and `--port`/`-p` flags (flags override env vars and
the positional port argument).

## Run with Docker

```sh
docker compose up --build
```

Then open http://127.0.0.1:8765

Build only:

```sh
docker build -t kilo-ai-models .
docker run --rm -p 8765:8765 kilo-ai-models
```

Stop:

```sh
docker compose down
```

In the image, `HOST` defaults to `0.0.0.0` so the port can be published and
`PORT` to `8765`. Override either with `-e` or in `docker-compose.yaml` (e.g.
`"9000:8765"` publishes container port `8765` on host port `9000`).

## Notes

- No persistent storage: models are fetched live from the Kilo AI gateway on
  every page load.
- The container runs as a non-root user and includes a `HEALTHCHECK`; see
  `Dockerfile`.

## License

GPL-3.0 — see [LICENSE](LICENSE).
