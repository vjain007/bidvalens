"""Compare the totals printed in opened price files. Code only: prices are never sent to the AI."""

import re

from evaluate import pages

TOTAL = re.compile(
    r"\b(grand total|consolidated|total (bid|base|quoted|offer|contract|price|amount|value|cost))\b",
    re.I,
)
AMOUNT = re.compile(r"\d[\d,]*(?:\.\d+)?")
SCALE = {"crore": 1e7, "cr": 1e7, "lakh": 1e5, "lakhs": 1e5, "lac": 1e5}


def totals(found: list[dict]) -> list[dict]:
    """Every line that states an overall total, with its first amount."""
    out = []
    for page in found:
        for line in pages.lines(page):
            label, *cells = line.split(" | ")
            if not TOTAL.search(re.sub(r"\([^)]*\)", "", label)):
                continue
            for cell in cells:
                if hit := AMOUNT.search(cell):
                    unit = re.match(r"\s*(crore|cr|lakhs?|lac)\b", cell[hit.end() :], re.I)
                    out.append(
                        {
                            "label": label.strip()[:160],
                            "shown": cell.strip()[:60],
                            "value": float(hit[0].replace(",", "")),
                            "scale": SCALE.get(unit[1].lower()) if unit else None,
                            "page": page["page"],
                        }
                    )
                    break
    return out


def _equal(a, b) -> bool:
    if a["scale"] and b["scale"]:
        return abs(a["value"] * a["scale"] - b["value"] * b["scale"]) < 1
    if a["value"] == b["value"]:
        return True  # a missing unit is often in the table's heading
    known, other = (a, b) if a["scale"] else (b, a)
    return bool(known["scale"]) and abs(known["value"] * known["scale"] - other["value"]) < 1


def compare(found: list[dict]) -> dict:
    """`agree` is None when there are not two totals to compare. Tax can explain a difference, so people decide."""
    found = totals(found)
    agree = all(_equal(found[0], x) for x in found[1:]) if len(found) > 1 else None
    return {
        "totals": [{k: t[k] for k in ("label", "shown", "page")} for t in found],
        "agree": agree,
    }
