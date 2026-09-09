#!/usr/bin/env python3
"""Generate deterministic engineering catalogs; weights remain DRAFT until platform calibration."""

from __future__ import annotations

import argparse
import csv
import json
import math
import random
import subprocess
from pathlib import Path

from engine import CAP, CONFIG, ORDINARY, resolve


MATH_VERSION = "0.1.0-draft"
SEED = 0x4E454F4E
ORDINARY_WEIGHTS = (4, 7, 9, 12, 16, 18, 20, 22)


def raw_grid(rng: random.Random, phase: str) -> list[list[str]]:
    grid = [[rng.choices(ORDINARY, ORDINARY_WEIGHTS, k=1)[0] for _ in range(4)] for _ in range(5)]
    scatter_p = 0.07
    key_p = 0.025 if phase == "base" else 0.02
    for column in grid:
        scatter_row = rng.randrange(4) if rng.random() < scatter_p else None
        key_row = rng.randrange(4) if rng.random() < key_p else None
        if key_row == scatter_row:
            key_row = (key_row + 1) % 4 if key_row is not None else None
        if scatter_row is not None:
            column[scatter_row] = "S"
        if key_row is not None:
            column[key_row] = "K"
    return grid


def spin_event(index: int, phase: str, spin_index: int, grid: list[list[str]], vaults: list[int], total: int, counters: dict | None):
    result = resolve(grid, vaults, total)
    event = {"index": index, "type": "spin_result", "phase": phase, "spinIndex": spin_index, "rawGrid": grid, "vaultBefore": vaults, **result, "counters": counters}
    return event


def append_bonus(events: list[dict], rng: random.Random, awarded: int, source: str, total: int, scenario_id: str) -> int:
    index = len(events)
    vaults = [0, 0, 2, 0, 0]
    events.append({"index": index, "type": "bonus_start", "source": source, "awarded": awarded, "vaults": vaults, "bonusScenarioId": scenario_id})
    played = 0
    remaining = awarded
    bonus_start_total = total
    while remaining > 0 and total < CAP:
        played += 1
        remaining -= 1
        grid = raw_grid(rng, "bonus")
        preview = resolve(grid, vaults, total)
        counters = {"played": played, "awarded": awarded, "remaining": remaining}
        event = spin_event(len(events), "bonus", played, grid, vaults, total, counters)
        events.append(event)
        vaults = event["vaultAfter"]
        total = event["totalPayoutX100"]
        if total == CAP:
            events.append({"index": len(events), "type": "cap_reached", "totalPayoutX100": CAP, "forfeitedSpins": remaining})
            break
        scatter_count = len(preview["scatterPositions"])
        if scatter_count >= 2:
            added = min(2, 20 - awarded)
            awarded += added
            remaining += added
            events.append({"index": len(events), "type": "bonus_extend", "scatterCount": scatter_count, "added": added, "awardedAfter": awarded, "remainingAfter": remaining})
    events.append({"index": len(events), "type": "bonus_end", "played": played, "bonusPayoutX100": total - bonus_start_total, "reason": "cap" if total == CAP else "complete"})
    return total


def cap_grid(with_keys: bool) -> list[list[str]]:
    symbols = ("H1", "H2", "H3", "H4", "L1")
    return [["K" if with_keys else symbol, "H2", "L3", "L4"] for symbol in symbols]


def append_forced_cap_bonus(events: list[dict], source: str, total: int, scenario_id: str) -> int:
    vaults = [0, 0, 2, 0, 0]
    awarded = remaining = 8
    events.append({"index": len(events), "type": "bonus_start", "source": source, "awarded": awarded, "vaults": vaults, "bonusScenarioId": scenario_id})
    played = 0
    bonus_start_total = total
    while total < CAP:
        played += 1
        remaining -= 1
        grid = cap_grid(with_keys=played <= 4)
        counters = {"played": played, "awarded": awarded, "remaining": remaining}
        event = spin_event(len(events), "bonus", played, grid, vaults, total, counters)
        events.append(event)
        vaults = event["vaultAfter"]
        total = event["totalPayoutX100"]
    events.append({"index": len(events), "type": "cap_reached", "totalPayoutX100": CAP, "forfeitedSpins": remaining})
    events.append({"index": len(events), "type": "bonus_end", "played": played, "bonusPayoutX100": total - bonus_start_total, "reason": "cap"})
    return total


