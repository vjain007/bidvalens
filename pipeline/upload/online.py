"""The small free version that runs on a web host, for people with an invite code.

What differs from the local program: a code to enter, a private space for each visitor, size limits, one shared
daily limit on AI spending, no email, and files that are deleted by themselves. Files are kept only in the host's
temporary storage, so they also disappear when the host stops an unused program.
"""

import hashlib
import hmac
import os
import re
import secrets
import shutil
import threading
import time
from datetime import UTC, datetime
from http.cookies import CookieError, SimpleCookie
from pathlib import Path

from evaluate import pages as reading

from . import choices, files
from .store import Store
from .work import Work

COOKIE = "bidvalens"
LIMITS = {"bidders": 5, "scans": 100, "pages": 400, "upload": 30, "total": 40, "hours": 24}
UNPACKED = {"files": 150, "bytes": LIMITS["total"] * 2**20}
# Not in the repository: documents for visitors to try. The button appears only if this file is there.
PRIVATE = Path(__file__).resolve().parents[2] / "private"
SAMPLES = {"solar": "sample-tender.zip", "bookshelves": "sample-bookshelves.zip"}
VISITORS = (
    10  # spaces open at once. Temporary files use the host's memory, so 10 x 40 MB is the most
)
STEP = 0.25  # dollars one AI step may spend
TRIES, PAUSE = 10, 600  # wrong codes allowed from everyone together in this many seconds


class Purse:
    """The day's AI money, shared by all visitors. A step holds its whole limit before it starts."""

    def __init__(self, daily: float, today=lambda: datetime.now(UTC).date()):
        self.daily, self.today = daily, today
        self.day, self.spent, self.held = today(), 0.0, 0.0
        self.lock = threading.Lock()

    def hold(self, amount: float):
        with self.lock:
            if self.today() != self.day:
                self.day, self.spent = self.today(), 0.0
            if self.spent + self.held + amount > self.daily + 1e-9:
                raise ValueError(
                    "Today's free AI allowance is used up. Try again tomorrow, or see the sample tenders"
                )
            self.held += amount

    def settle(self, held: float, spent: float = 0.0):
        with self.lock:
            self.held, self.spent = max(0.0, self.held - held), self.spent + spent


class Space(Store):
    """One visitor's folder, with the limits of the free version."""

    unpacked = UNPACKED

    def create(self, name):
        with self.lock:
            if self.all():
                raise files.Refused(
                    "The free version holds one tender at a time. Delete yours to add another"
                )
            return super().create(name)

    def add(self, pid, name, content, bidder):
        with self.lock:
            before = self.get(pid)
            super().add(pid, name, content, bidder)
            after = self.get(pid)
            who = {f["bidder"] for f in after["files"] if f["bidder"]}
            problem = ""
            if len(who) > LIMITS["bidders"]:
                problem = f"The free version takes up to {LIMITS['bidders']} bidders"
            elif len(after["files"]) > UNPACKED["files"]:
                problem = f"The free version takes up to {UNPACKED['files']} files"
            elif sum(f["size"] for f in after["files"]) > UNPACKED["bytes"]:
                problem = (
                    f"The free version takes up to {UNPACKED['bytes'] // 2**20} MB for one tender"
                )
            if problem:
                known = {f["id"] for f in before["files"]}
                for f in after["files"]:
                    if f["id"] not in known:
                        self.path(pid, f).unlink(missing_ok=True)
                self.save(before)
                raise files.Refused(problem)


class OnlineWork(Work):
    def __init__(self, store, purse, turn, model=None):
        # Pages read at the same time: one for each processor of the server
        super().__init__(store, model, processes=int(os.environ.get("READERS", "1")))
        self.purse, self.turn = purse, turn
        self._mine = threading.local()

    def choose(self, pid, choice):
        reason = next(
            (a["missing"] for a in Online.ai() if a["id"] == choice), "Unknown choice of AI"
        )
        if reason:
            raise ValueError(reason)
        super().choose(pid, choice)

    def prepare(self, pid):
        project = self.store.get(pid)
        scans = total = 0
        for f in project["files"]:
            if f["role"] != "read":
                continue
            if f["pages"] is not None:
                scans, total = scans + f["scanned"], total + f["pages"]
            elif f["name"].lower().endswith(".pdf"):
                found = count(self.store.path(pid, f))
                scans, total = scans + found[0], total + found[1]
        for number, limit, what in (
            (scans, LIMITS["scans"], "scanned pages"),
            (total, LIMITS["pages"], "pages"),
        ):
            if number > limit:
                raise ValueError(
                    f"These files have {number} {what}. The free version reads up to {limit}. "
                    "Set some files to “Leave out”, then try again"
                )
        return super().prepare(pid)

    def _paid(self, step, pid, limit):
        if limit > STEP:
            raise ValueError(
                "This tender is too long for the free version. Set some files to “Leave out”"
            )
        self.purse.hold(limit)
        self._mine.held = limit
        try:
            return step(pid, limit)
        except BaseException:
            self.purse.settle(limit)
            raise
        finally:
            self._mine.held = 0.0

    def suggest(self, pid, limit):
        return self._paid(super().suggest, pid, limit)

    def check(self, pid, limit):
        return self._paid(super().check, pid, limit)

    def start(self, pid, step, run):
        held = getattr(self._mine, "held", 0.0)

        def body():
            try:
                if step == "prepare":
                    with self.turn:  # one processor: visitors read their scans one after another
                        run()
                else:
                    run()
            except FileNotFoundError:
                raise KeyError(pid) from None  # deleted while running
            finally:
                self.purse.settle(held)

        return super().start(pid, step, body)

    def _spend(self, pid, model):
        self.purse.settle(0.0, model.spent)
        super()._spend(pid, model)


