"""Turn raw readings into checked values: convert, tie to the page, and compare the two readings."""

from . import values as V

MONEY = {
    "turnover",
    "net_worth",
    "emd_amount",
    "unit_price",
    "basic_amount",
    "fee_amount",
    "total_price",
}
CONVERT = {
    "quantity": V.quantity,
    "local_content": V.percent,
    "completion_date": V.day,
    "valid_until": V.day,
    "paid_on": V.day,
    "emd_words": V.from_words,
}


def convert(fact):
    field, raw = fact["field"], fact["raw"]
    if field in MONEY:
        return V.money(raw, fact["unit"])
    if field in CONVERT:
        return CONVERT[field](raw)
    if field == "order_number":
        return V.plain(raw).replace("o", "0").replace("l", "1")
    return " ".join(raw.split())


def same(field, a, b):
    if isinstance(a, str) and isinstance(b, str):
        a, b = V.plain(a), V.plain(b)
        return a == b or V.SequenceMatcher(None, a, b).ratio() > 0.9
    return a == b


def check(document: dict, readings: dict) -> dict:
    """readings: {"text": reading, "image": reading} or {"baseline": reading}

    Each checked fact has a score: how sure we are that the printed value was read correctly.
    """
    pages = {p["page"]: p for p in document["pages"]}
    groups: dict[tuple, dict] = {}
    for reader, reading in readings.items():
        for fact in reading["facts"]:
            if not fact["raw"].strip():
                continue
            period = V.year(fact["period"]) if fact["field"] in ("turnover", "net_worth") else None
            value = convert(fact)
            found_at = V.locate_near(pages, fact["page"], fact["raw"])
            if value is None or found_at is None:
                continue  # nothing on the page supports it, so it is treated as not found
            fact, place = {**fact, "page": found_at[0]}, found_at[1]
            groups.setdefault((fact["field"], period), {}).setdefault(
                reader, {**fact, "period": period, "value": value, **place}
            )
    out = []
    for (field, period), found in groups.items():
        best = max(found.values(), key=lambda f: (f["exact"], f["ocr"]))
        others = [f for f in found.values() if not same(field, f["value"], best["value"])]
        quality = pages[best["page"]]["quality"]
        if len(readings) == 1:
            score = 0.95 if quality == 1 else round(best["ocr"], 3)
        elif others:
            score = 0.4
        elif len(found) == 2:
            score = 0.98 if best["exact"] else 0.85
        else:
            score = 0.9 if best["exact"] and quality == 1 else 0.6
        out.append(
            {
                "field": field,
                "period": period,
                "value": best["value"],
                "raw": best["raw"],
                "english": best["english"],
                "unit": best["unit"],
                "file": document["file"],
                "page": best["page"],
                "box": best["box"],
                "exact": best["exact"],
                "score": score,
                "alternatives": [f["value"] for f in others],
            }
        )
    types = {r["type"] for r in readings.values()}
    kind = readings.get("image", readings.get("text", readings.get("baseline")))["type"]
    return {"file": document["file"], "type": kind, "type_agreed": len(types) == 1, "facts": out}
