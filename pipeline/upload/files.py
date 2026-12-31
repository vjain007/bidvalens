"""Take in uploaded files: unpack zips safely, sort them by bidder, and turn each into pages of words."""

import io
import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path, PurePosixPath

import pypdfium2 as pdfium

from evaluate import pages

READABLE = {".pdf", ".docx", ".xlsx"}
JUNK = re.compile(r"(^|/)(thumbs\.db|\.ds_store|desktop\.ini|__macosx/.*)$|~tmp$|(^|/)~\$", re.I)
PRICE = re.compile(r"pric(e|ing)|commercial bid|financial bid|\bboq\b|rate schedule", re.I)
PRIVATE = re.compile(
    r"confidential|\bdd ?214|\bva\b.*(award|dis)|medical|disability|passport|aadhaa?r|bank statement",
    re.I,
)
# A bidder's mark at the start of a file name, such as BID-ABC-01_03_Certificate.pdf
BIDDER = re.compile(
    r"((?:bid|bidder|tenderer|vendor|supplier)[-. ]?(?:[a-z0-9]+[-. ])*?\d+)(?=[-_. ])", re.I
)
PART = re.compile(r"\b(vol|volume|part|form|cover|section|annex\w*|schedule|envelope)\b", re.I)
MAX_FILES, MAX_FILE, MAX_TOTAL = 2000, 200 * 2**20, 1024 * 2**20


class Refused(ValueError):
    """The upload cannot be accepted; the message is shown to the user."""


def unpack(data: bytes, depth=0, budget=None) -> list[tuple[str, bytes]]:
    """Every file in a zip, including zips inside it, as (path, content). Nothing is written to disk."""
    budget = budget if budget is not None else {"files": MAX_FILES, "bytes": MAX_TOTAL}
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise Refused("This zip file is damaged and cannot be opened") from None
    out = []
    for info in archive.infolist():
        name = info.filename.replace("\\", "/")
        if info.is_dir() or JUNK.search(name):
            continue
        if info.flag_bits & 1:
            raise Refused("This zip file has a password. Remove it and try again")
        budget["files"] -= 1
        budget["bytes"] -= info.file_size
        if budget["files"] < 0 or budget["bytes"] < 0 or info.file_size > MAX_FILE:
            raise Refused("This zip file is too large once unpacked")
        with archive.open(info) as f:
            content = f.read(info.file_size + 1)  # never trust the declared size
        if name.lower().endswith(".zip") and depth < 3:
            out += [(f"{name[:-4]}/{n}", c) for n, c in unpack(content, depth + 1, budget)]
        else:
            out.append((name, content))
    return out


def by_bidder(entries: list[tuple[str, bytes]], zip_name: str) -> list[tuple[str, str, bytes]]:
    """(bidder, file name, content). Each folder or inner zip is a bidder; otherwise the zip itself is."""
    parts = [[p for p in PurePosixPath(n).parts if p not in ("/", "..", ".")] for n, _ in entries]
    while parts and all(len(p) > 2 for p in parts) and len({p[0] for p in parts}) == 1:
        parts = [p[1:] for p in parts]
    whole = Path(zip_name).stem
    out = [
        (p[0] if len(p) > 1 else whole, p[-1], content)
        for p, (_, content) in zip(parts, entries, strict=True)
        if p
    ]
    if len({who for who, _, _ in out}) == 1:  # no folders: the names may still say who sent what
        marks = [BIDDER.match(name) for _, name, _ in out]
        if all(marks) and not any(PART.search(m[1]) for m in marks):
            named = [m[1].upper() for m in marks]
            if len(set(named)) > 1:
                return [(n, name, c) for n, (_, name, c) in zip(named, out, strict=True)]
    return out


def first_role(name: str) -> tuple[str, str]:
    """What to do with a file until the user says otherwise, judged from its name alone."""
    if Path(name).suffix.lower() not in READABLE:
        return "skip", "This file type cannot be read"
    name = re.sub(r"[_\W]+", " ", name)  # an underscore must not hide a word, as in Portal_BoQ
    if PRIVATE.search(name):
        return "skip", "May hold private personal information"
    if PRICE.search(name):
        return "price", "Looks like a price file"
    return "read", ""


def load(path: Path, cache: Path) -> list[dict]:
    kind = path.suffix.lower()
    if kind == ".docx":
        return _paged(_docx(path))
    if kind == ".xlsx":
        return _paged(_xlsx(path))
    return pages.load(path, cache)


