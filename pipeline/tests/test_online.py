"""The free online version: who gets in, what they can see, and the limits on size, time and money (US-41)."""

import http.client
import io
import json
import threading
import time
from datetime import date

import pytest
from reportlab.pdfgen import canvas
from stand_in import StandIn, bid_pdf, bids_zip
from test_upload import zipped

from evaluate import pages as reading
from upload import files, online, server

CODE = "a-long-invite-code"


def scan(pages) -> bytes:
    """A PDF without any text layer, as a scanner makes it."""
    out = io.BytesIO()
    pdf = canvas.Canvas(out)
    for _ in range(pages):
        pdf.rect(50, 50, 100, 100)
        pdf.showPage()
    pdf.save()
    return out.getvalue()


@pytest.fixture
def host(tmp_path):
    """A running server, a clock that can be moved, and a way to ask as any visitor."""
    now = [1000.0]
    place = online.Online(tmp_path / "x", CODE, 1.0, lambda *_: StandIn(), clock=lambda: now[0])
    web = server.make(None, 0, online=place)
    threading.Thread(target=web.serve_forever, daemon=True).start()

    def ask(method, path, body=None, cookie="", **headers):
        link = http.client.HTTPConnection("127.0.0.1", web.server_address[1], timeout=20)
        body = json.dumps(body) if isinstance(body, dict) else body
        head = {"Host": "any.example", "X-BidVaLens": "1", "Cookie": cookie}
        link.request(method, f"/api/{path}", body, head | headers)
        reply = link.getresponse()
        data = reply.read()
        link.close()
        if reply.getheader("Set-Cookie"):
            return reply.status, reply.getheader("Set-Cookie")
        if reply.getheader("Content-Type") == "application/json" and data:
            data = json.loads(data)
        return reply.status, data

    def enter():
        status, cookie = ask("POST", "enter", {"code": CODE})
        assert status == 200
        for part in ("HttpOnly", "Secure", "SameSite=Strict"):
            assert part in cookie
        return cookie.split(";")[0]

    yield place, ask, enter, now
    web.shutdown()


def test_nothing_opens_without_the_code(host):
    place, ask, enter, now = host
    for method, path in (
        ("GET", "projects"),
        ("GET", "ai"),
        ("POST", "projects"),
        ("POST", "mail"),
    ):
        assert ask(method, path, {})[0] == 401
        assert ask(method, path, {}, cookie="bidvalens=" + "A" * 43)[0] == 401
    status, seen = ask("GET", "status")
    assert (status, seen["online"]["entered"], seen["mail"]) == (200, False, "")
    assert ask("POST", "enter", {"code": CODE}, **{"X-BidVaLens": ""})[0] == 403  # another website
    for _ in range(online.TRIES):
        assert ask("POST", "enter", {"code": "guess"})[0] == 400
    assert "Too many" in ask("POST", "enter", {"code": CODE})[1]["error"]
    now[0] += online.PAUSE + 1
    assert ask("GET", "status", cookie=enter())[1]["online"]["entered"]
    with pytest.raises(ValueError):
        online.Online(place.root, "short", 1.0)


def test_visitors_cannot_see_each_other(host):
    _, ask, enter, now = host
    one, two = enter(), enter()
    pid = ask("POST", "projects", {"name": "Mine"}, one)[1]["id"]
    assert (
        ask("PUT", f"projects/{pid}/files?name=a.pdf&bidder=Alder", bid_pdf("123"), one)[0] == 200
    )
    assert ask("GET", "projects", cookie=two)[1] == []
    for method, path in (
        ("GET", f"projects/{pid}"),
        ("GET", f"projects/{pid}/files/F001/original"),
        ("DELETE", f"projects/{pid}"),
    ):
        assert ask(method, path, {}, two)[0] == 404
    assert ask("GET", f"projects/{pid}/files/F001/original", cookie=one)[0] == 200
    # One tender at a time, no real email, and no AI that cannot work on a website
    assert [a["id"] for a in ask("GET", "ai", cookie=one)[1]] == ["openai", "open", "local"]
    assert ask("POST", "projects", {"name": "Second"}, one)[0] == 400
    assert ask("POST", "mail", {"to": "a@b.c"}, one)[0] == 404
    assert ask("POST", f"projects/{pid}/ai", {"choice": "local"}, one)[0] == 400
    # Everything goes after a day
    now[0] += online.LIMITS["hours"] * 3600
    assert ask("GET", "projects", cookie=one)[0] == 401


def test_files_are_deleted_from_the_disk_after_a_day(host):
    place, ask, enter, now = host
    cookie = enter()
    ask("POST", "projects", {"name": "Mine"}, cookie)
    assert list(place.root.rglob("project.json"))
    now[0] += online.LIMITS["hours"] * 3600
    enter()
    assert not list(place.root.rglob("project.json"))


