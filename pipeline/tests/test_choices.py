"""The choice of AI for uploaded tenders. A small local server plays the part of Ollama."""

import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from evaluate import adapter
from upload import choices, reader

SCHEMA = {"type": "object", "properties": {"ok": {"type": "boolean"}}}


@pytest.fixture
def ollama(monkeypatch):
    seen = []

    class Fake(BaseHTTPRequestHandler):
        reply = {"message": {"content": '{"ok": true}'}, "prompt_eval_count": 50, "eval_count": 5}

        def log_message(self, *_):
            pass

        def _send(self, value):
            body = json.dumps(value).encode()
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            self._send({"models": [{"name": "small:latest"}]})

        def do_POST(self):
            seen.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            self._send(Fake.reply)

    server = HTTPServer(("127.0.0.1", 0), Fake)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    values = {
        "LOCAL_MODEL_NAME": "small",
        "LOCAL_MODEL_URL": f"http://127.0.0.1:{server.server_address[1]}",
    }
    monkeypatch.setattr(adapter, "settings", lambda: values)
    yield values, seen, Fake
    server.shutdown()


def test_local_model_asks_for_its_window_and_costs_nothing(ollama, tmp_path):
    values, seen, _ = ollama
    assert choices.missing("local") == ""
    model = choices.build("local", 1, tmp_path)
    assert model.ask("system", "text", SCHEMA) == {"ok": True}
    assert seen[0]["options"]["num_ctx"] == 16384 and seen[0]["format"] == SCHEMA
    assert model.spent == 0


def test_local_model_never_accepts_a_cut_text(ollama, tmp_path):
    _, seen, fake = ollama
    model = choices.build("local", 1, tmp_path)
    with pytest.raises(RuntimeError, match="too long"):
        model.ask("system", "x" * 60000, SCHEMA)
    assert not seen
    fake.reply = {**fake.reply, "prompt_eval_count": 16384}
    with pytest.raises(RuntimeError, match="ran out of room"):
        model.ask("system", "text", SCHEMA)


@pytest.mark.parametrize(
    ("change", "says"),
    [
        ({"LOCAL_MODEL_NAME": ""}, "Install Ollama"),
        ({"LOCAL_MODEL_NAME": "other"}, "does not have other"),
        ({"LOCAL_MODEL_NAME": "big:120b-cloud"}, "not on this computer"),
        ({"LOCAL_MODEL_URL": "http://example.com"}, "must be on this computer"),
        ({"LOCAL_MODEL_URL": "http://127.0.0.1:9"}, "not running"),
    ],
)
def test_local_model_says_what_is_missing(ollama, change, says):
    ollama[0].update(change)
    assert says in choices.missing("local")


def test_hosted_open_model_needs_prices_so_that_the_limit_works(monkeypatch, tmp_path):
    values = {
        "OPEN_MODEL_BASE_URL": "https://host.example/v1",
        "OPEN_MODEL_API_KEY": "k",
        "OPEN_MODEL_NAME": "open-one",
        "OPENAI_COMPATIBLE_API_KEY": "other",
    }
    monkeypatch.setattr(adapter, "settings", lambda: values)
    assert "prices" in choices.missing("open")
    values["OPEN_MODEL_PRICES"] = "0.15, 0.60"
    assert choices.missing("open") == ""
    model = choices.build("open", 1, tmp_path)
    assert model.url == "https://host.example/v1/chat/completions"
    assert model._key == "k"  # never the key of another service
    assert "reasoning_effort" not in model._body("s", "c", SCHEMA, "low")
    model._count({"prompt_tokens": 1_000_000, "completion_tokens": 1_000_000})
    assert model.spent == pytest.approx(0.75)


def test_an_unlisted_model_still_reaches_the_spending_limit():
    model = adapter.Model("openai_compatible", "brand-new", budget=1)
    model._count({"prompt_tokens": 1_000_000, "completion_tokens": 0})
    assert model.spent == 1


def page(number, words):
    return {
        "page": number,
        "source": "text",
        "words": [{"t": w, "l": i // 10, "gap": False} for i, w in enumerate(words)],
    }


class Parts:
    def __init__(self, *replies):
        self.replies, self.sent = list(replies), []

    def ask(self, _system, body, _schema):
        self.sent.append(body)
        return self.replies[min(len(self.sent), len(self.replies)) - 1]


def test_a_long_tender_is_read_to_its_end_and_two_due_dates_are_both_shown():
    blank = {"title": "", "number": "", "due": "", "scheme": "pass_fail", "threshold": None}
    model = Parts(
        {**blank, "title": "Pumps", "number": "T1", "due": "1 May", "groups": []},
        {**blank, "due": "", "threshold": 70, "groups": [{"title": "Plan", "points": 100}]},
        {**blank, "due": "9 May", "groups": []},
    )
    tender = [("F001", [page(n, [f"word{n}"] * 100) for n in range(1, 4)])]
    found = reader.read_scoring(model, tender, 900)
    assert "word3" in model.sent[-1] and len(model.sent) == 3
    assert (found["title"], found["number"], found["due"]) == ("Pumps", "T1", "1 May or 9 May")
    assert found["threshold"] == 70 and len(found["groups"]) == 1


def test_parts_stay_within_the_limit_and_lose_nothing():
    words = [f"w{i}" for i in range(4000)]
    documents = [("F001", [page(1, words), page(2, ["end"])])]
    parts = reader.bid_parts(documents, 5000)
    assert all(len(p) <= 5000 for p in parts)
    assert all(w in " ".join(parts).split() for w in (*words, "end"))
    chunks = reader.tender_chunks(documents, 5000)
    assert all(len(reader.as_text(*c)) <= 5000 for c in chunks)
    seen = {w["t"] for _, found in chunks for p in found for w in p["words"]}
    assert seen == {*words, "end"}


def test_a_normal_tender_is_split_as_before():
    chunks = reader.tender_chunks([("F001", [page(n, ["a"]) for n in range(1, 31)])])
    assert [(c[0]["page"], c[-1]["page"]) for _, c in chunks] == [(1, 14), (14, 28), (28, 30)]
