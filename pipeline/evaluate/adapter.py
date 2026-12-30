"""One interface to every model provider. Nothing else in the pipeline knows which is in use."""

import hashlib
import json
import os
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/cache/model"
# US dollars per million tokens: input, cached input, output (OpenAI price page, 27 December 2026)
PRICES = {"gpt-6-luna": (0.10, 0.01, 0.50), "gpt-6.1-terra": (1.00, 0.05, 5.00)}
UNKNOWN = (1.0, 0.1, 5.0)  # high on purpose, so that a spending limit still stops an unlisted model


def settings() -> dict:
    values = dict(os.environ)
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.partition("=")
            if sep and not key.startswith("#"):
                values.setdefault(key.strip(), value.strip().strip('"'))
    return values


class Model:
    """`replay` answers only from saved responses; `openai_compatible` calls an endpoint and saves them."""

    attempts = 6

    def __init__(self, provider=None, name=None, budget=2.0, cache=None, timeout=120, **service):
        """`service` may give another `url`, `key` and `price` than the ones in the settings."""
        s = settings()
        self.provider = provider or s.get("MODEL_PROVIDER", "replay")
        self.name = name or s.get("OPENAI_COMPATIBLE_MODEL") or "gpt-6-luna"
        base = service.get("url") or s.get("OPENAI_COMPATIBLE_BASE_URL", "")
        self.url = base.rstrip("/") + "/chat/completions"
        self._key = service["key"] if "key" in service else s.get("OPENAI_COMPATIBLE_API_KEY", "")
        self.price = service.get("price") or PRICES.get(self.name, UNKNOWN)
        self.cache, self.timeout = cache, timeout
        self.budget, self.spent, self.calls = budget, 0.0, 0
        self.tokens = [0, 0, 0]
        self._lock = threading.Lock()
        if self.provider not in ("replay", "openai_compatible"):
            raise ValueError(f"Provider {self.provider!r} is not built yet")

    def _body(self, system, content, schema, effort) -> dict:
        return {
            "model": self.name,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": content},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "reading", "strict": True, "schema": schema},
            },
            "reasoning_effort": effort,
        }

    def ask(self, system: str, content, schema: dict, effort="low") -> dict:
        body = self._body(system, content, schema, effort)
        data = json.dumps(body, sort_keys=True).encode()
        cached = (self.cache or CACHE) / f"{hashlib.sha256(data).hexdigest()[:32]}.json"
        if cached.exists():
            return json.loads(cached.read_text(encoding="utf-8"))
        if self.provider == "replay":
            raise LookupError("No saved response for this request; run once with a live provider")
        answer = self._send(data)
        cached.parent.mkdir(parents=True, exist_ok=True)
        cached.write_text(json.dumps(answer, ensure_ascii=False), encoding="utf-8")
        return answer

    def _send(self, data: bytes) -> dict:
        for attempt in range(self.attempts):
            if self.spent >= self.budget:
                raise RuntimeError(f"Spending limit of ${self.budget} reached")
            request = urllib.request.Request(
                self.url,
                data,
                {"Authorization": f"Bearer {self._key}", "Content-Type": "application/json"},
            )
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    reply = json.load(response)
                return self._answer(reply)
            except urllib.error.HTTPError as error:
                detail = error.read().decode(errors="replace")[:300]
                if (
                    error.code not in (408, 409, 429, 500, 502, 503)
                    or "insufficient_quota" in detail
                ):
                    raise RuntimeError(f"Model request failed: {error.code} {detail}") from None
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, TypeError):
                pass
            time.sleep(2**attempt)
        raise RuntimeError(f"Model request failed after {self.attempts} attempts")

    def _answer(self, reply) -> dict:
        self._count(reply["usage"])
        return json.loads(reply["choices"][0]["message"]["content"])

    def _count(self, usage):
        hit = (usage.get("prompt_tokens_details") or {}).get("cached_tokens") or 0
        price = self.price
        fresh, out = usage["prompt_tokens"] - hit, usage["completion_tokens"]
        with self._lock:
            self.calls += 1
            self.tokens = [a + b for a, b in zip(self.tokens, (fresh, hit, out), strict=True)]
            self.spent += (fresh * price[0] + hit * price[1] + out * price[2]) / 1e6
