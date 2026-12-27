"""Read price bids, one result file per bidder, only for bidders who can still qualify.

    python -m evaluate.prices --budget 0.05

A bidder with any failed or missing requirement after clarification keeps a sealed price: its file is never read.
"""

import argparse
import json

from . import facts, pages, readers
from .adapter import Model
from .run import GENERATED, ROOT


def may_open(result: dict) -> bool:
    final = result["after_reply"] or result["criteria"]
    return all(f["status"] in ("PASS", "NEEDS_REVIEW") for f in final.values())


def read_price(tender, bid, model) -> dict:
    path = GENERATED / tender / "price-bids" / f"{bid}.pdf"
    document = {"file": path.name, "pages": pages.load(path)}
    readings = {
        "text": readers.read_text(model, document["pages"]),
        "image": readers.read_image(model, path, document["pages"]),
    }
    found = [f for f in facts.check(document, readings)["facts"] if f["field"] == "unit_price"]
    if not found:
        return {"bid": bid, "unit_price": None, "score": 0}
    return {
        "bid": bid,
        "unit_price": found[0]["value"],
        **{k: found[0][k] for k in ("score", "raw", "file", "page", "box")},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tender", default="T1")
    parser.add_argument("--budget", type=float, default=0.05)
    args = parser.parse_args()
    model = Model(budget=args.budget)
    base = ROOT / "data/results" / args.tender
    out = base / "prices"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()  # a price opened by an earlier run must not outlive a changed decision
    opened, sealed = [], []
    for path in sorted((base / "ai").glob("B*.json")):
        if may_open(json.loads(path.read_text(encoding="utf-8"))):
            price = read_price(args.tender, path.stem, model)
            (out / path.name).write_text(
                json.dumps(price, ensure_ascii=False, indent=1) + "\n",
                encoding="utf-8",
                newline="\n",
            )
            opened.append(path.stem)
        else:
            sealed.append(path.stem)
    print(
        f"opened {len(opened)}: {' '.join(opened)}\nsealed {len(sealed)}: {' '.join(sealed)}\n${model.spent:.4f}"
    )


if __name__ == "__main__":
    main()
