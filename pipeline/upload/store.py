"""Uploaded tenders, kept in a private folder outside the repository. One folder per tender, deleted whole."""

import json
import os
import re
import secrets
import shutil
import threading
from datetime import UTC, datetime
from pathlib import Path

from . import files

DEFAULT = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".local/share") / "bidvalens/uploads"
ID = re.compile(r"[a-z0-9]{12}")
REPO = Path(__file__).resolve().parents[2]


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def fresh() -> dict:
    """A tender before any AI step or decision."""
    return {
        "tender_source": None,
        "scoring": None,
        "criteria": [],
        "confirmed": False,
        "findings": {},
        "technical_done": False,
        "qualified": [],
        "submitted": None,
        "opened": False,
        "log": [],
        "job": None,
    }


class Store:
    unpacked = None  # a smaller limit on what a zip may hold

    def __init__(self, root: Path = DEFAULT):
        self.root = root.resolve()
        if self.root.is_relative_to(REPO):
            raise ValueError("Uploads must be stored outside the project folder")
        self.root.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        for path in self.root.glob("*/project.json"):  # a job cannot survive a restart
            with self.change(path.parent.name) as project:
                if project["job"] and not project["job"]["finished"]:
                    project["job"] |= {
                        "finished": True,
                        "error": "Stopped when the program was closed",
                    }

    def folder(self, pid: str) -> Path:
        if not ID.fullmatch(pid) or not (self.root / pid / "project.json").exists():
            raise KeyError(pid)
        return self.root / pid

    def get(self, pid: str) -> dict:
        with self.lock:
            project = json.loads((self.folder(pid) / "project.json").read_text(encoding="utf-8"))
        # Tenders saved before the chair's approval was added
        return {"ai": "openai", "submitted": None, "opened": project["technical_done"], **project}

    def change(self, pid: str):
        return _Change(self, pid)

    def save(self, project: dict):
        path = self.root / project["id"] / "project.json"
        temporary = path.with_suffix(".tmp")
        temporary.write_text(json.dumps(project, ensure_ascii=False), encoding="utf-8")
        temporary.replace(path)

    def create(self, name: str) -> dict:
        pid = secrets.token_hex(6)
        (self.root / pid / "files").mkdir(parents=True)
        project = {
            "id": pid,
            "name": name,
            "created": now(),
            "files": [],
            "ai": "openai",
            **fresh(),
            "spent": 0.0,
        }
        with self.lock:
            self.save(project)
        return project

    def all(self) -> list[dict]:
        with self.lock:
            found = [self.get(p.parent.name) for p in self.root.glob("*/project.json")]
        return sorted(found, key=lambda p: p["created"], reverse=True)

    def delete(self, pid: str):
        with self.lock:
            shutil.rmtree(self.folder(pid))

    def add(self, pid: str, name: str, content: bytes, bidder: str | None):
        """bidder None means a tender document. A zip of bids is unpacked and sorted by bidder."""
        name = Path(name.replace("\\", "/")).name
        if name.lower().endswith(".zip"):
            entries = files.unpack(content, budget=self.unpacked and dict(self.unpacked))
            if bidder is None:
                items = [(None, Path(n).name, c) for n, c in entries]
            else:
                items = files.by_bidder(entries, name)
        else:
            items = [(bidder, name, content)]
        if not items:
            raise files.Refused("There are no files in this zip")
        with self.change(pid) as project:
            for who, title, data in items:
                who = " ".join(who.split())[:120] if who is not None else None
                title = title.strip()[:200] or "file"
                if any(f["bidder"] == who and f["name"] == title for f in project["files"]):
                    continue
                number = 1 + max((int(f["id"][1:]) for f in project["files"]), default=0)
                role, reason = files.first_role(title)
                if who is None and role == "price":
                    role, reason = "read", ""  # the tender's own price form is not a secret
                kind = Path(title).suffix.lower()
                fid = f"F{number:03d}"
                (
                    self.root / pid / "files" / f"{fid}{kind if kind in files.READABLE else '.bin'}"
                ).write_bytes(data)
                project["files"].append(
                    {
                        "id": fid,
                        "bidder": who,
                        "name": title,
                        "size": len(data),
                        "role": role,
                        "reason": reason,
                        "pages": None,
                        "scanned": 0,
                        "warnings": [],
                    }
                )

    def path(self, pid: str, file: dict) -> Path:
        kind = Path(file["name"]).suffix.lower()
        return (
            self.folder(pid) / "files" / f"{file['id']}{kind if kind in files.READABLE else '.bin'}"
        )


class _Change:
    """`with store.change(id) as project:` locks, loads, and saves if nothing failed."""

    def __init__(self, store, pid):
        self.store, self.pid = store, pid

    def __enter__(self):
        self.store.lock.acquire()
        try:
            self.project = self.store.get(self.pid)
        except BaseException:
            self.store.lock.release()
            raise
        return self.project

    def __exit__(self, kind, *_):
        try:
            if kind is None:
                self.store.save(self.project)
        finally:
            self.store.lock.release()
