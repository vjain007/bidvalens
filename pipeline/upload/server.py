"""A web server for this computer only. It serves the built app and the upload functions.

It listens on 127.0.0.1, so other computers cannot reach it. Two checks stop other websites open in the same
browser from using it: the Host name must be this computer, and every change needs a header that a browser
will not send across sites without permission, which is never given.

With `online`, the same server runs on a web host for invited visitors (see online.py). Each request then works in
the space of the visitor who sent it.
"""

import gzip
import json
import re
from functools import lru_cache
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from evaluate import adapter, pages

from . import choices, files
from .mail import Mail
from .online import LIMITS, SAMPLES, Online
from .work import Work

SITE = Path(__file__).resolve().parents[2] / "app/out"
MAX_UPLOAD = 300 * 2**20
TYPES = {
    ".html": "text/html; charset=utf-8",
    ".mp4": "video/mp4",
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".pdf": "application/pdf",
    ".ttf": "font/ttf",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
}


@lru_cache(maxsize=400)
def _packed(path: Path, _changed: float) -> bytes:
    return gzip.compress(path.read_bytes(), 6)


def make(
    local: Work | None,
    port: int,
    site: Path = SITE,
    mail: Mail | None = None,
    online: Online | None = None,
) -> ThreadingHTTPServer:
    mail = mail or Mail()

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        server_version, sys_version = "BidVaLens", ""
        timeout = 120 if online else None  # a visitor who stops halfway must not hold a place

        def log_message(self, *_):
            pass  # file and bidder names must not end up in a console log

        def _reply(self, status, body=b"", kind="application/json", extra=()):
            if not isinstance(body, bytes):
                body = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            if kind.startswith("text/html"):  # a new build must show without a forced refresh
                self.send_header("Cache-Control", "no-cache")
            if online:
                self.send_header("X-Robots-Tag", "noindex")
                self.send_header("X-Frame-Options", "SAMEORIGIN")
            for name, value in extra:
                self.send_header(name, value)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)

        def _refuse(self, status, message):
            self.close_connection = True  # an unread upload must not be taken for the next request
            self._reply(status, {"error": message}, extra=[("Connection", "close")])

        def _run(self, changing):
            port_now = self.server.server_address[1]
            # Online, the visitor's secret cookie does this work instead: other sites can neither read nor send it
            if not online and self.headers.get("Host") not in (
                f"localhost:{port_now}",
                f"127.0.0.1:{port_now}",
            ):
                return self._refuse(
                    HTTPStatus.FORBIDDEN, "Open this page on the computer it runs on"
                )
            if changing and self.headers.get("X-BidVaLens") != "1":
                return self._refuse(HTTPStatus.FORBIDDEN, "This request did not come from the app")
            url = urlsplit(self.path)
            path = unquote(url.path)
            try:
                if path.startswith("/api/"):
                    query = {k: v[0] for k, v in parse_qs(url.query).items()}
                    parts = path[5:].strip("/").split("/")
                    self.work = online.visitor(self.headers.get("Cookie")) if online else local
                    return self._online(parts, query) if online else self._api(parts, query)
                if changing:
                    return self._refuse(HTTPStatus.METHOD_NOT_ALLOWED, "Not allowed")
                return self._static(path)
            except KeyError:
                return self._refuse(HTTPStatus.NOT_FOUND, "Not found")
            except (ValueError, TypeError) as e:
                return self._refuse(HTTPStatus.BAD_REQUEST, str(e)[:300])

        def do_GET(self):
            self._run(False)

        do_HEAD = do_GET

        def do_POST(self):
            self._run(True)

        do_PUT = do_DELETE = do_POST

        def _body(self, limit):
            length = int(self.headers.get("Content-Length") or 0)
            if not 0 <= length <= limit:
                # Take in and drop what is being sent, or the browser shows a broken connection, not the reason
                left = min(max(length, 0), 2 * MAX_UPLOAD)
                while left > 0 and (piece := self.rfile.read(min(left, 2**20))):
                    left -= len(piece)
                raise files.Refused(f"The file is larger than {limit // 2**20} MB")
            return self.rfile.read(length)

        def _json(self):
            value = json.loads(self._body(8 * 2**20) or b"{}")
            if not isinstance(value, dict):
                raise ValueError("Unexpected request")
            return value

        def _static(self, path):
            target = (site / path.lstrip("/")).resolve()
            if not target.is_relative_to(site.resolve()):
                return self._refuse(HTTPStatus.FORBIDDEN, "Not allowed")
            if target.is_dir():
                target = target / "index.html"
            status = HTTPStatus.OK
            if not target.is_file():
                status, target = HTTPStatus.NOT_FOUND, site / "404.html"
                if not target.exists():
                    return self._refuse(status, "Build the app first: npm run build")
            kind, extra = TYPES.get(target.suffix, "application/octet-stream"), []
            if online and target.suffix in (".html", ".js", ".mjs", ".css", ".json", ".txt"):
                extra.append(("Vary", "Accept-Encoding"))
                if "gzip" in self.headers.get("Accept-Encoding", ""):
                    body = _packed(target, target.stat().st_mtime)
                    return self._reply(status, body, kind, [*extra, ("Content-Encoding", "gzip")])
            self._reply(status, target.read_bytes(), kind, extra)

        def _view(self, pid):
            work = self.work
            project = work.store.get(pid)
            return {**project, "bidders": work.bidders(project), "cost": work.cost(project)}

        def _online(self, parts, query):
            """What is different online. Everything else is the same as on one's own computer."""
            match (self.command, *parts):
                case ("GET" | "HEAD", "status"):
                    return self._reply(
                        200,
                        {
                            "local": False,
                            "mail": "",
                            "online": {
                                **LIMITS,
                                "entered": self.work is not None,
                                "samples": [n for n in SAMPLES if online.sample(n)],
                            },
                        },
                    )
                case ("POST", "enter"):
                    secret = online.enter(str(self._json().get("code") or ""))
                    return self._reply(200, {}, extra=[("Set-Cookie", online.cookie(secret))])
            if self.work is None:
                return self._refuse(HTTPStatus.UNAUTHORIZED, "Enter your invite code first")
            if parts[0] == "mail":
                raise KeyError
            if parts == ["ai"]:
                return self._reply(200, online.ai())
            if parts[0] == "sample" and len(parts) == 2 and self.command == "GET":
                path = online.sample(parts[1])
                if not path:
                    raise KeyError
                name = ("Content-Disposition", f'attachment; filename="{path.name}"')
                return self._reply(200, path.read_bytes(), "application/zip", [name])
            return self._api(parts, query)

        def _api(self, parts, query):
            work = self.work
            store, method = work.store, "GET" if self.command == "HEAD" else self.command
            match (method, *parts):
                case ("GET", "status"):
                    s = adapter.settings()
                    live = s.get("MODEL_PROVIDER") == "openai_compatible" and bool(
                        s.get("OPENAI_COMPATIBLE_API_KEY")
                    )
                    return self._reply(
                        200, {"local": True, "ai": live, "mail": mail.inbox if mail.ready else ""}
                    )
                case ("GET", "ai"):
                    return self._reply(200, choices.listed())
                case ("POST", "mail"):
                    body = self._json()
                    return self._reply(
                        200, mail.send(*(str(body[k]) for k in ("to", "subject", "letter", "ref")))
                    )
                case ("GET", "mail", thread):
                    return self._reply(
                        200,
                        {
                            "reply": mail.reply(
                                thread, *(query.get(k, "") for k in ("to", "ref", "at"))
                            )
                        },
                    )
                case ("GET", "projects"):
                    return self._reply(
                        200,
                        [
                            {
                                "id": p["id"],
                                "name": p["name"],
                                "created": p["created"],
                                "bidders": len(work.bidders(p)),
                                "files": len(p["files"]),
                                "checks": len(found),
                                "clear": sum(f["status"] == "FOUND" for f in found),
                            }
                            for p in store.all()
                            for found in [[f for b in p["findings"].values() for f in b.values()]]
                        ],
                    )
                case ("POST", "projects"):
                    name = str(self._json().get("name") or "").strip()[:200]
                    if not name:
                        raise ValueError("Give the tender a name")
                    return self._reply(200, {"id": store.create(name)["id"]})
                case ("GET", "projects", pid):
                    return self._reply(200, self._view(pid))
                case ("GET", "projects", pid, "prices"):
                    return self._reply(200, work.prices(pid))
                case ("DELETE", "projects", pid):
                    store.delete(pid)
                    return self._reply(200, {})
                case ("PUT", "projects", pid, "files"):
                    store.folder(pid)
                    bidder = (
                        None if query.get("part") == "tender" else query.get("bidder", "").strip()
                    )
                    if bidder == "" and not query["name"].lower().endswith(".zip"):
                        raise ValueError("Say which bidder this file is from")
                    store.add(
                        pid,
                        query["name"],
                        self._body(LIMITS["upload"] * 2**20 if online else MAX_UPLOAD),
                        bidder,
                    )
                case ("POST", "projects", pid, "files", fid):
                    work.set_role(pid, fid, self._json().get("role"))
                case ("POST", "projects", pid, "ai"):
                    work.choose(pid, self._json().get("choice"))
                case ("POST", "projects", pid, "reset"):
                    work.reset(pid, self._json().get("by"))
                case ("POST", "projects", pid, "prepare"):
                    work.prepare(pid)
                case ("POST", "projects", pid, "suggest" | "check" as step):
                    limit = float(self._json()["limit"])
                    if not 0 < limit <= 5:
                        raise ValueError("The spending limit must be between $0 and $5")
                    (work.suggest if step == "suggest" else work.check)(pid, limit)
                case ("POST", "projects", pid, "criteria"):
                    body = self._json()
                    work.edit_criteria(pid, body["criteria"], body["scoring"], body.get("confirm"))
                case ("POST", "projects", pid, "decide"):
                    work.decide(pid, self._json())
                case ("GET", "projects", pid, "files", fid, "original" | "text" as form):
                    return self._file(pid, fid, form, query)
                case _:
                    raise KeyError
            return self._reply(200, self._view(pid))

        def _file(self, pid, fid, form, query):
            work = self.work
            project = work.store.get(pid)
            file = next((f for f in project["files"] if f["id"] == fid), None)
            if file is None or not re.fullmatch(r"F\d{3,}", fid):
                raise KeyError
            if file["role"] == "price" and not (
                project["opened"] and file["bidder"] in project["qualified"]
            ):
                return self._refuse(
                    HTTPStatus.FORBIDDEN, "Prices open only for bidders who qualify"
                )
            if form == "original":
                if not file["name"].lower().endswith(".pdf"):
                    raise ValueError("Only PDF files can be shown")
                return self._reply(
                    200,
                    work.store.path(pid, file).read_bytes(),
                    "application/pdf",
                    [("Cache-Control", "no-store")],
                )
            if file["role"] == "skip" or Path(file["name"]).suffix.lower() not in files.READABLE:
                raise ValueError("This file is left out")
            found = work.pages(pid, file)
            number = min(max(int(query.get("page", 1)), 1), len(found))
            return self._reply(
                200, {"pages": len(found), "page": number, "text": pages.text(found[number - 1])}
            )

    return ThreadingHTTPServer(("" if online else "127.0.0.1", port), Handler)
