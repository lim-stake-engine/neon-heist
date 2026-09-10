#!/usr/bin/env python3
"""Independent verifier for fixtures or published Neon Heist books."""

from __future__ import annotations

import argparse
import csv
import hashlib
import itertools
import json
import subprocess
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((ROOT / "math/config/rules.v1.json").read_text(encoding="utf-8"))
ORDINARY = tuple(CONFIG["ordinarySymbols"])
RAW = frozenset((*ORDINARY, "K", "S"))
PAYTABLE = {symbol: {int(length): value for length, value in values.items()} for symbol, values in CONFIG["paytableX100"].items()}
LINES = tuple(tuple(line) for line in CONFIG["paylines"])
CAP = int(CONFIG["capX100"])
NEXT = {0: 2, 2: 3, 3: 5, 5: 8, 8: 8}
EVENT_FIELDS = {
    "round_start": {"index", "type", "schemaVersion", "rulesVersion", "mathVersion", "mode", "costMultiplier", "capX100"},
    "bonus_start": {"index", "type", "source", "awarded", "vaults", "bonusScenarioId"},
    "spin_result": {"index", "type", "phase", "spinIndex", "rawGrid", "vaultBefore", "vaultAfter", "keyChanges", "scatterPositions", "groups", "wins", "spinRawX100", "spinCreditedX100", "totalPayoutX100", "counters", "capReached"},
    "bonus_extend": {"index", "type", "scatterCount", "added", "awardedAfter", "remainingAfter"},
    "cap_reached": {"index", "type", "totalPayoutX100", "forfeitedSpins"},
    "bonus_end": {"index", "type", "played", "bonusPayoutX100", "reason"},
    "round_end": {"index", "type", "payoutX100", "stopReason"},
}


@dataclass(frozen=True)
class VerifyGroup:
    id: str
    from_col: int
    to_col: int
    multiplier: int


def groups_for(vaults: list[int]) -> list[VerifyGroup]:
    groups: list[VerifyGroup] = []
    col = 0
    while col < 5:
        if vaults[col] == 0:
            col += 1
            continue
        start, multiplier = col, 0
        while col < 5 and vaults[col] != 0:
            multiplier += vaults[col]
            col += 1
        groups.append(VerifyGroup(f"g{len(groups)}", start, col - 1, multiplier))
    return groups


def verify_grid(grid: Any) -> None:
    if not isinstance(grid, list) or len(grid) != 5 or any(not isinstance(column, list) or len(column) != 4 for column in grid):
        raise ValueError("GRID_SHAPE")
    for column in grid:
        if any(symbol not in RAW for symbol in column):
            raise ValueError("GRID_SYMBOL")
        if column.count("K") > 1 or column.count("S") > 1:
            raise ValueError("GRID_SPECIAL_COUNT")


def verify_exact_fields(event: dict[str, Any]) -> None:
    kind = event.get("type")
    if kind not in EVENT_FIELDS:
        raise ValueError("UNKNOWN_EVENT")
    if set(event) != EVENT_FIELDS[kind]:
        raise ValueError(f"EVENT_FIELDS:{kind}")
    if kind != "spin_result":
        return
    if any(set(change) != {"col", "from", "to"} for change in event["keyChanges"]):
        raise ValueError("KEY_CHANGE_FIELDS")
    if any(set(group) != {"id", "fromCol", "toCol", "multiplier"} for group in event["groups"]):
        raise ValueError("GROUP_FIELDS")
    if any(set(win) != {"lineId", "symbol", "length", "positions", "multiplier", "appliedGroupId", "rawX100", "creditedX100"} for win in event["wins"]):
        raise ValueError("WIN_FIELDS")
    if event["counters"] is not None and set(event["counters"]) != {"played", "awarded", "remaining"}:
        raise ValueError("COUNTER_FIELDS")


