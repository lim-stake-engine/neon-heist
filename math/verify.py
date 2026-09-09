#!/usr/bin/env python3
"""Independent verifier for fixtures or published Neon Heist books."""

from __future__ import annotations

import argparse
import csv
import itertools
import json
import subprocess
from fractions import Fraction
from pathlib import Path

from engine import CAP, CONFIG, groups_for, verify_book


def read_books(path: Path):
    if path.suffix == ".zst":
        process = subprocess.Popen(["zstd", "-dc", str(path)], stdout=subprocess.PIPE, text=True)
        assert process.stdout is not None
        for line in process.stdout:
            if line.strip():
                yield json.loads(line)
        if process.wait() != 0:
            raise RuntimeError("zstd failed")
    else:
        with path.open(encoding="utf-8") as handle:
            for line in handle:
                if line.strip():
                    yield json.loads(line)


def verify_catalog(books_path: Path, weights_path: Path, cost: int) -> dict[str, str | int]:
    books = {}
    for book in read_books(books_path):
        verify_book(book)
        if book["id"] in books:
            raise ValueError("DUPLICATE_BOOK")
        books[book["id"]] = book
    total_weight = 0
    weighted_payout = 0
    rows = 0
    with weights_path.open(encoding="utf-8", newline="") as handle:
        for row in csv.reader(handle):
            if len(row) != 3:
                raise ValueError("CSV_SHAPE")
            simulation_id, weight, payout = map(int, row)
            if simulation_id not in books or books[simulation_id]["payoutMultiplier"] != payout or weight <= 0:
                raise ValueError("CSV_BOOK_MISMATCH")
            total_weight += weight
            weighted_payout += weight * payout
            rows += 1
    if rows != len(books):
        raise ValueError("CSV_BOOK_COUNT")
    rtp = Fraction(weighted_payout, total_weight * 100 * cost)
    return {"books": rows, "totalWeight": total_weight, "rtpFraction": f"{rtp.numerator}/{rtp.denominator}", "rtpPercent": f"{float(rtp) * 100:.8f}"}


def self_test() -> None:
    values = CONFIG["vaultValues"]
    count = 0
    for vaults in itertools.product(values, repeat=5):
        groups = groups_for(list(vaults))
        for group in groups:
            assert group.multiplier == sum(vaults[group.from_col:group.to_col + 1])
        count += 1
    assert count == 3125
    assert CAP == 2_000_000
    fixture = json.loads((Path(__file__).resolve().parent.parent / "tests/fixtures/rgs/authenticate-active.json").read_text(encoding="utf-8"))
    verify_book(fixture["round"]["state"])
    print(json.dumps({"selfTest": "PASS", "vaultStates": count, "fixtureBooks": 1}))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--books", type=Path)
    parser.add_argument("--weights", type=Path)
    parser.add_argument("--cost", type=int, default=1)
    args = parser.parse_args()
    if args.books or args.weights:
        if not args.books or not args.weights:
            parser.error("--books and --weights are required together")
        print(json.dumps(verify_catalog(args.books, args.weights, args.cost), indent=2))
    else:
        self_test()


if __name__ == "__main__":
    main()
