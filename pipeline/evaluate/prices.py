"""Read price bids, one result file per bidder, only for bidders who can still qualify.

    python -m evaluate.prices --budget 0.05

A bidder with any failed or missing requirement after clarification keeps a sealed price: its file is never read.
"""

import argparse
import json

import yaml

from . import facts, pages, readers
from .adapter import Model
from .run import GENERATED, ROOT


def may_open(result: dict) -> bool:
    final = result["after_reply"] or result["criteria"]
    return all(f["status"] in ("PASS", "NEEDS_REVIEW") for f in final.values())


def enough_marks(config: dict, given: dict | None) -> bool:
    """Under QCBS, a bid below the committee's minimum marks keeps a sealed price."""
    if config["award"]["method"] != "QCBS":
        return True
    return sum(x["mark"] for x in given.values()) >= config["award"]["minimum_marks"]


def read_price(tender, bid, model, reader="ai", kit=readers.GOODS) -> dict:
    path = GENERATED / tender / "price-bids" / f"{bid}.pdf"
    document = {"file": path.name, "pages": pages.load(path)}
    if reader == "baseline":
        readings = {"baseline": readers.read_baseline(document["pages"])}
    else:
        readings = {
            "text": readers.read_text(model, document["pages"], kit),
            "image": readers.read_image(model, path, document["pages"], kit),
        }
    wanted = "unit_price" if kit is readers.GOODS else "total_price"
    found = [f for f in facts.check(document, readings)["facts"] if f["field"] == wanted]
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
    parser.add_argument("--reader", choices=["ai", "baseline"], default="ai")
    parser.add_argument("--budget", type=float, default=0.05)
    args = parser.parse_args()
    model = Model(budget=args.budget) if args.reader == "ai" else None
    config = yaml.safe_load((ROOT / f"data/config/{args.tender}.yaml").read_text(encoding="utf-8"))
    kit = readers.KITS[config["type"]]
    marks_file = GENERATED / args.tender / "committee-marks.json"
    marks = json.loads(marks_file.read_text(encoding="utf-8")) if marks_file.exists() else {}
    base = ROOT / "data/results" / args.tender
    out = base / "prices"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()  # a price opened by an earlier run must not outlive a changed decision
    opened, sealed = [], []
    for path in sorted((base / args.reader).glob("B*.json")):
        result = json.loads(path.read_text(encoding="utf-8"))
        if may_open(result) and enough_marks(config, marks.get(path.stem)):
            price = read_price(args.tender, path.stem, model, args.reader, kit)
            (out / path.name).write_text(
                json.dumps(price, ensure_ascii=False, indent=1) + "\n",
                encoding="utf-8",
                newline="\n",
            )
            opened.append(path.stem)
        else:
            sealed.append(path.stem)
    print(
        f"opened {len(opened)}: {' '.join(opened)}\nsealed {len(sealed)}: {' '.join(sealed)}\n${model.spent if model else 0:.4f}"
    )


if __name__ == "__main__":
    main()
