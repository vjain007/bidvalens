"""Letterheads, signatures, seals and page furniture shared by all documents."""

import io
import math
import random
from dataclasses import dataclass, field
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Flowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from .numbers import group

FONTS = Path(__file__).parent / "fonts"
for name in ("NotoSans", "NotoSerif", "NotoSansDevanagari"):
    shapable = name.endswith("Devanagari")
    pdfmetrics.registerFont(TTFont(name, FONTS / f"{name}-Regular.ttf", shapable=shapable))
    pdfmetrics.registerFont(TTFont(f"{name}-Bold", FONTS / f"{name}-Bold.ttf", shapable=shapable))
    pdfmetrics.registerFontFamily(
        name, normal=name, bold=f"{name}-Bold", italic=name, boldItalic=f"{name}-Bold"
    )

# body font, bold font, rupee sign (the built-in PDF fonts have no rupee character)
FACES = [
    ("Helvetica", "Helvetica-Bold", "Rs. "),
    ("Times-Roman", "Times-Bold", "Rs. "),
    ("NotoSans", "NotoSans-Bold", "₹ "),
    ("NotoSerif", "NotoSerif-Bold", "₹ "),
]
INKS = ["#1f3a5f", "#7a1f1f", "#1d5c3f", "#4a2c6b", "#8a4b08", "#222222", "#0b5d73"]
MARK = "SAMPLE: synthetic document for a concept prototype. All names and numbers are invented."


@dataclass
class Look:
    """The house style of one organisation."""

    name: str
    lines: list[str]
    seed: str
    face: tuple = None
    ink: str = None
    head: int = None
    dates: int = None
    unit: str = None
    styles: dict = field(default_factory=dict)

    def __post_init__(self):
        rng = random.Random(f"look-{self.seed}")
        self.face = self.face or rng.choice(FACES)
        self.ink = self.ink or rng.choice(INKS)
        self.head = rng.randrange(5) if self.head is None else self.head
        self.dates = rng.randrange(4) if self.dates is None else self.dates
        self.unit = self.unit or rng.choice(["rupees", "lakh", "crore"])
        size = 9.5 if self.face[0].startswith("Noto") else 10.5
        base = dict(fontName=self.face[0], fontSize=size, leading=size * 1.42)
        self.styles = {
            "body": ParagraphStyle("body", **base, alignment=TA_JUSTIFY, spaceAfter=6),
            "left": ParagraphStyle("left", **base, spaceAfter=3),
            "right": ParagraphStyle("right", **base, alignment=TA_RIGHT, spaceAfter=6),
            "cell": ParagraphStyle(
                "cell", **{**base, "fontSize": size - 0.8, "leading": size * 1.25}
            ),
            "title": ParagraphStyle(
                "title",
                fontName=self.face[1],
                fontSize=size + 3,
                leading=(size + 3) * 1.3,
                alignment=TA_CENTER,
                spaceBefore=4,
                spaceAfter=10,
            ),
            "head": ParagraphStyle(
                "head",
                fontName=self.face[1],
                fontSize=size + 0.5,
                leading=size * 1.5,
                spaceBefore=6,
                spaceAfter=4,
            ),
        }

    def p(self, text, style="body"):
        return Paragraph(text, self.styles[style])

    def money(self, n):
        return f"{self.face[2]}{group(n)}"

    def table(self, rows, widths, header=True, numeric=()):
        """rows of strings; widths in mm"""
        cells = [[self.p(str(c), "cell") for c in row] for row in rows]
        for i, row in enumerate(rows):
            for c in numeric:
                style = ParagraphStyle("num", parent=self.styles["cell"], alignment=TA_RIGHT)
                cells[i][c] = Paragraph(str(row[c]), style)
        t = Table(cells, colWidths=[w * mm for w in widths], repeatRows=1 if header else 0)
        style = [
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#777777")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]
        if header:
            style.append(("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e8e8e8")))
        t.setStyle(TableStyle(style))
        return t


