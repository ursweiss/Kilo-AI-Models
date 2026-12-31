# container Specification

## Purpose

Behavior contract for the containerized deployment: a minimal non-root image
that runs `serve.py`, and the compose service that publishes it on the local
machine with the same `/api/v1/models` proxy.

## Requirements

### Requirement: Non-root image with healthcheck

The Docker image SHALL run the server as a non-root user and SHALL define a
`HEALTHCHECK` that periodically requests the app's root URL, so an
unresponsive container is detected as unhealthy.

#### Scenario: Runs as non-root

- **WHEN** the container runs
- **THEN** the server process runs as the non-root `app` user, not root

#### Scenario: Healthcheck succeeds when serving

- **WHEN** the app responds to a request for its root URL within the
  healthcheck's timeout
- **THEN** the container is reported healthy

#### Scenario: Healthcheck fails when unresponsive

- **WHEN** the app stops answering within the healthcheck's timeout and
  retry budget
- **THEN** the container is reported unhealthy

### Requirement: Container network defaults

The image SHALL default to `HOST=0.0.0.0` and `PORT=8765` so the port can be
published, SHALL `EXPOSE 8765`, and SHALL start `serve.py` as its command.
`HOST`/`PORT` SHALL be overridable via environment.

#### Scenario: Reachable when published

- **WHEN** the container is started with its port published
- **THEN** the app is served at `http://127.0.0.1:8765`

#### Scenario: Env override

- **WHEN** `HOST` or `PORT` is overridden via `-e` or compose
- **THEN** the server binds to the overridden values

### Requirement: Compose service

`docker-compose.yaml` SHALL build the image, publish `8765:8765`, and restart
the service unless stopped.

#### Scenario: Compose brings up the app

- **WHEN** `docker compose up --build` runs
- **THEN** the app is served on `http://127.0.0.1:8765` with the same
  `/api/v1/models` proxy as the local server
