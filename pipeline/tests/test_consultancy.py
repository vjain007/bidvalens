"""T2, the energy audit tender: scoring, opening checks, low price, and the synthetic bids."""

import json
import re
from datetime import date, timedelta
from pathlib import Path

import pytest
from test_generate import REAL, text_of

from evaluate import qcbs, readers, rules
from evaluate.prices import enough_marks
from generate import consultancy as T2
from generate.run import load_config

DATA = Path(__file__).resolve().parents[2] / "data"
CFG = load_config("T2")
AWARD = CFG["award"]
EXAMPLES = json.loads((DATA / "config/qcbs-examples.json").read_text(encoding="utf-8"))
P = {c["id"]: c["params"] for c in CFG["criteria"]}


@pytest.mark.parametrize("example", EXAMPLES["examples"])
def test_the_manuals_worked_examples(example):
    rows = qcbs.rank({k: tuple(v) for k, v in EXAMPLES["bids"].items()}, example)
    assert [r["bid"] for r in rows] == example["order"]
    assert {r["bid"]: r["combined"] for r in rows} == example["combined"]
    for r in rows:  # the manuals round the points first
        parts = (
            round(r["technical"]) * example["technical_weight"]
            + round(r["price"]) * example["price_weight"]
        )
        assert parts / 100 == pytest.approx(example["published"][r["bid"]], abs=0.51)


def test_a_tie_goes_to_the_higher_technical_score():
    even = {"technical_weight": 50, "price_weight": 50}
    rows = qcbs.rank({"A": (80, 100), "B": (100, 125)}, even)
    assert rows[0]["combined"] == rows[1]["combined"] and rows[0]["bid"] == "B"
    assert qcbs.rank({}, even) == []


def test_low_price_means_more_than_30_percent_below():
    assert not qcbs.is_low(70, 100, 30)
    assert qcbs.is_low(69, 100, 30)


def test_the_decision_on_the_low_price_changes_the_winner():
    firms = {f.key: (sum(m for m, _ in f.marks.values()), f.price) for f in T2.FIRMS}
    assert firms.pop("below_minimum")[0] < AWARD["minimum_marks"]
    firms.pop("short_validity")
    low = [k for k, (_, p) in firms.items() if qcbs.is_low(p, CFG["estimated_value"], 30)]
    assert low == ["low_price"]
    rows = qcbs.rank(firms, AWARD)
    assert [(r["bid"], r["combined"]) for r in rows] == [
        ("low_price", 90.22),
        ("best", 88.45),
        ("no_receipt", 83.01),
        ("small", 82.19),
    ]
    firms.pop("low_price")
    rows = qcbs.rank(firms, AWARD)
    assert [(r["bid"], r["combined"]) for r in rows] == [
        ("best", 93.57),
        ("small", 88.71),
        ("no_receipt", 88.5),
    ]


def bid(*documents):
    made = []
    for n, (kind, facts) in enumerate(documents):
        rows = [
            dict(
                field=k,
                value=v,
                raw=str(v),
                score=0.98,
                period=None,
                english=None,
                file=f"{n}.pdf",
                page=1,
                box=None,
                alternatives=[],
            )
            for k, v in facts.items()
        ]
        made.append({"file": f"{n}.pdf", "type": kind, "type_agreed": True, "facts": rows})
    return rules.Bid(made)


def receipt(amount, paid):
    return ("fee_receipt", {"fee_amount": amount, "paid_on": paid})


def udyam(size, work):
    return ("udyam_certificate", {"category": size, "activity": work})


DUE = P["C1"]["paid_by"]


@pytest.mark.parametrize(
    ("documents", "want"),
    [
        ([receipt(2500, DUE)], "PASS"),
        ([receipt(2499, DUE)], "FAIL"),
        ([receipt(2500, DUE + timedelta(days=1))], "FAIL"),
        ([udyam("SMALL", "SERVICES")], "PASS"),
        ([udyam("MEDIUM", "SERVICES")], "FAIL"),
        ([udyam("SMALL", "TRADING (WHOLESALE)")], "FAIL"),
        ([], "MISSING"),
        ([("fee_receipt", {"fee_amount": 2500})], "NEEDS_REVIEW"),
    ],
)
def test_tender_fee(documents, want):
    assert rules.tender_fee(bid(*documents), P["C1"])["status"] == want


@pytest.mark.parametrize(
    ("until", "want"),
    [
        (date(2027, 4, 13), "PASS"),
        (date(2027, 4, 12), "FAIL"),
        (None, "MISSING"),
    ],
)
def test_bid_validity(until, want):
    facts = {"valid_until": until} if until else {}
    assert rules.offer_validity(bid(("cover_letter", facts)), P["C2"])["status"] == want


def test_validity_date_agrees_with_the_days_asked():
    days = timedelta(days=P["C2"]["days"])
    assert CFG["dates"]["due"] + days == P["C2"]["valid_until"] == CFG["dates"]["bid_valid_until"]


def test_a_price_stays_sealed_below_the_minimum_marks():
    marks = json.loads((DATA / "generated/T2/committee-marks.json").read_text(encoding="utf-8"))
    sealed = {k for k, v in marks.items() if not enough_marks(CFG, v)}
    below = {b for _, b, f in T2.numbered() if f.key == "below_minimum"}
    assert sealed == below
    assert not any((DATA / f"results/T2/prices/{b}.json").exists() for b in sealed)


def test_labels_match_the_hand_written_answers():
    for _, name, firm in T2.numbered():
        label = json.loads((DATA / f"labels/T2/{name}.json").read_text(encoding="utf-8"))
        got = {c: f["status"] for c, f in label["criteria"].items() if f["status"] != "PASS"}
        assert got == firm.expect, firm.key


def test_every_page_is_marked_and_nothing_leaks():
    pages = [p for pdf in T2.build_tender(CFG).values() for p in text_of(pdf)]
    for number, name, firm in T2.numbered():
        writer = T2.Bidder(firm, number, CFG)
        own = [p for d in writer.documents() for p in text_of(d.pdf)]
        price = f"{firm.price // 100_000},00,000"
        assert not any(price in p for p in own), f"{name} shows its price in the technical bid"
        assert not any(f"{sum(m for m, _ in firm.marks.values())} marks" in p for p in own)
        pages += own
    for page in pages:
        assert "SAMPLE: synthetic document" in page
        assert not re.search(REAL, page, re.I)


def test_the_valve_tenders_instructions_are_unchanged():
    """A changed word here would make every saved T1 reading unusable."""
    assert "fee_receipt" not in readers.GOODS[0]
    assert "fee_receipt" in readers.CONSULTANCY[0]
