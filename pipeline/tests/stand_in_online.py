"""`python tests/stand_in_online.py PORT FOLDER`: the free online version with a stand-in AI, for the browser test."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

if __name__ == "__main__":
    from stand_in import StandIn

    from evaluate import adapter
    from upload import server
    from upload.online import SAMPLES, Online

    adapter.settings = lambda: {
        "MODEL_PROVIDER": "openai_compatible",
        "OPENAI_COMPATIBLE_API_KEY": "none",
    }
    online = Online(Path(sys.argv[2]) / "online", "browser-test-code", 1.0, lambda *_: StandIn())
    online.samples = Path(sys.argv[2]) / "samples"
    online.samples.mkdir(exist_ok=True)
    for name in SAMPLES.values():
        (online.samples / name).write_bytes(b"sample")
    server.make(None, int(sys.argv[1]), online=online).serve_forever()
