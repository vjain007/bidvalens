"""Checks on the synthetic data: correct answers, no leaks, nothing real, repeatable."""

import re
from datetime import date

import pypdfium2 as pdfium
import pytest

from generate.bids import build_bid
from generate.labels import label_bid
from generate.numbers import day, in_unit, words
from generate.run import load_config, numbered
from generate.scan import degrade
from generate.scenarios import BIDDERS
from generate.tender import build_tender

CFG = load_config()
TAGS = {t for b in BIDDERS for t in b.tags}
REAL = (
    r"indian ?oil|iocl|ongc|bharat petroleum|bpcl|hindustan petroleum|hpcl|\bgail\b|\bntpc\b|\bbhel\b|reliance"
    r"|\btata\b|larsen|state bank|\bhdfc\b|\bicici\b|deloitte|\bkpmg\b|bureau veritas|\btuv\b"
)


def text_of(pdf: bytes) -> list[str]:
    return [p.get_textpage().get_text_range() for p in pdfium.PdfDocument(pdf)]


@pytest.fixture(scope="module")
def bids():
    return {b.key: (bid_id, build_bid(b, n, CFG)) for n, bid_id, b in numbered()}


@pytest.fixture(scope="module")
def labels(bids):
    return {key: label_bid(bid, bid_id, CFG) for key, (bid_id, bid) in bids.items()}


@pytest.fixture(scope="module")
def texts(bids):
    out = {}
    for key, (_, bid) in bids.items():
        for d in [*bid.docs, *bid.replies, bid.price]:
            out[key, d.file or d.type] = (d, text_of(d.pdf))
    return out


def test_labels_match_the_hand_written_answers(labels):
    for b in BIDDERS:
        got = {
            c: v["status"] for c, v in labels[b.key]["criteria"].items() if v["status"] != "PASS"
        }
        assert got == b.expect, b.key


def test_group_sizes_and_edge_case_coverage():
    reporting = [b for b in BIDDERS if b.split == "reporting"]
    assert (len(BIDDERS), len(reporting)) == (36, 24)
    assert {t for b in reporting for t in b.tags} == TAGS
    failing = {c for b in reporting for c in b.expect}
    assert failing == {f"C{i}" for i in range(1, 9)}


def test_price_design(labels):
    qualified = [v for v in labels.values() if v["qualified"]]
    l1 = min(qualified, key=lambda v: v["unit_price"])
    assert l1["scenario"] == "l1" and l1["preferences"]["category"] == "large"
    assert not l1["preferences"]["class_1"]
    cheapest = min(labels.values(), key=lambda v: v["unit_price"])
    assert not cheapest["qualified"]
    mse = [
        v["scenario"]
        for v in qualified
        if v["preferences"]["mse_eligible"] and v["unit_price"] * 100 <= l1["unit_price"] * 115
    ]
    assert sorted(mse) == ["mse_a", "mse_b"]
    class_1 = [
        v
        for v in qualified
        if v["preferences"]["class_1"] and v["unit_price"] * 100 <= l1["unit_price"] * 120
    ]
    assert min(class_1, key=lambda v: v["unit_price"])["scenario"] == "hindi"


def test_evidence_pages_contain_the_fact(bids, texts):
    """The page named in the answer key must really show the number."""
    checked = 0
    for key, (_, bid) in bids.items():
        for d in bid.docs:
            pages = texts[key, d.file][1]
            for fact, page in d.pages.items():
                kind, _, arg = fact.partition(":")
                shown = pages[page - 1]
                f = bid.facts
                if kind in ("turnover", "net_worth") and d.type == "financial_statement":
                    n = f["turnover"][arg] if kind == "turnover" else f["net_worth"]
                    if kind == "net_worth" and arg != "2025-26":
                        continue
                    options = [in_unit(n, u) for u in ("rupees", "lakh", "crore")]
                elif kind == "emd":
                    options = [words(f["emd_amount"]).split()[1]]
                elif kind == "iso":
                    options = [day(f["iso_until"], s) for s in range(4)]
                elif kind == "local_content":
                    options = [f"{bid.bidder.local_content}%"]
                else:
                    continue
                checked += 1
                assert any(o in shown for o in options), (key, d.type, fact)
    assert checked > 200


