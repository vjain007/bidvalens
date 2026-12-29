"""T2, the energy audit tender: buyer's documents, 6 bids, sample committee marks and golden labels."""

import json
import random
from dataclasses import dataclass, field
from datetime import date, timedelta

from reportlab.platypus import Spacer

from .bids import BANKS, CA_FIRMS, YEARS, Doc, _person, third_party
from .layout import FACES, Look, Mark, render, sign
from .numbers import day, words
from .scan import degrade

FEE_PAID = date(2026, 12, 7)


@dataclass(frozen=True)
class Firm:
    key: str
    name: str
    size: str
    price: int
    turnover: tuple[int, int, int]
    marks: dict[str, tuple[int, str]]  # item -> (mark, the sample committee's note)
    proposal: dict[str, str]
    expect: dict[str, str] = field(default_factory=dict)
    offer_days: int = 120
    fee: str = "receipt"  # receipt, exempt or absent
    scans: tuple[str, ...] = ()


def _firm(key, name, size, lakh, turnover, marks, notes, proposal, **more):
    items = ("experience", "method", "staff")
    return Firm(
        key,
        name,
        size,
        lakh * 100_000,
        tuple(x * 100_000 for x in turnover),
        dict(zip(items, zip(marks, notes, strict=True), strict=True)),
        dict(zip(items, proposal, strict=True)),
        **more,
    )


FIRMS = [
    _firm(
        "no_receipt",
        "Ujvarin Energy Advisors Private Limited",
        "medium",
        235,
        (412, 455, 498),
        (8, 33, 43),
        (
            "Seven similar audits, two of them in refineries.",
            "Clear plan. Steam and fuel covered well, electricity more briefly.",
            "Strong team leader. One specialist has only five years' experience.",
        ),
        (
            "We have completed 7 energy audits of large process plants since 2019, including 2 refineries.",
            "We will spend 45 days on site. Steam, fuel gas and electrical systems will each be measured in two seasons of load.",
            "Team leader with 22 years of experience, supported by 5 engineers with 5 to 16 years each.",
        ),
        expect={"C1": "MISSING"},
        fee="absent",
        scans=("non_debarment_declaration",),
    ),
    _firm(
        "small",
        "Samvidhra Technical Services Private Limited",
        "small",
        198,
        (148, 163, 181),
        (7, 31, 40),
        (
            "Five similar audits, one of them in a refinery.",
            "Sound method. Little detail on how savings will be confirmed.",
            "Capable team, though smaller than the others.",
        ),
        (
            "We have completed 5 energy audits of process plants since 2020, including 1 refinery.",
            "We will spend 40 days on site and rank each saving by cost and payback.",
            "Team leader with 18 years of experience, supported by 4 engineers.",
        ),
        fee="exempt",
    ),
    _firm(
        "low_price",
        "Arkanvolt Consulting Private Limited",
        "medium",
        155,
        (268, 301, 337),
        (7, 32, 41),
        (
            "Six similar audits, one of them in a refinery.",
            "Practical method using the firm's own instruments.",
            "Good people, but two senior engineers are shared with another project.",
        ),
        (
            "We have completed 6 energy audits of process plants since 2019, including 1 refinery.",
            "We will spend 32 days on site using our own flow meters and thermal cameras.",
            "Team leader with 20 years of experience, supported by 5 engineers. 2 senior engineers are shared with another project until March 2027.",
        ),
    ),
    _firm(
        "best",
        "Tattvarin Engineering Consultants Limited",
        "large",
        252,
        (1840, 1965, 2110),
        (9, 37, 47),
        (
            "Eleven similar audits, five of them in refineries.",
            "Most complete plan, including a check of savings one year later.",
            "Best team: every specialist has worked in a refinery.",
        ),
        (
            "We have completed 11 energy audits of large process plants since 2018, including 5 refineries.",
            "We will spend 60 days on site, and return after one year to confirm the savings.",
            "Team leader with 27 years of experience, supported by 7 engineers, all with refinery experience.",
        ),
        scans=("non_debarment_declaration",),
    ),
    _firm(
        "below_minimum",
        "Nirvanteka Efficiency Services Private Limited",
        "medium",
        142,
        (134, 139, 152),
        (7, 24, 35),
        (
            "Five similar audits, none of them in a refinery.",
            "General description. Does not say what will be measured, or where.",
            "Team leader has never led an audit of this size.",
        ),
        (
            "We have completed 5 energy audits of commercial and industrial buildings since 2021.",
            "We will visit the site, collect available records and recommend improvements.",
            "Team leader with 9 years of experience, supported by 3 engineers.",
        ),
    ),
    _firm(
        "short_validity",
        "Prakritan Energy Solutions Private Limited",
        "medium",
        221,
        (221, 247, 262),
        (7, 29, 38),
        (
            "Five similar audits, one of them in a refinery.",
            "Reasonable method, with a short site visit.",
            "Experienced leader and a small team.",
        ),
        (
            "We have completed 5 energy audits of process plants since 2020, including 1 refinery.",
            "We will spend 28 days on site and review the last three years of energy bills.",
            "Team leader with 19 years of experience, supported by 3 engineers.",
        ),
        expect={"C2": "FAIL"},
        offer_days=90,
        scans=("cover_letter",),
    ),
]

