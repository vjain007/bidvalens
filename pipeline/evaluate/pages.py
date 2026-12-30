"""Stages 1 and 2, ingest and OCR: turn a PDF into words with positions.

Pages with a text layer use it, but only words that can actually be seen. Other pages go
through Tesseract after straightening. Boxes are fractions of the original page.
"""

import csv
import hashlib
import io
import json
import math
import os
import shutil
import subprocess
import threading
from pathlib import Path

import pypdfium2 as pdfium
from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/cache/pages"
VERSION = "3"
MAX_SIDE = 7000  # pixels: an A2 sheet at 300 dpi. Larger drawings are read at a lower resolution
_PDFIUM = threading.Lock()  # the PDF library cannot be used by two threads at once
TESSERACT = (
    os.environ.get("TESSERACT")
    or shutil.which("tesseract")
    or "C:/Program Files/Tesseract-OCR/tesseract.exe"
)
TESSDATA = Path(
    os.environ.get("TESSDATA_DIR")
    or Path(os.environ.get("LOCALAPPDATA", "")) / "bidvalens/tessdata"
)


def _cached(data: bytes, cache: Path | None) -> Path:
    return (cache or CACHE) / f"{hashlib.sha256(VERSION.encode() + data).hexdigest()[:24]}.json"


def load(path: Path, cache: Path | None = None) -> list[dict]:
    data = path.read_bytes()
    cached = _cached(data, cache)
    if cached.exists():
        return json.loads(cached.read_text(encoding="utf-8"))
    pages = [read_page(page, i) for i, page in enumerate(pdfium.PdfDocument(data), 1)]
    _keep(cached, pages)
    return pages


def _keep(cached: Path, pages: list[dict]):
    cached.parent.mkdir(parents=True, exist_ok=True)
    cached.write_text(json.dumps(pages, ensure_ascii=False), encoding="utf-8")


def cached(path: Path, cache: Path) -> bool:
    return _cached(path.read_bytes(), cache).exists()


def save(path: Path, cache: Path, pages: list[dict]):
    """Store pages that were read one by one, where load() will find them."""
    _keep(_cached(path.read_bytes(), cache), pages)


def image_of(path: Path, number: int, dpi: int = 110) -> Image.Image:
    with _PDFIUM:
        return (
            pdfium.PdfDocument(path.read_bytes())[number - 1]
            .render(scale=dpi / 72)
            .to_pil()
            .convert("L")
        )


def read_page(page, number: int) -> dict:
    layer, hidden = page.get_textpage(), ""
    if layer.count_chars() > 40:
        words, hidden = _from_layer(page, layer)
        # If most of the layer does not match the picture, the layer is unreliable: read the picture instead.
        if len(words) >= len(hidden.split()):
            return {
                "page": number,
                "source": "text",
                "quality": 1.0,
                "words": words,
                "hidden": hidden,
            }
    words, seen = _from_ocr(page), hidden.split()
    if seen:  # keep the hidden layer for the safety check unless the scan shows the same words
        printed = {w["t"].lower() for w in words}
        if sum(t.lower() in printed for t in seen) >= len(seen) / 2:
            hidden = ""
    long = [w["c"] for w in words if len(w["t"]) > 2]
    quality = round(sum(long) / len(long), 3) if long else 0.0
    return {"page": number, "source": "ocr", "quality": quality, "words": words, "hidden": hidden}


def _from_layer(page, layer):
    width, height = page.get_size()
    scale = 2
    picture = page.render(scale=scale).to_pil().convert("L")
    words, hidden, current = [], [], None
    for i in range(layer.count_chars()):
        ch = layer.get_text_range(i, 1)
        if not ch.strip():
            current = None
            continue
        left, bottom, right, top = layer.get_charbox(i)
        if current and (
            abs(current["y1"] - (height - bottom)) > 4
            or left - current["x1"] > 6
            or left < current["x0"]
        ):
            current = None
        if current is None:
            current = {
                "t": "",
                "x0": left,
                "y0": height - top,
                "x1": right,
                "y1": height - bottom,
                "c": 1.0,
            }
            words.append(current)
        current["t"] += ch
        current["x1"] = max(current["x1"], right)
        current["y0"] = min(current["y0"], height - top)
        current["y1"] = max(current["y1"], height - bottom)
    seen = []
    for w in words:
        (seen if _visible(picture, w, scale) else hidden).append(w)
    _number_lines(seen)
    for w in seen:
        _to_fraction(w, width, height)
    return seen, " ".join(w["t"] for w in hidden)


