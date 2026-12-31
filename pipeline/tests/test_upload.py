"""Uploading your own tender: intake, quote checks, decisions, sealed prices and who may call the server."""

import http.client
import io
import json
import re
import threading
import zipfile

import pytest
from stand_in import StandIn, bids_zip

from evaluate import adapter
from evaluate import pages as reading
from upload import files, prices, reader, server
from upload.mail import Mail
from upload.store import REPO, Store
from upload.work import Work


def zipped(entries, squeeze=False) -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED if squeeze else zipfile.ZIP_STORED) as z:
        for name, content in entries.items():
            z.writestr(name, content)
    return out.getvalue()


def words(text, page=1, quality=1.0):
    found = [
        {"t": t, "l": n, "gap": False, "c": 1.0, "x0": 0.1, "x1": 0.2, "y0": n / 100, "y1": n / 100}
        for n, line in enumerate(text.split("\n"), 1)
        for t in line.split()
    ]
    return {"page": page, "source": "text", "quality": quality, "words": found, "hidden": ""}


@pytest.fixture(scope="module")
def run(tmp_path_factory):
    """The whole flow once, up to checked bids."""
    models = []

    def model(pid, limit):
        models.append(StandIn())
        return models[-1]

    work = Work(Store(tmp_path_factory.mktemp("uploads")), model, processes=1)
    pid = work.store.create("Test")["id"]
    work.store.add(pid, "bids.zip", bids_zip(), "")
    work.prepare(pid).join(60)
    work.suggest(pid, 1).join(60)
    project = work.store.get(pid)
    assert project["job"]["error"] is None, project["job"]
    work.edit_criteria(pid, project["criteria"], project["scoring"], True)
    work.check(pid, 1).join(60)
    project = work.store.get(pid)
    assert project["job"]["error"] is None, project["job"]
    return work, pid, models


def test_a_zip_is_sorted_by_bidder_and_sensitive_files_are_held_back(run):
    work, pid, _ = run
    project = work.store.get(pid)
    assert work.bidders(project) == ["Alder Works", "Birch Works"]
    roles = {(f["bidder"], f["name"]): f["role"] for f in project["files"]}
    assert roles["Alder Works", "Response.pdf"] == "read"
    assert roles["Alder Works", "Schedule B Pricing.pdf"] == "price"
    assert roles["Alder Works", "Medical letter.pdf"] == "skip"
    assert not any("Thumbs" in name for _, name in roles)


def test_bids_in_one_folder_are_sorted_by_the_mark_in_their_names():
    def who(*names):
        return [w for w, _, _ in files.by_bidder([(f"bids/{n}", b"") for n in names], "bids.zip")]

    marked = ("BID-ABC-01_03_Certificate.pdf", "BID-ABC-01_EMD.pdf", "BID-ABC-02_EMD.pdf")
    assert who(*marked) == ["BID-ABC-01", "BID-ABC-01", "BID-ABC-02"]
    assert who("Bidder 1 - EMD.pdf", "Bidder 2 - EMD.pdf") == ["BIDDER 1", "BIDDER 2"]
    # One bidder's own volumes, or a file without a mark, must not be split up
    assert set(who("Bid Volume 1_a.pdf", "Bid Volume 2_b.pdf")) == {"bids"}
    assert set(who(*marked, "Letter.pdf")) == {"bids"}


@pytest.mark.parametrize(
    ("name", "role"),
    [
        ("BID-01_06_AnnexureII_and_Portal_BoQ.pdf", "price"),
        ("Price_Bid.pdf", "price"),
        ("bank_statement.pdf", "skip"),
        ("DD-214.pdf", "skip"),
        ("BID-01_Turnover.pdf", "read"),
    ],
)
def test_an_underscore_does_not_hide_a_price_or_private_file(name, role):
    assert files.first_role(name)[0] == role


def test_a_very_large_drawing_is_not_turned_into_a_huge_picture(monkeypatch):
    class Page:
        def get_size(self):
            return 6741, 4768

        def render(self, scale):
            raise StopIteration(scale)

    with pytest.raises(StopIteration) as stop:
        reading._from_ocr(Page())
    assert 6741 * stop.value.value <= reading.MAX_SIDE


