"""Indian number, currency and date formats for printed documents."""

from datetime import date

ONES = [
    "Zero",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
]
TENS = ["_", "_", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]


def group(n: int) -> str:
    """1234567 -> 12,34,567"""
    sign, digits = ("-" if n < 0 else ""), str(abs(n))
    head, tail = digits[:-3], digits[-3:]
    parts = []
    while head:
        parts.insert(0, head[-2:])
        head = head[:-2]
    return sign + ",".join([*parts, tail])


def _below_hundred(n: int) -> str:
    if n < 20:
        return ONES[n]
    return TENS[n // 10] + (f" {ONES[n % 10]}" if n % 10 else "")


def words(n: int) -> str:
    """19200000 -> One Crore Ninety Two Lakh"""
    if n == 0:
        return "Zero"
    out = []
    for size, label in ((10**7, "Crore"), (10**5, "Lakh"), (1000, "Thousand"), (100, "Hundred")):
        count, n = divmod(n, size)
        if count:
            out.append(f"{words(count) if count > 99 else _below_hundred(count)} {label}")
    if n:
        out.append(_below_hundred(n))
    return " ".join(out)


def in_unit(n: int, unit: str) -> str:
    """Format rupees as whole rupees, lakh (2 places) or crore (4 places); negatives in brackets."""
    a = abs(n)
    if unit == "rupees":
        text = group(a)
    elif unit == "lakh":
        text = f"{group(a // 100_000)}.{a % 100_000 // 1000:02d}"
    else:
        text = f"{group(a // 10_000_000)}.{a % 10_000_000 // 1000:04d}"
    return f"({text})" if n < 0 else text


def day(d: date, style: int) -> str:
    if style == 0:
        return d.strftime("%d.%m.%Y")
    if style == 1:
        suffix = "th" if 10 <= d.day <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(d.day % 10, "th")
        return f"{d.day}{suffix} {d.strftime('%B %Y')}"
    if style == 2:
        return d.strftime("%d-%b-%Y")
    return d.strftime("%d/%m/%Y")
