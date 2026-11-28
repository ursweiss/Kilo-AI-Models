# Kilo AI Models — Docker

Runs the Kilo AI Models table (static files + `/api/v1/models` reverse proxy) in a
container. No persistent storage: models are fetched live from the Kilo AI gateway
on every page load.

## Build & run

```sh
docker compose up --build
```

Then open http://127.0.0.1:8765

## Build only

```sh
docker build -t kilo-ai-models .
docker run --rm -p 8765:8765 kilo-ai-models
```

## Stop

```sh
docker compose down
```

## Configuration

Environment variables (set in `docker-compose.yaml` or passed with `-e`):

- `PORT` — port the server listens on inside the container (default: `8765`).
  The published port in `docker-compose.yaml` maps to it, e.g. `"9000:8765"`.
- `HOST` — interface to bind (default: `0.0.0.0` in the image; `127.0.0.1` outside
  Docker). No need to change it unless you know what you're doing.
