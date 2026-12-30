"""Mark saved results against the golden labels. The only code that reads data/labels.

python -m evals --reader ai --split tuning
"""

import argparse
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REVIEW = "NEEDS_REVIEW"


def pairs(tender, reader, split):
    for path in sorted((ROOT / "data/labels" / tender).glob("B*.json")):
        label = json.loads(path.read_text(encoding="utf-8"))
        result = ROOT / "data/results" / tender / reader / path.name
        if (split == "all" or label["split"] == split) and result.exists():
            yield label, json.loads(result.read_text(encoding="utf-8"))


def load_label(tender, bid):
    return json.loads((ROOT / "data/labels" / tender / f"{bid}.json").read_text(encoding="utf-8"))


def mark(tender, reader, split):
    rows = []
    for label, result in pairs(tender, reader, split):
        for cid, want in label["criteria"].items():
            got = result["criteria"][cid]
            pages = {(e["file"], e["page"]) for e in want["evidence"]}
            cited = {(e["file"], e["page"]) for e in got["evidence"]}
            rows.append(
                {
                    "bid": label["bid"],
                    "scenario": label["scenario"],
                    "criterion": cid,
                    "want": want["status"],
                    "got": got["status"],
                    "suggested": got["suggested"],
                    "score": got["score"],
                    "confidence": got["confidence"],
                    "reason": got["reason"],
                    "review_expected": want["review_expected"],
                    "evidence_ok": cited <= pages if cited and pages else None,
                }
            )
    return rows


def share(top, bottom):
    return f"{top}/{bottom} ({100 * top / bottom:.1f}%)" if bottom else "0/0"


def report(rows):
    decided = [r for r in rows if r["got"] != REVIEW]
    print(f"Bids {len({r['bid'] for r in rows})}, findings {len(rows)}")
    print("Decided accuracy     ", share(sum(r["got"] == r["want"] for r in decided), len(decided)))
    for status in ("PASS", "FAIL"):
        given = [r for r in decided if r["got"] == status]
        print(
            f"False {status.lower()}           ",
            share(sum(r["want"] != status for r in given), len(given)),
        )
    print("Sent to review       ", share(len(rows) - len(decided), len(rows)))
    expected = [r for r in rows if r["review_expected"]]
    print("Expected reviews sent", share(sum(r["got"] == REVIEW for r in expected), len(expected)))
    cited = [r for r in rows if r["evidence_ok"] is not None]
    print("Evidence page correct", share(sum(r["evidence_ok"] for r in cited), len(cited)))
    for cid in sorted({r["criterion"] for r in rows}):
        some = [r for r in decided if r["criterion"] == cid]
        total = sum(r["criterion"] == cid for r in rows)
        print(
            f"  {cid}: decided right {share(sum(r['got'] == r['want'] for r in some), len(some))}, review {total - len(some)}"
        )
    print("Confusion (wanted -> got):", dict(Counter(f"{r['want']} -> {r['got']}" for r in rows)))
    for r in rows:
        if r["got"] != r["want"] or r["evidence_ok"] is False:
            print(
                f"  {r['bid']} {r['scenario']:<12} {r['criterion']} want {r['want']} got {r['got']} [{r['suggested']} {r['score']}] ev={r['evidence_ok']} {r['reason']}"
            )


def extras(tender, reader, split):
    """Warnings, clarification replies and prices, each against the labels."""
    for label, result in pairs(tender, reader, split):
        bid = label["bid"]
        got = sorted({w["type"] for w in result["warnings"]})
        if got != sorted(label["warnings"]):
            print(f"  WRONG warning {bid}: wanted {label['warnings']}, got {got}")
        elif got:
            print(f"  right warning {bid}: {got}")
        after = label["after_reply"]
        if after:
            change = bool(result.get("refused_replies"))
            if change != after["material_change"]:
                print(f"  WRONG material change {bid}: got {change}")
            f = result["after_reply"][after["criterion"]]
            print(
                f"  reply {bid} {after['criterion']}: wanted {after['status']}, got {f['status']} ({f['reason']})"
            )
        price = ROOT / "data/results" / tender / "prices" / f"{bid}.json"
        if reader == "ai" and price.exists():
            read = json.loads(price.read_text(encoding="utf-8"))["unit_price"]
            print(
                f"  price {bid}: {'right' if read == label['unit_price'] else 'WRONG'}{'' if label['qualified'] else ' (bidder not qualified before clarification or committee decision)'}"
            )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tender", default="T1")
    parser.add_argument("--reader", default="ai")
    parser.add_argument("--split", choices=["tuning", "reporting", "all"], default="tuning")
    args = parser.parse_args()
    report(mark(args.tender, args.reader, args.split))
    extras(args.tender, args.reader, args.split)
