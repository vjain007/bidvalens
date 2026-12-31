"""Compare the past works a bidder shows with the sizes a tender asks for. The AI copies; code compares."""

import re

SIZE = re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*([A-Za-z]+)?")
MONEY = {"crore": 1e7, "crores": 1e7, "cr": 1e7, "lakh": 1e5, "lakhs": 1e5, "lac": 1e5, "lacs": 1e5}
POWER = {"kw": 0.001, "kwp": 0.001, "mw": 1.0, "mwp": 1.0, "gw": 1000.0}


def parse(text: str) -> tuple[str, float] | None:
    """("money", 1900000.0) for "Rs. 19 lakhs". Another unit is its own kind, so unlike things never compare."""
    hit = SIZE.search(text)
    if not hit:
        return None
    value, unit = float(hit[1].replace(",", "")), (hit[2] or "").lower()
    if unit in MONEY:
        return "money", value * MONEY[unit]
    if unit in POWER:
        return "power", value * POWER[unit]
    if re.search(r"(\bRs\b|\bINR\b|₹|rupees)", text[: hit.start()], re.I) or "/-" in text:
        return "money", value
    return (unit, value) if unit else None


def printed(text: str, on: str) -> bool:
    """Whether the number in `text` is printed in `on`, however its digits are grouped."""
    hit = SIZE.search(text)
    numbers = {float(n[1].replace(",", "")) for n in SIZE.finditer(on)}
    return bool(hit) and float(hit[1].replace(",", "")) in numbers


def usable(options: list[dict], source: str) -> list[dict]:
    """The options, if every size is printed in the tender's text and all are of one kind. Otherwise none."""
    sizes = [parse(o["each"]) for o in options]
    good = (
        all(sizes)
        and len({s[0] for s in sizes}) == 1
        and all(o["count"] > 0 and printed(o["each"], source) for o in options)
    )
    return options if good else []


def told(options: list[dict]) -> str:
    return ", or ".join(f"{o['count']} of {o['each']} or more" for o in options)


def met(options: list[dict], works: list[str]) -> bool:
    kind = parse(options[0]["each"])[0]
    sizes = [s[1] for w in works if (s := parse(w)) and s[0] == kind]
    return any(sum(s >= parse(o["each"])[1] for s in sizes) >= o["count"] for o in options)
