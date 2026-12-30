"""Generate the synthetic data. Usage: python -m generate [--tender T1 T2] [--out DATA_DIR]"""

import argparse
import json
import os
import random
import shutil
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import yaml

from . import consultancy
from .bids import build_bid
from .labels import label_bid
from .scan import degrade
from .scenarios import BIDDERS
from .tender import build_tender

ROOT = Path(__file__).resolve().parents[2]


def load_config(tender="T1") -> dict:
    return yaml.safe_load((ROOT / f"data/config/{tender}.yaml").read_text(encoding="utf-8"))


def numbered():
    """Shuffle once so that bid numbers do not hint at the scenario."""
    order = list(BIDDERS)
    random.Random("bid-numbers-T1").shuffle(order)
    return [(i, f"B{i:02d}", b) for i, b in enumerate(order, 1)]


def write_bid(job):
    number, bid_id, bidder, out = job
    cfg = load_config()
    bid = build_bid(bidder, number, cfg)
    base = out / "generated/T1"
    for doc in bid.docs:
        data = degrade(doc.pdf, doc.scan, f"{bid_id}-{doc.file}") if doc.scan else doc.pdf
        _write(base / "bids" / bid_id / doc.file, data)
    for doc in bid.replies:
        _write(base / "replies" / bid_id / doc.file, doc.pdf)
    _write(base / "price-bids" / f"{bid_id}.pdf", bid.price.pdf)
    text = json.dumps(label_bid(bid, bid_id, cfg), indent=2, ensure_ascii=False)
    _write(out / "labels/T1" / f"{bid_id}.json", (text + "\n").encode())
    return bid_id, len(bid.docs)


def _write(path: Path, data: bytes):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def generate(out: Path, keys: set[str] | None = None, workers: int | None = None):
    for folder in ("generated/T1", "labels/T1"):
        shutil.rmtree(out / folder, ignore_errors=True)
    for name, data in build_tender(load_config()).items():
        _write(out / "generated/T1/tender" / name, data)
    jobs = [(n, i, b, out) for n, i, b in numbered() if keys is None or b.key in keys]
    register = [
        {"bid": i, "name": b.name} for _, i, b, _ in jobs
    ]  # what the tender portal would know
    text = json.dumps(register, indent=1, ensure_ascii=False) + "\n"
    _write(out / "generated/T1/register.json", text.encode())
    with ProcessPoolExecutor(max_workers=workers or max(2, (os.cpu_count() or 4) - 2)) as pool:
        return dict(pool.map(write_bid, jobs))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tender", nargs="+", choices=["T1", "T2"], default=["T1", "T2"])
    parser.add_argument("--out", type=Path, default=ROOT / "data")
    args = parser.parse_args()
    if "T1" in args.tender:
        done = generate(args.out)
        print(f"T1: {len(done)} bids, {sum(done.values())} documents")
    if "T2" in args.tender:
        for folder in ("generated/T2", "labels/T2"):
            shutil.rmtree(args.out / folder, ignore_errors=True)
        done = consultancy.write(args.out, load_config("T2"))
        print(f"T2: {len(done)} bids, {sum(done.values())} documents")
