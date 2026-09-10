#!/usr/bin/env python3
"""Generate deterministic engineering catalogs; weights remain DRAFT until platform calibration."""

from __future__ import annotations

import argparse
import csv
from functools import lru_cache
import json
import math
import random
import shutil
import subprocess
from pathlib import Path

from engine import CAP, CONFIG, ORDINARY, resolve


MATH_VERSION = "0.1.0-draft"
SEED = 0x4E454F4E
ORDINARY_WEIGHTS = (4, 7, 9, 12, 16, 18, 20, 22)
SHARED_SCENARIOS = 256
KERNEL_WEIGHT_TOTAL = 1 << 20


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


def scenario_id(index: int) -> str:
    return f"shared-{index:04d}"


def scenario_index(book_id: int) -> int:
    return (book_id - 1) % SHARED_SCENARIOS


@lru_cache(maxsize=None)
def scenario_grids(index: int, initial_awarded: int) -> list[list[list[str]]]:
    """Canonical uncapped draws. Payout CAP is deliberately applied by the book."""
    if index == 0:
        return [cap_grid(with_keys=spin <= 4) for spin in range(1, initial_awarded + 1)]
    rng = random.Random(SEED + index * 104729 + 1_000_000_007)
    awarded = remaining = initial_awarded
    grids: list[list[list[str]]] = []
    while remaining > 0:
        remaining -= 1
        grid = raw_grid(rng, "bonus")
        grids.append(grid)
        scatter_count = sum(column.count("S") for column in grid)
        if scatter_count >= 2:
            added = min(2, 20 - awarded)
            awarded += added
            remaining += added
    return grids


def append_bonus(events: list[dict], grids: list[list[list[str]]], awarded: int, source: str, total: int, shared_id: str) -> int:
    index = len(events)
    vaults = [0, 0, 2, 0, 0]
    events.append({"index": index, "type": "bonus_start", "source": source, "awarded": awarded, "vaults": vaults, "bonusScenarioId": shared_id})
    played = 0
    remaining = awarded
    bonus_start_total = total
    while remaining > 0 and total < CAP:
        played += 1
        remaining -= 1
        grid = grids[played - 1]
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


def natural_trigger_grid(rng: random.Random, scatter_count: int) -> list[list[str]]:
    grid = [[rng.choices(ORDINARY, ORDINARY_WEIGHTS, k=1)[0] for _ in range(4)] for _ in range(5)]
    for col in range(scatter_count):
        grid[col][rng.randrange(4)] = "S"
    return grid


def generate_book(mode: str, book_id: int) -> dict:
    rng = random.Random(SEED + book_id * 104729 + (0 if mode == "base" else 1_000_000_007))
    events = [{"index": 0, "type": "round_start", "schemaVersion": 1, "rulesVersion": CONFIG["rulesVersion"], "mathVersion": MATH_VERSION, "mode": mode, "costMultiplier": 1 if mode == "base" else 100, "capX100": CAP}]
    total = 0
    shared_index = scenario_index(book_id)
    if mode == "base":
        grid = natural_trigger_grid(rng, 3) if book_id <= SHARED_SCENARIOS else raw_grid(rng, "base")
        event = spin_event(1, "base", 0, grid, [0, 0, 0, 0, 0], total, None)
        events.append(event)
        total = event["totalPayoutX100"]
        scatter_count = len(event["scatterPositions"])
        awarded = {3: 8, 4: 10, 5: 12}.get(scatter_count, 0)
        if total == CAP:
            events.append({"index": len(events), "type": "cap_reached", "totalPayoutX100": CAP, "forfeitedSpins": 0})
        elif awarded:
            total = append_bonus(events, scenario_grids(shared_index, awarded), awarded, "scatter", total, scenario_id(shared_index))
    else:
        total = append_bonus(events, scenario_grids(shared_index, 8), 8, "purchase", total, scenario_id(shared_index))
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
    # Scale by the actual support instead of clipping at 200x.  Clipping made
    # distinct high-paying natural-4/5 books indistinguishable and could make a
    # feasible contribution target appear unreachable in a larger catalog.
    scale = max(1.0, max(normalized))
    shifted = [max(-700.0, min(700.0, lam * value / scale)) for value in normalized]
    peak = max(shifted)
    return [math.exp(value - peak) for value in shifted]