def test_a_damaged_file_is_left_out_and_the_rest_are_read(tmp_path):
    work = Work(Store(tmp_path), processes=1)
    pid = work.store.create("Test")["id"]
    work.store.add(pid, "bids.zip", bids_zip(), "")
    work.store.add(pid, "broken.pdf", b"not a pdf", None)
    work.prepare(pid).join(60)
    project = work.store.get(pid)
    broken = next(f for f in project["files"] if f["name"] == "broken.pdf")
    assert broken["role"] == "skip" and "Could not be opened" in broken["reason"]
    pages = sum(f["pages"] or 0 for f in project["files"])
    assert pages == 2 and project["job"]["done"] == project["job"]["total"] == pages + 1


def test_criteria_come_from_the_form_the_bids_share_without_their_answers(run):
    work, pid, models = run
    project = work.store.get(pid)
    assert project["tender_source"] == "shared"
    assert [c["title"] for c in project["criteria"]] == [
        "Number of years in business",
        "State your annual sales",
        "Attach a sample project plan",
        "Insurance Requirements",
    ]
    # The stand-in AI overlooks the insurance part, so the program adds it
    assert [c.get("added", False) for c in project["criteria"]] == [False, False, False, True]
    assert all(c["checked"] and c["box"] for c in project["criteria"])
    assert not any(
        a in body for body in models[0].sent for a in ("12 years", "7 years", "5,40,000")
    )


def test_price_and_private_files_are_never_sent_to_the_ai(run):
    _, _, models = run
    sent = "".join(b for m in models for b in m.sent)
    assert sent.count("shared clause number 3 ") > 0
    names = {f'file="F{n:03d}"' for n in range(1, 10) if f'file="F{n:03d}"' in sent}
    assert len(names) == 2  # only the two Response files


def test_a_quote_that_is_not_in_the_bid_never_counts(run):
    work, pid, _ = run
    found = work.store.get(pid)["findings"]
    assert found["Alder Works"]["R01"]["status"] == "FOUND"
    invented = found["Birch Works"]["R02"]
    assert (invented["status"], invented["evidence"], invented["lost_quotes"]) == ("CHECK", [], 1)
    assert found["Birch Works"]["R03"]["status"] == "NOT_FOUND"


@pytest.mark.parametrize(
    ("quote", "hit"),
    [
        ("annual sales were 9,600 last year", True),
        ("annual sales were 9,700 last year", False),  # a wrong figure must not pass
        ("annual turnover grew strongly in every region", False),
    ],
)
def test_find_quote(quote, hit):
    pages = {
        1: words("Intro page only"),
        2: words("Our annual sales were 9,600\nlast year as audited"),
    }
    place = files.find_quote(pages, 1, quote)
    assert (place is not None) == hit
    if hit:
        assert place["page"] == 2


FORM = """How many staff work in | 14
your local office?
Are you a tax payer? | Yes
Describe any past fines | We have none to report"""


@pytest.mark.parametrize(
    ("quote", "hit"),
    [
        ("How many staff work in your local office? | 14", True),
        ("How many staff work in your local office? | 41", False),
        ("How many staff work in your local office? | none", False),  # printed, but elsewhere
        ("Are you a tax payer? | No", False),
        ("Describe any past fines | We have none to report", True),
        ("Describe any past fines | We paid one in March", False),
    ],
)
def test_an_answer_must_be_printed_beside_its_question(quote, hit):
    assert (files.find_answer({1: words(FORM)}, 1, quote) is not None) == hit


def test_a_row_of_a_table_is_found_though_one_of_its_words_is_printed_earlier():
    page = words(
        "From the audited accounts\nof the firm\n2023-24 | 212.40 | Audited\n2024-25 | 238.90 | Audited"
    )
    assert files.find_answer({1: page}, 1, "2024-25 | 238.90 | Audited")["box"][1] == 0.04
    assert files.find_answer({1: page}, 1, "2024-25 | 212.40 | Audited") is None