EXPLANATION = {
    "key": "low_price",
    # part, buyer's estimate, bidder's price (rupees)
    "costs": [
        ["Expert staff", 15_000_000, 9_600_000],
        ["Travel and stay", 2_200_000, 1_400_000],
        ["Measuring instruments", 1_800_000, 900_000],
        ["Software and report", 1_000_000, 800_000],
        ["Office costs", 2_200_000, 1_600_000],
        ["Profit", 1_800_000, 1_200_000],
    ],
    "for": [
        "It owns its measuring instruments, so it does not rent them.",
        "Its office is 40 km from the refinery, which cuts travel.",
        "The parts add up to its price, and it still makes a profit.",
    ],
    "against": [
        "It plans 1,120 expert days. The estimate assumes 1,600.",
        "Two senior engineers are shared with another project until March 2027.",
    ],
}


def numbered():
    order = list(FIRMS)
    random.Random("bid-numbers-T2").shuffle(order)
    return [(i, f"B{i:02d}", f) for i, f in enumerate(order, 1)]


class Bidder:
    """Writes one firm's documents."""

    def __init__(self, firm: Firm, number: int, cfg: dict):
        self.f, self.n, self.cfg = firm, number, cfg
        rng = random.Random(f"facts-T2-{firm.key}")
        self.address = f"{rng.randrange(2, 90)}, {rng.choice(['Tapti', 'Vindhya', 'Aravi', 'Kaveri'])} House, {rng.choice(['Nilgatta', 'Kalpavan', 'Dhanurkot', 'Rohanpeth'])}, Uttarvan State 000 0{rng.randrange(10, 99)} (SAMPLE)"
        self.people = [_person(rng), _person(rng)]
        self.look = Look(
            firm.name,
            [
                self.address,
                f"Phone: +91 00000 1{number:04d}   Email: bids@{firm.name.split()[0].lower()}.example",
            ],
            seed=f"T2-{firm.key}",
        )
        self.ref = f"Tender No. {cfg['number']}: {cfg['title']}"
        self.valid_until = cfg["dates"]["due"] + timedelta(days=firm.offer_days)

    def doc(self, kind, title, look, story, book):
        return Doc(kind, title, render(look, story), book)

    def signed(self, seed):
        return sign(self.look, self.people[0], "Authorised Signatory", f"T2-{self.f.key}-{seed}")

    def cover(self, titles):
        k, book = self.look, {}
        rows = [
            ["Particulars", "Details"],
            ["Name of bidder", self.f.name],
            ["Registered address", self.address],
            ["Directors / partners", ", ".join(self.people)],
            ["Contact", f"+91 00000 1{self.n:04d}"],
            ["Bank account", f"SAMPLE-AC-2{self.n:05d}"],
        ]
        story = [
            k.p(
                f"Date: {day(self.cfg['dates']['due'] - timedelta(days=2 + self.n), k.dates)}",
                "right",
            ),
            k.p(f"To: {self.cfg['buyer']['name']}, Meruvanam", "left"),
            k.p(f"<b>Subject: {self.ref}</b>", "left"),
            k.p("We submit our technical proposal. Our price bid is sealed separately."),
            Mark(book, "validity", "bidder_details"),
            k.p(
                f"Our offer remains open for acceptance for {self.f.offer_days} days from the bid due date, that is, up to {day(self.valid_until, k.dates)}."
            ),
            k.table(rows, [58, 112]),
            Spacer(1, 8),
            k.p("List of enclosures", "head"),
            k.table(
                [["S. No.", "Document"], *[[i, t] for i, t in enumerate(titles, 1)]], [20, 150]
            ),
            self.signed("cover"),
        ]
        return self.doc("cover_letter", "Covering letter", k, story, book)

    def receipt(self):
        name = BANKS[self.n % len(BANKS)]
        k, book = third_party(name, "bank", "Payment Services (fictional)"), {}
        amount = self.cfg["criteria"][0]["params"]["amount"]
        story = [
            k.p("PAYMENT RECEIPT", "title"),
            Mark(book, "fee"),
            k.table(
                [
                    ["Receipt number", f"SAMPLE-RCPT-{self.n:05d}"],
                    ["Paid by", self.f.name],
                    ["Paid to", self.cfg["buyer"]["name"]],
                    ["Purpose", f"Tender fee, {self.cfg['number']}"],
                    ["Amount paid", f"{k.money(amount)} (Rupees {words(amount)} only)"],
                    ["Date of payment", day(FEE_PAID, k.dates)],
                    ["Status", "Successful"],
                ],
                [62, 108],
                header=False,
            ),
            Spacer(1, 10),
            k.p("This is a computer-generated receipt and needs no signature."),
        ]
        return self.doc("fee_receipt", "Tender fee receipt", k, story, book)

    def udyam(self):
        k = Look(
            "Enterprise Registration Certificate",
            [
                "Format modelled on a small-enterprise registration. Not a government document. (SAMPLE)"
            ],
            seed="udyam",
            head=1,
            ink="#222222",
            dates=3,
        )
        book = {}
        story = [
            k.p("UDYAM REGISTRATION CERTIFICATE (SAMPLE)", "title"),
            Mark(book, "fee"),
            k.table(
                [
                    ["Udyam registration number", f"UDYAM-SAMPLE-2{self.n:06d}"],
                    ["Name of enterprise", self.f.name.upper()],
                    [
                        "Type of enterprise",
                        f"<b>{self.f.size.upper()}</b> (Classification year 2026-27)",
                    ],
                    ["Major activity", "SERVICES"],
                    ["Official address", self.address],
                    ["Activity description", "Engineering and energy consultancy"],
                ],
                [66, 104],
                header=False,
            ),
            Spacer(1, 10),
            k.p("This is a computer-generated sample and needs no signature."),
        ]
        return self.doc("udyam_certificate", "Udyam registration certificate", k, story, book)

    def accounts(self):
        name = CA_FIRMS[self.n % len(CA_FIRMS)]
        k, book = third_party(name, "ca", "Chartered Accountants (fictional)"), {}
        rows = [
            ["Financial year", "Annual turnover"],
            *[[f"FY {y}", k.money(t)] for y, t in zip(YEARS, self.f.turnover, strict=True)],
        ]
        story = [
            k.p("CERTIFICATE OF TURNOVER", "title"),
            k.p(
                f"This is to certify that, based on the audited books of account of <b>{self.f.name}</b>, the annual turnover is as follows:"
            ),
            Mark(book, *[f"turnover:{y}" for y in YEARS]),
            k.table(rows, [50, 120]),
            Spacer(1, 8),
            k.p(f"Date: {day(date(2026, 11, 27), k.dates)}", "left"),
            sign(
                k, _person(random.Random(name)), "Partner, Membership No. SAMPLE-MEM", f"ca-{name}"
            ),
        ]
        return self.doc("ca_certificate", "CA certificate of turnover", k, story, book)

    def declaration(self):
        k, book = self.look, {}
        story = [
            k.p("DECLARATION OF NON-DEBARMENT", "title"),
            k.p(self.ref, "left"),
            Mark(book, "declaration"),
            k.p(
                "We declare that our firm has not been debarred, blacklisted or put on holiday by any government department, public sector undertaking or statutory body as on the date of this bid."
            ),
            self.signed("decl"),
        ]
        return self.doc("non_debarment_declaration", "Declaration of non-debarment", k, story, book)

    def proposal(self):
        k, book = self.look, {}
        story = [k.p("TECHNICAL PROPOSAL", "title"), k.p(self.ref, "left"), Mark(book, "proposal")]
        for n, item in enumerate(self.cfg["award"]["marks"], 1):
            story += [k.p(f"{n}. {item['name']}", "head"), k.p(self.f.proposal[item["id"]])]
        story += [
            k.p(f"{n + 1}. What we will deliver", "head"),
            k.p(
                "A measured energy balance of the steam, fuel and electrical systems, a ranked list of savings with cost and payback, and a plan for carrying them out."
            ),
            self.signed("proposal"),
        ]
        return self.doc("technical_proposal", "Technical proposal", k, story, book)

    def price_bid(self):
        k, price, book = self.look, self.f.price, {}
        gst = price * 18 // 100
        story = [
            k.p("PRICE BID", "title"),
            k.p(self.ref, "left"),
            Mark(book, "price"),
            k.table(
                [
                    ["Description", "Amount"],
                    ["Total price before tax", k.money(price)],
                    ["GST at 18%", k.money(gst)],
                    ["<b>Total including GST</b>", f"<b>{k.money(price + gst)}</b>"],
                ],
                [110, 60],
                numeric=(1,),
            ),
            Spacer(1, 6),
            k.p(f"Total in words: Rupees {words(price + gst)} only."),
            k.p("The price is fixed and covers staff, travel, instruments and reports."),
            self.signed("price"),
        ]
        return self.doc("price_bid", "Price bid", k, story, book)

    def explanation(self):
        k, total = self.look, sum(x[2] for x in EXPLANATION["costs"])
        assert total == self.f.price
        rows = [["Part of the price", "Amount"]]
        rows += [[part, k.money(ours)] for part, _, ours in EXPLANATION["costs"]]
        rows.append(["<b>Total before tax</b>", f"<b>{k.money(total)}</b>"])
        story = [
            k.p("EXPLANATION OF OUR PRICE", "title"),
            k.p(self.ref, "left"),
            k.p("You asked us to explain our price. Its parts are:"),
            k.table(rows, [110, 60], numeric=(1,)),
            Spacer(1, 6),
            k.p(
                "We own our flow meters and thermal cameras, so we do not rent them. Our office is 40 km from the refinery, which reduces travel and stay."
            ),
            k.p(
                "We plan 1,120 expert days. Two of our senior engineers are shared with another project until March 2027, and they will join for the analysis stage."
            ),
            k.p("We confirm our price and that we will complete the whole scope of work."),
            self.signed("explanation"),
        ]
        return render(k, story)

    def documents(self):
        fee = {"receipt": self.receipt, "exempt": self.udyam}.get(self.f.fee)
        body = [
            *([fee()] if fee else []),
            self.accounts(),
            self.declaration(),
            self.proposal(),
        ]
        docs = [self.cover([d.title for d in body]), *body]
        for i, d in enumerate(docs, 1):
            d.file = f"Annexure-{i:02d}.pdf"
            d.scan = "light" if d.type in self.f.scans else None
        return docs


