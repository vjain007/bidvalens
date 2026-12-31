"""The long steps: read the files, suggest criteria, check the bids. Each runs in the background."""

import contextlib
import multiprocessing
import os
import threading
import traceback
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from functools import lru_cache

import pypdfium2 as pdfium

from evaluate import pages as reading

from . import choices, files, prices, reader
from .store import Store, fresh, now


class Busy(ValueError):
    pass


@lru_cache(maxsize=1)
def _open(path):
    return pdfium.PdfDocument(path)


def _load(path, cache, number):
    """One page of a PDF, or a whole file when number is None."""
    try:
        if number is None:
            return files.load(path, cache), None
        return [reading.read_page(_open(path)[number - 1], number)], None
    except files.Refused as e:
        return None, str(e)
    except Exception as e:  # one damaged file must not stop the others
        return None, f"Could not be opened ({type(e).__name__})"


class Work:
    def __init__(self, store: Store, model=None, processes=None):
        self.store = store
        self.processes = processes or max(2, (os.cpu_count() or 4) // 2)
        self.model = model  # a stand-in for tests. Otherwise each tender uses the AI chosen for it

    # Which AI reads

    def _ai(self, project, limit):
        """How to make the chosen AI, how much it reads at once, and what the log says about it."""
        choice, found = project["ai"], choices.find(project["ai"])
        if self.model is None and (problem := choices.missing(choice)):
            raise ValueError(problem)
        cache = self.store.folder(project["id"]) / "cache/model"
        make = (
            (lambda: self.model(project["id"], limit))
            if self.model
            else (lambda: choices.build(choice, limit, cache))
        )
        return make, found["limit"], {"ai": choice, "model": found["model"]}

    def choose(self, pid, choice):
        choices.find(choice)
        with self.store.change(pid) as project:
            _idle(project)
            _unsent(project)
            project["ai"] = choice

    # Reading saved pages

    def pages(self, pid, file):
        return files.load(self.store.path(pid, file), self.store.folder(pid) / "cache/pages")

    def readable(self, project, bidder):
        return [
            f
            for f in project["files"]
            if f["bidder"] == bidder and f["role"] == "read" and f["pages"]
        ]

    def bidders(self, project):
        return sorted({f["bidder"] for f in project["files"] if f["bidder"]}, key=str.lower)

    def tender(self, project):
        """The tender's own pages, or the form that the bids share if no tender was uploaded."""
        own = self.readable(project, None)
        if own:
            return [(f["id"], self.pages(project["id"], f)) for f in own], "files"
        bids = {
            b: {f["id"]: self.pages(project["id"], f) for f in self.readable(project, b)}
            for b in self.bidders(project)
        }
        best, found = files.shared_text({b: d for b, d in bids.items() if d})
        return [(best, found)], "shared"

    # Cost, always shown before anything is sent

    def cost(self, project) -> dict:
        ai = choices.find(project["ai"])
        price = ai["price"] or (1.0, 0.1, 5.0)
        size = {f["id"]: f.get("characters", 0) for f in project["files"]}
        own = self.readable(project, None)
        bids = [
            sum(size[f["id"]] for f in self.readable(project, b)) for b in self.bidders(project)
        ]
        tender = sum(size[f["id"]] for f in own) or max(bids, default=0)
        count = sum(f["pages"] for f in own) or 60
        asks = len(reader.questions([c for c in project["criteria"] if c["include"]]))
        return {
            "model": ai["model"],
            "criteria": reader.estimate(price, tender * 2.4, 1, count * 300),
            "findings": reader.estimate(
                price, sum(bids), asks, asks * len(bids) * reader.BATCH * 250
            ),
        }

    # Background steps

    def start(self, pid, step, run):
        with self.store.change(pid) as project:
            if project["job"] and not project["job"]["finished"]:
                raise Busy("Another step is still running")
            project["job"] = {
                "step": step,
                "done": 0,
                "total": 0,
                "finished": False,
                "error": None,
                "started": now(),
            }

        def body():
            error = None
            try:
                run()
            except KeyError:
                return  # deleted while running
            except (files.Refused, RuntimeError, LookupError, ValueError) as e:
                error = str(e)[:300]
            except Exception as e:
                traceback.print_exc()
                error = f"Something went wrong ({type(e).__name__}). See the program window"
            try:
                with self.store.change(pid) as project:
                    project["job"] |= {"finished": True, "error": error}
            except KeyError:
                pass

        thread = threading.Thread(target=body, daemon=True)
        thread.start()
        return thread

    def _step(self, pid, total=None):
        with self.store.change(pid) as project:
            if total is None:
                project["job"]["done"] += 1
            else:
                project["job"]["total"] = total

    def _spend(self, pid, model):
        with self.store.change(pid) as project:
            project["spent"] = round(project["spent"] + model.spent, 4)

    def prepare(self, pid):
        """Free: runs on this computer only."""

        def run():
            project = self.store.get(pid)
            todo = [f for f in project["files"] if f["role"] == "read" and f["pages"] is None]
            cache = self.store.folder(pid) / "cache/pages"
            parts = {}  # file id -> its page numbers, so that one long file is shared between workers
            for f in todo:
                path = self.store.path(pid, f)
                try:
                    long = path.suffix == ".pdf" and not reading.cached(path, cache)
                    count = files.page_count(path) if long else 0
                    parts[f["id"]] = [*range(1, count + 1)] or [None]
                except Exception:
                    parts[f["id"]] = [None]  # damaged: _load says why
            self._step(pid, sum(len(p) for p in parts.values()))
            # "spawn" because copying a process that has threads can hang (the usual way on Linux)
            with ProcessPoolExecutor(
                self.processes, mp_context=multiprocessing.get_context("spawn")
            ) as pool:
                jobs = {
                    pool.submit(_load, self.store.path(pid, f), cache, n): (f, n)
                    for f in todo
                    for n in parts[f["id"]]
                }
                results = {f["id"]: {} for f in todo}
                for job in as_completed(jobs):
                    f, number = jobs[job]
                    results[f["id"]][number] = job.result()
                    if len(results[f["id"]]) == len(parts[f["id"]]):
                        done = results.pop(f["id"])
                        self._read(pid, f, cache, [done[n] for n in parts[f["id"]]])
                    self._step(pid)

        return self.start(pid, "prepare", run)

    def _read(self, pid, file, cache, results):
        """Every page of one file has been tried: keep the pages, or say why the file is left out."""
        found = [p for pages, _ in results for p in pages or []]
        error = next((e for _, e in results if e), None)
        if not error and file["name"].lower().endswith(".pdf"):
            reading.save(self.store.path(pid, file), cache, found)
        with self.store.change(pid) as current:
            kept = next(f for f in current["files"] if f["id"] == file["id"])
            if error:
                kept |= {"role": "skip", "reason": error}
            else:
                kept |= {
                    "pages": len(found),
                    "scanned": sum(p["source"] == "ocr" for p in found),
                    "characters": len(reader.as_text(file["id"], found)),
                    "warnings": reader.warnings(file["name"], found, ""),
                }

    def suggest(self, pid, limit):
        project = self.store.get(pid)
        if not any(f["role"] == "read" and f["pages"] for f in project["files"]):
            raise ValueError("Read the files first")
        _unsent(project)
        make, size, used = self._ai(project, limit)

        def run():
            model = make()
            try:
                tender, source = self.tender(project)
                chunks = reader.tender_chunks(tender, size)
                self._step(pid, len(chunks) + 2)
                scoring = reader.read_scoring(model, tender, size)
                self._step(pid)
                with ThreadPoolExecutor(4) as pool:
                    jobs = [pool.submit(reader.read_criteria, model, c, scoring) for c in chunks]
                    for _ in as_completed(jobs):
                        self._step(pid)
                    criteria = reader.merge([c for j in jobs for c in j.result()])
                criteria = reader.numbered(criteria + reader.missed(tender, criteria))
                criteria = reader.tidy(model, criteria)
                self._step(pid)
                found = {
                    f["id"]: reader.warnings(f["name"], self.pages(pid, f), scoring["number"])
                    for f in project["files"]
                    if f["bidder"] and f["role"] == "read" and f["pages"]
                }
                with self.store.change(pid) as current:
                    current |= {
                        "scoring": scoring,
                        "criteria": criteria,
                        "tender_source": source,
                        "confirmed": False,
                        "findings": {},
                        "submitted": None,
                    }
                    for f in current["files"]:
                        f["warnings"] = found.get(f["id"], f["warnings"])
                    self.note(current, "criteria_suggested", count=len(criteria), **used)
            finally:
                self._spend(pid, model)

        return self.start(pid, "criteria", run)

    def check(self, pid, limit):
        project = self.store.get(pid)
        if not project["confirmed"]:
            raise ValueError("Confirm the criteria first")
        _unsent(project)
        make, size, used = self._ai(project, limit)
        criteria = [c for c in project["criteria"] if c["include"]]
        batches = reader.questions(criteria)
        number, due = project["scoring"]["number"], project["scoring"].get("due", "")

        def one(model, bidder):
            documents = {f["id"]: self.pages(pid, f) for f in self.readable(project, bidder)}
            parts = reader.bid_parts(list(documents.items()), size)

            def ask(batch):
                replies = [reader.ask_findings(model, p, batch, number, due) for p in parts]
                found = reader.combine(batch, replies)
                asked = {c["id"]: c.get("options") or () for c in batch}
                result = {k: reader.verify(f, documents, asked[k]) for k, f in found.items()}
                with self.store.change(pid) as current:
                    current["findings"].setdefault(bidder, {}).update(result)
                    current["job"]["done"] += 1

            ask(
                batches[0]
            )  # the first question stores the bid at the provider, so the rest cost less
            with ThreadPoolExecutor(3) as pool:
                list(pool.map(ask, batches[1:]))

        def run():
            model = make()
            who = [b for b in self.bidders(project) if self.readable(project, b)]
            self._step(pid, len(who) * len(batches))
            try:
                with ThreadPoolExecutor(3) as pool:
                    list(pool.map(lambda b: one(model, b), who))
                with self.store.change(pid) as current:
                    self.note(
                        current, "bids_checked", bidders=len(who), criteria=len(criteria), **used
                    )
            finally:
                self._spend(pid, model)

        return self.start(pid, "findings", run)

    # What people decide. Everything is added to the log; nothing in it is changed later.

    @staticmethod
    def note(project, kind, **details):
        project["log"].append({"at": now(), "type": kind, **details})

    def edit_criteria(self, pid, criteria, scoring, confirm):
        with self.store.change(pid) as project:
            _idle(project)
            _unsent(project)
            old = {c["id"]: c for c in project["criteria"]}
            fresh = []
            groups = [
                {"title": str(g["title"])[:200], "points": float(g["points"])}
                for g in scoring["groups"]
            ]
            if any(not 0 < g["points"] <= 10000 for g in groups):
                raise ValueError("Points must be above zero")
            number = max((int(k[1:]) for k in old), default=0)
            for c in criteria:
                base = old.get(c.get("id"))
                if base is None:
                    number += 1
                    base = {
                        "id": f"R{number:02d}",
                        "section": "",
                        "quote": "",
                        "file": None,
                        "page": None,
                        "box": None,
                        "checked": False,
                    }
                title, requirement = (
                    str(c["title"]).strip()[:200],
                    str(c["requirement"]).strip()[:1000],
                )
                if not title or not requirement:
                    raise ValueError("Every criterion needs a name and a requirement")
                group = c.get("group")
                if requirement != base.get("requirement"):
                    base = {**base, "options": []}  # the sizes belonged to the old wording
                fresh.append(
                    {
                        **base,
                        "section": str(c.get("section") or "")[:60],
                        "title": title,
                        "requirement": requirement,
                        "kind": "judgement" if c.get("kind") == "judgement" else "fact",
                        "group": group
                        if isinstance(group, int) and 1 <= group <= len(groups)
                        else None,
                        "include": bool(c["include"]),
                    }
                )
            if confirm and not any(c["include"] for c in fresh):
                raise ValueError("Keep at least one criterion")
            threshold = scoring.get("threshold")
            before = (project["criteria"], project["scoring"].get("due", ""))
            project["criteria"] = fresh
            project["scoring"] |= {
                "scheme": "points" if groups else "pass_fail",
                "threshold": float(threshold) if threshold is not None else None,
                "due": str(scoring.get("due", project["scoring"].get("due", ""))).strip()[:120],
                "groups": groups,
            }
            project["confirmed"] = bool(confirm)
            if before != (project["criteria"], project["scoring"]["due"]):
                project |= {"findings": {}, "submitted": None}
            if confirm:
                self.note(
                    project,
                    "criteria_confirmed",
                    by="officer",
                    count=sum(c["include"] for c in fresh),
                )

    def reset(self, pid, by):
        """Back to the moment the files were read, to practise again. A real tender could never be restarted.

        The files and what was read from them stay. So do the AI's saved answers, so the same question asked
        again costs nothing.
        """
        if by not in ("officer", "chair"):
            raise ValueError("The auditor can only look")
        with self.store.change(pid) as project:
            _idle(project)
            before = len(project["log"])
            project |= fresh()
            self.note(project, "reset", by=by, entries=before)

    def decide(self, pid, action):
        with self.store.change(pid) as project:
            _idle(project)
            kind = action.get("type")
            if kind not in ACTIONS:
                raise ValueError("Unknown action")
            role, run = ACTIONS[kind]
            if action.get("by") != role:
                who = {"officer": "evaluation officer", "chair": "committee chair"}[role]
                raise ValueError(f"Only the {who} can do this")
            if project["technical_done"] and kind not in ("open_prices", "settle_price", "award"):
                raise ValueError("The technical check is finished, so nothing can change")
            if role == "officer" and project["submitted"]:
                raise ValueError(
                    "The chair has the report. It can change only if the chair returns it"
                )
            run(self, project, action)

    def _finding(self, project, action):
        found = _found(project, action)
        if action["status"] not in ("FOUND", "GAP", "NOT_FOUND"):
            raise ValueError("Choose a result")
        reason = str(action.get("reason") or "").strip()[:500]
        if action["status"] != found["status"] and not reason:
            raise ValueError("Give a reason when you change the AI's result")
        self.note(
            project,
            "finding",
            by="officer",
            bidder=action["bidder"],
            criterion=action["criterion"],
            suggested=found["status"],
            status=action["status"],
            reason=reason,
        )

    def _accept(self, project, action):
        """Agree with many clear results at once. Each one is still recorded by itself."""
        items = action["items"]
        if any(_found(project, x)["status"] != "FOUND" for x in items):
            raise ValueError("Only clear results can be accepted together")
        for x in items:
            self.note(
                project,
                "finding",
                by="officer",
                bidder=x["bidder"],
                criterion=x["criterion"],
                suggested="FOUND",
                status="FOUND",
                reason="",
                together=True,
            )

    def _points(self, project, action):
        groups = project["scoring"]["groups"]
        group, value = int(action["group"]), float(action["points"])
        if action["bidder"] not in self.bidders(project) or not 1 <= group <= len(groups):
            raise ValueError("Unknown bidder or part")
        if not 0 <= value <= groups[group - 1]["points"]:
            raise ValueError(f"Points must be from 0 to {groups[group - 1]['points']:g}")
        self.note(
            project, "points", by="officer", bidder=action["bidder"], group=group, points=value
        )

    def _letter(self, project, action):
        items, letter = action["items"], str(action["letter"]).strip()[:20000]
        for c in items:
            _found(project, {"bidder": action["bidder"], "criterion": c})
        if not items or not letter:
            raise ValueError("Choose at least one gap and write the letter")
        email = action.get("email")
        self.note(
            project,
            "letter",
            by="officer",
            bidder=action["bidder"],
            items=items,
            letter=letter,
            email={k: str(email[k])[:200] for k in ("to", "thread", "ref", "at")}
            if email
            else None,
        )

    def _reply(self, project, action):
        """What the bidder answered. Its words are not evidence, so no finding changes by itself."""
        bidder, text = action["bidder"], str(action.get("text") or "").strip()[:20000]
        last = next(
            (
                e
                for e in reversed(project["log"])
                if e["type"] in ("letter", "reply") and e["bidder"] == bidder
            ),
            None,
        )
        if last is None or last["type"] != "letter":
            raise ValueError("No letter to this bidder is waiting for a reply")
        names = [str(n)[:200] for n in (action.get("files") or [])][:20]
        self.note(project, "reply", by="officer", bidder=bidder, text=text, files=names)

    def _submit(self, project, action):
        """The officer's recommendation. Everyone who does not qualify needs a reason."""
        if not project["findings"]:
            raise ValueError("Check the bids first")
        results = action.get("results") or {}
        decided = decisions(project)
        used = [c["id"] for c in project["criteria"] if c["include"]]
        left = sum((b, c) not in decided for b in project["findings"] for c in used)
        if left:
            raise ValueError(f"Decide every result first. {left} are left")
        scoring, qualified, reasons = project["scoring"], [], {}
        for bidder in project["findings"]:
            result = results.get(bidder) or {}
            if result.get("qualifies") is True:
                total = points_total(project, bidder)
                if scoring["groups"] and total is None:
                    raise ValueError(f"Give {bidder} points for every part first")
                if None not in (total, scoring["threshold"]) and total < scoring["threshold"]:
                    raise ValueError(f"{bidder} is below the points needed")
                qualified.append(bidder)
            else:
                reasons[bidder] = str(result.get("reason") or "").strip()[:1000]
                if not reasons[bidder]:
                    raise ValueError(f"Give a reason why {bidder} does not qualify")
        project["submitted"] = {"qualified": qualified, "reasons": reasons}
        self.note(project, "submitted", by="officer", **project["submitted"])

    def _return(self, project, action):
        reason = str(action.get("reason") or "").strip()[:500]
        if not project["submitted"] or not reason:
            raise ValueError("Say what the officer should look at again")
        project["submitted"] = None
        self.note(project, "returned", by="chair", reason=reason)

    def _approve(self, project, action):
        if not project["submitted"]:
            raise ValueError("The officer has not sent the report yet")
        project["technical_done"], project["qualified"] = True, project["submitted"]["qualified"]
        self.note(project, "technical_done", by="chair", **project["submitted"])

    def _open(self, project, action):
        if not project["technical_done"] or project["opened"]:
            raise ValueError("Approve the technical report first, then open the prices once")
        project["opened"] = True
        self.note(project, "prices_opened", by="chair", bidders=project["qualified"])

    def _settle(self, project, action):
        """One price for one bidder, or a rejection. The latest entry counts until a result is recorded."""
        bidder, reason = action["bidder"], str(action.get("reason") or "").strip()[:1000]
        _undecided(project)
        if bidder not in project["qualified"]:
            raise ValueError("Only a qualified bidder's price can be settled")
        if not reason:
            raise ValueError("Give a reason")
        if action.get("accepted") is not True:
            return self.note(
                project, "price_settled", by="chair", bidder=bidder, accepted=False, reason=reason
            )
        value, unit = float(action["value"]), action.get("unit") or ""
        if not 0 < value < 1e15 or unit not in ("", "lakh", "crore"):
            raise ValueError("Give the price as an amount above zero")
        self.note(
            project,
            "price_settled",
            by="chair",
            bidder=bidder,
            accepted=True,
            value=value,
            unit=unit,
            reason=reason,
        )

    def _award(self, project, action):
        """The chair's recommendation. Anything other than the lowest valid price needs a reason."""
        _undecided(project)
        bidder, reason = action.get("bidder"), str(action.get("reason") or "").strip()[:1000]
        settled = prices.settled(project["log"])
        if left := [b for b in project["qualified"] if b not in settled]:
            raise ValueError(f"Settle the price of {', '.join(left)} first")
        valid = {b: s for b, s in settled.items() if s["accepted"]}
        if bidder is not None and bidder not in valid:
            raise ValueError("This bidder has no valid price")
        lowest = bidder in prices.lowest(valid)
        if not reason and (not lowest or project["scoring"]["groups"]):
            raise ValueError("Give a reason")
        self.note(project, "awarded", by="chair", bidder=bidder, lowest=lowest, reason=reason)

    def prices(self, pid) -> dict:
        """The totals in each opened price file, and the tender's rule for totals that do not agree.

        Read by this program and never sent to the AI.
        """
        project = self.store.get(pid)
        if not project["opened"]:
            raise ValueError("The prices are still closed")
        out = {}
        for f in project["files"]:
            if f["role"] == "price" and f["bidder"] in project["qualified"]:
                try:
                    out[f["id"]] = prices.compare(self.pages(pid, f))
                except Exception:
                    out[f["id"]] = {"totals": [], "agree": None, "gap": None}
        tender = {}
        for f in project["files"]:
            if f["bidder"] is None and f["role"] == "read" and f["pages"]:
                with contextlib.suppress(Exception):
                    tender[f["id"]] = self.pages(pid, f)
        return {"files": out, "rule": prices.rule(tender)}

    def set_role(self, pid, fid, role):
        with self.store.change(pid) as project:
            _idle(project)
            file = next((f for f in project["files"] if f["id"] == fid), None)
            if file is None or role not in ("read", "price", "skip"):
                raise ValueError("Unknown file or choice")
            if (
                role == "read"
                and files.first_role(file["name"])[1] == "This file type cannot be read"
            ):
                raise ValueError("This file type cannot be read")
            if file["role"] == "price" and project["findings"]:
                raise ValueError("Price files stay closed once the bids have been checked")
            file |= {"role": role, "reason": "" if role == "read" else "Your choice"}


ACTIONS = {
    "finding": ("officer", Work._finding),
    "accept": ("officer", Work._accept),
    "points": ("officer", Work._points),
    "letter": ("officer", Work._letter),
    "reply": ("officer", Work._reply),
    "submit": ("officer", Work._submit),
    "return": ("chair", Work._return),
    "approve": ("chair", Work._approve),
    "open_prices": ("chair", Work._open),
    "settle_price": ("chair", Work._settle),
    "award": ("chair", Work._award),
}


def _found(project, item) -> dict:
    found = project["findings"].get(item["bidder"], {}).get(item["criterion"])
    if found is None:
        raise ValueError("There is no finding to decide")
    return found


def decisions(project) -> set:
    """What a person has decided. Confirming the criteria starts afresh."""
    out = set()
    for entry in project["log"]:
        if entry["type"] == "criteria_confirmed":
            out = set()
        elif entry["type"] == "finding":
            out.add((entry["bidder"], entry["criterion"]))
    return out


def points_total(project, bidder) -> float | None:
    """The person's points added up, or None while any part has none. Confirming criteria starts afresh."""
    given = {}
    for entry in project["log"]:
        if entry["type"] == "criteria_confirmed":
            given = {}
        elif entry["type"] == "points" and entry["bidder"] == bidder:
            given[entry["group"]] = entry["points"]
    groups = project["scoring"]["groups"]
    return round(sum(given.values()), 2) if groups and len(given) == len(groups) else None


def _unsent(project):
    if project["technical_done"] or project["submitted"]:
        raise ValueError("The report has gone to the chair, so nothing can change")


def _undecided(project):
    if not project["opened"]:
        raise ValueError("The prices are still closed")
    if any(e["type"] == "awarded" for e in project["log"]):
        raise ValueError("The result is recorded, so nothing can change")


def _idle(project):
    if project["job"] and not project["job"]["finished"]:
        raise Busy("Wait for the current step to finish")