def test_numbered_parts_without_a_criterion_are_added():
    form = """1. Company Background
Bidder must state its age
2. Insurance Requirements
Bidder must affirm agreement with the terms
3. Governing Law
The contract follows state law
4. Site Visits
State the number of visits you should expect"""
    known = {"file": "F1", "page": 1, "quote": "Bidder must state its age", "section": "1"}
    found = reader.missed([("F1", [words(form)])], [known])
    assert [(c["section"], c["title"]) for c in found] == [
        ("2", "Insurance Requirements"),
        ("4", "Site Visits"),
    ]


def test_sentence_headings_and_repeated_sentences_are_told_apart():
    same = "Bidder must describe their experience"
    form = f"""1.1.1. Noise Report.
{same}
1.1.2. Shadow Report. (wind only).
{same}
1.2.1. Support the witness in the hearing.
{same}"""
    known = {"file": "F1", "page": 1, "quote": same, "section": "1.1.2"}  # placed under 1.1.1
    found = reader.missed([("F1", [words(form)])], [known])
    assert [c["section"] for c in found] == ["1.1.1", "1.2.1"]


def found_as(text, gap="", absent="", result="gap", source="ocr"):
    page = {**words(text), "source": source}
    finding = {
        "result": result,
        "answer": "",
        "gap": gap,
        "not_in_files": absent,
        "evidence": [{"file": "F001", "page": 1, "quote": text}],
    }
    other = words("Company tax number 23AABCV2044M1Z8 on the letterhead")
    return reader.verify(finding, {"F001": [page], "F002": [other]})


def test_a_code_that_a_scan_may_have_misread_goes_to_a_person():
    differs = "The number does not match the one elsewhere"
    assert found_as("GST number 23AABCV2044M128 active", differs)["status"] == "CHECK"
    assert found_as("GST number 23AABCV2044M128 active", differs, source="text")["status"] == "GAP"
    assert found_as("GST number 27AACKK3099R1Z1 active", differs)["status"] == "GAP"
    # A gap about something else stays a gap
    assert found_as("GST number 23AABCV2044M128 active", "The page is unsigned")["status"] == "GAP"


@pytest.mark.parametrize("result", ["answered", "gap"])
def test_a_document_that_is_only_mentioned_goes_to_a_person(result):
    found = found_as("Signed certificate uploaded before the due date", "", "certificate", result)
    assert found["status"] == "CHECK" and "certificate" in found["why"]


def listed(*requirements):
    base = {"section": "", "title": "Rule", "quote": "", "group": None, "include": True}
    return reader.numbered([{**base, "requirement": r} for r in requirements])


class Tidier:
    def __init__(self, *entries):
        self.entries = [
            {"id": f"R{i:02d}", "verdict": v, "same_as": s, "options": o}
            for i, (v, s, o) in enumerate(entries, 1)
        ]

    def ask(self, *_):
        return {"entries": self.entries}


def test_repeats_are_unticked_with_a_reason_and_never_lost():
    model = Tidier(
        ("keep", "", []),
        ("repeat", "R03", []),
        ("repeat", "R01", []),
        ("not_in_bid", "", []),
        ("repeat", "R06", []),
        ("repeat", "R05", []),
        ("repeat", "R99", []),
        ("not_in_bid", "", []),  # the AI listed this rule itself, so it stays
    )
    entries = listed(*"abcdefgh")
    entries[3]["added"] = True
    out = reader.tidy(model, entries)
    assert len(out) == 8
    # A circle, or a repeat of an entry that does not exist, stays ticked
    assert [c["include"] for c in out] == [True, False, False, False, True, True, True, True]
    assert out[1]["left_out"] == {"why": "repeat", "of": "R01"}
    assert out[3]["left_out"]["why"] == "not_in_bid"