def test_size_limits_refuse_the_file_and_keep_the_rest(host):
    place, ask, enter, _ = host
    cookie = enter()
    pid = ask("POST", "projects", {"name": "Big"}, cookie)[1]["id"]
    put = f"projects/{pid}/files?bidder=&name="
    five = zipped({f"Firm {i}/a.pdf": bid_pdf("123") for i in range(5)})
    assert ask("PUT", put + "five.zip", five, cookie)[0] == 200
    status, reply = ask("PUT", put + "Firm-6.zip", zipped({"a.pdf": b"%PDF"}), cookie)
    assert (status, "5 bidders" in reply["error"]) == (400, True)
    view = ask("GET", f"projects/{pid}", cookie=cookie)[1]
    assert (len(view["files"]), len(view["bidders"])) == (5, 5)
    assert len(list(place.root.rglob("F*.pdf"))) == 5
    bomb = zipped({"Firm 1/zeros.pdf": bytes(online.UNPACKED["bytes"] + 1)}, squeeze=True)
    assert "too large" in ask("PUT", put + "b.zip", bomb, cookie)[1]["error"]
    big = bytes(
        online.LIMITS["upload"] * 2**20 + 1
    )  # the reason arrives although the file was refused
    assert "30 MB" in ask("PUT", put + "c.zip", big, cookie)[1]["error"]


def test_sample_files_are_for_invited_visitors(host, tmp_path):
    place, ask, enter, _ = host
    place.samples = tmp_path
    cookie = enter()
    assert ask("GET", "status")[1]["online"]["samples"] == []
    assert ask("GET", "sample/solar", cookie=cookie)[0] == 404
    (tmp_path / "sample-tender.zip").write_bytes(b"files")
    assert ask("GET", "status")[1]["online"]["samples"] == ["solar"]
    assert ask("GET", "sample/solar")[0] == 401
    assert ask("GET", "sample/solar", cookie=cookie) == (200, b"files")
    for other in ("sample/bookshelves", "sample/..", "sample"):
        assert ask("GET", other, cookie=cookie)[0] == 404


def test_too_many_scanned_pages_are_refused_before_any_work(host, monkeypatch):
    _, ask, enter, _ = host
    monkeypatch.setitem(online.LIMITS, "scans", 3)
    cookie = enter()
    pid = ask("POST", "projects", {"name": "Scans"}, cookie)[1]["id"]
    for name, body in (("four.pdf", scan(4)), ("text.pdf", bid_pdf("123"))):
        ask("PUT", f"projects/{pid}/files?bidder=Alder&name={name}", body, cookie)
    status, reply = ask("POST", f"projects/{pid}/prepare", {}, cookie)
    assert (status, "4 scanned pages" in reply["error"]) == (400, True)
    ask("POST", f"projects/{pid}/files/F001", {"role": "skip"}, cookie)
    assert ask("POST", f"projects/{pid}/prepare", {}, cookie)[0] == 200


def test_the_days_money_is_shared_and_held_first():
    day = [date(2026, 12, 31)]
    purse = online.Purse(0.30, today=lambda: day[0])
    purse.hold(0.25)
    with pytest.raises(ValueError, match="allowance"):
        purse.hold(0.10)  # the first step is still running, and could spend all it holds
    purse.settle(0.0, 0.02)
    purse.settle(0.25)
    purse.hold(0.25)
    purse.settle(0.25, 0.25)
    with pytest.raises(ValueError):
        purse.hold(0.05)
    day[0] = date(2027, 1, 1)
    purse.hold(0.25)


def test_the_whole_reading_works_and_every_step_returns_its_money(host):
    place, ask, enter, _ = host
    cookie = enter()
    pid = ask("POST", "projects", {"name": "Flow"}, cookie)[1]["id"]
    ask("PUT", f"projects/{pid}/files?bidder=&name=bids.zip", bids_zip(), cookie)

    def step(name, body):
        status, reply = ask("POST", f"projects/{pid}/{name}", body, cookie)
        assert status == 200, reply
        for _ in range(300):
            view = ask("GET", f"projects/{pid}", cookie=cookie)[1]
            if view["job"]["finished"]:
                assert view["job"]["error"] is None
                return view
            time.sleep(0.1)
        raise AssertionError("too slow")

    step("prepare", {})
    assert "too long" in ask("POST", f"projects/{pid}/suggest", {"limit": 1}, cookie)[1]["error"]
    view = step("suggest", {"limit": 0.05})
    body = {"criteria": view["criteria"], "scoring": view["scoring"], "confirm": True}
    ask("POST", f"projects/{pid}/criteria", body, cookie)
    assert step("check", {"limit": 0.05})["findings"]
    assert place.purse.held == 0 and place.purse.spent > 0
    # A step refused at once, because another problem was found, holds nothing either
    ask("DELETE", f"projects/{pid}", {}, cookie)
    assert ask("POST", f"projects/{pid}/check", {"limit": 0.05}, cookie)[0] == 404
    assert place.purse.held == 0


def test_a_scanned_page_is_counted_as_the_reader_counts_it(tmp_path):
    (tmp_path / "s.pdf").write_bytes(scan(2))
    (tmp_path / "t.pdf").write_bytes(bid_pdf("123"))
    (tmp_path / "broken.pdf").write_bytes(b"no")
    assert online.count(tmp_path / "s.pdf") == (2, 2)
    assert online.count(tmp_path / "t.pdf") == (0, 1)
    assert online.count(tmp_path / "broken.pdf") == (0, 0)
    assert reading.read_page(files.pdfium.PdfDocument(tmp_path / "t.pdf")[0], 1)["source"] == "text"