def page_count(path: Path) -> int:
    with pages._PDFIUM:
        return len(pdfium.PdfDocument(path))


def _xml(archive, name):
    if archive.getinfo(name).file_size > MAX_FILE // 4:
        raise Refused("This Office file is too large once unpacked")
    data = archive.read(name)
    if b"<!DOCTYPE" in data or b"<!ENTITY" in data:
        raise Refused("This Office file contains unsafe content")
    return ET.fromstring(data)


def _tag(node):
    return node.tag.rsplit("}", 1)[-1]


def _docx(path) -> list[list[str]]:
    """Each line as a list of cells. Word files have no fixed pages, so they are cut every 45 lines."""
    body = _xml(zipfile.ZipFile(path), "word/document.xml")
    rows = []

    def words(node):
        return "".join(
            (n.text or "") if _tag(n) == "t" else " " if _tag(n) in ("tab", "br", "p") else ""
            for n in node.iter()
        ).strip()

    def walk(node):
        for child in node:
            if _tag(child) == "p":
                rows.append([words(child)])
            elif _tag(child) == "tr":
                rows.append([words(c) for c in child if _tag(c) == "tc"])
            else:
                walk(child)

    walk(body)
    return rows


def _xlsx(path) -> list[list[str]]:
    archive = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in archive.namelist():
        for item in _xml(archive, "xl/sharedStrings.xml"):
            shared.append("".join(n.text or "" for n in item.iter() if _tag(n) == "t"))
    rows = []
    sheets = sorted(
        n for n in archive.namelist() if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", n)
    )
    for sheet in sheets:
        for row in (n for n in _xml(archive, sheet).iter() if _tag(n) == "row"):
            cells = []
            for cell in row:
                value = "".join(n.text or "" for n in cell.iter() if _tag(n) in ("v", "t"))
                cells.append(shared[int(value)] if cell.get("t") == "s" and value else value)
            rows.append(cells)
    return rows


def _paged(rows, size=45):
    rows = [cells for r in rows if (cells := [c for c in r if c and c.strip()])]
    out = []
    for start in range(0, max(len(rows), 1), size):
        found = []
        for line, cells in enumerate(rows[start : start + size], 1):
            for i, cell in enumerate(cells):
                for j, word in enumerate(cell.split()):
                    found.append({"t": word, "l": line, "gap": i > 0 and j == 0, "c": 1.0})
        number = len(out) + 1
        out.append({"page": number, "source": "text", "quality": 1.0, "words": found, "hidden": ""})
    return out


def _clean(word):
    return re.sub(r"[\W_]+", "", word.lower())


def shared_text(documents: dict[str, dict[str, list[dict]]], size=5) -> tuple[str, list[dict]]:
    """Recover a tender form from the copies bidders filled in: keep only words several bidders share.

    documents: bidder -> file id -> pages. Returns the best copy's file id and its pages, answers removed.
    """

    def grams(found):
        words = [w for p in found for w in (_clean(x["t"]) for x in p["words"]) if w]
        rows = {" ".join(s) for p in found for _, s in _segments(p) if len(s) > 1}
        return {tuple(words[i : i + size]) for i in range(len(words) - size + 1)}, rows

    if len(documents) < 2:
        raise Refused("Finding the tender inside the bids needs at least two bidders")
    known = {b: {f: grams(p) for f, p in files.items()} for b, files in documents.items()}
    merged = {
        b: (set().union(*(g for g, _ in fs.values())), set().union(*(r for _, r in fs.values())))
        for b, fs in known.items()
        if fs
    }
    need = max(1, round((len(merged) - 1) / 2))

    def common(bidder, item, kind):
        return sum(item in merged[b][kind] for b in merged if b != bidder) >= need

    scored = [
        (sum(common(b, g, 0) for g in gs), b, f)
        for b, files in known.items()
        for f, (gs, _) in files.items()
    ]
    if not scored or max(scored)[0] < 100:
        raise Refused("The bids do not share a common form. Upload the tender document instead")
    _, bidder, best = max(scored)
    out = []
    for page in documents[bidder][best]:
        words = [w for w in page["words"] if _clean(w["t"])]
        keep = set()
        clean = [_clean(w["t"]) for w in words]
        for i in range(len(clean) - size + 1):
            if common(bidder, tuple(clean[i : i + size]), 0):
                keep.update(id(w) for w in words[i : i + size])
        for segment, text in _segments(page):
            if len(text) > 1 and common(bidder, " ".join(text), 1):
                keep.update(id(w) for w in segment)
        out.append({**page, "words": [w for w in page["words"] if id(w) in keep], "hidden": ""})
    return best, out


