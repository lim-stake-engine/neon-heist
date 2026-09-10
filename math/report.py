#!/usr/bin/env python3
"""Produce exact weighted statistics from catalog CSV files."""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import subprocess
from fractions import Fraction
from pathlib import Path


from engine import resolve


def read_books(path: Path):
    process = subprocess.Popen(["zstd", "-dc", str(path)], stdout=subprocess.PIPE, text=True)
    assert process.stdout is not None
    for line in process.stdout:
        if line.strip(): yield json.loads(line)
    if process.wait() != 0: raise RuntimeError("zstd failed")


def report(path: Path, books_path: Path, cost: int) -> dict:
    rows = [(int(weight), int(payout)) for _, weight, payout in csv.reader(path.open(encoding="utf-8"))]
    weights_by_id = {int(simulation_id): int(weight) for simulation_id, weight, _ in csv.reader(path.open(encoding="utf-8"))}
    weighted_key_contribution = 0
    weighted_bonus_contribution = 0
    bonus_weight = 0
    natural3_weight = 0
    contribution_cache: dict[bytes, tuple[int, int, bool, bool]] = {}
    for book in read_books(books_path):
        weight = weights_by_id[book["id"]]
        digest = hashlib.sha256(json.dumps(book["events"], sort_keys=True, separators=(",", ":")).encode()).digest()
        cached = contribution_cache.get(digest)
        if cached is None:
            total_before = 0
            key_contribution = 0
            for event in book["events"]:
                if event["type"] != "spin_result": continue
                counterfactual = resolve(event["rawGrid"], event["vaultBefore"], total_before, apply_keys=False)
                key_contribution += event["spinCreditedX100"] - counterfactual["spinCreditedX100"]
                total_before = event["totalPayoutX100"]
            has_bonus = any(event["type"] == "bonus_start" for event in book["events"])
            natural3 = any(event["type"] == "bonus_start" and event["source"] == "scatter" and event["awarded"] == 8 for event in book["events"])
            bonus_contribution = next((event["bonusPayoutX100"] for event in book["events"] if event["type"] == "bonus_end"), 0)
            cached = (key_contribution, bonus_contribution, has_bonus, natural3)
            contribution_cache[digest] = cached
        key_contribution, bonus_contribution, has_bonus, natural3 = cached
        weighted_key_contribution += weight * key_contribution
        weighted_bonus_contribution += weight * bonus_contribution
        bonus_weight += weight if has_bonus else 0
        natural3_weight += weight if natural3 else 0
    total_weight = sum(weight for weight, _ in rows)
    weighted = sum(weight * payout for weight, payout in rows)
    mean_x100 = Fraction(weighted, total_weight)
    rtp = mean_x100 / (100 * cost)
    second = Fraction(sum(weight * payout * payout for weight, payout in rows), total_weight * 10_000 * cost * cost)
    variance = second - rtp * rtp
    ordered = sorted(rows, key=lambda row: row[1])
    def probability(predicate): return Fraction(sum(weight for weight, payout in rows if predicate(payout)), total_weight)
    def quantile(q: Fraction):
        threshold = q * total_weight; running = 0
        for weight, payout in ordered:
            running += weight
            if running >= threshold: return payout / 100 / cost
        return ordered[-1][1] / 100 / cost
    result = {
        "status": "DRAFT_NOT_FOR_PUBLICATION",
        "books": len(rows), "totalWeight": total_weight,
        "rtpPercent": float(rtp * 100), "meanPayoutB": float(mean_x100 / 100),
        "sdInModeCost": math.sqrt(float(max(variance, 0))),
        "hitRatePercent": float(probability(lambda p: p > 0) * 100),
        "profitRatePercent": float(probability(lambda p: p > cost * 100) * 100),
        "p0Percent": float(probability(lambda p: p == 0) * 100),
        "capRate": str(probability(lambda p: p == 2_000_000)),
        "meanKeyContributionB": float(Fraction(weighted_key_contribution, total_weight * 100)),
        "quantiles": {name: quantile(q) for name, q in (("p50", Fraction(1,2)), ("p90", Fraction(9,10)), ("p95", Fraction(95,100)), ("p99", Fraction(99,100)), ("p999", Fraction(999,1000)))}
    }
    if cost == 1:
        result["naturalBlackoutRate"] = str(Fraction(bonus_weight, total_weight))
        result["naturalThreeScatterRate"] = str(Fraction(natural3_weight, total_weight))
        result["bonusRtpContributionPercentagePoints"] = float(Fraction(weighted_bonus_contribution, total_weight))
    else:
        result["distributionB"] = {
            "below20Percent": float(probability(lambda p: p < 2_000) * 100),
            "below100Percent": float(probability(lambda p: p < 10_000) * 100),
            "above200Percent": float(probability(lambda p: p > 20_000) * 100),
            "zeroPercent": float(probability(lambda p: p == 0) * 100),
        }
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dir", type=Path, default=Path("math/output/draft"))
    args = parser.parse_args()
    result = {
        "base": report(args.dir / "lookUpTable_base_0.csv", args.dir / "books_base.jsonl.zst", 1),
        "bonus": report(args.dir / "lookUpTable_bonus_0.csv", args.dir / "books_bonus.jsonl.zst", 100),
    }
    (args.dir / "math-report.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__": main()
