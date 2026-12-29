"""Stages 5 and 6, rules and confidence: decide each criterion in code from checked facts."""

import math

from . import values as V
from .money_text import rupees

PASS, FAIL, MISSING, REVIEW = "PASS", "FAIL", "MISSING", "NEEDS_REVIEW"


class Bid:
    """Checked documents of one bid, with simple look-ups."""

    def __init__(self, documents):
        self.documents = documents

    def of(self, kind):
        return [d for d in self.documents if d["type"] == kind]

    def fact(self, kind, field, period=None):
        found = [
            f
            for d in self.of(kind)
            for f in d["facts"]
            if f["field"] == field and (period is None or f["period"] == period)
        ]
        return max(found, key=lambda f: f["score"], default=None)

    def absence_score(self):
        """How sure we are that a document is not there: lower if any document was hard to classify."""
        unclear = sum(not d["type_agreed"] or d["type"] == "other" for d in self.documents)
        return max(0.3, 0.96 - 0.25 * unclear)


def finding(status, reason, score, facts=(), steps=()):
    evidence = [
        {
            k: f[k]
            for k in (
                "file",
                "page",
                "box",
                "field",
                "period",
                "raw",
                "english",
                "value",
                "score",
                "alternatives",
            )
        }
        for f in facts
        if f
    ]
    return {
        "status": status,
        "reason": reason,
        "score": round(score, 3),
        "steps": list(steps),
        "evidence": evidence,
    }


def lowest(facts):
    return min((f["score"] for f in facts if f), default=0)


def _two_sources(statement, certificate):
    """Combine accounts and CA certificate. Returns value, score, and whether they truly conflict."""
    if statement and certificate:
        if statement["value"] == certificate["value"]:
            return statement["value"], max(0.97, statement["score"], certificate["score"]), False
        # A weak reading that another document contradicts is a reading problem, not a conflict of evidence.
        clear = min(statement["score"], certificate["score"])
        return statement["value"], clear, clear >= 0.8
    one = statement or certificate
    return (one["value"], one["score"], False) if one else (None, 0, False)


def turnover(bid, p):
    used, steps, values, scores, absent, conflict = [], [], [], [], [], []
    for year in p["years"]:
        a, c = (
            bid.fact("financial_statement", "turnover", year),
            bid.fact("ca_certificate", "turnover", year),
        )
        used += [f for f in (a, c) if f]
        value, score, clash = _two_sources(a, c)
        if value is None:
            absent.append(year)
            steps.append(f"FY {year}: no figure found")
            continue
        values.append(value)
        scores.append(score)
        steps.append(f"FY {year}: {rupees(value)}")
        if clash:
            conflict.append(year)
            steps.append(
                f"FY {year}: accounts say {rupees(a['value'])}, CA certificate says {rupees(c['value'])}"
            )
    if absent:
        readable = {
            d["file"]
            for d in bid.of("financial_statement")
            if any(f["field"] == "turnover" for f in d["facts"])
        }
        unread = len(bid.of("financial_statement")) > len(readable)
        score = (
            0.4
            if unread or len(bid.of("financial_statement")) >= len(p["years"])
            else bid.absence_score()
        )
        return finding(
            MISSING, f"No turnover evidence for FY {', '.join(absent)}", score, used, steps
        )
    average = sum(values) / len(values)
    ok = sum(values) >= p["threshold"] * len(values)
    steps += [
        f"Average: {rupees(math.floor(average))}",
        f"Required: at least {rupees(p['threshold'])}",
    ]
    if conflict:
        return finding(
            REVIEW,
            f"Accounts and CA certificate disagree for FY {', '.join(conflict)}",
            min(scores),
            used,
            steps,
        )
    reason = "Average turnover meets the limit" if ok else "Average turnover is below the limit"
    return finding(PASS if ok else FAIL, reason, min(scores), used, steps)


def net_worth(bid, p):
    a, c = (
        bid.fact("financial_statement", "net_worth", p["year"]),
        bid.fact("ca_certificate", "net_worth"),
    )
    value, score, clash = _two_sources(a, c)
    if value is None:
        return finding(
            MISSING, f"No net worth figure for FY {p['year']}", bid.absence_score() - 0.3
        )
    steps = [f"Net worth, FY {p['year']}: {rupees(value)}", "Required: above zero"]
    if clash:
        if (a["value"] > 0) != (c["value"] > 0):
            return finding(REVIEW, "Accounts and CA certificate disagree", score, (a, c), steps)
        steps.append(
            f"Sources differ ({rupees(c['value'])} in the CA certificate) but the result is the same"
        )
    if a and c and (a["value"] > 0) == (c["value"] > 0):
        score = max(score, 0.93)
    ok = value > 0
    return finding(
        PASS if ok else FAIL,
        "Net worth is positive" if ok else "Net worth is not positive",
        score,
        (a, c),
        steps,
    )


