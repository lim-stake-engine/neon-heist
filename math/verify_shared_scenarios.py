#!/usr/bin/env python3
"""Prove the exact normalized natural-3/purchase shared-kernel distribution."""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
from collections import defaultdict
from fractions import Fraction
from pathlib import Path

from verify import read_books


def bonus_start(book: dict) -> dict | None:
    return next((event for event in book["events"] if event["type"] == "bonus_start"), None)


def bonus_grids(book: dict) -> list[list[list[str]]]:
    return [event["rawGrid"] for event in book["events"] if event["type"] == "spin_result" and event["phase"] == "bonus"]


def capped(book: dict) -> bool:
    return book["events"][-1]["stopReason"] == "cap"


def weights(path: Path) -> dict[int, int]:
    return {int(book_id): int(weight) for book_id, weight, _payout in csv.reader(path.open(encoding="utf-8"))}


def fraction_text(value: Fraction) -> str:
    return f"{value.numerator}/{value.denominator}"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dir", type=Path, default=Path("math/output/draft"))
    args = parser.parse_args()

    kernel = {item["scenarioId"]: item for item in read_books(args.dir / "shared_kernel.jsonl.zst")}
    if not kernel:
        raise ValueError("EMPTY_SHARED_KERNEL")
    kernel_unit_total = sum(item["integerWeightUnits"] for item in kernel.values())
    base_weights = weights(args.dir / "lookUpTable_base_0.csv")
    bonus_weights = weights(args.dir / "lookUpTable_bonus_0.csv")
    natural_by_scenario: dict[str, int] = defaultdict(int)
    purchase_by_scenario: dict[str, int] = defaultdict(int)
    natural_entries = purchase_entries = natural_censored = purchase_censored = 0
    base_cap_weight = purchase_cap_weight = 0

    def check_raw_prefix(book: dict, shared_id: str, is_capped: bool) -> None:
        actual = bonus_grids(book)
        canonical = kernel[shared_id]["rawGrids"]
        if actual != canonical[:len(actual)]:
            raise ValueError("UNCAPPED_SCENARIO_DRIFT")
        if not is_capped and len(actual) != len(canonical):
            raise ValueError("UNCAPPED_SCENARIO_TRUNCATED")

    for book in read_books(args.dir / "books_base.jsonl.zst"):
        if capped(book):
            base_cap_weight += base_weights[book["id"]]
        start = bonus_start(book)
        if not start or start["source"] != "scatter" or start["awarded"] != 8:
            continue
        shared_id = start["bonusScenarioId"]
        if shared_id not in kernel:
            raise ValueError("NATURAL_SCENARIO_OUTSIDE_KERNEL")
        is_capped = capped(book)
        check_raw_prefix(book, shared_id, is_capped)
        natural_by_scenario[shared_id] += base_weights[book["id"]]
        natural_entries += 1
        natural_censored += is_capped

    for book in read_books(args.dir / "books_bonus.jsonl.zst"):
        start = bonus_start(book)
        if not start or start["source"] != "purchase" or start["awarded"] != 8:
            raise ValueError("PURCHASE_SCENARIO_MISSING")
        shared_id = start["bonusScenarioId"]
        if shared_id not in kernel:
            raise ValueError("PURCHASE_SCENARIO_OUTSIDE_KERNEL")
        is_capped = capped(book)
        if is_capped:
            purchase_cap_weight += bonus_weights[book["id"]]
        check_raw_prefix(book, shared_id, is_capped)
        purchase_by_scenario[shared_id] += bonus_weights[book["id"]]
        purchase_entries += 1
        purchase_censored += is_capped

    support = set(kernel)
    if set(natural_by_scenario) != support or set(purchase_by_scenario) != support:
        raise ValueError("SHARED_SUPPORT_DRIFT")
    natural_total = sum(natural_by_scenario.values())
    purchase_total = sum(purchase_by_scenario.values())
    normalized: dict[str, str] = {}
    for shared_id in sorted(support):
        natural_q = Fraction(natural_by_scenario[shared_id], natural_total)
        purchase_q = Fraction(purchase_by_scenario[shared_id], purchase_total)
        kernel_q = Fraction(kernel[shared_id]["integerWeightUnits"], kernel_unit_total)
        if natural_q != purchase_q or purchase_q != kernel_q:
            raise ValueError(f"NORMALIZED_WEIGHT_DRIFT:{shared_id}")
        normalized[shared_id] = fraction_text(kernel_q)

    distribution_bytes = json.dumps(normalized, sort_keys=True, separators=(",", ":")).encode()
    retrigger_scenarios = sum(item["uncappedSpinCount"] > item["initialAwarded"] for item in kernel.values())
    base_total = sum(base_weights.values())
    actual_base_cap = Fraction(base_cap_weight, base_total)
    actual_purchase_cap = Fraction(purchase_cap_weight, purchase_total)
    result = {
        "status": "PASS",
        "proof": "exact Fraction equality for every scenario",
        "supportScenarios": len(support),
        "kernelIntegerWeightTotal": kernel_unit_total,
        "normalizedDistributionSha256": hashlib.sha256(distribution_bytes).hexdigest(),
        "naturalThree": {"entries": natural_entries, "totalWeight": natural_total, "censoredByCap": natural_censored},
        "purchase": {"entries": purchase_entries, "totalWeight": purchase_total, "censoredByCap": purchase_censored},
        "retriggerScenarios": retrigger_scenarios,
        "conditionalCapWitnessProbability": normalized["shared-0000"],
        "targetCompatibility": {
            "baseCapObserved": fraction_text(actual_base_cap),
            "baseGuide": "between 1/5000000 and 1/1000000",
            "baseWithinGuide": Fraction(1, 5_000_000) <= actual_base_cap <= Fraction(1, 1_000_000),
            "purchaseCapObserved": fraction_text(actual_purchase_cap),
            "purchaseGuide": "between 1/50000 and 1/10000",
            "purchaseWithinGuide": Fraction(1, 50_000) <= actual_purchase_cap <= Fraction(1, 10_000),
        },
        "comparison": "full canonical rawGrid sequence including retriggers; capped books checked as canonical prefixes",
    }
    (args.dir / "shared-scenario-report.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