class Mark(Flowable):
    """Invisible marker that records the page on which a fact was printed."""

    def __init__(self, book, *facts):
        super().__init__()
        self.book, self.facts = book, facts
        self.width = self.height = 0

    def wrap(self, *_):
        return 0, 0

    def draw(self):
        for fact in self.facts:
            self.book.setdefault(fact, self.canv.getPageNumber())


class HiddenText(Flowable):
    """White, tiny text: invisible to a reader but present in the PDF."""

    def __init__(self, text):
        super().__init__()
        self.text = text

    def wrap(self, *_):
        return 0, 2

    def draw(self):
        self.canv.setFillColor(colors.white)
        self.canv.setFont("Helvetica", 2)
        self.canv.drawString(0, 0, self.text)


class Signature(Flowable):
    """A scribble, with an optional round seal beside it."""

    def __init__(self, seed, org, signed=True, seal=True, ink="#1b2f7a"):
        super().__init__()
        self.seed, self.org, self.signed, self.seal, self.ink = seed, org, signed, seal, ink
        self.width, self.height = 95 * mm, 27 * mm

    def draw(self):
        c, rng = self.canv, random.Random(f"sig-{self.seed}")
        if self.signed:
            c.setStrokeColor(colors.HexColor(self.ink))
            c.setLineWidth(1.1)
            path, x, y = c.beginPath(), 4 * mm, 10 * mm
            path.moveTo(x, y)
            for _ in range(rng.randint(5, 8)):
                nx = x + rng.uniform(4, 8) * mm
                ny = 10 * mm + rng.uniform(-5, 7) * mm
                path.curveTo(
                    x + rng.uniform(-3, 5) * mm,
                    y + rng.uniform(4, 13) * mm,
                    nx + rng.uniform(-5, 3) * mm,
                    ny - rng.uniform(3, 11) * mm,
                    nx,
                    ny,
                )
                x, y = nx, ny
            c.drawPath(path)
            c.line(6 * mm, 3 * mm, x + 5 * mm, 5 * mm)
        if self.seal:
            c.saveState()
            c.translate(80 * mm, 13 * mm)
            c.rotate(rng.uniform(-14, 14))
            c.setStrokeColor(colors.HexColor("#4b3f9e"))
            c.setFillColor(colors.HexColor("#4b3f9e"))
            c.setLineWidth(1)
            c.circle(0, 0, 12 * mm)
            c.circle(0, 0, 8 * mm)
            text = f"{self.org.split('(')[0].strip().upper()} * "
            c.setFont("Helvetica-Bold", 4.8)
            for i, ch in enumerate(text):
                angle = 90 - i * 360 / max(len(text), 34)
                c.saveState()
                c.rotate(angle - 90)
                c.drawCentredString(0, 9.1 * mm, ch)
                c.restoreState()
            c.setFont("Helvetica-Bold", 6)
            c.drawCentredString(0, 1, "SEAL")
            c.drawCentredString(0, -6, "SAMPLE")
            c.restoreState()


def sign(look, person, role, seed, signed=True, seal=True, prefix="For"):
    return KeepTogether(
        [
            Spacer(1, 4 * mm),
            look.p(f"{prefix} <b>{look.name}</b>", "left"),
            Signature(seed, look.name, signed, seal and signed),
            look.p(
                f"({person})<br/>{role}"
                if signed
                else "Name: ____________________<br/>Designation: ______________",
                "left",
            ),
        ]
    )


