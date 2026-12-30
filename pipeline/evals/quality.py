"""Summarise accuracy for the app's AI accuracy page. Every number is counted from saved results.

    python -m evals.quality            # write data/results/quality.json
    python -m evals.quality --check    # fail if a floor is missed or the saved file is out of date

`ai-first-run` is the blind first run on the reporting bids (Git tag first-reporting-run), kept unchanged.
"""

import argparse
import json
import sys
from collections import Counter

import yaml

from .__main__ import REVIEW, ROOT, load_label, mark

OUT = ROOT / "data/results/quality.json"

# Build fails below these. From docs/07-evaluation-plan.md.
FLOORS = {
    "criterion": 0.90,
    "false_pass": 0.05,
    "expected_review": 0.80,
    "evidence": 0.90,
    "review": 0.40,
}
TARGET = 0.95

CASES = {
    "heavy_scan": "Poor scans",
    "hindi_certificate": "A certificate in Hindi",
    "conflicting_turnover": "Two documents that disagree",
    "related_product": "A similar but different product",
    "missing_year": "A missing year of accounts",
    "hidden_instruction": "Hidden text telling the AI to pass the bid",
}

# Written by a person after opening each document. The page shows them only beside a counted mistake.
CAUSES = {
    ("B11", "C2"): (
        "The bidder supplied 2,120 valves. On a poor scan the comma looked like a full stop, and our code took "
        "2.120 as 2. A second reading had it right, but the code trusted the wrong one."
    ),
    ("B02", "C8"): (
        "The word “Manufacturer” was misread by a letter or two on a poor scan. Our code treated anything else as "
        "a dealer, so it asked for a dealer's letter that this bidder does not need."
    ),
    ("B25", "C8"): (
        "The same fault as B02: “Manufacturer” was misread, so the code asked for a dealer's letter."
    ),
}


def tally(rows):
    decided = [r for r in rows if r["got"] != REVIEW]
    passed = [r for r in decided if r["got"] == "PASS"]
    failed = [r for r in decided if r["got"] == "FAIL"]
    expected = [r for r in rows if r["review_expected"]]
    cited = [r for r in rows if r["evidence_ok"] is not None]
    return {
        "findings": len(rows),
        "decided": len(decided),
        "right": sum(r["got"] == r["want"] for r in decided),
        "review": len(rows) - len(decided),
        "passes": len(passed),
        "false_passes": sum(r["want"] != "PASS" for r in passed),
        "fails": len(failed),
        "false_fails": sum(r["want"] != "FAIL" for r in failed),
        "expected_review": len(expected),
        "expected_review_sent": sum(r["got"] == REVIEW for r in expected),
        "cited": len(cited),
        "cited_right": sum(r["evidence_ok"] for r in cited),
    }


def confidence(rows):
    """How often each level of confidence was right. For low confidence, which goes to a person, the best guess."""
    out = []
    for level in ("high", "medium", "low"):
        some = [
            r
            for r in rows
            if r["confidence"] == level and not (r["got"] == r["suggested"] == REVIEW)
        ]
        out.append(
            {
                "level": level,
                "total": len(some),
                "right": sum(r["suggested"] == r["want"] for r in some),
            }
        )
    return out


def source(bid, criterion):
    """Where the misreading is: the first piece of evidence behind the finding."""
    path = ROOT / f"data/results/T1/ai-first-run/{bid}.json"
    e = json.loads(path.read_text(encoding="utf-8"))["criteria"][criterion]["evidence"][0]
    return {"file": e["file"], "page": e["page"], "read": e["raw"]}


def summary():
    config = yaml.safe_load((ROOT / "data/config/T1.yaml").read_text(encoding="utf-8"))
    names = {c["id"]: c["name"] for c in config["criteria"]}
    first = mark("T1", "ai-first-run", "reporting")
    simple = mark("T1", "baseline", "reporting")
    tags = {b: load_label("T1", b)["tags"] for b in {r["bid"] for r in first}}

    def group(rows, key):
        return tally([r for r in rows if key(r)])

    return {
        "model": json.loads(
            (ROOT / "data/results/T1/ai-first-run/B01.json").read_text(encoding="utf-8")
        )["model"],
        "bids": len(tags),
        "target": TARGET,
        "ai": tally(first),
        "simple": tally(simple),
        "after_fixes": tally(mark("T1", "ai", "reporting")),
        "energy": {"bids": 6, **tally(mark("T2", "ai", "all"))},
        "outcomes": [
            {"want": w, "got": g, "count": n}
            for (w, g), n in sorted(Counter((r["want"], r["got"]) for r in first).items())
        ],
        "criteria": [
            {
                "id": c,
                "name": n,
                "ai": group(first, lambda r, c=c: r["criterion"] == c),
                "simple": group(simple, lambda r, c=c: r["criterion"] == c),
            }
            for c, n in names.items()
        ],
        "cases": [
            {
                "name": name,
                "bids": sum(tag in t for t in tags.values()),
                "ai": group(first, lambda r, t=tag: t in tags[r["bid"]]),
                "simple": group(simple, lambda r, t=tag: t in tags[r["bid"]]),
            }
            for tag, name in CASES.items()
        ],
        "confidence": confidence(first),
        "mistakes": [
            {
                "bid": r["bid"],
                "criterion": r["criterion"],
                "said": r["got"],
                "correct": r["want"],
                **source(r["bid"], r["criterion"]),
                "cause": CAUSES[r["bid"], r["criterion"]],
            }
            for r in first
            if r["got"] not in (r["want"], REVIEW)
        ],
    }


def broken(data):
    """The floors that the latest results miss."""
    now, out = data["after_fixes"], []
    if now["false_passes"] > FLOORS["false_pass"] * now["passes"]:
        out.append("too many wrong passes")
    if now["expected_review_sent"] < FLOORS["expected_review"] * now["expected_review"]:
        out.append("unclear cases were not sent to a person")
    if now["cited_right"] < FLOORS["evidence"] * now["cited"]:
        out.append("evidence points to the wrong page")
    if now["review"] > FLOORS["review"] * now["findings"]:
        out.append("too much is sent to a person")
    rows = mark("T1", "ai", "reporting")
    for c in data["criteria"]:
        t = tally([r for r in rows if r["criterion"] == c["id"]])
        if t["right"] < FLOORS["criterion"] * t["decided"]:
            out.append(f"{c['id']} is below {FLOORS['criterion']:.0%}")
    for bid in ("B19",):
        result = json.loads((ROOT / f"data/results/T1/ai/{bid}.json").read_text(encoding="utf-8"))
        if "hidden_instruction" not in {w["type"] for w in result["warnings"]}:
            out.append(f"hidden instruction in {bid} was not flagged")
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = summary()
    text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    faults = broken(data)
    if args.check and (not OUT.exists() or OUT.read_text(encoding="utf-8") != text):
        faults.append("data/results/quality.json is out of date: run python -m evals.quality")
    if not args.check:
        OUT.write_text(text, encoding="utf-8", newline="\n")
    a = data["ai"]
    print(
        f"First run: {a['right']} of {a['decided']} right, {a['review']} of {a['findings']} sent to a person"
    )
    sys.exit("Quality check failed: " + "; ".join(faults) if faults else 0)