def count(path: Path) -> tuple[int, int]:
    """(pages without a text layer, all pages). A damaged file counts as nothing; reading it says why."""
    try:
        with reading._PDFIUM:
            document = files.pdfium.PdfDocument(path)
            if len(document) > LIMITS["pages"]:
                return 0, len(document)
            found = [page.get_textpage().count_chars() <= 40 for page in document]
            document.close()
        return sum(found), len(found)
    except Exception:
        return 0, 0


class Online:
    def sample(self, name: str) -> Path | None:
        """The zip of sample documents with this name, if it is here."""
        path = self.samples / SAMPLES[name] if name in SAMPLES else None
        return path if path and path.is_file() else None

    def __init__(self, root: Path, code: str, daily: float, model=None, clock=time.time):
        if len(code) < 10:
            raise ValueError("INVITE_CODE must have at least 10 characters")
        self.root, self.code, self.model, self.clock = root, code.encode(), model, clock
        self.purse, self.turn = Purse(daily), threading.Lock()
        self.spaces: dict[str, tuple[OnlineWork, float]] = {}
        self.wrong: list[float] = []
        self.samples = PRIVATE
        self.lock = threading.Lock()
        shutil.rmtree(root, ignore_errors=True)  # nothing is carried over from an earlier run
        root.mkdir(parents=True)

    def enter(self, code: str) -> str:
        """A new visitor's secret, if the code is right."""
        with self.lock:
            now = self.clock()
            self._clear(now)
            self.wrong = [t for t in self.wrong if now - t < PAUSE]
            if len(self.wrong) >= TRIES:
                raise ValueError("Too many wrong codes. Wait ten minutes, then try again")
            if not hmac.compare_digest(code.strip().encode(), self.code):
                self.wrong.append(now)
                raise ValueError("This code is not right. Check it with the person who sent it")
            if len(self.spaces) >= VISITORS:  # make room by closing a space nobody used
                unused = next((n for n, (w, _) in self.spaces.items() if not w.store.all()), None)
                if unused:
                    shutil.rmtree(self.spaces.pop(unused)[0].store.root, ignore_errors=True)
            if len(self.spaces) >= VISITORS:
                raise ValueError(
                    "Too many people are using the free version today. Try again later"
                )
            secret = secrets.token_urlsafe(32)
            name = _name(secret)
            store = Space(self.root / name)
            self.spaces[name] = (OnlineWork(store, self.purse, self.turn, self.model), now)
            return secret

    def visitor(self, cookies: str) -> OnlineWork | None:
        try:
            found = SimpleCookie(cookies or "").get(COOKIE)
        except CookieError:
            return None
        if found is None or not re.fullmatch(r"[\w-]{43}", found.value):
            return None
        with self.lock:
            self._clear(self.clock())
            space = self.spaces.get(_name(found.value))
        return space[0] if space else None

    def _clear(self, now):
        for name, (work, since) in list(self.spaces.items()):
            if now - since >= LIMITS["hours"] * 3600:
                del self.spaces[name]
                with work.store.lock:
                    shutil.rmtree(work.store.root, ignore_errors=True)

    def sweep(self):
        """Deletes old files even when nobody visits."""
        while True:
            time.sleep(300)
            with self.lock:
                self._clear(self.clock())

    def cookie(self, secret: str) -> str:
        age = LIMITS["hours"] * 3600
        return f"{COOKIE}={secret}; Max-Age={age}; Path=/api; HttpOnly; Secure; SameSite=Strict"

    @staticmethod
    def ai() -> list[dict]:
        """All three choices are shown, with a reason a visitor can understand where one cannot be used."""
        reasons = {
            "openai": choices.missing("openai") and "Switched off at the moment",
            "open": choices.missing("open") and "Not connected to this website yet",
            "local": "Works only when BidVaLens runs on your own computer, not on a website",
        }
        return [
            {"id": c, "model": "" if why else choices.find(c)["model"], "missing": why}
            for c, why in reasons.items()
        ]


def _name(secret: str) -> str:
    return hashlib.sha256(secret.encode()).hexdigest()[:32]