def label(firm: Firm, bid: str, docs: list[Doc], cfg: dict) -> dict:
    def evidence(*facts):
        return [
            {"file": d.file, "page": d.pages[x], "fact": x}
            for x in facts
            for d in docs
            if x in d.pages
        ]

    until = cfg["dates"]["due"] + timedelta(days=firm.offer_days)
    p = {c["id"]: c["params"] for c in cfg["criteria"]}
    exempt = firm.fee == "exempt" and firm.size in p["C1"]["exempt_categories"]
    average = sum(firm.turnover) / 3
    rows = {
        "C1": (
            "MISSING"
            if firm.fee == "absent"
            else "PASS"
            if firm.fee == "receipt" or exempt
            else "FAIL",
            {"route": firm.fee},
            evidence("fee"),
        ),
        "C2": (
            "PASS" if until >= p["C2"]["valid_until"] else "FAIL",
            {"valid_until": until.isoformat()},
            evidence("validity"),
        ),
        "C3": (
            "PASS" if average >= p["C3"]["threshold"] else "FAIL",
            {"turnover": dict(zip(YEARS, firm.turnover, strict=True))},
            evidence(*[f"turnover:{y}" for y in YEARS]),
        ),
        "C4": ("PASS", {"present": True}, evidence("declaration")),
    }
    return {
        "bid": bid,
        "bidder": firm.name,
        "scenario": firm.key,
        "split": "reporting",
        "tags": [],
        "warnings": [],
        "criteria": {
            c: {"status": s, "review_expected": False, "values": v, "evidence": e, "note": ""}
            for c, (s, v, e) in rows.items()
        },
        "qualified": all(s == "PASS" for s, _, _ in rows.values()),
        "documents": [{"file": d.file, "type": d.type, "scan": d.scan} for d in docs],
        "after_reply": {
            "criterion": "C1",
            "status": "PASS",
            "material_change": False,
            "files": ["reply-01.pdf"],
        }
        if firm.fee == "absent"
        else {},
        "unit_price": firm.price,
    }


