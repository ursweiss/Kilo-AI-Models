#!/usr/bin/env python3
"""Local dev server for the Kilo AI Models table.

Serves the repo's static files (index.html, styles.css, app.js) and
reverse-proxies `GET /api/v1/models` to the Kilo AI gateway, so the page can
be opened from http://127.0.0.1:<port> without tripping over the gateway's
missing CORS headers. No dependencies beyond the Python 3 stdlib.

Usage: python3 serve.py [port]   (default 8765, binds 127.0.0.1 only)

Environment variables:
  HOST  Host/interface to bind to (default: 127.0.0.1)
  PORT  Port to serve on (default: 8765)
"""

from __future__ import annotations

import argparse
import errno
import gzip
import json
import os
import sys
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent
UPSTREAM_URL = "https://ai-gateway.kilo.ai/api/v1/models"
UPSTREAM_TIMEOUT = 20.0
DEFAULT_PORT = 8765

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
}


def safe_resolve(url_path):
    """Resolve a URL path to a file inside ROOT. Returns None if unsafe."""
    path = unquote(urlparse(url_path).path).lstrip("/")
    if path == "":
        path = "index.html"
    candidate = (ROOT / path).resolve()
    if candidate != ROOT and ROOT not in candidate.parents:
        return None
    if candidate == ROOT:
        candidate = ROOT / "index.html"
    return candidate


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "KiloModelsTable/1.0"

    # Silence the default stderr logging; we log our own lines to stdout.
    def log_message(self, *args):
        pass

    def _log(self, line):
        sys.stdout.write(f"[{self.address_string()}] {line}\n")
        sys.stdout.flush()

    def _send(self, status, body=b"", content_type=None, extra_headers=None):
        self.send_response(status)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if content_type:
            self.send_header("Content-Type", content_type)
        if extra_headers:
            for name, value in extra_headers.items():
                self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    # ---- methods ---------------------------------------------------------

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/v1/models":
            self._proxy()
        else:
            self._static(path)

    def do_HEAD(self):
        path = urlparse(self.path).path
        if path == "/api/v1/models":
            self._method_not_allowed()
        else:
            self._static(path)

    def do_POST(self, *args):
        self._method_not_allowed()

    do_PUT = do_POST
    do_DELETE = do_POST
    do_PATCH = do_POST
    do_OPTIONS = do_POST

    # ---- handlers --------------------------------------------------------

    def _method_not_allowed(self):
        body = json.dumps({"error": "method not allowed"}).encode()
        self._send(405, body, "application/json", {"Allow": "GET, HEAD"})
        self._log(f"{self.command} {urlparse(self.path).path} -> 405")

    def _static(self, path):
        resolved = safe_resolve(path)
        if resolved is None or not resolved.is_file():
            self._send(404, b"Not Found\n", "text/plain; charset=utf-8")
            self._log(f"GET {path} -> 404")
            return
        body = resolved.read_bytes()
        content_type = MIME_TYPES.get(resolved.suffix.lower(), "application/octet-stream")
        self._send(200, body, content_type)
        self._log(f"GET {path} -> 200 ({len(body)} bytes)")

    def _proxy(self):
        req = urllib.request.Request(
            UPSTREAM_URL,
            headers={"Accept-Encoding": "identity", "Accept": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=UPSTREAM_TIMEOUT) as resp:
                status = resp.status
                raw = resp.read()
                encoding = resp.headers.get("Content-Encoding", "")
        except urllib.error.HTTPError as e:
            # Forward the upstream error body unchanged.
            try:
                raw = e.read()
            except Exception:
                raw = b""
            status = e.code
            encoding = e.headers.get("Content-Encoding", "") if e.headers else ""
        except Exception as e:
            # Upstream unreachable (DNS, refused, timeout, ...).
            body = json.dumps({
                "error": "upstream unreachable",
                "detail": str(e),
                "hint": "Check your network connection and that the Kilo gateway is reachable.",
            }).encode()
            self._send(502, body, "application/json")
            self._log(f"GET /api/v1/models -> 502 ({len(body)} bytes)")
            return
        if "gzip" in (encoding or ""):
            try:
                raw = gzip.decompress(raw)
            except Exception:
                pass
        self._send(status, raw, "application/json")
        self._log(f"GET /api/v1/models -> {status} ({len(raw)} bytes)")


def main():
    parser = argparse.ArgumentParser(description="Serve the Kilo AI Models table.")
    parser.add_argument("port", nargs="?", type=int, default=None,
                        help="Port to serve on (default: 8765)")
    parser.add_argument("--port", "-p", dest="port_flag", type=int,
                        help="Port to serve on (overrides the positional argument)")
    parser.add_argument("--host", "-H", dest="host_flag", default=None,
                        help="Host/interface to bind to (default: 127.0.0.1, or $HOST)")
    args = parser.parse_args()
    if args.port_flag is not None:
        port = args.port_flag
    elif args.port is not None:
        port = args.port
    elif os.environ.get("PORT"):
        try:
            port = int(os.environ["PORT"])
        except ValueError:
            print(f"Error: invalid PORT {os.environ['PORT']!r} (expected an integer).", file=sys.stderr)
            sys.exit(2)
    else:
        port = DEFAULT_PORT
    host = args.host_flag if args.host_flag is not None else (
        os.environ.get("HOST", "127.0.0.1"))

    try:
        server = ThreadingHTTPServer((host, port), Handler)
    except OSError as e:
        if e.errno == errno.EADDRINUSE:
            print(f"Error: port {port} is already in use.", file=sys.stderr)
            print(f"Try another port: python3 serve.py --port <port>", file=sys.stderr)
            sys.exit(1)
        raise

    print(f"Kilo AI Models table — http://{host}:{port}")
    print(f"Serving static files from {ROOT}")
    print(f"Proxying /api/v1/models -> {UPSTREAM_URL}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
