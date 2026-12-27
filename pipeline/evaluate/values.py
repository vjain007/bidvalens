"""Exact conversion of printed text to numbers and dates, and matching text to the page.

Written separately from the generator on purpose: sharing code could hide a shared mistake.
"""

import re
from datetime import date
from difflib import SequenceMatcher

UNITS = {"rupees": 1, "lakh": 100_000, "crore": 10_000_000}
SMALL = {
    w: i
    for i, w in enumerate(
        [
            "zero",
            "one",
            "two",
            "three",
            "four",
            "five",
            "six",
            "seven",
            "eight",
            "nine",
            "ten",
            "eleven",
            "twelve",
            "thirteen",
            "fourteen",
            "fifteen",
            "sixteen",
            "seventeen",
            "eighteen",
            "nineteen",
        ]
    )
} | {
    w: 10 * i
    for i, w in enumerate(
        ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"], 2
    )
}
SCALE = {"hundred": 100, "thousand": 1000, "lakh": 100_000, "lac": 100_000, "crore": 10_000_000}
MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]


def from_words(text: str) -> int | None:
    total = part = found = 0
    for w in re.findall(r"[a-z]+", text.lower()):
        w = w.removesuffix("s") if w in ("lakhs", "crores", "lacs") else w
        if w in SMALL:
            part, found = part + SMALL[w], 1
        elif w == "hundred" and part:
            part *= 100
        elif w in SCALE and part:
            total, part = total + part * SCALE[w], 0
    return total + part if found else None


def money(raw: str, unit: str | None) -> int | None:
    """Rupees as a whole number, or None if the text is not a well-formed amount."""
    text = raw.strip()
    low = text.lower()
    for word in ("crore", "lakh"):
        if word in low and re.search(r"\d", low):
            unit = word
    match = re.search(r"\d[\d,]*(?:\.\d+)?", text)
    if not match:
        n = from_words(text)
        return -n if n and "minus" in low else n
    number = match.group()
    whole, _, decimals = number.partition(".")
    if "," in whole and not re.fullmatch(r"\d{1,2}(,\d{2})*,\d{3}", whole):
        return None  # not Indian grouping: usually a misread rupee sign or digit
    if unit in ("lakh", "crore") and not decimals and len(whole.replace(",", "")) > 4:
        return None  # the decimal point was lost
    if unit in ("lakh", "crore") and decimals and len(decimals) != {"lakh": 2, "crore": 4}[unit]:
        return None  # a digit was lost or gained
    value = round(
        float(whole.replace(",", "") + "." + (decimals or "0")) * UNITS.get(unit or "rupees", 1)
    )
    negative = "(" in text[: match.start()] or "-" in text[: match.start()] or "minus" in low
    return -value if negative else value


def quantity(raw: str) -> int | None:
    if re.search(r"\d\s*[.;:]\s*\d", raw):
        return None  # quantities are whole numbers, so this is a misread comma
    match = re.search(r"\d[\d,]*", raw)
    return int(match.group().replace(",", "")) if match else None


def closest(raw: str, options: tuple[str, ...]) -> str | None:
    """The one option a possibly misread word stands for, or None if that is not clear."""
    words = [plain(w) for w in raw.split()]
    found = [o for o in options if any(SequenceMatcher(None, w, o).ratio() >= 0.75 for w in words)]
    return found[0] if len(found) == 1 else None


def percent(raw: str) -> int | None:
    match = re.search(r"(\d{1,3})(?:\.\d+)?\s*(?:%|per)", raw) or re.search(r"\b(\d{1,3})\b", raw)
    return int(match.group(1)) if match and int(match.group(1)) <= 100 else None


def day(raw: str) -> date | None:
    text = raw.lower()
    try:
        if m := re.search(r"(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})", text):
            return date(int(m[3]), int(m[2]), int(m[1]))
        if m := re.search(
            r"(\d{1,2})\s*(?:st|nd|rd|th)?[\s-]*([a-z]{3})[a-z]*[\s,-]*(\d{4})", text
        ):
            return date(int(m[3]), MONTHS.index(m[2]) + 1, int(m[1]))
    except ValueError:
        return None
    return None


def year(raw: str | None) -> str | None:
    """Any wording of a financial year -> 2024-25"""
    if not raw:
        return None
    if m := re.search(r"(20\d\d)\s*[-/–]\s*(?:20)?(\d\d)", raw):
        return f"{m[1]}-{m[2]}" if (int(m[1]) + 1) % 100 == int(m[2]) else None
    if (d := day(raw)) and d.month == 3:
        return f"{d.year - 1}-{d.year % 100:02d}"
    return None


def plain(text: str) -> str:
    return re.sub(r"[\W_]+", "", text.lower())


def locate(page: dict, raw: str) -> dict | None:
    """Find the quoted text on the page. `exact` means every letter and digit matched."""
    target = plain(raw)
    if not target:
        return None
    words, best = page["words"], (0.0, None)
    for i in range(len(words)):
        joined = ""
        for j in range(i, min(i + 40, len(words))):
            joined += plain(words[j]["t"])
            if len(joined) < len(target) * 0.75:
                continue
            if joined == target:
                return _box(words[i : j + 1], True)
            if len(joined) > len(target) * 1.3:
                break
            if abs(len(joined) - len(target)) <= 3 and len(target) < 60:
                ratio = SequenceMatcher(None, joined, target, autojunk=False).ratio()
                if ratio > best[0]:
                    best = (ratio, (i, j + 1))
    if best[0] >= 0.72:
        return _box(words[best[1][0] : best[1][1]], False)
    return None


def locate_near(pages: dict[int, dict], cited: int, raw: str) -> tuple[int, dict] | None:
    """Find the text on the cited page, else on the only other page that has it exactly.

    Models sometimes cite the number printed on the page instead of the page's place in the file.
    """
    if cited in pages and (place := locate(pages[cited], raw)):
        return cited, place
    if len(plain(raw)) < 5:
        return None  # too short to be sure it is the same item
    exact = [
        (n, place) for n, page in pages.items() if (place := locate(page, raw)) and place["exact"]
    ]
    return exact[0] if len(exact) == 1 else None


def _box(words, exact):
    return {
        "exact": exact,
        "box": [
            min(w["x0"] for w in words),
            min(w["y0"] for w in words),
            max(w["x1"] for w in words),
            max(w["y1"] for w in words),
        ],
        "ocr": round(min(w["c"] for w in words), 3),
    }