def build_tender(cfg: dict) -> dict[str, bytes]:
    b, a = cfg["buyer"], cfg["award"]
    p = {c["id"]: c["params"] for c in cfg["criteria"]}
    k = Look(
        f"{b['name']} (fictional)",
        [b["address"], "A fictional public sector undertaking"],
        seed="trcl",
        face=FACES[2],
        ink="#1f3a5f",
        head=0,
        dates=0,
    )
    d = lambda x: day(x, 0)  # noqa: E731
    money = lambda n: f"{k.money(n)} (Rupees {words(n)} only)"  # noqa: E731

    def doc(title, *story):
        ref = k.p(f"Tender No. {cfg['number']}<br/>{cfg['title']}", "left")
        officer = sign(k, "Nilambari Gavaskhed", "Chief Manager (Procurement)", "trcl-officer")
        return render(k, [k.p(title, "title"), ref, Spacer(1, 6), *story, officer])

    marks = [["Item", "Highest marks"], *[[m["name"], m["max"]] for m in a["marks"]]]
    return {
        "01-notice-inviting-tender.pdf": doc(
            "NOTICE INVITING TENDER",
            k.p(
                f"{b['name']} invites proposals from consultants to find out where the refinery's steam, fuel and electrical systems waste energy, and to plan how to reduce it."
            ),
            k.table(
                [
                    ["Item", "Details"],
                    ["Estimated cost, before tax", money(cfg["estimated_value"])],
                    ["Tender fee", money(p["C1"]["amount"])],
                    ["Date of publication", d(cfg["dates"]["published"])],
                    ["Bid due date", f"{d(cfg['dates']['due'])}, 15:00 hours"],
                    ["Method of selection", "Quality and Cost Based Selection (QCBS)"],
                ],
                [55, 115],
            ),
        ),
        "02-request-for-proposal.pdf": doc(
            "REQUEST FOR PROPOSAL",
            k.p("Section 1: Scope of work", "head"),
            k.p(
                "<b>RfP 1.1</b> Measure how energy is used in the steam, fuel gas and electrical systems. List the savings available, with their cost and payback. Prepare a plan for carrying them out."
            ),
            k.p("Section 2: Opening checks", "head"),
            k.p(
                f"<b>RfP 2.1 Tender fee.</b> {money(p['C1']['amount'])}, paid by {d(p['C1']['paid_by'])}. Micro and small enterprises, other than traders, are exempt on submitting their registration certificate."
            ),
            k.p(
                f"<b>RfP 2.2 Bid validity.</b> The bid shall remain valid for {p['C2']['days']} days, that is, up to {d(p['C2']['valid_until'])}. A bid valid for a shorter period may be declared unresponsive."
            ),
            k.p("Section 3: Eligibility", "head"),
            k.p(
                f"<b>RfP 3.1 Turnover.</b> Average annual turnover over FY {', '.join(p['C3']['years'])} of at least {money(p['C3']['threshold'])}, certified by a chartered accountant."
            ),
            k.p(
                "<b>RfP 3.2 Declaration.</b> A signed declaration that the firm is not debarred by any government body."
            ),
            k.p("Section 4: How the consultant is selected", "head"),
            k.p(
                f"<b>RfP 4.1 Method.</b> Quality and Cost Based Selection. Quality has a weight of {a['technical_weight']}% and price {a['price_weight']}%."
            ),
            k.table(marks, [110, 60], numeric=(1,)),
            Spacer(1, 4),
            k.p(
                f"<b>RfP 4.2 Minimum.</b> Proposals with fewer than {a['minimum_marks']} marks out of 100 will not be considered further, and their price bids will not be opened."
            ),
            k.p(
                "<b>RfP 4.3 Scores.</b> Technical score = marks / highest marks x 100. Price score = lowest price / price x 100. Combined score = technical score x quality weight + price score x price weight. The highest combined score ranks first. In a tie, the higher technical score ranks first."
            ),
            k.p(
                f"<b>RfP 4.4 Abnormally low prices.</b> A price more than {a['low_price']['below_estimate_percent']}% below the estimated cost will be examined. The bidder will be asked for a written explanation before any decision."
            ),
        ),
    }