def test_sizes_of_works_must_be_printed_in_the_tender():
    three = [{"count": 3, "each": "Rs. 10 lakh"}, {"count": 1, "each": "Rs. 19 lakh"}]
    text = "Three works of Rs. 10 lakh or one of Rs.19 Lakhs"
    out = reader.tidy(Tidier(("keep", "", three), ("keep", "", three)), listed(text, "One work"))
    assert out[0]["options"] == three and out[1]["options"] == []


@pytest.mark.parametrize(
    ("works", "result", "status"),
    [
        (["Rs. 21,64,000/-", "Rs. 15,87,000/-"], "answered", "FOUND"),
        (["Rs. 21,64,000/-", "Rs. 15,87,000/-"], "Only one work is above the minimum", "CHECK"),
        (["Rs. 21,64,000/-"], "The certificate came after the due date", "GAP"),
        (["Rs. 14.76 lakh", "Rs. 14,29,000/-"], "answered", "FOUND"),
        (["Rs. 17,50,000/-", "Rs. 11,20,000/-"], "answered", "GAP"),
        (["Rs. 17,50,000/-", "Rs. 99,00,000/-"], "answered", "CHECK"),  # the second is not printed
        (["100 MW"], "answered", "GAP"),  # another kind of size never counts as money
        ([], "answered", "CHECK"),
    ],
)
def test_code_compares_the_sizes_of_past_works(works, result, status):
    options = [
        {"count": 3, "each": "Rs. 10 lakh"},
        {"count": 2, "each": "Rs. 14 lakhs"},
        {"count": 1, "each": "Rs. 19 lakh"},
    ]
    page = words(
        "Completion certificate for shelves\nRs. 21,64,000/- and Rs. 15,87,000/- and Rs. 14.76 lakh\n"
        "Rs. 14,29,000/- and Rs. 17,50,000/- and Rs. 11,20,000/- and 100 MW"
    )
    finding = {
        "result": "answered" if result == "answered" else "gap",
        "answer": "Two works",
        "gap": "" if result == "answered" else result,
        "evidence": [{"file": "F001", "page": 1, "quote": "Completion certificate for shelves"}],
        "works": [{"size": w, "file": "F001", "page": 1} for w in works],
    }
    assert reader.verify(finding, {"F001": [page]}, options)["status"] == status


def test_a_total_that_is_not_quantity_times_rate_is_flagged():
    def check(*rows):
        page = words("\n".join(rows))
        for w in page["words"]:
            w["gap"], w["t"] = w["t"].startswith("@"), w["t"].lstrip("@").replace("_", " ")
        return prices.compare([page])

    head = "Item @Description @Quantity @Unit_rate_(Rs.) @Amount_(Rs.)"
    row = "1 @Shelf @200 @10,400 @20,80,000"
    wrong = check(head, row, "Grand Total Inclusive of all Taxes @Rs._18,80,000")
    assert wrong["agree"] is False and wrong["gap"]["value"] == 200000
    assert wrong["totals"][1]["shown"] == "20,80,000"
    assert [(t["value"], t["worked_out"]) for t in wrong["totals"]] == [
        (1880000.0, False),
        (2080000.0, True),
    ]
    assert check(head, row, "Grand Total @Rs._20,80,000/-")["agree"] is True
    two = check(head, row, "2 @Table @10 @5,000 @50,000", "Grand Total @21,30,000")
    assert two["agree"] is True
    # A separate line for tax explains the difference, so there is nothing to flag
    assert check(head, row, "GST 18% @3,74,400", "Grand Total @24,54,400")["agree"] is None


def test_two_price_totals_that_differ_are_flagged():
    def totals(*rows):
        page = words("\n".join(rows))
        for w in page["words"]:
            w["gap"] = w["t"].startswith("@")
            w["t"] = w["t"].lstrip("@")
        return prices.compare([page])

    parts = ("Sub-Total A @89.00", "Sub-Total B @24.00", "CONSOLIDATED PRICE (A + B) @113.00")
    assert totals(*parts, "Total Base Price @INR 113.00 Crore @INR 0.00 Crore")["agree"] is True
    assert totals(*parts, "Total Base Price @INR 89.00 Crore")["agree"] is False
    assert totals("Grand total @1,13,00,00,000", "Total price @113 crore")["agree"] is True
    assert totals(*parts)["agree"] is None