def _segments(page):
    """Runs of words with no wide gap, which in a form is one table cell on one line."""
    out, line = [], None
    for w in page["words"]:
        if w["l"] != line or w["gap"]:
            out.append([])
            line = w["l"]
        out[-1].append(w)
    return [(s, [c for w in s if (c := _clean(w["t"]))]) for s in out]


def wanted_words(quote: str) -> list[str]:
    return [c for w in quote.split() if (c := _clean(w))]


def _place(number: int, hit: list[dict]) -> dict:
    """The page, and the box around these words."""
    box = None
    if all("x0" in w for w in hit):
        box = [min(w[k] for w in hit) for k in ("x0", "y0")]
        box += [max(w[k] for w in hit) for k in ("x1", "y1")]
    return {"page": number, "box": box, "ocr": min(w["c"] for w in hit)}


def _in_a_row(page: dict, wanted: list[str]) -> list[dict] | None:
    """The words printed one straight after another, as in one row of a table."""
    words = [(c, w) for w in page["words"] if (c := _clean(w["t"]))]
    for i in range(len(words) - len(wanted) + 1):
        if [c for c, _ in words[i : i + len(wanted)]] == wanted:
            return [w for _, w in words[i : i + len(wanted)]]
    return None


def find_quote(found: dict[int, dict], cited: int, quote: str) -> dict | None:
    """Where a quote is printed, or None. Allows a table's other column between its words."""
    wanted = wanted_words(quote)
    if not wanted:
        return None
    order = [cited] + sorted((n for n in found if n != cited), key=lambda n: abs(n - cited))
    if len("".join(wanted)) < 12:
        order = order[:1]  # a short quote elsewhere may be a different item
    for number in order:
        if number in found and (hit := _on_page(found[number], wanted)):
            return _place(number, hit)
    return None


def find_answer(found: dict[int, dict], cited: int, quote: str) -> dict | None:
    """Like find_quote, but a question and its answer may be printed apart, as in a two-column form.

    Every piece must be printed on the same page, and a short one, such as "No" or a number, beside the longest.
    """
    if "|" not in quote and (place := find_quote(found, cited, quote)):
        return place
    row = wanted_words(quote.replace("|", " "))
    if len(row) > 1 and cited in found and (hit := _in_a_row(found[cited], row)):
        return _place(cited, hit)
    pieces = [p for p in re.split(r"\s*\|\s*|(?<=[?.:])\s+", quote) if _clean(p)]
    if not pieces:
        return None
    longest = max(pieces, key=lambda p: len(_clean(p)))
    place = find_quote(found, cited, longest)
    if not place:
        return None
    page = found[place["page"]]
    rows = [w["l"] for w in _on_page(page, wanted_words(longest))]
    beside = {
        **page,
        "words": [w for w in page["words"] if min(rows) - 1 <= w["l"] <= max(rows) + 1],
    }
    for piece in pieces:
        wanted = wanted_words(piece)
        if not _on_page(beside if len("".join(wanted)) < 12 else page, wanted):
            return None
    return place


def _on_page(page, wanted, reach=30):
    words = [(c, w) for w in page["words"] if (c := _clean(w["t"]))]
    best = None
    for start, (first, _) in enumerate(words):
        if first != wanted[0]:
            continue
        hit, at, missed = [words[start][1]], start, 0
        for target in wanted[1:]:
            step = next(
                (
                    k
                    for k in range(at + 1, min(at + 1 + reach, len(words)))
                    if words[k][0] == target
                ),
                None,
            )
            if step is None:
                missed += 1
                if any(ch.isdigit() for ch in target):
                    missed = len(wanted)  # a figure must match exactly
                continue
            hit.append(words[step][1])
            at = step
        spread = at - start
        close = missed <= len(wanted) * 0.1 and spread <= len(wanted) * 4 + 6
        if close and (best is None or spread < best[0]):
            best = (spread, hit)
    return best[1] if best else None
