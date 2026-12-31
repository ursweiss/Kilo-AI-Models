# dev-server Specification

## Purpose

Behavior contract for `serve.py`: the zero-dependency Python-stdlib server
that serves the app's static files and reverse-proxies `GET /api/v1/models`
to the Kilo AI gateway same-origin, so the page's data fetch works without
depending on the gateway's CORS configuration.

## Requirements

### Requirement: Static file serving

`serve.py` SHALL serve files from the repository root over HTTP with a
content type per extension (`.html`, `.css`, `.js`, `.json`; anything else
`application/octet-stream`), map an empty path to `index.html`, and answer
404 for anything that does not resolve to a file inside the repository root
— including path-traversal attempts. Every response SHALL carry
`Cache-Control: no-store`.

#### Scenario: Root serves the app

- **WHEN** a client requests `/`
- **THEN** `index.html` is served with `text/html; charset=utf-8`

#### Scenario: Missing file

- **WHEN** a client requests a path that is not a file under the repo root
- **THEN** the server answers 404 "Not Found"

#### Scenario: Path traversal blocked

- **WHEN** a client requests a path that would resolve outside the repo root
- **THEN** the server answers 404 and serves nothing from outside the root

#### Scenario: No-store on every response

- **WHEN** any response is sent
- **THEN** it carries `Cache-Control: no-store`

### Requirement: Models reverse proxy

`GET /api/v1/models` SHALL be reverse-proxied to the Kilo AI gateway with a
20-second timeout. The upstream response's status and body SHALL be returned
unchanged as `application/json` (gzip-encoded bodies decoded first). An
upstream HTTP error SHALL be forwarded with its status and body. A
network-level failure (DNS, refused, timeout) SHALL produce a 502 JSON error
with `error`, `detail` and `hint` fields.

#### Scenario: Successful proxying

- **WHEN** a client requests `/api/v1/models` and the gateway responds
- **THEN** the client receives the gateway's status and JSON body, so the
  proxied model count matches the direct endpoint count

#### Scenario: Upstream HTTP error forwarded

- **WHEN** the gateway answers with an HTTP error status
- **THEN** the proxy forwards that status and body unchanged

#### Scenario: Upstream unreachable

- **WHEN** the gateway cannot be reached (DNS, refused, timeout)
- **THEN** the proxy answers 502 with a JSON error naming the problem and a
  hint to check the network connection

#### Scenario: gzip decoded

- **WHEN** the upstream response is gzip-encoded
- **THEN** the proxy decompresses it before returning the body

### Requirement: Method policy

`serve.py` SHALL answer POST, PUT, DELETE, PATCH and OPTIONS — on any path —
with 405 and the JSON body `{"error":"method not allowed"}` plus an
`Allow: GET, HEAD` header; other verbs without a handler (e.g. TRACE) get the
standard HTTP handler's 501 response. `HEAD` on a static path SHALL return
headers with `Content-Length` and no body; `HEAD` on `/api/v1/models` SHALL
return 405.

#### Scenario: POST refused

- **WHEN** a client sends POST (or PUT/DELETE/PATCH/OPTIONS) to any path,
  including `/api/v1/models`
- **THEN** the server answers 405 with the JSON error and `Allow: GET, HEAD`

#### Scenario: Unsupported verb

- **WHEN** a client sends a verb with no handler (e.g. TRACE)
- **THEN** the standard HTTP handler's 501 response is returned

#### Scenario: HEAD on a static path

- **WHEN** a client sends HEAD to a static file path
- **THEN** the server answers 200 with the file's headers and no body

### Requirement: Host and port configuration

`serve.py` SHALL determine the bind host as `--host`/`-H` flag, then the
`HOST` environment variable, then `127.0.0.1`; and the port as the
`--port`/`-p` flag, then the positional argument, then the `PORT` environment
variable, then `8765`. An invalid `PORT` SHALL print an error and exit with
code 2; a port already in use SHALL print an explanatory message and exit
with code 1.

#### Scenario: Flags override everything

- **WHEN** both a flag and an env var (or positional argument) are given for
  the port or host
- **THEN** the flag wins

#### Scenario: Invalid PORT

- **WHEN** `PORT` is set to a non-integer
- **THEN** the server prints an error naming the invalid value and exits
  with code 2

#### Scenario: Port in use

- **WHEN** the chosen port is already bound
- **THEN** the server prints "port <n> is already in use" with a suggestion
  to try another port and exits with code 1

#### Scenario: Defaults

- **WHEN** no flags, env vars or positional argument are given
- **THEN** the server binds `127.0.0.1:8765`
