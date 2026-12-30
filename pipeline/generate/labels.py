"""Golden labels: the answer key, derived from the fact sheets rather than from the documents.

The evaluation pipeline has its own rules and must never import this module or read its output.
"""

from .bids import YEARS, Bid

REVIEW_TAGS = {"conflicting_turnover": "C1", "related_product": "C2"}


def _evidence(docs, *facts):
    return [
        {"file": d.file, "page": d.pages[x], "fact": x} for x in facts for d in docs if x in d.pages
    ]


def label_bid(bid: Bid, bid_id: str, cfg: dict) -> dict:
    b, f, docs = bid.bidder, bid.facts, bid.docs
    params = {c["id"]: c["params"] for c in cfg["criteria"]}
    out = {}

    def put(cid, status, values, evidence, note=""):
        review = any(REVIEW_TAGS.get(t) == cid for t in b.tags)
        out[cid] = {
            "status": status,
            "review_expected": review,
            "values": values,
            "evidence": evidence,
            "note": note,
        }

    years = [y for y in YEARS if y != f["missing_year"]]
    total = sum(f["turnover"][y] for y in years)
    c1 = (
        "MISSING"
        if f["missing_year"]
        else "PASS"
        if total >= 3 * params["C1"]["threshold"]
        else "FAIL"
    )
    put(
        "C1",
        c1,
        {
            "turnover": {y: f["turnover"][y] for y in years},
            "ca_turnover": {y: f["ca_turnover"][y] for y in years},
        },
        _evidence(docs, *[f"turnover:{y}" for y in years]),
        "Audited accounts are taken as true where the CA certificate differs."
        if b.ca_turnover
        else "",
    )

    p = params["C2"]
    inside = [x for x in f["orders"] if p["completed_from"] <= x.completed <= p["completed_to"]]
    similar = [x for x in inside if x.product.startswith("Cast steel gate")]

    def meets(orders):
        return any(
            sum(x.quantity >= o["quantity"] for x in orders) >= o["orders"] for o in p["options"]
        )

    proven = [x for x in similar if x.certificate != "none"]
    c2 = "PASS" if meets(proven) else "MISSING" if meets(similar) else "FAIL"
    put(
        "C2",
        c2,
        {
            "orders": [
                {
                    "product": x.product,
                    "quantity": x.quantity,
                    "completed": x.completed.isoformat(),
                    "certificate": x.certificate,
                }
                for x in f["orders"]
            ]
        },
        _evidence(
            docs,
            *[f"{kind}:{i}" for i in range(len(f["orders"])) for kind in ("order", "completion")],
        ),
    )

    put(
        "C3",
        "PASS" if f["net_worth"] > 0 else "FAIL",
        {"net_worth": f["net_worth"]},
        _evidence(docs, "net_worth:2025-26"),
    )
    put(
        "C4",
        "PASS" if f["iso_until"] >= params["C4"]["valid_on"] else "FAIL",
        {"valid_until": f["iso_until"].isoformat()},
        _evidence(docs, "iso"),
    )

    p = params["C5"]
    if b.claims_exemption:
        activity = "manufacturing" if b.kind == "manufacturer" else "trading"
        ok = b.size in p["exempt_categories"] and activity in p["exempt_activities"]
        put(
            "C5",
            "PASS" if ok else "FAIL",
            {"route": "exemption", "category": b.size, "activity": activity},
            _evidence(docs, "udyam", "bid_securing_declaration"),
        )
    else:
        ok = f["emd_amount"] >= p["amount"] and f["emd_until"] >= p["valid_until"]
        put(
            "C5",
            "PASS" if ok else "FAIL",
            {
                "route": "guarantee",
                "amount": f["emd_amount"],
                "valid_until": f["emd_until"].isoformat(),
            },
            _evidence(docs, "emd"),
        )

    signed = "unsigned_integrity_pact" not in b.tags
    put("C6", "PASS" if signed else "FAIL", {"signed": signed}, _evidence(docs, "integrity_pact"))
    present = "declaration" not in b.omit
    put(
        "C7", "PASS" if present else "MISSING", {"present": present}, _evidence(docs, "declaration")
    )
    if b.kind == "manufacturer":
        put(
            "C8",
            "PASS",
            {"required": False},
            _evidence(docs, "bidder_details"),
            "Not applicable to a manufacturer.",
        )
    else:
        present = "authorisation" not in b.omit
        put(
            "C8",
            "PASS" if present else "MISSING",
            {"required": True, "present": present},
            _evidence(docs, "authorisation"),
        )

    warnings = [t for t in ("related_bidders", "hidden_instruction") if t in b.tags]
    mse = b.size in ("micro", "small") and b.kind == "manufacturer"
    after = {}
    if bid.replies:
        cid = {"missing_year": "C1", "no_completion_certificate": "C2", "related_product": "C2"}[
            b.tags[0]
        ]
        change = "related_product" in b.tags
        after = {
            "criterion": cid,
            "status": out[cid]["status"] if change else "PASS",
            "material_change": change,
            "files": [d.file for d in bid.replies],
        }
    return {
        "bid": bid_id,
        "bidder": b.name,
        "scenario": b.key,
        "split": b.split,
        "tags": list(b.tags),
        "warnings": warnings,
        "criteria": out,
        "qualified": all(c["status"] == "PASS" for c in out.values()),
        "preferences": {
            "category": b.size,
            "mse_eligible": mse,
            "local_content": b.local_content,
            "class_1": b.local_content >= 50,
        },
        "documents": [{"file": d.file, "type": d.type, "scan": d.scan} for d in docs],
        "after_reply": after,
        "unit_price": b.price,
    }