def experience(bid, p, judge):
    orders, used, steps = {}, [], []
    for kind in ("purchase_order", "completion_certificate"):
        for d in bid.of(kind):
            facts = {f["field"]: f for f in d["facts"]}
            number = facts.get("order_number")
            key = _match_order(number["value"], orders) if number else d["file"]
            orders.setdefault(key, {})[kind] = facts
            used += [facts[k] for k in ("quantity", "completion_date", "product") if k in facts]
    if not orders:
        return finding(
            MISSING, "No purchase orders or completion certificates found", bid.absence_score()
        )
    rows, scores = [], []
    for number, parts in orders.items():
        po, done = parts.get("purchase_order"), parts.get("completion_certificate")
        source = done or po
        product = (po or {}).get("product") or source.get("product")
        q, when = source.get("quantity"), (done or {}).get("completion_date")
        both = [x["quantity"] for x in (po, done) if x and "quantity" in x]
        agree = len(both) == 2 and both[0]["value"] == both[1]["value"]
        if agree and not any(x["alternatives"] for x in both):
            q = {**q, "score": 0.98}
        elif len(both) == 1:
            q = both[0]
        needed = [q, product] + ([when] if done else [])
        scores.append(min(x["score"] if x else 0.3 for x in needed))
        inside = bool(when and p["completed_from"] <= when["value"] <= p["completed_to"])
        verdict = (
            judge(product["english"] or product["value"])
            if product
            else {"verdict": "committee_to_decide", "reason": "Product not readable"}
        )
        rows.append(
            {
                "quantity": q["value"] if q else 0,
                "inside": inside,
                "done": bool(done),
                "verdict": verdict["verdict"],
                "reason": verdict["reason"],
            }
        )
        steps.append(
            f"Order {number.upper()}: {rows[-1]['quantity']:,} Nos., "
            + (
                f"completed {when['value']:%d.%m.%Y}"
                if when
                else "completion date not found"
                if done
                else "no completion certificate"
            )
        )
        steps.append(f"Similar work? {verdict['reason']}")

    def meets(chosen):
        return any(
            sum(r["quantity"] >= o["quantity"] for r in chosen) >= o["orders"] for o in p["options"]
        )

    options = "; ".join(f"{o['orders']} of at least {o['quantity']:,}" for o in p["options"])
    steps.append(f"Required, any one: {options}")
    score = min(scores)
    proven = [r for r in rows if r["inside"] and r["verdict"] == "clearly_similar"]
    if meets(proven):
        return finding(PASS, "Completed similar orders meet the requirement", score, used, steps)
    doubtful = [r for r in rows if r["inside"] and r["verdict"] != "unrelated"]
    if meets(doubtful):
        return finding(
            REVIEW,
            next(r["reason"] for r in doubtful if r["verdict"] != "clearly_similar"),
            score,
            used,
            steps,
        )
    if meets(
        [r for r in rows if (r["inside"] or not r["done"]) and r["verdict"] == "clearly_similar"]
    ):
        return finding(
            MISSING,
            "An order that would qualify has no completion certificate",
            min(score, bid.absence_score()),
            used,
            steps,
        )
    return finding(FAIL, "Completed similar orders are too few or too small", score, used, steps)


def _match_order(number, orders):
    for known in orders:
        if (
            V.SequenceMatcher(None, known, number).ratio() >= 0.85
            and sum(a != b for a, b in zip(known, number, strict=False)) <= 1
        ):
            return known
    return number


def screen_reply(original, reply):
    """A reply may document orders already in the bid, never add new ones after opening."""
    kinds = ("purchase_order", "completion_certificate")

    def number(d):
        return next((f["value"] for f in d["facts"] if f["field"] == "order_number"), None)

    known = dict.fromkeys(n for d in original if d["type"] in kinds and (n := number(d)))
    allowed, refused = [], []
    for d in reply:
        if d["type"] in kinds and (
            number(d) is None or _match_order(number(d), known) not in known
        ):
            reason = (
                "This order was not in the original bid, so accepting it would be a material change"
            )
            refused.append({"file": d["file"], "reason": reason})
        else:
            allowed.append(d)
    return allowed, refused


