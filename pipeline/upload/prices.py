"""Compare the totals printed in opened price files. Code only: prices are never sent to the AI."""

import re

from evaluate import pages

TOTAL = re.compile(
    r"\b(grand total|consolidated|total (bid|base|quoted|offer|contract|price|amount|value|cost))\b",
    re.I,
)
AMOUNT = re.compile(r"\d[\d,]*(?:\.\d+)?")
HEADING = re.compile(r"\(\s*(?:in |inr |rs\.? ?|₹ ?|rupees )*(crores?|cr|lakhs?|lac)\.?\s*\)", re.I)
SETTLES = re.compile(r"\b(prevail|corrected|taken as correct|shall govern|be binding)", re.I)
MONEY = re.compile(r"\b(price|total|rate|amount|figures)", re.I)
DIFFERS = re.compile(r"\b(discrepan|mismatch|differ|error|do(es)? not (agree|match))", re.I)
COLUMNS = (r"\b(qty|quantity|nos)\b", r"\b(rate|unit price)\b", r"\b(amount|total|price)\b")
EXTRA = re.compile(r"\b(gst|tax|duty|freight|transport|discount|rebate|rounding|round off)", re.I)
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


def _heading_unit(found) -> str:
    """The unit named once in brackets, as in "Amount (INR Crore)". It covers amounts printed without one."""
    text = " ".join(line for page in found for line in pages.lines(page))
    units = {_unit(u) for u in HEADING.findall(text)}
    return units.pop() if len(units) == 1 else ""


def _unit(word: str) -> str:
    return "crore" if word.lower().startswith("cr") else "lakh"


def _indian(value: float) -> str:
    """2080000 as 20,80,000."""
    whole, _, rest = f"{value:.2f}".partition(".")
    head, tail = whole[:-3], whole[-3:]
    head = re.sub(r"(?<=\d)(?=(\d\d)+$)", ",", head)
    return (f"{head},{tail}" if head else tail) + (f".{rest}" if rest != "00" else "")


def _worked_out(found: list[dict]) -> tuple[float, int] | None:
    """Quantity x unit rate, added up over the item rows, and the page of the table.

    Only for a table whose last three columns are quantity, rate and amount. None if the file also has a line for
    tax, freight or a discount, because the total is then rightly different.
    """
    total, at, table = 0.0, 0, False
    for page in found:
        for line in pages.lines(page):
            label, *cells = line.split(" | ")
            if TOTAL.search(re.sub(r"\([^)]*\)", "", label)):
                continue
            last = cells[-3:]
            if len(last) == 3 and all(
                re.search(c, x, re.I) for c, x in zip(COLUMNS, last, strict=True)
            ):
                table = True
                continue
            hits = [AMOUNT.search(c) for c in last]
            if EXTRA.search(label) and any(hits):
                return None
            if table and len(hits) == 3 and all(hits):
                quantity, rate, _ = (float(h[0].replace(",", "")) for h in hits)
                total, at = total + quantity * rate, at or page["page"]
    return (round(total, 2), at) if at else None


def compare(found: list[dict]) -> dict:
    """`agree` is None when there are not two totals to compare.

    `gap` says how far apart they are, and which line of the file is exactly as large. `adds_up` marks a total that
    equals the sum of the file's subtotals. People decide which total counts.
    """
    listed, unit = totals(found), _heading_unit(found)
    if worked := _worked_out(found):
        value, at = worked
        own = {"label": "Quantity x unit rate, worked out by BidVaLens", "shown": _indian(value)}
        own |= {"value": value, "scale": SCALE.get(unit), "page": at, "worked_out": True}
        listed.append(own)
    agree = all(_equal(listed[0], x) for x in listed[1:]) if len(listed) > 1 else None
    names = {1e7: "crore", 1e5: "lakh"}
    parts = []  # the other lines that carry an amount
    for page in found:
        for line in pages.lines(page):
            label, *cells = line.split(" | ")
            if TOTAL.search(re.sub(r"\([^)]*\)", "", label)):
                continue
            hits = [AMOUNT.fullmatch(c.strip()) for c in cells]
            if hits and hits[-1]:
                parts.append((label.strip()[:160], float(hits[-1][0].replace(",", ""))))
    subtotals = [v for label, v in parts if re.search(r"\bsub-? ?total", label, re.I)]
    out = []
    for t in listed:
        own = names.get(t["scale"], unit)
        out.append(
            {
                **{k: t[k] for k in ("label", "shown", "page", "value")},
                "unit": own,
                "worked_out": t.get("worked_out", False),
                "adds_up": t.get("worked_out", False)
                or len(subtotals) > 1
                and own == unit
                and abs(sum(subtotals) - t["value"]) < 0.005,
            }
        )
    gap = None
    if agree is False and len({t["unit"] for t in out}) == 1:
        values = [t["value"] for t in out]
        apart = round(max(values) - min(values), 2)
        same = next((label for label, v in parts if abs(v - apart) < 0.005), "")
        gap = {"value": apart, "unit": out[0]["unit"], "same_as": same}
    return {"totals": out, "agree": agree, "gap": gap}


def rule(files: dict[str, list[dict]]) -> dict | None:
    """What the tender says about totals that do not agree: the sentence and the two after it."""
    best = None
    for fid, found in files.items():
        for page in found:
            text = re.sub(r"\s+", " ", " ".join(pages.lines(page)).replace(" | ", " "))
            parts = re.split(r"(?<=[.;])\s+(?=[A-Z(\d])", text)
            for i, part in enumerate(parts):
                if not (SETTLES.search(part) and MONEY.search(part) and DIFFERS.search(part)):
                    continue
                score = 1 + bool(re.search(r"sub-? ?totals?", part, re.I))
                if best is None or score > best[0]:
                    quote = " ".join(parts[i : i + 3])[:600]
                    best = (score, {"file": fid, "page": page["page"], "quote": quote})
    return best[1] if best else None


def settled(log: list[dict]) -> dict[str, dict]:
    return {e["bidder"]: e for e in log if e["type"] == "price_settled"}


def lowest(valid: dict[str, dict]) -> list[str]:
    """The bidders with the lowest price: more than one if prices are equal."""
    bare = [s["value"] for s in valid.values() if not s["unit"]]
    if bare and len(bare) < len(valid) and min(bare) < 1e5:
        raise ValueError("One price has no unit. Settle it again as crore or lakh")
    amounts = {b: round(s["value"] * SCALE.get(s["unit"], 1), 2) for b, s in valid.items()}
    return [b for b, a in amounts.items() if a == min(amounts.values())]
