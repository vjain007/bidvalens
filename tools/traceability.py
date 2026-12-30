"""List which automated tests cover each user story, from the story numbers in test titles.

python tools/traceability.py            # write docs/15-traceability.md
python tools/traceability.py --check    # fail if it is out of date or a must-have story has no test
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/15-traceability.md"
CODE = re.compile(r"US-(\d+)(?:\.\d+)?(?: to US-(\d+))?")


def stories():
    text = (ROOT / "docs/04-user-stories.md").read_text(encoding="utf-8")
    return re.findall(r"^\| (US-\d+) \| (.+?) \| (.+?) \|", text, re.MULTILINE)


def tests():
    found = {}
    files = [*ROOT.glob("app/tests/**/*.ts"), *ROOT.glob("pipeline/tests/test_*.py")]
    for path in sorted(files):
        for line in path.read_text(encoding="utf-8").splitlines():
            if not re.search(r"\b(test|describe)\(|# US-|// US-|\"\"\".*US-", line):
                continue
            for first, last in CODE.findall(line):
                for n in range(int(first), int(last or first) + 1):
                    found.setdefault(f"US-{n:02}", set()).add(
                        path.relative_to(ROOT).as_posix()
                    )
    return found


def main():
    found, rows, gaps = tests(), [], []
    for code, title, priority in stories():
        files = sorted(found.get(code, ()))
        if not files and priority in ("Must", "Should"):
            gaps.append(code)
        links = ", ".join(f"[{f.rsplit('/', 1)[1]}](../{f})" for f in files) or "None"
        rows.append(f"| {code} | {title} | {priority} | {links} |")
    text = (
        "# 15. Which test covers which story\n\n"
        "Made by `python tools/traceability.py` from the story numbers in test titles. Do not edit by hand.\n\n"
        "| Story | What it lets someone do | Priority | Tests |\n| --- | --- | --- | --- |\n"
        + "\n".join(rows)
        + "\n"
    )
    if gaps:
        sys.exit(f"No test for: {', '.join(gaps)}")
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
            sys.exit(
                "docs/15-traceability.md is out of date: run python tools/traceability.py"
            )
    else:
        OUT.write_text(text, encoding="utf-8", newline="\n")
    print(
        f"{len(rows)} stories, {sum(len(found.get(c, ())) > 0 for c, *_ in stories())} with tests"
    )


if __name__ == "__main__":
    main()
