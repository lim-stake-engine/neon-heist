"""Independent Neon Heist payout implementation used by math generation and verification."""

from __future__ import annotations

import json
from dataclasses import dataclass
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


@dataclass(frozen=True)
class Group:
    id: str
    from_col: int
    to_col: int
    multiplier: int


def validate_grid(grid: list[list[str]]) -> None:
    if len(grid) != 5 or any(len(column) != 4 for column in grid):
        raise ValueError("GRID_SHAPE")
    for column in grid:
        if any(symbol not in RAW for symbol in column):
            raise ValueError("GRID_SYMBOL")
        if column.count("K") > 1:
            raise ValueError("GRID_MULTI_KEY")
        if column.count("S") > 1:
            raise ValueError("GRID_MULTI_SCATTER")


def groups_for(vaults: list[int]) -> list[Group]:
    groups: list[Group] = []
    col = 0
    while col < 5:
        if vaults[col] == 0:
            col += 1
            continue
        start = col
        multiplier = 0
        while col < 5 and vaults[col] != 0:
            multiplier += vaults[col]
            col += 1
        groups.append(Group(f"g{len(groups)}", start, col - 1, multiplier))
    return groups


def resolve(grid: list[list[str]], vault_before: list[int], total_before: int = 0, apply_keys: bool = True) -> dict[str, Any]:
    validate_grid(grid)
    if len(vault_before) != 5 or any(value not in NEXT for value in vault_before):
        raise ValueError("VAULT_VALUES")
    vault_after = list(vault_before)
    key_changes = []
    scatters = []
    for col, column in enumerate(grid):
        for row, symbol in enumerate(column):
            if symbol == "S":
                scatters.append([col, row])
        if apply_keys and "K" in column:
            before = vault_before[col]
            vault_after[col] = NEXT[before]
            key_changes.append({"col": col, "from": before, "to": vault_after[col]})
    groups = groups_for(vault_after)
    effective = [["V" if vault_after[col] else symbol for symbol in column] for col, column in enumerate(grid)]
    nominal: list[dict[str, Any]] = []
    for line_index, line in enumerate(LINES):
        best: dict[str, Any] | None = None
        for symbol_rank, symbol in enumerate(ORDINARY):
            for length in (3, 4, 5):
                cells = [effective[col][line[col]] for col in range(length)]
                if not all(cell in (symbol, "V") for cell in cells):
                    continue
                wild_cols = [col for col, cell in enumerate(cells) if cell == "V"]
                candidates = [group for group in groups if any(group.from_col <= col <= group.to_col for col in wild_cols)]
                applied = max(candidates, key=lambda group: (group.multiplier, -group.from_col), default=None)
                multiplier = applied.multiplier if applied else 1
                raw = PAYTABLE[symbol][length] * multiplier
                candidate = {
                    "lineId": line_index + 1,
                    "symbol": symbol,
                    "length": length,
                    "positions": [[col, line[col]] for col in range(length)],
                    "multiplier": multiplier,
                    "appliedGroupId": applied.id if applied else None,
                    "rawX100": raw,
                    "_rank": symbol_rank,
                }
                if best is None or (raw, length, -symbol_rank) > (best["rawX100"], best["length"], -best["_rank"]):
                    best = candidate
        if best:
            best.pop("_rank")
            nominal.append(best)
    total = total_before
    wins = []
    for win in nominal:
        credited = min(win["rawX100"], max(0, CAP - total))
        if credited:
            wins.append({**win, "creditedX100": credited})
        total += credited
    return {
        "vaultAfter": vault_after,
        "keyChanges": key_changes,
        "scatterPositions": scatters,
        "groups": [{"id": group.id, "fromCol": group.from_col, "toCol": group.to_col, "multiplier": group.multiplier} for group in groups],
        "wins": wins,
        "spinRawX100": sum(win["rawX100"] for win in nominal),
        "spinCreditedX100": total - total_before,
        "totalPayoutX100": total,
        "capReached": total == CAP,
    }


def verify_spin(event: dict[str, Any], total_before: int) -> None:
    actual = resolve(event["rawGrid"], event["vaultBefore"], total_before)
    for key in ("vaultAfter", "keyChanges", "scatterPositions", "groups", "wins", "spinRawX100", "spinCreditedX100", "totalPayoutX100", "capReached"):
        if event[key] != actual[key]:
            raise ValueError(f"SPIN_MISMATCH:{key}")


