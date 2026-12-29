"""Quality and Cost Based Selection: combined scores and the low-price test. Rules come from the tender's file.

Same rules as app/src/lib/qcbs.ts. Both are tested with data/config/qcbs-examples.json.
"""

import math


def points(value: float) -> float:
    """Two decimals, halves up, so Python and TypeScript agree."""
    return math.floor(value * 100 + 0.5 + 1e-7) / 100


def rank(bids: dict[str, tuple[float, int]], rules: dict) -> list[dict]:
    """bids: name -> (marks out of 100, price). Only bids whose prices were opened belong here."""
    if not bids:
        return []
    best = max(marks for marks, _ in bids.values())
    lowest = min(price for _, price in bids.values())
    rows = []
    for bid, (marks, price) in bids.items():
        technical, cost = marks / best * 100, lowest / price * 100
        combined = (technical * rules["technical_weight"] + cost * rules["price_weight"]) / 100
        rows.append(
            {
                "bid": bid,
                "technical": points(technical),
                "price": points(cost),
                "combined": points(combined),
            }
        )
    return sorted(rows, key=lambda r: (-r["combined"], -r["technical"], r["bid"]))


def is_low(price: int, estimate: int, below_percent: int) -> bool:
    """More than the given percentage below the estimate. Exactly that much below is not flagged."""
    return price * 100 < estimate * (100 - below_percent)