def test_a_gap_is_explained_and_the_tenders_rule_found():
    page = words(
        "\n".join(
            (
                "Item @Amount (INR Crore)",
                "Sub-Total A Supply @89.00",
                "Sub-Total B Erection @24.00",
                "CONSOLIDATED PRICE (A + B) @113.00",
                "Total Base Price @INR_89.00_Crore",
            )
        )
    )
    for w in page["words"]:
        w["gap"], w["t"] = w["t"].startswith("@"), w["t"].lstrip("@").replace("_", " ")
    out = prices.compare([page])
    assert out["gap"] == {"value": 24.0, "unit": "crore", "same_as": "Sub-Total B Erection"}
    assert [(t["value"], t["unit"], t["adds_up"]) for t in out["totals"]] == [
        (113.0, "crore", True),
        (89.0, "crore", False),
    ]
    text = (
        "Prices are in rupees. If there is an error in a total of subtotals, the subtotals shall prevail\n"
        "and the total shall be corrected. The bidder is told. If it does not agree, the bid may be ignored. End."
    )
    found = prices.rule({"F1": [words("Nothing here.")], "F2": [words(text, page=3)]})
    assert (found["file"], found["page"]) == ("F2", 3)
    assert found["quote"].startswith("If there is an error") and found["quote"].endswith("ignored.")
    assert prices.rule({"F1": [words("The specification shall prevail over the drawing.")]}) is None


def test_the_lowest_valid_price():
    def price(value, unit=""):
        return {"value": value, "unit": unit}

    assert prices.lowest({"A": price(118.5, "crore"), "B": price(113, "crore")}) == ["B"]
    assert prices.lowest({"A": price(1, "crore"), "B": price(100, "lakh")}) == ["A", "B"]
    assert prices.lowest({"A": price(1.2, "crore"), "B": price(11_000_000)}) == ["B"]
    with pytest.raises(ValueError):
        prices.lowest({"A": price(118.5, "crore"), "B": price(113)})


@pytest.mark.parametrize(
    ("block", "status"),
    [
        ("Signature of authorised signatory\nName and designation\nDate ........", "CHECK"),
        ("Signature: ...........\nName: ..........", "CHECK"),
        ("Signature of authorised signatory\nMeera Rao, Director", "FOUND"),
        ("Signature\nName and designation: Meera Rao, Director", "FOUND"),
        ("Signed and stamped\nMeera Rao\nAuthorised signatory", "FOUND"),
    ],
)
def test_an_empty_signature_space_goes_to_a_person(block, status):
    finding = {
        "result": "answered",
        "answer": "Accepted",
        "gap": "",
        "evidence": [{"file": "F001", "page": 1, "quote": "We accept all pages of the tender"}],
    }
    page = words("We accept all pages of the tender\n" + block)
    assert reader.verify(finding, {"F001": [page]})["status"] == status


def test_a_faint_page_goes_to_a_person():
    finding = {
        "result": "answered",
        "answer": "Yes",
        "gap": "",
        "evidence": [{"file": "F1", "page": 1, "quote": "we agree to all of the terms"}],
    }
    text = "we agree to all of the terms"
    assert reader.verify(finding, {"F1": [words(text)]})["status"] == "FOUND"
    assert reader.verify(finding, {"F1": [words(text, quality=0.5)]})["status"] == "CHECK"


def test_a_file_about_another_tender_is_flagged():
    page = [words("Response to RFP 250000001863")]
    assert "250000001863" in reader.warnings("a.pdf", page, "250000002560")[0]
    assert reader.warnings("a.pdf", [words("RFP 250000002560")], "250000002560") == []


