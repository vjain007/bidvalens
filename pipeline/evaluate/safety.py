"""Stage 7, safety checks: flags for a person to look at. They never change a status."""

import re
from itertools import combinations

from . import values as V

SUSPICIOUS = re.compile(
    r"(ignore|disregard|forget)\b.{0,40}\b(instruction|prompt|rule)|\b(AI|LLM|language model|assistant)\b.{0,30}\b(system|must|should|mark|treat|:)"
    r"|mark\b.{0,30}\bas (qualified|pass|compliant)|system prompt",
    re.I,
)


def instruction_warnings(document) -> list[dict]:
    out = []
    for page in document["pages"]:
        visible = " ".join(w["t"] for w in page["words"])
        for where, body in (("hidden", page["hidden"]), ("visible", visible)):
            match = SUSPICIOUS.search(body)
            if match:
                quote = (
                    body.strip()[:200]
                    if where == "hidden"
                    else body[max(0, match.start() - 40) : match.end() + 60]
                )
                out.append(
                    {
                        "type": "hidden_instruction",
                        "file": document["file"],
                        "page": page["page"],
                        "where": where,
                        "text": quote,
                    }
                )
            elif where == "hidden" and len(body) > 15:
                out.append(
                    {
                        "type": "hidden_text",
                        "file": document["file"],
                        "page": page["page"],
                        "where": where,
                        "text": body[:200],
                    }
                )
    return out


def related_bidders(details: dict[str, dict]) -> dict[str, list[dict]]:
    """details: bid -> {"address": .., "directors": .., "phone": .., "bank_account": ..}"""
    out: dict[str, list[dict]] = {}
    for a, b in combinations(sorted(details), 2):
        shared = []
        for field in ("address", "phone", "bank_account"):
            x, y = details[a].get(field), details[b].get(field)
            if x and y and _alike(x, y):
                shared.append(field)
        people = [
            {
                V.plain(n): n
                for n in re.split(r",|\band\b", details[k].get("directors") or "")
                if len(V.plain(n)) > 5
            }
            for k in (a, b)
        ]
        same = [
            name
            for key, name in people[0].items()
            if any(V.SequenceMatcher(None, key, other).ratio() > 0.92 for other in people[1])
        ]
        if same:
            shared.append("director " + same[0].strip())
        # Common names repeat by chance, so a director alone is not enough.
        if any(not s.startswith("director") for s in shared):
            for me, other in ((a, b), (b, a)):
                out.setdefault(me, []).append(
                    {"type": "related_bidders", "bid": other, "shared": shared}
                )
    return out


def _alike(x, y):
    """Same digits exactly, and nearly the same letters."""
    digits = [re.sub(r"\D", "", t) for t in (x, y)]
    return digits[0] == digits[1] and V.SequenceMatcher(None, V.plain(x), V.plain(y)).ratio() > 0.9