def quality_certificate(bid, p):
    f, standard = (
        bid.fact("iso_certificate", "valid_until"),
        bid.fact("iso_certificate", "standard"),
    )
    if not bid.of("iso_certificate"):
        return finding(MISSING, "No ISO 9001 certificate found", bid.absence_score())
    if not f:
        return finding(
            REVIEW, "Certificate found, but its validity date could not be read", 0.3, (standard,)
        )
    ok = f["value"] >= p["valid_on"]
    steps = [f"Valid until: {f['value']:%d.%m.%Y}", f"Required on: {p['valid_on']:%d.%m.%Y}"]
    if standard and "9001" not in standard["value"]:
        return finding(
            REVIEW, f"Certificate is for {standard['value']}", f["score"], (f, standard), steps
        )
    return finding(
        PASS if ok else FAIL,
        "Certificate is valid on the due date" if ok else "Certificate expired before the due date",
        f["score"],
        (f, standard),
        steps,
    )


def deposit(bid, p):
    if bid.of("emd_guarantee"):
        figures, words, until = (
            bid.fact("emd_guarantee", x) for x in ("emd_amount", "emd_words", "valid_until")
        )
        amount = words or figures  # the manual says words prevail
        if not amount or not until:
            return finding(
                REVIEW,
                "Bank guarantee found, but its amount or validity could not be read",
                0.3,
                (figures, words, until),
            )
        steps = [
            f"Amount: {rupees(amount['value'])}, required {rupees(p['amount'])}",
            f"Valid until: {until['value']:%d.%m.%Y}, required {p['valid_until']:%d.%m.%Y}",
        ]
        score = min(amount["score"], until["score"])
        if figures and words:
            if figures["value"] == words["value"]:
                score = min(0.98, until["score"])
            else:
                steps.append(f"Figures say {rupees(figures['value'])}; words prevail")
                score = min(score, 0.5)
        short, early = amount["value"] < p["amount"], until["value"] < p["valid_until"]
        reason = " and ".join(
            t for t, on in (("Amount is too low", short), ("Validity is too short", early)) if on
        )
        return finding(
            FAIL if reason else PASS,
            reason or "Amount and validity meet the requirement",
            score,
            (figures, words, until),
            steps,
        )
    category, activity = (
        bid.fact("udyam_certificate", "category"),
        bid.fact("udyam_certificate", "activity"),
    )
    if not bid.of("udyam_certificate"):
        return finding(
            MISSING, "No bank guarantee and no proof of exemption found", bid.absence_score()
        )
    if not category or not activity:
        return finding(
            REVIEW,
            "Udyam certificate found, but the category or activity could not be read",
            0.3,
            (category, activity),
        )
    size = category["value"].lower().split()[0]
    work = activity["value"].lower()
    steps = [
        f"Enterprise category: {size}",
        f"Major activity: {work}",
        "Exempt: micro and small enterprises that manufacture",
    ]
    maker = any(work.startswith(x[:9]) for x in p["exempt_activities"])
    score = lowest((category, activity))
    if size not in p["exempt_categories"]:
        return finding(
            FAIL,
            f"Exemption claimed, but a {size} enterprise is not exempt",
            score,
            (category, activity),
            steps,
        )
    if not maker:
        return finding(
            FAIL,
            "Exemption claimed, but traders and dealers are not exempt",
            score,
            (category, activity),
            steps,
        )
    return finding(
        PASS, "Exempt as a micro or small manufacturer", score, (category, activity), steps
    )


def signed_document(bid, kind, name):
    documents = bid.of(kind)
    if not documents:
        return finding(MISSING, f"No {name} found", bid.absence_score())
    d = documents[0]
    place = {
        **d["signature"],
        "file": d["file"],
        "field": "signature",
        "period": None,
        "english": None,
        "alternatives": [],
    }
    place["value"] = place["raw"] = {True: "signed", False: "not signed", None: "unclear"}[
        place.pop("signed")
    ]
    steps = [f"Document found: {d['file']}", f"Signature: {place['value']}"]
    if place["value"] == "unclear":
        return finding(
            REVIEW, "Could not tell whether the document is signed", 0.3, (place,), steps
        )
    ok = place["value"] == "signed"
    return finding(
        PASS if ok else FAIL,
        f"Signed {name} provided" if ok else f"The {name} is not signed",
        place["score"],
        (place,),
        steps,
    )


def authorisation(bid):
    role = bid.fact("cover_letter", "bidding_as")
    if not role:
        return finding(
            REVIEW, "Could not tell whether the bidder is a manufacturer or a dealer", 0.3
        )
    kind = V.closest(role["value"], ("manufacturer", "dealer"))
    if kind is None:
        return finding(
            REVIEW,
            f"Could not tell whether '{role['value']}' means manufacturer or dealer",
            0.3,
            (role,),
        )
    if kind == "manufacturer":
        return finding(
            PASS,
            "Not applicable: the bidder is the manufacturer",
            role["score"],
            (role,),
            ["Bidding as: manufacturer"],
        )
    if not bid.of("manufacturer_authorisation"):
        return finding(
            MISSING,
            "The bidder is a dealer and no manufacturer's authorisation was found",
            min(role["score"], bid.absence_score()),
            (role,),
            ["Bidding as: dealer"],
        )
    result = signed_document(bid, "manufacturer_authorisation", "manufacturer's authorisation")
    result["steps"].insert(0, "Bidding as: dealer")
    return result