def forced_cap_book(mode: str, book_id: int) -> dict:
    events = [{"index": 0, "type": "round_start", "schemaVersion": 1, "rulesVersion": CONFIG["rulesVersion"], "mathVersion": MATH_VERSION, "mode": mode, "costMultiplier": 1 if mode == "base" else 100, "capX100": CAP}]
    total = 0
    if mode == "base":
        trigger = [["H1", "H2", "L3", "L4"], ["H2", "H3", "L4", "L1"], ["S", "H4", "L1", "L2"], ["S", "L1", "L2", "L3"], ["S", "L2", "L3", "L4"]]
        event = spin_event(1, "base", 0, trigger, [0, 0, 0, 0, 0], 0, None)
        events.append(event)
        total = event["totalPayoutX100"]
    total = append_forced_cap_bonus(events, "scatter" if mode == "base" else "purchase", total, f"shared-cap-{book_id}")
    events.append({"index": len(events), "type": "round_end", "payoutX100": total, "stopReason": "cap"})
    return {"id": book_id, "events": events, "payoutMultiplier": total}


def generate_book(mode: str, book_id: int) -> dict:
    if book_id == 1:
        return forced_cap_book(mode, book_id)
    rng = random.Random(SEED + book_id * 104729 + (0 if mode == "base" else 1_000_000_007))
    events = [{"index": 0, "type": "round_start", "schemaVersion": 1, "rulesVersion": CONFIG["rulesVersion"], "mathVersion": MATH_VERSION, "mode": mode, "costMultiplier": 1 if mode == "base" else 100, "capX100": CAP}]
    total = 0
    if mode == "base":
        grid = raw_grid(rng, "base")
        event = spin_event(1, "base", 0, grid, [0, 0, 0, 0, 0], total, None)
        events.append(event)
        total = event["totalPayoutX100"]
        scatter_count = len(event["scatterPositions"])
        awarded = {3: 8, 4: 10, 5: 12}.get(scatter_count, 0)
        if total == CAP:
            events.append({"index": len(events), "type": "cap_reached", "totalPayoutX100": CAP, "forfeitedSpins": 0})
        elif awarded:
            bonus_rng = random.Random(SEED + book_id * 104729 + 1_000_000_007)
            total = append_bonus(events, bonus_rng, awarded, "scatter", total, f"shared-{book_id}")
    else:
        total = append_bonus(events, rng, 8, "purchase", total, f"shared-{book_id}")
    events.append({"index": len(events), "type": "round_end", "payoutX100": total, "stopReason": "cap" if total == CAP else "complete"})
    return {"id": book_id, "events": events, "payoutMultiplier": total}


def allocate(scores: list[float], total: int) -> list[int]:
    if total < len(scores):
        raise ValueError("weight total is too small")
    score_sum = sum(scores)
    raw = [score / score_sum * (total - len(scores)) for score in scores]
    weights = [1 + int(value) for value in raw]
    remaining = total - sum(weights)
    order = sorted(range(len(scores)), key=lambda i: raw[i] - int(raw[i]), reverse=True)
    for i in order[:remaining]:
        weights[i] += 1
    return weights


def tilted_scores(payouts: list[int], cost: int, lam: float) -> list[float]:
    normalized = [payout / (cost * 100) for payout in payouts]
    shifted = [max(-700.0, min(700.0, lam * min(value, 200.0))) for value in normalized]
    peak = max(shifted)
    return [math.exp(value - peak) for value in shifted]