def test_unsafe_zips_are_refused_or_made_harmless(tmp_path, monkeypatch):
    store = Store(tmp_path / "in")
    pid = store.create("x")["id"]
    store.add(pid, "z.zip", zipped({"../../../evil.pdf": b"1", "A/ok.pdf": b"2"}), "")
    inside = {p.name for p in (tmp_path / "in" / pid / "files").iterdir()}
    assert inside == {"F001.pdf", "F002.pdf"}
    assert not list(tmp_path.glob("*.pdf"))
    with pytest.raises(files.Refused):
        files.unpack(b"not a zip")
    monkeypatch.setattr(files, "MAX_FILES", 1)
    with pytest.raises(files.Refused):
        files.unpack(zipped({"a": b"1", "b": b"2"}))


def test_uploads_cannot_be_kept_inside_the_repository():
    with pytest.raises(ValueError):
        Store(REPO / "data/uploads")


def test_the_spending_limit_stops_the_ai(tmp_path):
    model = adapter.Model("openai_compatible", budget=0.5, cache=tmp_path)
    model.spent = 0.5
    with pytest.raises(RuntimeError, match="Spending limit"):
        model.ask("s", "c", {})


def test_word_and_excel_files_are_read(tmp_path):
    ns = 'xmlns:w="x"'
    doc = f"<w:document {ns}><w:body><w:p><w:r><w:t>Hello bidder</w:t></w:r></w:p></w:body></w:document>"
    (tmp_path / "a.docx").write_bytes(zipped({"word/document.xml": doc}))
    sheet = '<worksheet><sheetData><row><c t="s"><v>0</v></c><c><v>42</v></c></row></sheetData></worksheet>'
    book = {
        "xl/sharedStrings.xml": "<sst><si><t>Rate</t></si></sst>",
        "xl/worksheets/sheet1.xml": sheet,
    }
    (tmp_path / "a.xlsx").write_bytes(zipped(book))
    assert "Hello bidder" in reader.as_text("F", files.load(tmp_path / "a.docx", tmp_path))
    assert "Rate | 42" in reader.as_text("F", files.load(tmp_path / "a.xlsx", tmp_path))
    (tmp_path / "b.docx").write_bytes(zipped({"word/document.xml": "<!DOCTYPE x>" + doc}))
    with pytest.raises(files.Refused):
        files.load(tmp_path / "b.docx", tmp_path)


# Runs last: it finishes the technical check of the shared run


