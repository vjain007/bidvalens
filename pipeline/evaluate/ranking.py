"""Rank opened price bids and apply purchase preferences. Pure code, driven by configuration.

Follows Annexure 21, scenario 3 (divisible items), of the 2025 Non-Consultancy Services manual.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Offer:
    bid: str
    price: int
    category: str  # micro, small, medium, large
    activity: str  # manufacturing or trading
    local_content: int


def allocate(
    offers: list[Offer], quantity: int, rules: dict, declines: frozenset | set = frozenset()
) -> dict:
    """declines: {(bid, "mse" | "local_content")} for bidders who refuse to match L1's price."""
    if not offers:
        return {"ranking": [], "steps": [], "allocation": {}}
    ranked = sorted(offers, key=lambda o: (o.price, o.bid))
    l1, m, lc = ranked[0], rules["mse"], rules["local_content"]
    tied = [o.bid for o in ranked if o.price == l1.price]
    awarded: dict[str, int] = {}
    steps = [
        {"step": "L1", "bids": [l1.bid], "price": l1.price, "tie": tied if len(tied) > 1 else []}
    ]

    def is_mse(o):
        return o.category in m["categories"] and o.activity in m["activities"]

    def is_class_1(o):
        return o.local_content >= lc["class_1_min_percent"]

    def within(o, margin):
        return o.price * 100 <= l1.price * (100 + margin)

    def up(n, percent, parts=1):
        return -(-n * percent // (100 * parts))

    if is_mse(l1) and is_class_1(l1):
        steps.append(
            {
                "step": "none",
                "note": "L1 is a small Class-I supplier, so it receives the full quantity",
            }
        )
    if not is_mse(l1):
        eligible = [o for o in ranked[1:] if is_mse(o) and within(o, m["margin_percent"])]
        accept = [o for o in eligible if (o.bid, "mse") not in declines]
        if m["distribution"] == "lowest_only":
            accept = accept[:1]
        for o in accept:
            left = quantity - sum(awarded.values())  # rounding up must never award more than exists
            awarded[o.bid] = min(up(quantity, m["share_percent"], len(accept)), left)
        steps.append(
            {
                "step": "mse",
                "limit": l1.price * (100 + m["margin_percent"]) / 100,
                "eligible": [o.bid for o in eligible],
                "accepted": {o.bid: awarded[o.bid] for o in accept},
            }
        )
    if not is_class_1(l1):
        remaining = quantity - sum(awarded.values())
        eligible = [o for o in ranked[1:] if is_class_1(o) and within(o, lc["margin_percent"])]
        accept = next((o for o in eligible if (o.bid, "local_content") not in declines), None)
        share = up(remaining, lc["share_percent"]) if accept else 0
        if accept:
            awarded[accept.bid] = awarded.get(accept.bid, 0) + share
        steps.append(
            {
                "step": "local_content",
                "remaining": remaining,
                "limit": l1.price * (100 + lc["margin_percent"]) / 100,
                "eligible": [o.bid for o in eligible],
                "accepted": {accept.bid: share} if accept else {},
            }
        )
    awarded[l1.bid] = awarded.get(l1.bid, 0) + quantity - sum(awarded.values())
    steps.append({"step": "balance", "bids": [l1.bid], "quantity": awarded[l1.bid]})
    return {
        "ranking": [{"rank": i, "bid": o.bid, "price": o.price} for i, o in enumerate(ranked, 1)],
        "steps": steps,
        "allocation": awarded,
    }