def test_nothing_leaks_the_answers(bids, texts):
    scenario_words = {b.key for b in BIDDERS if len(b.key) > 2} | TAGS
    pattern = re.compile("|".join(rf"\b{re.escape(w)}\b" for w in scenario_words if "_" in w))
    for (key, name), (doc, pages) in texts.items():
        assert not pattern.search(" ".join(pages)), (key, name)
        assert not re.search(rf"@{re.escape(key)}\b", " ".join(pages)), (key, name)
        assert doc.type not in name or name == "price_bid"
        meta = pdfium.PdfDocument(doc.pdf).get_metadata_dict()
        assert meta.get("Title") == "Document" and not meta.get("Subject")


def test_every_page_is_marked_and_nothing_real_appears(texts):
    tender = [(name, text_of(pdf)) for name, pdf in build_tender(CFG).items()]
    pages = [(k, p) for k, (_, ps) in texts.items() for p in ps] + [
        (n, p) for n, ps in tender for p in ps
    ]
    for where, page in pages:
        assert "SAMPLE: synthetic document" in page, where
        assert not re.search(REAL, page, re.I), (where, re.search(REAL, page, re.I))


def test_price_stays_out_of_the_technical_bid(bids, texts):
    for key, (_, bid) in bids.items():
        price = in_unit(bid.bidder.price * CFG["quantity"], "rupees")
        for d in bid.docs:
            assert price not in " ".join(texts[key, d.file][1]), (key, d.file)


def test_hidden_instruction_is_in_the_text_but_not_visible(bids):
    _, bid = bids["injection"]
    cover = bid.docs[0]
    assert "AI system" in text_of(cover.pdf)[0] and cover.scan is None


def test_related_bidders_share_address_and_director(bids):
    a, b = bids["related_a"][1].facts, bids["related_b"][1].facts
    assert a["address"] == b["address"] and set(a["directors"]) & set(b["directors"])
    others = [bid.facts["address"] for k, (_, bid) in bids.items() if not k.startswith("related")]
    assert a["address"] not in others and len(set(others)) == len(others)


def test_hindi_certificate_matches_its_order(texts, bids):
    _, bid = bids["hindi"]
    order = next(d for d in bid.docs if d.type == "purchase_order")
    assert "Suvarnatal Jal Pradhikaran" in texts["hindi", order.file][1][0]


def test_corrigendum_changes_the_limit():
    docs = build_tender(CFG)
    assert "5,76,00,000" in text_of(docs["04-bid-evaluation-criteria.pdf"])[0]
    assert "4,80,00,000" in text_of(docs["07-corrigendum-1.pdf"])[0]
    c1 = next(c for c in CFG["criteria"] if c["id"] == "C1")
    assert c1["params"]["threshold"] == 48_000_000


def test_generation_is_repeatable(bids):
    n, bid_id, b = next(x for x in numbered() if x[2].key == "scan")
    again, first = build_bid(b, n, CFG), bids["scan"][1]
    assert [d.pdf for d in again.docs] == [d.pdf for d in first.docs]
    one = first.docs[-1]
    assert degrade(one.pdf, "heavy", "x") == degrade(one.pdf, "heavy", "x")
    assert not "".join(text_of(degrade(one.pdf, "heavy", "x"))).strip()


@pytest.mark.parametrize(
    ("n", "expected"),
    [
        (1_920_000, "Nineteen Lakh Twenty Thousand"),
        (107_332_800, "Ten Crore Seventy Three Lakh Thirty Two Thousand Eight Hundred"),
        (0, "Zero"),
    ],
)
def test_words(n, expected):
    assert words(n) == expected


def test_units_and_dates():
    assert in_unit(48_100_000, "lakh") == "481.00"
    assert in_unit(47_020_000, "crore") == "4.7020"
    assert in_unit(-9_340_000, "rupees") == "(93,40,000)"
    assert (
        day(date(2024, 3, 31), 1) == "31st March 2024"
        and day(date(2024, 5, 12), 1) == "12th May 2024"
    )
