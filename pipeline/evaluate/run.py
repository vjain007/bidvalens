"""Run every stage for a set of bids and write results as JSON.

python -m evaluate --bids B01 B02 --reader ai
"""

import argparse
import json
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import yaml

from . import facts, pages, readers, rules, safety
from .adapter import Model

ROOT = Path(__file__).resolve().parents[2]
GENERATED = ROOT / "data/generated"
THRESHOLD = 0.8
DETAILS = ("address", "directors", "phone", "bank_account")


def signature(ink: dict, seen) -> dict:
    """Combine the ink check with what the image reader saw."""
    a = ink["signed"]
    if a is None or seen is None:
        value, score = (seen if a is None else a), 0.85 if a is not None else 0.7
    else:
        value, score = a, 0.97 if a == seen else 0.4
    return {"signed": value, "page": ink["page"], "box": ink["box"], "score": score}


def read_document(path: Path, name: str, reader: str, model, kit=readers.GOODS) -> dict:
    document = {"file": name, "pages": pages.load(path)}
    if reader == "baseline":
        readings = {"baseline": readers.read_baseline(document["pages"])}
    else:
        readings = {
            "text": readers.read_text(model, document["pages"], kit),
            "image": readers.read_image(model, path, document["pages"], kit),
        }
    checked = facts.check(document, readings)
    seen = readings["image"]["signed"] if "image" in readings else None
    checked["signature"] = signature(readers.signature_ink(path, document["pages"]), seen)
    checked["warnings"] = safety.instruction_warnings(document)
    worst = min(document["pages"], key=lambda p: p["quality"])
    checked["quality"], checked["worst_page"] = worst["quality"], worst["page"]
    checked["page_count"] = len(document["pages"])
    return checked


def baseline_judge(product: str) -> dict:
    low = product.lower()
    similar = "cast steel" in low and any(k in low for k in ("gate", "globe", "check"))
    verdict = (
        "clearly_similar" if similar else "committee_to_decide" if "valve" in low else "unrelated"
    )
    return {"verdict": verdict, "reason": f"Keyword match on '{product[:60]}'"}


def run(tender: str, bids: list[str], reader: str, model=None) -> dict[str, dict]:
    config = yaml.safe_load((ROOT / f"data/config/{tender}.yaml").read_text(encoding="utf-8"))
    base, kit = GENERATED / tender, readers.KITS[config["type"]]
    jobs = [(b, "bid", p) for b in bids for p in sorted((base / "bids" / b).glob("*.pdf"))]
    jobs += [(b, "reply", p) for b in bids for p in sorted((base / "replies" / b).glob("*.pdf"))]
    with ProcessPoolExecutor(6) as pool:  # reading scans is the slow part; results are cached
        list(pool.map(pages.load, [p for _, _, p in jobs], chunksize=4))
    with ThreadPoolExecutor(12) as pool:
        done = list(
            pool.map(
                lambda j: read_document(
                    j[2], ("reply/" if j[1] == "reply" else "") + j[2].name, reader, model, kit
                ),
                jobs,
            )
        )
    similar = next(
        (c["params"]["similar_work"] for c in config["criteria"] if c["rule"] == "experience"), ""
    )

    def judge(product):
        return (
            baseline_judge(product)
            if reader == "baseline"
            else readers.judge_similar(model, similar, product)
        )

    results = {}
    for bid in bids:
        original = [
            d for (b, kind, _), d in zip(jobs, done, strict=True) if b == bid and kind == "bid"
        ]
        reply = [
            d for (b, kind, _), d in zip(jobs, done, strict=True) if b == bid and kind == "reply"
        ]
        case = rules.Bid(original)
        allowed, refused = rules.screen_reply(original, reply)
        results[bid] = {
            "bid": bid,
            "reader": reader,
            "model": model.name if model else None,
            "threshold": THRESHOLD,
            "criteria": rules.evaluate(case, config, judge, THRESHOLD),
            "after_reply": rules.evaluate(rules.Bid(original + allowed), config, judge, THRESHOLD)
            if reply
            else None,
            "refused_replies": refused,
            "warnings": [w for d in original + reply for w in d["warnings"]],
            "details": {k: (case.fact("cover_letter", k) or {}).get("value") for k in DETAILS},
            "local_content": (case.fact("local_content_certificate", "local_content") or {}).get(
                "value"
            ),
            "enterprise": {
                k: (case.fact("udyam_certificate", k) or {}).get("value")
                for k in ("category", "activity")
            },
            "documents": [
                {
                    k: d[k]
                    for k in ("file", "type", "type_agreed", "quality", "worst_page", "page_count")
                }
                for d in original + reply
            ],
        }
    for bid, warnings in safety.related_bidders(
        {b: r["details"] for b, r in results.items()}
    ).items():
        results[bid]["warnings"] += warnings
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tender", default="T1")
    parser.add_argument("--bids", nargs="+", required=True)
    parser.add_argument("--reader", choices=["ai", "baseline"], default="ai")
    parser.add_argument("--budget", type=float, default=0.5, help="stop after this many US dollars")
    args = parser.parse_args()
    model = Model(budget=args.budget) if args.reader == "ai" else None
    try:
        results = run(args.tender, args.bids, args.reader, model)
    finally:
        if model:
            print(
                f"{model.name}: {model.calls} live calls, tokens in/cached/out {model.tokens}, ${model.spent:.4f}"
            )
    out = ROOT / "data/results" / args.tender / args.reader
    out.mkdir(parents=True, exist_ok=True)
    for bid, result in results.items():
        (out / f"{bid}.json").write_text(
            json.dumps(result, ensure_ascii=False, indent=1, default=str) + "\n",
            encoding="utf-8",
            newline="\n",
        )
    print(f"{len(results)} bids written to {out.relative_to(ROOT)}")
