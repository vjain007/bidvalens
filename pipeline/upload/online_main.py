"""python -m upload.online_main: the free online version. Settings come from the environment only.

INVITE_CODE          what visitors must enter (10 characters or more)
AI_DAILY_LIMIT       dollars all visitors together may spend in a day (default 1)
PORT                 set by the host
MODEL_PROVIDER, OPENAI_COMPATIBLE_*   as in .env.example
"""

import os
import tempfile
import threading
from pathlib import Path

from . import server
from .online import Online

if __name__ == "__main__":
    online = Online(
        Path(tempfile.gettempdir()) / "bidvalens-online",
        os.environ.get("INVITE_CODE", ""),
        float(os.environ.get("AI_DAILY_LIMIT", "1")),
    )
    threading.Thread(target=online.sweep, daemon=True).start()
    server.make(None, int(os.environ.get("PORT", "8080")), online=online).serve_forever()