def _logo(c, look, x, y, s):
    rng = random.Random(f"logo-{look.seed}")
    c.setFillColor(colors.HexColor(look.ink))
    kind = rng.randrange(4)
    if kind == 0:
        c.circle(x + s / 2, y + s / 2, s / 2, stroke=0, fill=1)
        c.setFillColor(colors.white)
        c.rect(x + s * 0.3, y + s * 0.42, s * 0.4, s * 0.16, stroke=0, fill=1)
    elif kind == 1:
        for i in range(3):
            c.rect(x + i * s * 0.36, y, s * 0.26, s * (0.45 + 0.27 * i), stroke=0, fill=1)
    elif kind == 2:
        p = c.beginPath()
        for i in range(6):
            a = math.radians(60 * i + 30)
            pt = (x + s / 2 + s / 2 * math.cos(a), y + s / 2 + s / 2 * math.sin(a))
            (p.moveTo if i == 0 else p.lineTo)(*pt)
        p.close()
        c.drawPath(p, stroke=0, fill=1)
    else:
        p = c.beginPath()
        p.moveTo(x, y)
        p.lineTo(x + s, y)
        p.lineTo(x + s / 2, y + s)
        p.close()
        c.drawPath(p, stroke=0, fill=1)


def _furniture(look):
    def draw(c, doc):
        w, h = A4
        hindi = look.face[0].endswith("Devanagari")
        ink, bold, body = colors.HexColor(look.ink), look.face[1], look.face[0]
        c.saveState()
        c.setFillColor(ink)
        c.setStrokeColor(ink)
        top = h - 15 * mm
        if hindi:  # only paragraphs join Devanagari letters correctly
            for i, (text, font, size) in enumerate(
                [(look.name, bold, 15), (look.lines[0], body, 8)]
            ):
                style = ParagraphStyle(
                    "hi",
                    fontName=font,
                    fontSize=size,
                    leading=size * 1.6,
                    alignment=TA_CENTER,
                    textColor=ink,
                    shaping=1,
                )
                para = Paragraph(text, style)
                _, high = para.wrapOn(c, 170 * mm, 20 * mm)
                para.drawOn(c, 20 * mm, top + (5 - 7 * i) * mm - high)
        elif look.head in (0, 3):
            _logo(c, look, 20 * mm, top - 7 * mm, 12 * mm)
            c.setFillColor(ink)
            c.setFont(bold, 14)
            c.drawString(36 * mm, top, look.name)
            c.setFont(body, 7.5)
            for i, line in enumerate(look.lines):
                c.drawString(36 * mm, top - (4.5 + 3.6 * i) * mm, line)
        elif look.head in (1, 4):
            c.setFont(bold, 15)
            name = look.name if look.head == 1 else look.name.upper()
            c.drawCentredString(w / 2, top, name)
            c.setFont(body, 7.5)
            for i, line in enumerate(look.lines):
                c.drawCentredString(w / 2, top - (4.8 + 3.6 * i) * mm, line)
        else:
            c.rect(0, h - 6 * mm, w, 6 * mm, stroke=0, fill=1)
            c.setFont(bold, 14)
            c.drawRightString(w - 20 * mm, top, look.name)
            c.setFont(body, 7.5)
            for i, line in enumerate(look.lines):
                c.drawRightString(w - 20 * mm, top - (4.5 + 3.6 * i) * mm, line)
            _logo(c, look, 20 * mm, top - 8 * mm, 12 * mm)
        c.setLineWidth(1.4 if look.head in (3, 4) else 0.6)
        c.line(20 * mm, h - 33 * mm, w - 20 * mm, h - 33 * mm)
        c.setFillColor(colors.HexColor("#555555"))
        c.setFont("Helvetica", 6.5)
        c.drawString(20 * mm, 9 * mm, MARK)
        c.drawRightString(w - 20 * mm, 9 * mm, f"Page {doc.page}")
        c.restoreState()

    return draw


def render(look, story) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=38 * mm,
        bottomMargin=17 * mm,
        invariant=1,
        title="Document",
        author="",
        subject="",
        creator="",
    )
    draw = _furniture(look)
    doc.build(story, onFirstPage=draw, onLaterPages=draw)
    return buf.getvalue()
