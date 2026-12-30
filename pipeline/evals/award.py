"""Check the whole chain: values read by the pipeline must give the same award as the labels.

    python -m evals.award

Uses the labelled committee outcome for who qualifies, because people make that decision.
"""

import json

import yaml

from evaluate.ranking import Offer, allocate

from .__main__ import ROOT


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def awards(tender="T1"):
    rules = yaml.safe_load((ROOT / f"data/config/{tender}.yaml").read_text(encoding="utf-8"))
    want, got = [], []
    for path in sorted((ROOT / "data/labels" / tender).glob("B*.json")):
        label, result = load(path), load(ROOT / "data/results" / tender / "ai" / path.name)
        after = label["after_reply"]
        gaps = {c for c, f in label["criteria"].items() if f["status"] != "PASS"}
        if gaps - ({after["criterion"]} if after and after["status"] == "PASS" else set()):
            continue
        p, e = label["preferences"], result["enterprise"]
        category = p["category"] if p["mse_eligible"] else "large"
        want.append(
            Offer(path.stem, label["unit_price"], category, "manufacturing", p["local_content"])
        )
        read = load(ROOT / "data/results" / tender / "prices" / path.name)
        activity = (
            "manufacturing" if (e["activity"] or "").lower().startswith("manufact") else "trading"
        )
        size = (e["category"] or "large").lower().split()[0]
        got.append(
            Offer(path.stem, read["unit_price"], size, activity, result["local_content"] or 0)
        )
    return tuple(allocate(x, rules["quantity"], rules["preferences"]) for x in (want, got))


if __name__ == "__main__":
    want, got = awards()
    print(
        "same award and ranking:",
        want["allocation"] == got["allocation"] and want["ranking"] == got["ranking"],
    )
    print("bidders ranked:", len(got["ranking"]), "| allocation:", got["allocation"])
    print(json.dumps(got["steps"], ensure_ascii=False))
