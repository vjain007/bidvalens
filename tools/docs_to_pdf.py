"""Convert docs/*.md to docs-pdf/*.pdf using an installed Edge or Chrome.

Usage: python tools/docs_to_pdf.py [--all]
Only files changed since their last PDF are converted, unless --all is given.
Needs the markdown-it-py package, and internet access for files with Mermaid diagrams.
"""

import html
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from markdown_it import MarkdownIt

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs-pdf"
BROWSERS = [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "msedge",
    "google-chrome",
    "chromium",
]
MERMAID = (
    '<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>'
    "<script>mermaid.initialize({startOnLoad: true, theme: 'neutral'});</script>"
)
CSS = """
@page { size: A4; margin: 18mm 16mm;
  @bottom-center { content: counter(page) " / " counter(pages); font: 9pt "Segoe UI"; color: #666; } }
body { font: 10.5pt/1.5 "Segoe UI", "Noto Sans", sans-serif; color: #1d2430; }
h1 { font-size: 21pt; border-bottom: 2px solid #24507a; padding-bottom: 6px; }
h2 { font-size: 14.5pt; color: #24507a; margin-top: 22px; }
h1, h2, h3 { line-height: 1.25; break-after: avoid; }
table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 9.2pt; }
th, td { border: 1px solid #c8d0da; padding: 5px 7px; vertical-align: top; text-align: left;
  overflow-wrap: break-word; }
th { background: #e9eff5; }
tr { break-inside: avoid; }
code { font: 0.92em Consolas, monospace; background: #f1f3f6; padding: 0 3px; }
pre.mermaid { text-align: center; break-inside: avoid; background: none; }
pre.mermaid svg { max-width: 100%; max-height: 225mm; }
a { color: #24507a; }
"""


def to_html(source: Path) -> str:
    md = MarkdownIt("commonmark").enable("table")
    default_fence = md.renderer.rules["fence"]

    def fence(tokens, idx, options, env):
        if tokens[idx].info.strip() == "mermaid":
            return f'<pre class="mermaid">{html.escape(tokens[idx].content)}</pre>'
        return default_fence(tokens, idx, options, env)

    md.renderer.rules["fence"] = fence
    body = md.render(source.read_text(encoding="utf-8"))
    script = MERMAID if 'class="mermaid"' in body else ""
    return (
        f'<!doctype html><html lang="en"><meta charset="utf-8"><title>{source.stem}</title>'
        f"<style>{CSS}</style><body>{body}{script}</body></html>"
    )


def convert(source: Path, browser: str) -> str:
    target = OUT / f"{source.stem}.pdf"
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        page, made = Path(tmp) / "page.html", Path(tmp) / "out.pdf"
        page.write_text(to_html(source), encoding="utf-8")
        subprocess.run(
            [
                browser,
                "--headless",
                "--disable-gpu",
                "--no-first-run",
                "--no-pdf-header-footer",
                "--virtual-time-budget=15000",
                f"--user-data-dir={tmp}/profile",
                f"--print-to-pdf={made}",
                page.as_uri(),
            ],
            check=True,
            capture_output=True,
            timeout=90,
        )
        if not made.exists():
            raise RuntimeError(f"No PDF was produced for {source.name}")
        try:
            shutil.copyfile(made, target)
        except PermissionError:
            return f"{target.name}  SKIPPED: it is open in another program. Close it and run again."
    return f"{target.name}  {target.stat().st_size // 1024} KB"


def stale(source: Path) -> bool:
    target = OUT / f"{source.stem}.pdf"
    return not target.exists() or target.stat().st_mtime < source.stat().st_mtime


def main() -> None:
    browser = next((b for b in BROWSERS if Path(b).exists() or shutil.which(b)), None)
    if browser is None:
        sys.exit("Edge or Chrome was not found.")
    OUT.mkdir(exist_ok=True)
    sources = [
        s
        for s in sorted((ROOT / "docs").glob("*.md"))
        if "--all" in sys.argv or stale(s)
    ]
    if not sources:
        print("All PDFs are up to date.")
    with ThreadPoolExecutor(max_workers=3) as pool:
        for line in pool.map(lambda s: convert(s, browser), sources):
            print(line)


if __name__ == "__main__":
    main()