def _visible(picture, w, scale):
    """True if something is drawn where the text layer says the word is. Off-page text is not visible."""
    left, top = max(0, int(w["x0"] * scale) - 1), max(0, int(w["y0"] * scale) - 1)
    right, bottom = (
        min(picture.width, int(w["x1"] * scale) + 2),
        min(picture.height, int(w["y1"] * scale) + 2),
    )
    if right <= left or bottom <= top:
        return False
    low, high = picture.crop((left, top, right, bottom)).getextrema()
    return high - low > 40


def _from_ocr(page):
    dpi = min(300, int(MAX_SIDE * 72 / max(page.get_size())))
    original = page.render(scale=dpi / 72).to_pil().convert("L")
    clean = ImageOps.autocontrast(original.filter(ImageFilter.GaussianBlur(1.2)), cutoff=(0.5, 25))
    angle = _tilt(clean)
    straight = clean.rotate(angle, resample=Image.BICUBIC, fillcolor=255)
    png = io.BytesIO()
    straight.save(png, "PNG", dpi=(dpi, dpi))
    command = [
        str(TESSERACT),
        "-",
        "-",
        "-l",
        "eng+hin",
        "--psm",
        "4",
        "--tessdata-dir",
        str(TESSDATA),
        "-c",
        "tessedit_create_tsv=1",
    ]
    out = subprocess.run(
        command,
        input=png.getvalue(),
        capture_output=True,
        check=True,
        env={**os.environ, "OMP_THREAD_LIMIT": "1"},
    )
    words = []
    for row in csv.DictReader(
        io.StringIO(out.stdout.decode("utf-8")), delimiter="\t", quoting=csv.QUOTE_NONE
    ):
        text = (row["text"] or "").strip()
        if row["level"] != "5" or not text:
            continue
        x, y, w, h = (int(row[k]) for k in ("left", "top", "width", "height"))
        words.append(
            {
                "t": text,
                "x0": x,
                "y0": y,
                "x1": x + w,
                "y1": y + h,
                "c": round(float(row["conf"]) / 100, 3),
            }
        )
    _number_lines(words)
    width, height = original.size
    for w in words:
        _rotate_back(w, angle, width, height)
        _to_fraction(w, width, height)
    return words


def _tilt(img) -> float:
    """Angle that makes text rows sharpest: straight lines give strong light and dark bands."""
    small = ImageOps.invert(img.resize((img.width // 4, img.height // 4)))

    def score(angle):
        rows = small.rotate(angle, resample=Image.BILINEAR, fillcolor=0).resize(
            (1, small.height), Image.BOX
        )
        values = rows.tobytes()
        return sum((a - b) ** 2 for a, b in zip(values, values[1:], strict=False))

    best = max((a / 2 for a in range(-7, 8)), key=score)
    return max((best + a / 8 for a in range(-4, 5)), key=score)


def _rotate_back(w, angle, width, height):
    a, cx, cy = math.radians(angle), width / 2, height / 2
    points = []
    for x, y in ((w["x0"], w["y0"]), (w["x1"], w["y0"]), (w["x0"], w["y1"]), (w["x1"], w["y1"])):
        dx, dy = x - cx, y - cy
        points.append(
            (cx + dx * math.cos(a) - dy * math.sin(a), cy + dx * math.sin(a) + dy * math.cos(a))
        )
    w["x0"], w["x1"] = min(p[0] for p in points), max(p[0] for p in points)
    w["y0"], w["y1"] = min(p[1] for p in points), max(p[1] for p in points)


def _to_fraction(w, width, height):
    for k, size in (("x0", width), ("x1", width), ("y0", height), ("y1", height)):
        w[k] = round(min(max(w[k] / size, 0), 1), 4)


def _number_lines(words):
    """Group words into rows by height on the page, so table rows stay together."""
    words.sort(key=lambda w: (w["y0"] + w["y1"]) / 2)
    line, middle = 0, None
    heights = sorted(w["y1"] - w["y0"] for w in words)
    typical = heights[len(heights) // 2] if heights else 1
    for w in words:
        y = (w["y0"] + w["y1"]) / 2
        if middle is None or y - middle > typical * 0.6:
            line, middle = line + 1, y
        w["l"] = line
    words.sort(key=lambda w: (w["l"], w["x0"]))
    for before, w in zip([None, *words], words, strict=False):
        w["gap"] = bool(before and before["l"] == w["l"] and w["x0"] - before["x1"] > typical * 1.3)


def lines(page: dict) -> list[str]:
    out: dict[int, str] = {}
    for w in page["words"]:
        joint = " | " if w["gap"] else " "
        out[w["l"]] = out[w["l"]] + joint + w["t"] if w["l"] in out else w["t"]
    return list(out.values())


def text(page: dict) -> str:
    return "\n".join(lines(page))