def independent_resolve(grid: list[list[str]], vault_before: list[int], total_before: int) -> dict[str, Any]:
    """Recompute one reveal without importing generator or engine evaluators."""
    verify_grid(grid)
    if len(vault_before) != 5 or any(value not in NEXT for value in vault_before):
        raise ValueError("VAULT_VALUES")
    vault_after = list(vault_before)
    changes: list[dict[str, int]] = []
    scatters: list[list[int]] = []
    for col, column in enumerate(grid):
        for row, symbol in enumerate(column):
            if symbol == "S":
                scatters.append([col, row])
        if "K" in column:
            before, after = vault_before[col], NEXT[vault_before[col]]
            vault_after[col] = after
            changes.append({"col": col, "from": before, "to": after})
    groups = groups_for(vault_after)
    effective = [["V" if vault_after[col] else symbol for symbol in column] for col, column in enumerate(grid)]
    nominal: list[dict[str, Any]] = []
    for line_index, line in enumerate(LINES):
        best: tuple[tuple[int, int, int], dict[str, Any]] | None = None
        for rank, symbol in enumerate(ORDINARY):
            for length in (3, 4, 5):
                cells = [effective[col][line[col]] for col in range(length)]
                if not all(cell == symbol or cell == "V" for cell in cells):
                    continue
                wild_cols = [col for col, cell in enumerate(cells) if cell == "V"]
                applicable = [group for group in groups if any(group.from_col <= col <= group.to_col for col in wild_cols)]
                group = max(applicable, key=lambda value: (value.multiplier, -value.from_col), default=None)
                multiplier = group.multiplier if group else 1
                raw = PAYTABLE[symbol][length] * multiplier
                candidate = {
                    "lineId": line_index + 1, "symbol": symbol, "length": length,
                    "positions": [[col, line[col]] for col in range(length)],
                    "multiplier": multiplier, "appliedGroupId": group.id if group else None,
                    "rawX100": raw,
                }
                score = (raw, length, -rank)
                if best is None or score > best[0]:
                    best = (score, candidate)
        if best:
            nominal.append(best[1])
    total, wins = total_before, []
    for win in nominal:
        credited = min(win["rawX100"], max(0, CAP - total))
        if credited:
            wins.append({**win, "creditedX100": credited})
        total += credited
    return {
        "vaultAfter": vault_after,
        "keyChanges": changes,
        "scatterPositions": scatters,
        "groups": [{"id": group.id, "fromCol": group.from_col, "toCol": group.to_col, "multiplier": group.multiplier} for group in groups],
        "wins": wins,
        "spinRawX100": sum(win["rawX100"] for win in nominal),
        "spinCreditedX100": total - total_before,
        "totalPayoutX100": total,
        "capReached": total == CAP,
    }


