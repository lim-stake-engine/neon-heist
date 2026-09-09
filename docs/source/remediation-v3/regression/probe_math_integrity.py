#!/usr/bin/env python3
"""Three negative regression tests discovered in the Neon Heist audit.

Run: python3 probe_math_integrity.py --repo /path/to/neon-heist
All three FAIL on commit d1787c3. Their expected behaviour is REJECTION.
No network calls and no real-money actions. Temporary fixture files are removed.
"""
from __future__ import annotations

import argparse
import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--repo", required=True, type=Path)
args, remaining = parser.parse_known_args()
repo = args.repo.resolve()
sys.path.insert(0, str(repo / "math"))

from generate_catalog import generate_book  # noqa: E402
from verify import verify_book, verify_catalog  # noqa: E402


def non_bonus_zero_book() -> dict:
    for book_id in range(2, 1002):
        book = generate_book("base", book_id)
        spin = book["events"][1]
        if (book["payoutMultiplier"] == 0
                and spin["vaultAfter"] == [0] * 5
                and not any(e["type"] == "bonus_start" for e in book["events"])):
            verify_book(book)  # Positive setup control.
            return book
    raise RuntimeError("No suitable valid sample; supply an equivalent legal golden fixture")


class MathIntegrityRegression(unittest.TestCase):
    def test_rejects_two_base_spins_in_one_paid_round(self) -> None:
        book = copy.deepcopy(non_bonus_zero_book())
        book["events"].insert(2, copy.deepcopy(book["events"][1]))
        for index, event in enumerate(book["events"]):
            event["index"] = index
        with self.assertRaises((ValueError, AssertionError)):
            verify_book(book)

    def test_rejects_natural_bonus_without_trigger(self) -> None:
        book = generate_book("bonus", 2)
        verify_book(book)  # Positive setup control.
        book["events"][0]["mode"] = "base"
        book["events"][0]["costMultiplier"] = 1
        book["events"][1]["source"] = "scatter"
        with self.assertRaises((ValueError, AssertionError)):
            verify_book(book)

    def test_rejects_duplicate_csv_id_and_missing_weight(self) -> None:
        first = copy.deepcopy(non_bonus_zero_book())
        second = copy.deepcopy(first)
        first["id"], second["id"] = 101, 102
        with tempfile.TemporaryDirectory(prefix="nh-audit-") as directory:
            root = Path(directory)
            books, weights = root / "books.jsonl", root / "weights.csv"
            books.write_text(json.dumps(first) + "\n" + json.dumps(second) + "\n", encoding="utf-8")
            weights.write_text("101,1,0\n102,1,0\n", encoding="utf-8")
            verify_catalog(books, weights, 1)  # Positive setup control.
            weights.write_text("101,1,0\n101,1,0\n", encoding="utf-8")
            with self.assertRaises((ValueError, AssertionError)):
                verify_catalog(books, weights, 1)


if __name__ == "__main__":
    unittest.main(argv=[sys.argv[0], *remaining])
