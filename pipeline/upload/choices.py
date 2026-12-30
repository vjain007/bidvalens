"""Which AI reads an uploaded tender: OpenAI, an open model at a hosting company, or a model on this computer."""

import json
import re
import threading
import urllib.error
import urllib.request
from urllib.parse import urlsplit

from evaluate import adapter

from .reader import LIMIT

DEFAULT = "openai"
HERE = ("localhost", "127.0.0.1")
WORDS = 2.5  # characters per token, counted low so that a text full of numbers still fits
ANSWER = 4000  # tokens kept free for the answer


class Hosted(adapter.Model):
    """Open models behind the same kind of address as OpenAI. Not all of them accept an effort setting."""

    def _body(self, *question):
        body = super()._body(*question)
        del body["reasoning_effort"]
        return body


class Local(adapter.Model):
    """A model run by Ollama on this computer. Free, and nothing leaves it.

    Uses Ollama's own address, because the OpenAI-like one cannot ask for a larger reading window. Ollama's
    usual window is about four pages, and it cuts off longer text without saying so. A cut bid would look like a
    bid with missing documents, so here a text that does not fit is an error.
    """

    attempts = 2
    price = (0, 0, 0)

    def __init__(self, base, window, **rest):
        super().__init__(provider="openai_compatible", **rest)
        self.url, self.price, self.window = base + "/api/chat", (0, 0, 0), window
        self._turn = threading.Lock()  # two questions at once would only slow each other down

    def _body(self, system, content, schema, _effort):
        if (len(system) + len(content)) / WORDS + ANSWER > self.window:
            raise RuntimeError(
                f"A part is too long for the local AI's window of {self.window} tokens"
            )
        return {
            "model": self.name,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": content},
            ],
            "format": schema,
            "stream": False,
            "think": False,
            "options": {"num_ctx": self.window, "temperature": 0},
        }

    def _send(self, data):
        with self._turn:
            return super()._send(data)

    def _answer(self, reply):
        read, written = reply.get("prompt_eval_count", 0), reply.get("eval_count", 0)
        if reply.get("done_reason") == "length" or read + written >= self.window:
            raise RuntimeError("The local AI ran out of room, so its answer may be incomplete")
        self._count({"prompt_tokens": read, "completion_tokens": written})
        return json.loads(reply["message"]["content"])


def _numbers(text: str) -> tuple | None:
    """Prices such as `0.15, 0.60`: dollars per million tokens read and written."""
    try:
        read, written = (float(x) for x in text.split(","))
    except ValueError:
        return None
    return (read, read, written) if read >= 0 and written > 0 else None


def find(choice: str) -> dict:
    """The settings of one choice. `limit` is how many characters it reads at once."""
    s = adapter.settings()
    if choice == "openai":
        name = s.get("OPENAI_COMPATIBLE_MODEL") or "gpt-6-luna"
        price = adapter.PRICES.get(name, adapter.UNKNOWN)
        return {"model": name, "price": price, "limit": LIMIT}
    if choice == "open":
        return {
            "model": s.get("OPEN_MODEL_NAME", ""),
            "price": _numbers(s.get("OPEN_MODEL_PRICES", "")),
            "limit": LIMIT // 4,  # these models read less at once than OpenAI's
            "url": s.get("OPEN_MODEL_BASE_URL", ""),
            "key": s.get("OPEN_MODEL_API_KEY", ""),
        }
    if choice == "local":
        window = s.get("LOCAL_MODEL_WINDOW", "")
        window = int(window) if window.isdigit() and int(window) >= 8192 else 16384
        return {
            "model": s.get("LOCAL_MODEL_NAME", ""),
            "price": (0, 0, 0),
            # The instructions and the list of ten criteria take about 9,000 characters
            "limit": int((window - ANSWER) * WORDS) - 9000,
            "window": window,
            "url": (s.get("LOCAL_MODEL_URL") or "http://127.0.0.1:11434").rstrip("/"),
        }
    raise ValueError("Unknown choice of AI")


def missing(choice: str) -> str:
    """What has to be done before this AI can be used, or nothing if it is ready."""
    c, s = find(choice), adapter.settings()
    if choice == "openai":
        ready = s.get("MODEL_PROVIDER") == "openai_compatible" and s.get(
            "OPENAI_COMPATIBLE_API_KEY"
        )
        return "" if ready else "Add an OpenAI key to the .env file"
    if choice == "open":
        if not (c["url"] and c["key"] and c["model"]):
            return "Add a hosting company's address, key and model name to the .env file"
        if urlsplit(c["url"]).scheme != "https":
            return "The hosting company's address must start with https"
        return (
            ""
            if c["price"]
            else "Add the model's prices to the .env file, so that costs can be limited"
        )
    if urlsplit(c["url"]).hostname not in HERE:
        return "LOCAL_MODEL_URL must be on this computer"
    if not c["model"]:
        return "Install Ollama and a model, then put the model's name in the .env file"
    if re.search(r"[:-]cloud$", c["model"]):
        return "This model runs on Ollama's servers, not on this computer"
    try:
        with urllib.request.urlopen(c["url"] + "/api/tags", timeout=2) as reply:
            names = [m["name"] for m in json.load(reply)["models"]]
    except (OSError, ValueError, KeyError):
        return "Ollama is not running on this computer. Start it, then try again"
    if not {c["model"], c["model"] + ":latest"} & set(names):
        return f"Ollama does not have {c['model']} yet"
    return ""


def listed() -> list[dict]:
    return [
        {"id": c, "model": find(c)["model"], "missing": missing(c)}
        for c in ("openai", "open", "local")
    ]


def build(choice: str, budget: float, cache) -> adapter.Model:
    c = find(choice)
    if choice == "local":
        return Local(
            c["url"], c["window"], name=c["model"], budget=budget, cache=cache, timeout=1800
        )
    if choice == "open":
        return Hosted(
            "openai_compatible",
            c["model"],
            budget,
            cache,
            300,
            url=c["url"],
            key=c["key"],
            price=c["price"],
        )
    return adapter.Model(budget=budget, cache=cache, timeout=300)