def write(out, cfg: dict):
    """Write everything for T2 below `out`, the data folder. Returns documents per bid."""
    base, labels = out / "generated/T2", out / "labels/T2"

    def save(path, data):
        path.parent.mkdir(parents=True, exist_ok=True)
        if not isinstance(data, bytes):
            data = (json.dumps(data, indent=1, ensure_ascii=False) + "\n").encode()
        path.write_bytes(data)

    for name, pdf in build_tender(cfg).items():
        save(base / "tender" / name, pdf)
    register, committee, done = [], {}, {}
    for number, bid, firm in numbered():
        writer = Bidder(firm, number, cfg)
        docs = writer.documents()
        for d in docs:
            pdf = degrade(d.pdf, d.scan, f"T2-{bid}-{d.file}") if d.scan else d.pdf
            save(base / "bids" / bid / d.file, pdf)
        if firm.fee == "absent":
            save(base / "replies" / bid / "reply-01.pdf", writer.receipt().pdf)
        save(base / "price-bids" / f"{bid}.pdf", writer.price_bid().pdf)
        if firm.key == EXPLANATION["key"]:
            save(base / "explanations" / f"{bid}.pdf", writer.explanation())
            answer = {k: v for k, v in EXPLANATION.items() if k != "key"}
            save(base / "explanations" / f"{bid}.json", answer)
        save(labels / f"{bid}.json", label(firm, bid, docs, cfg))
        register.append({"bid": bid, "name": firm.name})
        committee[bid] = {
            item: {"mark": mark, "note": note} for item, (mark, note) in firm.marks.items()
        }
        done[bid] = len(docs)
    save(base / "register.json", register)
    save(base / "committee-marks.json", committee)
    return done


__all__ = ["FIRMS", "build_tender", "numbered", "write"]