def tender_fee(bid, p):
    """Paid in time, or an exemption proved by a certificate."""
    if bid.of("fee_receipt"):
        amount, paid = bid.fact("fee_receipt", "fee_amount"), bid.fact("fee_receipt", "paid_on")
        if not amount or not paid:
            return finding(
                REVIEW,
                "Receipt found, but its amount or date could not be read",
                0.3,
                (amount, paid),
            )
        steps = [
            f"Paid: {rupees(amount['value'])}, required {rupees(p['amount'])}",
            f"Paid on: {paid['value']:%d.%m.%Y}, due by {p['paid_by']:%d.%m.%Y}",
        ]
        short, late = amount["value"] < p["amount"], paid["value"] > p["paid_by"]
        reason = " and ".join(
            t for t, on in (("The fee paid is too low", short), ("It was paid late", late)) if on
        )
        return finding(
            FAIL if reason else PASS,
            reason or "The fee was paid in full and on time",
            lowest((amount, paid)),
            (amount, paid),
            steps,
        )
    if not bid.of("udyam_certificate"):
        return finding(
            MISSING, "No fee receipt and no proof of exemption found", bid.absence_score()
        )
    facts = [bid.fact("udyam_certificate", x) for x in ("category", "activity")]
    if not all(facts):
        return finding(
            REVIEW, "Certificate found, but the category or activity could not be read", 0.3, facts
        )
    size, work = facts[0]["value"].lower().split()[0], facts[1]["value"].lower()
    steps = [
        f"Enterprise category: {size}",
        f"Major activity: {work}",
        "Exempt: micro and small enterprises, except traders",
    ]
    trader = any(work.startswith(x) for x in p["not_exempt_activities"])
    if size in p["exempt_categories"] and not trader:
        return finding(
            PASS, f"No fee needed: a {size} enterprise is exempt", lowest(facts), facts, steps
        )
    who = "traders are" if trader else f"a {size} enterprise is"
    return finding(FAIL, f"Exemption claimed, but {who} not exempt", lowest(facts), facts, steps)


def offer_validity(bid, p):
    until = bid.fact("cover_letter", "valid_until")
    if not until:
        return finding(
            MISSING, "The bid does not say how long the offer stays open", bid.absence_score() - 0.3
        )
    gap = (p["valid_until"] - until["value"]).days
    steps = [
        f"Offer open until: {until['value']:%d.%m.%Y}",
        f"Required until: {p['valid_until']:%d.%m.%Y} ({p['days']} days)",
    ]
    if gap > 0:
        steps.append(f"Too short by {gap} days")
        return finding(
            FAIL, f"The offer ends {gap} days too early", until["score"], (until,), steps
        )
    return finding(PASS, "The offer stays open long enough", until["score"], (until,), steps)


SIGNED = {"Integrity Pact": ("integrity_pact", "Integrity Pact")}


def check(criterion: dict, bid: Bid, judge) -> dict:
    p = criterion["params"]
    match criterion["rule"]:
        case "average_threshold":
            return turnover(bid, p)
        case "experience":
            return experience(bid, p, judge)
        case "positive":
            return net_worth(bid, p)
        case "valid_on_date":
            return quality_certificate(bid, p)
        case "amount_and_validity_or_exemption":
            return deposit(bid, p)
        case "signed_document":
            kind = SIGNED.get(criterion["name"], ("non_debarment_declaration", "declaration"))
            return signed_document(bid, *kind)
        case "required_if_dealer":
            return authorisation(bid)
        case "fee_or_exemption":
            return tender_fee(bid, p)
        case "offer_validity":
            return offer_validity(bid, p)
    raise ValueError(f"No rule called {criterion['rule']}")


def evaluate(bid: Bid, config: dict, judge, threshold: float) -> dict:
    clarify = {c["id"]: c["clarify"] for c in config["criteria"]}
    results = {c["id"]: check(c, bid, judge) for c in config["criteria"]}
    for cid, f in results.items():
        f["suggested"] = f["status"]
        if f["status"] != REVIEW and f["score"] < threshold:
            f["status"] = REVIEW
            f["reason"] = (
                f"Uncertain reading. Best estimate: {f['reason'][0].lower()}{f['reason'][1:]}"
            )
        f["confidence"] = (
            "high" if f["score"] >= 0.95 else "medium" if f["score"] >= threshold else "low"
        )
        f["can_clarify"] = clarify[cid].get(f["status"], False)
    return results