def verify_book(book: dict[str, Any]) -> None:
    required = {"id", "events", "payoutMultiplier"}
    if not required.issubset(book) or not isinstance(book["id"], int) or book["id"] < 0:
        raise ValueError("BOOK_SHAPE")
    events = book["events"]
    if not events or events[0].get("type") != "round_start" or events[-1].get("type") != "round_end":
        raise ValueError("BOOK_SEQUENCE")
    start = events[0]
    if start.get("schemaVersion") != 1 or start.get("rulesVersion") != CONFIG["rulesVersion"] or start.get("capX100") != CAP:
        raise ValueError("ROUND_START_VERSION")
    mode = start.get("mode")
    if mode not in ("base", "bonus") or start.get("costMultiplier") != (1 if mode == "base" else 100):
        raise ValueError("ROUND_START_MODE")
    total = 0
    vaults = [0, 0, 0, 0, 0]
    bonus: dict[str, int] | None = None
    bonus_start_total = 0
    previous_type = None
    for index, event in enumerate(events):
        if event.get("index") != index:
            raise ValueError("EVENT_INDEX")
        if event.get("type") == "bonus_start":
            if bonus is not None or (mode == "bonus" and event.get("source") != "purchase"):
                raise ValueError("BONUS_START_SEQUENCE")
            vaults = [0, 0, 2, 0, 0]
            if event.get("vaults") != vaults:
                raise ValueError("BONUS_START_VAULTS")
            awarded = event.get("awarded")
            if awarded not in (8, 10, 12) or (event.get("source") == "purchase" and awarded != 8):
                raise ValueError("BONUS_START_AWARD")
            bonus = {"played": 0, "awarded": awarded, "remaining": awarded, "payout": 0}
            bonus_start_total = total
        elif event.get("type") == "spin_result":
            if event.get("vaultBefore") != vaults:
                raise ValueError("VAULT_SEQUENCE")
            verify_spin(event, total)
            vaults = event["vaultAfter"]
            if event.get("phase") == "base":
                if mode != "base" or event.get("spinIndex") != 0 or event.get("counters") is not None or bonus is not None:
                    raise ValueError("BASE_SPIN_SEQUENCE")
            elif event.get("phase") == "bonus":
                if bonus is None:
                    raise ValueError("BONUS_SPIN_WITHOUT_START")
                expected = {"played": bonus["played"] + 1, "awarded": bonus["awarded"], "remaining": bonus["remaining"] - 1}
                if event.get("spinIndex") != expected["played"] or event.get("counters") != expected:
                    raise ValueError("BONUS_COUNTERS")
                bonus.update(expected)
                bonus["payout"] += event["spinCreditedX100"]
            total = event["totalPayoutX100"]
        elif event.get("type") == "bonus_extend":
            if bonus is None or previous_type != "spin_result" or events[index - 1].get("phase") != "bonus" or total == CAP:
                raise ValueError("BONUS_EXTEND_SEQUENCE")
            scatter_count = len(events[index - 1]["scatterPositions"])
            added = min(2, 20 - bonus["awarded"]) if scatter_count >= 2 else 0
            expected_awarded = bonus["awarded"] + added
            expected_remaining = bonus["remaining"] + added
            if event.get("scatterCount") != scatter_count or event.get("added") != added or event.get("awardedAfter") != expected_awarded or event.get("remainingAfter") != expected_remaining:
                raise ValueError("BONUS_EXTEND_COUNTERS")
            bonus["awarded"] = expected_awarded
            bonus["remaining"] = expected_remaining
        elif event.get("type") == "cap_reached":
            if previous_type != "spin_result" or total != CAP or event.get("totalPayoutX100") != CAP:
                raise ValueError("CAP_SEQUENCE")
            expected_forfeited = bonus["remaining"] if bonus is not None else 0
            if event.get("forfeitedSpins") != expected_forfeited:
                raise ValueError("CAP_FORFEITED")
        elif event.get("type") == "bonus_end":
            if bonus is None or event.get("played") != bonus["played"] or event.get("bonusPayoutX100") != total - bonus_start_total:
                raise ValueError("BONUS_END_TOTAL")
            if event.get("reason") == "complete" and bonus["remaining"] != 0:
                raise ValueError("BONUS_END_REMAINING")
            if event.get("reason") == "cap" and total != CAP:
                raise ValueError("BONUS_END_CAP")
        elif event.get("type") == "round_end":
            if event.get("payoutX100") != total:
                raise ValueError("ROUND_TOTAL")
            if event.get("stopReason") != ("cap" if total == CAP else "complete"):
                raise ValueError("ROUND_STOP_REASON")
        previous_type = event.get("type")
    if total != book["payoutMultiplier"]:
        raise ValueError("BOOK_PAYOUT")
