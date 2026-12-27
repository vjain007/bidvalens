"""python -m upload: test your own tender on this computer. Opens http://localhost:4180/upload/"""

import argparse
import contextlib
import webbrowser
from pathlib import Path

from . import server
from .store import DEFAULT, Store
from .work import Work

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4180)
    parser.add_argument("--folder", type=Path, default=DEFAULT, help="where uploads are kept")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    running = server.make(Work(Store(args.folder)), args.port)
    address = f"http://localhost:{args.port}/upload/"
    print(
        f"BidVaLens is running at {address}\nUploads are kept in {args.folder}\nPress Ctrl+C to stop.",
        flush=True,
    )
    if not args.no_browser:
        webbrowser.open(address)
    with contextlib.suppress(KeyboardInterrupt):
        running.serve_forever()