def calibrated_weights(payouts: list[int], mode: str, has_bonus: list[bool]) -> list[int]:
    cost = 1 if mode == "base" else 100
    target = 0.965
    total_weight = 1 << 50
    bonus_target = total_weight // 320 if mode == "base" else 0
    cap_target = total_weight // (1_900_000 if mode == "base" else 25_000)
    hit_target = total_weight * 34 // 100 if mode == "base" else 0

    def group_mean(indices: list[int], scores: list[float]) -> float:
        denominator = sum(scores[i] for i in indices)
        return sum(scores[i] * payouts[i] / (cost * 100) for i in indices) / denominator

    cap_indices = [i for i, payout in enumerate(payouts) if payout == CAP]
    if len(cap_indices) != 1:
        raise ValueError(f"catalog must contain exactly one CAP book for {mode}")
    cap_index = cap_indices[0]
    bonus_indices = [i for i, value in enumerate(has_bonus) if value and i != cap_index]
    regular_hit_indices = [i for i, value in enumerate(has_bonus) if not value and i != cap_index and payouts[i] > 0]
    regular_zero_indices = [i for i, value in enumerate(has_bonus) if not value and i != cap_index and payouts[i] == 0]
    if mode == "base" and (not bonus_indices or not regular_hit_indices or not regular_zero_indices):
        raise ValueError("base catalog must contain bonus and non-bonus books")
    if mode == "base" and any(payouts[i] == 0 for i in bonus_indices):
        raise ValueError("zero-payout natural bonus requires an explicit calibration category")

    def mean_for(lam: float) -> float:
        scores = tilted_scores(payouts, cost, lam)
        if mode == "base":
            cap_q = cap_target / total_weight
            bonus_q = (bonus_target - cap_target) / total_weight
            regular_hit_q = (hit_target - bonus_target) / total_weight
            return regular_hit_q * group_mean(regular_hit_indices, scores) + bonus_q * group_mean(bonus_indices, scores) + cap_q * (CAP / 100)
        cap_q = cap_target / total_weight
        noncap = [i for i in range(len(payouts)) if i != cap_index]
        return (1 - cap_q) * group_mean(noncap, scores) + cap_q * (CAP / (cost * 100))

    low, high = -80.0, 80.0
    if not (mean_for(low) <= target <= mean_for(high)):
        raise ValueError(f"target RTP is outside catalog support for {mode}")
    for _ in range(100):
        mid = (low + high) / 2
        if mean_for(mid) < target:
            low = mid
        else:
            high = mid
    scores = tilted_scores(payouts, cost, (low + high) / 2)
    if mode == "base":
        weights = [0] * len(payouts)
        regular_hit_total = hit_target - bonus_target
        regular_hit = allocate([scores[i] for i in regular_hit_indices], regular_hit_total)
        regular_zero = allocate([1.0 for _ in regular_zero_indices], total_weight - hit_target)
        bonus = allocate([scores[i] for i in bonus_indices], bonus_target - cap_target)
        for i, weight in zip(regular_hit_indices, regular_hit): weights[i] = weight
        for i, weight in zip(regular_zero_indices, regular_zero): weights[i] = weight
        for i, weight in zip(bonus_indices, bonus): weights[i] = weight
        weights[cap_index] = cap_target
        return weights
    noncap = [i for i in range(len(payouts)) if i != cap_index]
    weights = [0] * len(payouts)
    for i, weight in zip(noncap, allocate([scores[i] for i in noncap], total_weight - cap_target)):
        weights[i] = weight
    weights[cap_index] = cap_target
    return weights


def write_mode(output: Path, mode: str, count: int) -> tuple[str, str]:
    jsonl = output / f"books_{mode}.jsonl"
    csv_path = output / f"lookUpTable_{mode}_0.csv"
    payouts: list[int] = []
    has_bonus: list[bool] = []
    with jsonl.open("w", encoding="utf-8") as books:
        for book_id in range(1, count + 1):
            book = generate_book(mode, book_id)
            books.write(json.dumps(book, separators=(",", ":")) + "\n")
            payouts.append(book["payoutMultiplier"])
            has_bonus.append(any(event["type"] == "bonus_start" for event in book["events"]))
    calibrated = calibrated_weights(payouts, mode, has_bonus)
    with csv_path.open("w", encoding="utf-8", newline="") as weights:
        writer = csv.writer(weights)
        for book_id, (weight, payout) in enumerate(zip(calibrated, payouts), 1):
            writer.writerow([book_id, weight, payout])
    compressed = output / f"books_{mode}.jsonl.zst"
    subprocess.run(["zstd", "-q", "-f", "-10", str(jsonl), "-o", str(compressed)], check=True)
    jsonl.unlink()
    return compressed.name, csv_path.name


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--count", type=int, default=10_000)
    parser.add_argument("--output", type=Path, default=Path("math/output/draft"))
    args = parser.parse_args()
    if args.count < 1:
        parser.error("count must be positive")
    args.output.mkdir(parents=True, exist_ok=True)
    modes = []
    for mode, cost in (("base", 1.0), ("bonus", 100.0)):
        events, weights = write_mode(args.output, mode, args.count)
        modes.append({"name": mode, "cost": cost, "events": events, "weights": weights})
    (args.output / "index.json").write_text(json.dumps({"modes": modes}, indent=2) + "\n", encoding="utf-8")
    (args.output / "DRAFT_NOT_FOR_PUBLICATION").write_text("Engineering catalog only. RTP and risk targets are not frozen or approved.\n", encoding="utf-8")


if __name__ == "__main__":
    main()