def shared_kernel_units() -> tuple[list[int], list[int]]:
    """Calibrate one integer conditional distribution used by both entry paths."""
    payouts = [generate_book("bonus", index + 1)["payoutMultiplier"] for index in range(SHARED_SCENARIOS)]
    cap_indices = [index for index, payout in enumerate(payouts) if payout == CAP]
    if cap_indices != [0]:
        raise ValueError("shared scenario zero must be the only purchase CAP witness")
    # About 1/12.5k purchases: within the 1/10k–1/50k guide and, after the
    # natural-entry rate, inside the 1/1m–1/5m base-round guide.
    cap_units = max(1, round(KERNEL_WEIGHT_TOTAL / 12_500))
    noncap = list(range(1, SHARED_SCENARIOS))
    target = .965

    def mean_for(lam: float) -> float:
        scores = tilted_scores(payouts, 100, lam)
        denominator = sum(scores[index] for index in noncap)
        noncap_mean = sum(scores[index] * payouts[index] / 10_000 for index in noncap) / denominator
        return (cap_units * (CAP / 10_000) + (KERNEL_WEIGHT_TOTAL - cap_units) * noncap_mean) / KERNEL_WEIGHT_TOTAL

    low, high = -80.0, 80.0
    if not (mean_for(low) <= target <= mean_for(high)):
        raise ValueError("target purchase RTP is outside shared-kernel support")
    for _ in range(100):
        mid = (low + high) / 2
        if mean_for(mid) < target:
            low = mid
        else:
            high = mid
    scores = tilted_scores(payouts, 100, (low + high) / 2)
    units = [0] * SHARED_SCENARIOS
    units[0] = cap_units
    for index, weight in zip(noncap, allocate([scores[index] for index in noncap], KERNEL_WEIGHT_TOTAL - cap_units)):
        units[index] = weight
    return units, payouts


def book_bonus_start(book: dict) -> dict | None:
    return next((event for event in book["events"] if event["type"] == "bonus_start"), None)


def split_group(weights: list[int], indices: list[int], total: int, scores: list[float] | None = None) -> None:
    if not indices:
        raise ValueError("shared scenario has no catalog entry")
    parts = allocate(scores or [1.0] * len(indices), total)
    for index, weight in zip(indices, parts):
        weights[index] = weight


def calibrated_weights(books: list[dict], mode: str, kernel_units: list[int]) -> list[int]:
    payouts = [book["payoutMultiplier"] for book in books]
    total_weight = 1 << 50
    weights = [0] * len(books)
    by_scenario: dict[str, list[int]] = {scenario_id(index): [] for index in range(SHARED_SCENARIOS)}
    for index, book in enumerate(books):
        start = book_bonus_start(book)
        if start and (mode == "bonus" or start["awarded"] == 8):
            by_scenario[start["bonusScenarioId"]].append(index)

    if mode == "bonus":
        factor = total_weight // KERNEL_WEIGHT_TOTAL
        for index, units in enumerate(kernel_units):
            split_group(weights, by_scenario[scenario_id(index)], units * factor)
        return weights

    natural_three_total = 3 << 40
    natural_three_factor = natural_three_total // KERNEL_WEIGHT_TOTAL
    for index, units in enumerate(kernel_units):
        group = by_scenario[scenario_id(index)]
        split_group(weights, group, units * natural_three_factor, [max(1, payouts[item]) for item in group])

    natural_three = {item for group in by_scenario.values() for item in group}
    other_bonus = [index for index, book in enumerate(books) if book_bonus_start(book) and index not in natural_three]
    regular_hit = [index for index, book in enumerate(books) if not book_bonus_start(book) and payouts[index] > 0]
    regular_zero = [index for index, book in enumerate(books) if not book_bonus_start(book) and payouts[index] == 0]
    if not regular_hit or not regular_zero:
        raise ValueError("base catalog must contain regular-hit and zero books")
    natural_bonus_total = total_weight // 320 if other_bonus else natural_three_total
    other_bonus_total = natural_bonus_total - natural_three_total
    hit_target = total_weight * 34 // 100
    regular_hit_total = hit_target - natural_bonus_total
    zero_total = total_weight - hit_target
    bonus_payouts = [next((event["bonusPayoutX100"] for event in book["events"] if event["type"] == "bonus_end"), 0) for book in books]
    fixed_bonus_weighted = sum(weights[index] * bonus_payouts[index] for index in natural_three)
    target_bonus_weighted = total_weight * 32
    target_weighted = total_weight * 193 // 2

    if other_bonus:
        target_other_mean = (target_bonus_weighted - fixed_bonus_weighted) / other_bonus_total
        other_values = [bonus_payouts[index] for index in other_bonus]
        low, high = -80.0, 80.0
        def other_mean(lam: float) -> float:
            scores = tilted_scores(other_values, 1, lam)
            return sum(score * value for score, value in zip(scores, other_values)) / sum(scores)
        if not (other_mean(low) <= target_other_mean <= other_mean(high)):
            raise ValueError("target bonus RTP contribution is outside natural-4/5 support")
        for _ in range(100):
            mid = (low + high) / 2
            if other_mean(mid) < target_other_mean: low = mid
            else: high = mid
        other_scores = tilted_scores(other_values, 1, (low + high) / 2)
        split_group(weights, other_bonus, other_bonus_total, other_scores)
    fixed_weighted = sum(weights[index] * payouts[index] for index in natural_three | set(other_bonus))
    target_regular_mean = (target_weighted - fixed_weighted) / regular_hit_total
    regular_values = [payouts[index] for index in regular_hit]
    low, high = -80.0, 80.0
    def regular_mean(lam: float) -> float:
        scores = tilted_scores(regular_values, 1, lam)
        return sum(score * value for score, value in zip(scores, regular_values)) / sum(scores)
    if not (regular_mean(low) <= target_regular_mean <= regular_mean(high)):
        raise ValueError("target base RTP is outside fixed shared-kernel support")
    for _ in range(100):
        mid = (low + high) / 2
        if regular_mean(mid) < target_regular_mean: low = mid
        else: high = mid
    regular_scores = tilted_scores(regular_values, 1, (low + high) / 2)
    split_group(weights, regular_hit, regular_hit_total, regular_scores)
    split_group(weights, regular_zero, zero_total)
    if any(weight <= 0 for weight in weights) or sum(weights) != total_weight:
        raise ValueError("invalid final integer weights")
    return weights