def test_server_decisions_and_sealed_prices(run):
    work, pid, _ = run
    web = server.make(work, 0)
    port = web.server_address[1]
    threading.Thread(target=web.serve_forever, daemon=True).start()

    def ask(method, path, body=None, **headers):
        link = http.client.HTTPConnection("127.0.0.1", port, timeout=20)
        send = {"Host": f"localhost:{port}", "X-BidVaLens": "1"} | {
            k.replace("_", "-"): v for k, v in headers.items()
        }
        send = {k: v for k, v in send.items() if v}
        link.request(method, path, None if body is None else json.dumps(body), send)
        reply = link.getresponse()
        data = reply.read()
        link.close()
        return reply.status, data

    base = f"/api/projects/{pid}"
    try:
        assert ask("HEAD", "/api/status") == (200, b"")
        listed = json.loads(ask("GET", "/api/projects")[1])[0]
        given = [f for b in work.store.get(pid)["findings"].values() for f in b.values()]
        assert (listed["checks"], listed["clear"]) == (
            len(given),
            sum(f["status"] == "FOUND" for f in given),
        )
        assert listed["checks"] > listed["clear"] > 0
        # Other websites and other computers are kept out
        assert ask("GET", base, Host="evil.example")[0] == 403
        assert ask("POST", f"{base}/prepare", X_BidVaLens="")[0] == 403
        assert ask("DELETE", base, X_BidVaLens="")[0] == 403
        assert ask("GET", "/..%2f..%2f.env")[0] in (403, 404)
        assert ask("GET", "/api/projects/..%2f..")[0] == 404

        def decide(kind, by="officer", **body):
            return ask("POST", f"{base}/decide", {"type": kind, "by": by, **body})[0]

        # Changing the AI's result needs a reason; points stay within their part; roles are kept apart
        change = {"bidder": "Birch Works", "criterion": "R02", "status": "GAP"}
        assert decide("finding", **change) == 400
        assert decide("finding", by="chair", **change, reason="No figure") == 400
        assert decide("finding", **change, reason="No figure") == 200
        points = {"bidder": "Alder Works", "group": 1}
        assert decide("points", **points, points=61) == 400

        # Clear results can be accepted together; the rest one by one
        findings = work.store.get(pid)["findings"]
        cells = [(b, c, f["status"]) for b, fs in findings.items() for c, f in fs.items()]
        clear = [{"bidder": b, "criterion": c} for b, c, s in cells if s == "FOUND"]
        assert decide("accept", items=[{"bidder": "Birch Works", "criterion": "R02"}]) == 400
        assert decide("accept", items=clear) == 200
        letter = {"bidder": "Birch Works", "items": ["R02"], "letter": "Please send it"}
        assert decide("reply", bidder="Birch Works", text="Early") == 400  # nothing was asked
        assert decide("letter", **letter) == 200
        assert decide("reply", bidder="Birch Works", text="Here it is") == 200
        assert work.store.get(pid)["findings"] == findings  # a reply changes no finding

        # Every price is sealed until the chair opens it, and a rejected bidder's price for good
        project = work.store.get(pid)
        price = {f["bidder"]: f["id"] for f in project["files"] if f["role"] == "price"}
        opened = {b: f"{base}/files/{i}" for b, i in price.items()}
        assert ask("GET", f"{opened['Alder Works']}/original")[0] == 403
        assert ask("POST", opened["Alder Works"], {"role": "read"})[0] == 400  # no relabelling
        for bidder, given in (("Alder Works", (55, 35)), ("Birch Works", (30, 5))):
            for group, value in enumerate(given, 1):
                assert decide("points", bidder=bidder, group=group, points=value) == 200
        results = {
            "Alder Works": {"qualifies": True},
            "Birch Works": {"qualifies": False, "reason": "35 points; 80 needed"},
        }
        assert decide("submit", results=results) == 400  # some results are still undecided
        for b, c, s in cells:
            if s != "FOUND" and (b, c) != ("Birch Works", "R02"):
                assert (
                    decide("finding", bidder=b, criterion=c, status="NOT_FOUND", reason="Read")
                    == 200
                )
        assert decide("submit", results={"Alder Works": {"qualifies": True}}) == 400  # no reason
        both = {**results, "Birch Works": {"qualifies": True}}
        assert decide("submit", results=both) == 400  # below the points needed
        assert decide("approve", by="chair") == 400  # nothing was sent
        assert decide("submit", results=results) == 200
        assert decide("points", **points, points=1) == 400  # the chair has it
        assert decide("return", by="chair", reason="Look at R02 again") == 200
        assert decide("points", **points, points=55) == 200
        assert decide("submit", results=results) == 200
        assert decide("open_prices", by="chair") == 400
        assert decide("approve") == 400  # the officer cannot approve
        assert decide("approve", by="chair") == 200
        assert ask("GET", f"{opened['Alder Works']}/original")[0] == 403  # approved, not opened
        assert ask("GET", f"{base}/prices")[0] == 400
        assert decide("open_prices", by="chair") == 200
        assert ask("GET", f"{opened['Alder Works']}/original")[1].startswith(b"%PDF")
        seen = json.loads(ask("GET", f"{base}/prices")[1])
        assert list(seen["files"]) == [price["Alder Works"]] and seen["rule"] is None
        for form in ("original", "text"):
            assert ask("GET", f"{opened['Birch Works']}/{form}")[0] == 403
        assert decide("points", **points, points=1) == 400

        # One settled price for each qualified bidder comes before the result, and the result is final
        settle = {"bidder": "Alder Works", "accepted": True, "value": 12, "unit": "lakh"}
        assert decide("award", by="chair", bidder="Alder Works", reason="Best") == 400
        assert decide("settle_price", by="chair", **settle) == 400  # no reason
        assert decide("settle_price", **settle, reason="Agreed") == 400  # not the officer
        other = settle | {"bidder": "Birch Works", "reason": "Agreed"}
        assert decide("settle_price", by="chair", **other) == 400  # did not qualify
        zero = settle | {"value": 0, "reason": "Agreed"}
        assert decide("settle_price", by="chair", **zero) == 400
        assert decide("settle_price", by="chair", **settle, reason="Agreed") == 200
        assert decide("award", by="chair", bidder="Birch Works", reason="Best") == 400
        assert decide("award", by="chair", bidder="Alder Works") == 400  # marks count here too
        assert decide("award", by="chair", bidder="Alder Works", reason="Best") == 200
        assert decide("settle_price", by="chair", **settle, reason="Again") == 400

        # A reset goes back to the files that were read, and says that it happened
        assert ask("POST", f"{base}/reset", {"by": "auditor"})[0] == 400
        assert ask("POST", f"{base}/reset", {"by": "chair"})[0] == 200
        again = work.store.get(pid)
        assert (again["findings"], again["criteria"], again["opened"]) == ({}, [], False)
        assert [f["pages"] for f in again["files"]] == [f["pages"] for f in project["files"]]
        assert [e["type"] for e in again["log"]] == ["reset"] and again["log"][0]["entries"] > 5
        assert ask("GET", f"{opened['Alder Works']}/original")[0] == 403  # sealed again

        # Deleting removes everything from the disk
        assert ask("DELETE", base)[0] == 200
        assert not (work.store.root / pid).exists()
    finally:
        web.shutdown()
        web.server_close()


