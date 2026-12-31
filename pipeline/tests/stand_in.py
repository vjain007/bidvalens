"""A stand-in for the AI, so the upload flow can be tested free and offline.

`python tests/stand_in.py PORT FOLDER` runs the real program with it, for the browser test.
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

QUESTIONS = [
    "Number of years in business",
    "State your annual sales",
    "Attach a sample project plan",
]


class StandIn:
    """Knows three questions. Reads the text after each one, as a real answer would be read."""

    def __init__(self):
        self.spent, self.sent = 0.0, []

    def ask(self, system, body, schema, effort="low"):
        self.spent += 0.001
        self.sent.append(body)
        if "scheme" in schema["properties"]:
            return {
                "title": "Test services",
                "number": "250000009999",
                "due": "1 March 2026, 3 pm",
                "scheme": "points",
                "threshold": 80,
                "groups": [{"title": "Company", "points": 60}, {"title": "Plan", "points": 40}],
            }
        if "criteria" in schema["properties"]:
            page = int(re.search(r'number="(\d+)"', body).group(1))
            return {
                "criteria": [
                    {
                        "section": str(i),
                        "title": q,
                        "requirement": f"{q}.",
                        "kind": "judgement" if i == 3 else "fact",
                        "group": 2 if i == 3 else 1,
                        "quote": q,
                        "page": page,
                    }
                    for i, q in enumerate(QUESTIONS, 1)
                    if q in body
                ]
            }
        if "entries" in schema["properties"]:
            return {"entries": []}  # nothing repeats
        file, page = re.search(r'file="(\w+)" number="(\d+)"', body).groups()
        out = []
        for i, question in enumerate(QUESTIONS, 1):
            if f'"R{i:02d}"' not in body:
                continue
            answer = re.search(re.escape(question) + r"[:?. |]*([^\n]*)", body).group(1).strip()
            quote = f"{question} {answer}"
            if "invented" in answer:
                quote = "These words are not printed anywhere in the bid"
            out.append(
                {
                    "id": f"R{i:02d}",
                    "result": "answered" if answer else "not_answered",
                    "answer": answer,
                    "gap": "",
                    "evidence": [{"file": file, "page": int(page), "quote": quote}],
                }
            )
        return {"findings": out}


def bid_pdf(answers) -> bytes:
    import io

    from reportlab.pdfgen import canvas

    out = io.BytesIO()
    pdf = canvas.Canvas(out)
    lines = ["Request for Proposal 250000009999 for test services in the northern region office"]
    lines += [
        f"Clause {n}: every bidder must read this shared clause number {n} with care"
        for n in range(20)
    ]
    lines += [f"{q}: {a}" for q, a in zip(QUESTIONS, answers, strict=True)]
    lines += ["4. Insurance Requirements", "Bidder must affirm agreement with the insurance terms"]
    for i, line in enumerate(lines):
        pdf.drawString(50, 780 - 22 * i, line)
    pdf.save()
    return out.getvalue()


def bids_zip() -> bytes:
    """Two bidders in the layout that public sites use: a zip per bidder inside one folder."""
    import io
    import zipfile

    def pack(files):
        out = io.BytesIO()
        with zipfile.ZipFile(out, "w") as z:
            for name, content in files.items():
                z.writestr(name, content)
        return out.getvalue()

    one = {
        "Response.pdf": bid_pdf(["12 years", "5,40,000 rupees", "Enclosed as annexure two"]),
        "Schedule B Pricing.pdf": bid_pdf(["1", "2", "3"]),
        "Medical letter.pdf": b"private",
        "Thumbs.db": b"x",
    }
    two = {
        "Response.pdf": bid_pdf(["7 years", "invented figure", ""]),
        "Schedule B Pricing.pdf": bid_pdf(["4", "5", "6"]),
    }
    return pack(
        {"Test tender/Alder Works.zip": pack(one), "Test tender/Birch Works.zip": pack(two)}
    )


class StandInMail:
    """Sends nothing. The bidder's answer is there the second time someone looks."""

    ready = True
    inbox = "buyer@example.com"

    def __init__(self):
        self.looks = 0

    def send(self, to, subject, letter, ref):
        return {"to": to, "thread": "thread-1", "ref": ref, "at": "now", "inbox": self.inbox}

    def reply(self, thread, *_):
        self.looks += 1
        if self.looks < 2:
            return None
        return {
            "from": "bidder@example.com",
            "at": "2026-12-30T10:00:00Z",
            "text": "The accounts for that year are attached.",
            "files": ["accounts.pdf"],
        }


if __name__ == "__main__":
    from upload import server
    from upload.store import Store
    from upload.work import Work

    folder = Path(sys.argv[2])
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "bids.zip").write_bytes(bids_zip())
    from evaluate import adapter

    adapter.settings = (
        lambda: {  # the same on every computer: two choices are set up, the local one is not
            "MODEL_PROVIDER": "openai_compatible",
            "OPENAI_COMPATIBLE_API_KEY": "none",
            "OPEN_MODEL_BASE_URL": "https://host.example/v1",
            "OPEN_MODEL_API_KEY": "none",
            "OPEN_MODEL_NAME": "open-one",
            "OPEN_MODEL_PRICES": "0.15, 0.60",
        }
    )
    work = Work(Store(folder / "store"), lambda pid, limit: StandIn(), processes=1)
    server.make(work, int(sys.argv[1]), mail=StandInMail()).serve_forever()
