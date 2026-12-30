"""Build the buyer's tender documents for T1."""

from datetime import timedelta

from reportlab.platypus import Spacer

from .layout import FACES, Look, render, sign
from .numbers import day, group, words


def build_tender(cfg: dict) -> dict[str, bytes]:
    b, dates, issued = cfg["buyer"], cfg["dates"], cfg["as_issued"]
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
    crit = {c["id"]: c for c in cfg["criteria"]}
    emd = crit["C5"]["params"]
    old_valid = issued["due"] + timedelta(days=120)
    old_emd = old_valid + timedelta(days=45)
    opts = crit["C2"]["params"]["options"]
    officer = ("Nilambari Gavaskhed", "Chief Manager (Procurement)")
    ref = k.p(f"Tender No. {cfg['number']}<br/>{cfg['title']}", "left")
    money = lambda n: f"{k.money(n)} (Rupees {words(n)} only)"  # noqa: E731

    def doc(title, *story):
        return render(
            k, [k.p(title, "title"), ref, Spacer(1, 6), *story, sign(k, *officer, "trcl-officer")]
        )

    def numbered(prefix, items):
        return [k.p(f"<b>{prefix}{i}</b> {t}") for i, t in enumerate(items, 1)]

    mse, lc = cfg["preferences"]["mse"], cfg["preferences"]["local_content"]
    return {
        "01-notice-inviting-tender.pdf": doc(
            "NOTICE INVITING TENDER",
            k.p(
                f"{b['name']} invites online bids under the two-bid system from eligible bidders for the supply described below."
            ),
            k.table(
                [
                    ["Item", "Details"],
                    ["Quantity", f"{group(cfg['quantity'])} Nos."],
                    ["Estimated value", money(cfg["estimated_value"])],
                    ["Earnest Money Deposit", money(emd["amount"])],
                    ["Date of publication", d(dates["published"])],
                    ["Pre-bid meeting", d(dates["pre_bid"])],
                    ["Bid due date", f"{d(issued['due'])}, 15:00 hours"],
                    ["Bid validity", f"120 days, up to {d(old_valid)}"],
                    ["Type of tender", "Open, e-tender, two-bid, divisible"],
                ],
                [55, 115],
            ),
            Spacer(1, 6),
            k.p(
                "Bids must be submitted in two parts: Part I techno-commercial (unpriced) and Part II price bid. Only bidders found techno-commercially acceptable will have their price bids opened."
            ),
            k.p(
                "Any corrigendum will be published in the same place as this notice. Bidders should take note of it before bidding."
            ),
        ),
        "02-instructions-to-bidders.pdf": doc(
            "INSTRUCTIONS TO BIDDERS",
            *numbered(
                "ITB ",
                [
                    "The price must not appear anywhere in the techno-commercial bid.",
                    "Bids will be evaluated only against the published Bid Evaluation Criteria, using the documents submitted.",
                    "The purchaser may ask a bidder in writing for clarification. No change in price or substance of the bid will be sought, offered or permitted.",
                    "Missing documents may be sought only if they existed before the bid due date and have not changed since. No new order or work will be considered to establish experience.",
                    "A bidder must respond to a clarification within the period stated in it, normally seven days.",
                    "Bids of technically unacceptable bidders will not be priced. Their price bids will remain unopened.",
                    "A bidder must not have a conflict of interest with another bidder, including common control or a relationship giving access to another bid.",
                    "If there is a difference between figures and words, the amount in words prevails. If unit price and total differ, the unit price prevails.",
                    "Late bids will not be considered.",
                    "Negotiation, if any, will be held only with the lowest evaluated bidder in exceptional circumstances with recorded reasons.",
                ],
            ),
        ),
        "03-scope-and-specification.pdf": doc(
            "SCOPE OF SUPPLY AND TECHNICAL SPECIFICATION",
            k.p(
                "Supply of cast-steel gate valves for process units, delivered to Refinery Stores, Meruvanam."
            ),
            k.table(
                [
                    ["Item", "Size", "Pressure class", "Quantity (Nos.)"],
                    ["10", "50 mm", "300", "900"],
                    ["20", "80 mm", "300", "700"],
                    ["30", "100 mm", "300", "500"],
                    ["40", "150 mm", "300", "300"],
                    ["", "", "<b>Total</b>", "<b>2,400</b>"],
                ],
                [20, 45, 50, 55],
            ),
            Spacer(1, 6),
            *numbered(
                "TS ",
                [
                    "Body and bonnet of carbon steel castings, flanged ends, bolted bonnet, outside screw and yoke.",
                    "Trim suitable for hydrocarbon service up to 400 degrees Celsius.",
                    "Each valve to be tested for shell strength and seat leakage, with test certificates.",
                    "Marking with size, class, heat number and maker's name.",
                    "Delivery to be completed within eight months of the order, in monthly lots.",
                ],
            ),
        ),
        "04-bid-evaluation-criteria.pdf": doc(
            "BID EVALUATION CRITERIA",
            k.p("Part 1: Financial and experience criteria", "head"),
            k.p(
                f"<b>BEC 1.1 Turnover.</b> Average annual turnover during the last three audited financial years (2023-24, 2024-25 and 2025-26) shall be at least {money(issued['c1_threshold'])}. Evidence: audited financial statements and a certificate from a Chartered Accountant."
            ),
            k.p(
                f"<b>BEC 1.2 Similar work.</b> During the seven years ending on the bid due date, the bidder shall have completed one order of at least {group(opts[0]['quantity'])} Nos., or two orders of at least {group(opts[1]['quantity'])} Nos. each, or three orders of at least {group(opts[2]['quantity'])} Nos. each. Similar work means: {crit['C2']['params']['similar_work']} Evidence: purchase orders with completion certificates."
            ),
            k.p(
                "<b>BEC 1.3 Net worth.</b> Net worth shall be positive in the latest audited financial year (2025-26). Evidence: balance sheet and Chartered Accountant's certificate."
            ),
            k.p("Part 2: Compliance criteria", "head"),
            k.p("<b>BEC 2.1 Quality.</b> A certificate to ISO 9001 valid on the bid due date."),
            k.p(
                f"<b>BEC 2.2 Earnest Money Deposit.</b> A bank guarantee of {money(emd['amount'])} valid for at least 45 days beyond the bid validity, that is up to {d(old_emd)}. Micro and small enterprises that manufacture the offered goods are exempt on submission of a valid Udyam certificate and a bid-securing declaration. Medium enterprises, traders and dealers are not exempt."
            ),
            k.p(
                "<b>BEC 2.3 Integrity Pact.</b> Duly signed by the authorised signatory. Bids without a signed Integrity Pact are liable to rejection."
            ),
            k.p(
                "<b>BEC 2.4 Non-debarment.</b> A signed declaration that the bidder is not debarred."
            ),
            k.p(
                "<b>BEC 2.5 Authorisation.</b> A bidder who is not the manufacturer shall submit the manufacturer's authorisation for this tender."
            ),
            k.p(
                "In view of the safety-critical service, no relaxation of turnover or experience is given to any category of bidder."
            ),
        ),
        "05-special-conditions.pdf": doc(
            "SPECIAL CONDITIONS OF CONTRACT",
            *numbered(
                "SCC ",
                [
                    "Performance security of 5% of the contract value, valid for 60 days beyond all contractual obligations including warranty.",
                    f"Micro and small enterprises: manufacturers quoting within L1 + {mse['margin_percent']}% may match the L1 price for {mse['share_percent']}% of the tendered quantity, shared equally among those who match.",
                    f"Make in India: where L1 is not a Class-I local supplier, Class-I local suppliers within L1 + {lc['margin_percent']}% may match the L1 price, lowest first, for {lc['share_percent']}% of the quantity remaining after SCC 2. Fractions are rounded up.",
                    f"A Class-I local supplier has local content of {lc['class_1_min_percent']}% or more, and a Class-II local supplier {lc['class_2_min_percent']}% or more but below {lc['class_1_min_percent']}%. A self-certificate is required.",
                    "Liquidated damages at 0.5% per week of delay, up to 5% of the value of delayed goods.",
                    "The Integrity Pact applies. Names of Independent External Monitors are available from the purchaser (fictional).",
                    "Payment within 45 days of receipt and acceptance.",
                    "Warranty of 18 months from supply or 12 months from commissioning, whichever is earlier.",
                ],
            ),
        ),
        "06-pre-bid-queries.pdf": doc(
            "PRE-BID QUERIES AND REPLIES",
            k.p(f"Pre-bid meeting held on {d(dates['pre_bid'])}.", "left"),
            k.table(
                [
                    ["No.", "Query", "Reply"],
                    [
                        "1",
                        "The turnover requirement of 60% of the estimated value limits competition. Please consider reducing it.",
                        "Considered. See Corrigendum No. 1.",
                    ],
                    [
                        "2",
                        "Please extend the due date, as audited accounts for 2025-26 are being finalised.",
                        "Considered. See Corrigendum No. 1.",
                    ],
                    [
                        "3",
                        "Will ball valve experience be accepted as similar work?",
                        "The definition in BEC 1.2 applies. The committee will decide on the documents submitted.",
                    ],
                    ["4", "Can a medium enterprise claim exemption from EMD?", "No."],
                    [
                        "5",
                        "Is a dealer with Udyam registration exempt from EMD?",
                        "No. The exemption is for manufacturers. See BEC 2.2.",
                    ],
                    ["6", "Can the order be split?", "Yes, as stated in the special conditions."],
                ],
                [12, 88, 70],
            ),
        ),
        "07-corrigendum-1.pdf": doc(
            "CORRIGENDUM No. 1",
            k.p(f"Date: {d(dates['corrigendum'])}", "right"),
            k.p("The following amendments are made to the tender:"),
            k.table(
                [
                    ["Reference", "As published", "Amended to"],
                    ["Bid due date", d(issued["due"]), f"<b>{d(dates['due'])}</b>, 15:00 hours"],
                    ["Bid validity", d(old_valid), f"<b>{d(dates['bid_valid_until'])}</b>"],
                    [
                        "BEC 1.1, minimum average annual turnover",
                        money(issued["c1_threshold"]),
                        f"<b>{money(crit['C1']['params']['threshold'])}</b>",
                    ],
                    ["BEC 2.2, EMD valid up to", d(old_emd), f"<b>{d(emd['valid_until'])}</b>"],
                ],
                [50, 58, 62],
            ),
            Spacer(1, 6),
            k.p(
                "All other terms and conditions remain unchanged. This corrigendum forms part of the bidding documents."
            ),
        ),
    }