def verify_book(book: dict[str, Any]) -> None:
    if set(book) != {"id", "events", "payoutMultiplier"} or not isinstance(book["id"], int) or book["id"] < 0:
        raise ValueError("BOOK_SHAPE")
    events = book["events"]
    if not isinstance(events, list) or len(events) < 3 or events[0].get("type") != "round_start" or events[-1].get("type") != "round_end":
        raise ValueError("BOOK_SEQUENCE")
    start = events[0]
    mode = start.get("mode")
    if (start.get("schemaVersion") != CONFIG["schemaVersion"] or start.get("rulesVersion") != CONFIG["rulesVersion"]
            or start.get("capX100") != CAP or mode not in ("base", "bonus")
            or start.get("costMultiplier") != (1 if mode == "base" else 100)):
        raise ValueError("ROUND_START")
    total, vaults, base_spins = 0, [0, 0, 0, 0, 0], 0
    bonus: dict[str, int] | None = None
    bonus_start_total = 0
    last_spin: dict[str, Any] | None = None
    cap_event_seen = False
    for index, event in enumerate(events):
        verify_exact_fields(event)
        if event.get("index") != index:
            raise ValueError("EVENT_INDEX")
        kind = event.get("type")
        if kind == "round_start":
            if index != 0:
                raise ValueError("ROUND_START_POSITION")
        elif kind == "bonus_start":
            if bonus is not None:
                raise ValueError("DUPLICATE_BONUS_START")
            source, awarded = event.get("source"), event.get("awarded")
            if source == "purchase":
                if mode != "bonus" or base_spins or awarded != 8:
                    raise ValueError("PURCHASE_START")
            elif source == "scatter":
                scatter_count = len(last_spin["scatterPositions"]) if last_spin and last_spin.get("phase") == "base" else 0
                expected_award = {3: 8, 4: 10, 5: 12}.get(scatter_count)
                if mode != "base" or base_spins != 1 or expected_award != awarded:
                    raise ValueError("NATURAL_BONUS_TRIGGER")
            else:
                raise ValueError("BONUS_SOURCE")
            vaults = [0, 0, 2, 0, 0]
            if event.get("vaults") != vaults or not isinstance(event.get("bonusScenarioId"), str) or not event["bonusScenarioId"]:
                raise ValueError("BONUS_START_DATA")
            bonus = {"played": 0, "awarded": awarded, "remaining": awarded, "payout": 0}
            bonus_start_total = total
            last_spin = None
        elif kind == "spin_result":
            if cap_event_seen or event.get("vaultBefore") != vaults:
                raise ValueError("SPIN_SEQUENCE")
            expected = independent_resolve(event["rawGrid"], event["vaultBefore"], total)
            for key, value in expected.items():
                if event.get(key) != value:
                    raise ValueError(f"SPIN_MISMATCH:{key}")
            if event.get("phase") == "base":
                base_spins += 1
                if mode != "base" or base_spins != 1 or bonus is not None or event.get("spinIndex") != 0 or event.get("counters") is not None:
                    raise ValueError("BASE_SPIN_SEQUENCE")
            elif event.get("phase") == "bonus":
                if bonus is None or bonus["remaining"] <= 0:
                    raise ValueError("BONUS_SPIN_SEQUENCE")
                counters = {"played": bonus["played"] + 1, "awarded": bonus["awarded"], "remaining": bonus["remaining"] - 1}
                if event.get("spinIndex") != counters["played"] or event.get("counters") != counters:
                    raise ValueError("BONUS_COUNTERS")
                bonus.update(counters)
                bonus["payout"] += event["spinCreditedX100"]
            else:
                raise ValueError("SPIN_PHASE")
            vaults, total, last_spin = event["vaultAfter"], event["totalPayoutX100"], event
        elif kind == "bonus_extend":
            if bonus is None or last_spin is None or last_spin.get("phase") != "bonus" or total == CAP:
                raise ValueError("BONUS_EXTEND_SEQUENCE")
            scatter_count = len(last_spin["scatterPositions"])
            added = min(2, 20 - bonus["awarded"]) if scatter_count >= 2 else 0
            if (event.get("scatterCount"), event.get("added"), event.get("awardedAfter"), event.get("remainingAfter")) != (scatter_count, added, bonus["awarded"] + added, bonus["remaining"] + added):
                raise ValueError("BONUS_EXTEND_DATA")
            bonus["awarded"] += added
            bonus["remaining"] += added
            last_spin = None
        elif kind == "cap_reached":
            if last_spin is None or total != CAP or event.get("totalPayoutX100") != CAP or event.get("forfeitedSpins") != (bonus["remaining"] if bonus else 0):
                raise ValueError("CAP_EVENT")
            cap_event_seen = True
        elif kind == "bonus_end":
            if bonus is None or event.get("played") != bonus["played"] or event.get("bonusPayoutX100") != total - bonus_start_total:
                raise ValueError("BONUS_END")
            if event.get("reason") == "complete" and bonus["remaining"] != 0:
                raise ValueError("BONUS_END_REMAINING")
            if event.get("reason") == "cap" and not cap_event_seen:
                raise ValueError("BONUS_END_CAP")
        elif kind == "round_end":
            if index != len(events) - 1 or event.get("payoutX100") != total or event.get("stopReason") != ("cap" if total == CAP else "complete"):
                raise ValueError("ROUND_END")
            if mode == "base" and base_spins != 1:
                raise ValueError("BASE_SPIN_COUNT")
            if mode == "bonus" and bonus is None:
                raise ValueError("PURCHASE_BONUS_MISSING")
        else:
            raise ValueError("UNKNOWN_EVENT")
    if total != book["payoutMultiplier"]:
        raise ValueError("BOOK_PAYOUT")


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
    verified_event_streams: set[tuple[int, bytes]] = set()
    for book in read_books(books_path):
        if set(book) != {"id", "events", "payoutMultiplier"} or not isinstance(book["id"], int) or book["id"] < 0:
            raise ValueError("BOOK_SHAPE")
        event_digest = hashlib.sha256(json.dumps(book["events"], sort_keys=True, separators=(",", ":")).encode()).digest()
        stream_key = (book["payoutMultiplier"], event_digest)
        if stream_key not in verified_event_streams:
            verify_book(book)
            verified_event_streams.add(stream_key)
        if book["id"] in books:
            raise ValueError("DUPLICATE_BOOK")
        books[book["id"]] = book
    total_weight = 0
    weighted_payout = 0
    rows = 0
    weighted_ids: set[int] = set()
    with weights_path.open(encoding="utf-8", newline="") as handle:
        for row in csv.reader(handle):
            if len(row) != 3:
                raise ValueError("CSV_SHAPE")
            simulation_id, weight, payout = map(int, row)
            if simulation_id in weighted_ids:
                raise ValueError("DUPLICATE_WEIGHT_ID")
            weighted_ids.add(simulation_id)
            if simulation_id not in books or books[simulation_id]["payoutMultiplier"] != payout or weight <= 0:
                raise ValueError("CSV_BOOK_MISMATCH")
            total_weight += weight
            weighted_payout += weight * payout
            rows += 1
    if weighted_ids != set(books):
        raise ValueError("CSV_BOOK_SET")
    rtp = Fraction(weighted_payout, total_weight * 100 * cost)
    return {"books": rows, "uniqueEventStreams": len(verified_event_streams), "totalWeight": total_weight, "rtpFraction": f"{rtp.numerator}/{rtp.denominator}", "rtpPercent": f"{float(rtp) * 100:.8f}"}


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