def write_mode(output: Path, mode: str, count: int, kernel_units: list[int]) -> tuple[str, str]:
    jsonl = output / f"books_{mode}.jsonl"
    csv_path = output / f"lookUpTable_{mode}_0.csv"
    books_for_weights: list[dict] = []
    templates = [generate_book("bonus", index + 1) for index in range(SHARED_SCENARIOS)] if mode == "bonus" else []
    with jsonl.open("w", encoding="utf-8") as books:
        for book_id in range(1, count + 1):
            book = {**templates[scenario_index(book_id)], "id": book_id} if mode == "bonus" else generate_book(mode, book_id)
            books.write(json.dumps(book, separators=(",", ":")) + "\n")
            books_for_weights.append(book)
    calibrated = calibrated_weights(books_for_weights, mode, kernel_units)
    with csv_path.open("w", encoding="utf-8", newline="") as weights:
        writer = csv.writer(weights)
        for book_id, (weight, book) in enumerate(zip(calibrated, books_for_weights), 1):
            writer.writerow([book_id, weight, book["payoutMultiplier"]])
    compressed = output / f"books_{mode}.jsonl.zst"
    subprocess.run(["zstd", "-q", "-f", "-10", str(jsonl), "-o", str(compressed)], check=True)
    jsonl.unlink()
    return compressed.name, csv_path.name


def write_shared_kernel(output: Path, units: list[int], payouts: list[int]) -> str:
    jsonl = output / "shared_kernel.jsonl"
    with jsonl.open("w", encoding="utf-8") as handle:
        for index, (weight, payout) in enumerate(zip(units, payouts)):
            grids = scenario_grids(index, 8)
            handle.write(json.dumps({
                "scenarioId": scenario_id(index), "initialAwarded": 8,
                "rawGrids": grids, "uncappedSpinCount": len(grids),
                "integerWeightUnits": weight, "purchaseCappedPayoutX100": payout,
            }, separators=(",", ":")) + "\n")
    compressed = output / "shared_kernel.jsonl.zst"
    subprocess.run(["zstd", "-q", "-f", "-10", str(jsonl), "-o", str(compressed)], check=True)
    jsonl.unlink()
    return compressed.name


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--count", type=int, default=10_000)
    parser.add_argument("--output", type=Path, default=Path("math/output/draft"))
    args = parser.parse_args()
    if args.count < SHARED_SCENARIOS:
        parser.error(f"count must be at least {SHARED_SCENARIOS} to cover the shared kernel")
    args.output.mkdir(parents=True, exist_ok=True)
    rules_snapshot = "rules.v1.json"
    shutil.copyfile(Path(__file__).parent / "config" / rules_snapshot, args.output / rules_snapshot)
    kernel_units, kernel_payouts = shared_kernel_units()
    kernel_file = write_shared_kernel(args.output, kernel_units, kernel_payouts)
    modes = []
    for mode, cost in (("base", 1.0), ("bonus", 100.0)):
        events, weights = write_mode(args.output, mode, args.count, kernel_units)
        modes.append({"name": mode, "cost": cost, "events": events, "weights": weights})
    (args.output / "index.json").write_text(json.dumps({
        "mathVersion": MATH_VERSION, "generatorSeed": SEED,
        "rulesSnapshot": rules_snapshot,
        "sharedKernel": {"file": kernel_file, "scenarios": SHARED_SCENARIOS, "weightUnitTotal": KERNEL_WEIGHT_TOTAL},
        "modes": modes,
    }, indent=2) + "\n", encoding="utf-8")
    (args.output / "DRAFT_NOT_FOR_PUBLICATION").write_text("Engineering catalog only. RTP and risk targets are not frozen or approved.\n", encoding="utf-8")


if __name__ == "__main__":
    main()