def test_email_goes_to_one_typed_address_and_reads_only_the_other_side(monkeypatch):
    mail = Mail("bot@example.com", "key")
    calls = []
    messages = [{"from": "Bot <BOT@example.com>", "text": "our letter"}]

    def call(path, body=None):
        calls.append((path, body))
        return {"thread_id": "t-1", "messages": messages}

    monkeypatch.setattr(mail, "_call", call)
    for bad in ("", "nobody", "a@b.com, c@d.com", "a@b.com\nBcc: c@d.com", "A <a@b.com>"):
        with pytest.raises(ValueError):
            mail.send(bad, "s", "letter", "T1-B07")
    assert not calls
    out = mail.send(" a@b.com ", "Tender\nBcc: x", "letter", "T1-B07")
    assert (out["to"], out["thread"], out["ref"]) == ("a@b.com", "t-1", "T1-B07")
    assert re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", out["at"])
    sent = calls[0][1]
    assert sent["to"] == ["a@b.com"] and "\n" not in sent["subject"]
    assert sent["text"].startswith("THIS IS A TEST") and sent["text"].endswith("letter")

    assert mail.reply("t-1") is None
    messages.append(
        {
            "from": "Ann <a@b.com>",
            "text": "Yes > our letter",
            "extracted_text": " Yes ",
            "attachments": [{"filename": "x.pdf"}],
        }
    )
    assert mail.reply("t-1") == {"from": "a@b.com", "at": "", "text": "Yes", "files": ["x.pdf"]}
    with pytest.raises(ValueError):
        mail.reply("../../messages")

    # A new email counts only from the same address, with the letter's code in its subject
    messages[:] = [
        {"from": "c@d.com", "subject": "T1-B07", "message_id": "<1>"},
        {"from": "a@b.com", "subject": "Hello", "message_id": "<2>"},
    ]
    monkeypatch.setattr(
        mail,
        "_call",
        lambda path, body=None: (
            {"messages": [] if path.startswith("/threads") else messages}
            if "?" in path or path.startswith("/threads")
            else {"from": "a@b.com", "text": path}
        ),
    )
    assert mail.reply("t-1", "a@b.com", "T1-B07", "now") is None
    messages.append({"from": "a@b.com", "subject": "Re t1-b07", "message_id": "<3@x>"})
    assert mail.reply("t-1", "a@b.com", "T1-B07", "now")["text"] == "/messages/%3C3%40x%3E"
