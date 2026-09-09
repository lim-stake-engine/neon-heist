#!/usr/bin/env python3
"""Verify that purchased Blackout and natural 3-scatter Blackout share the same eight-spin RNG catalog."""
from __future__ import annotations
import argparse, json
from pathlib import Path
from verify import read_books

def bonus_start(book): return next((event for event in book["events"] if event["type"]=="bonus_start"),None)
def grids(book): return [event["rawGrid"] for event in book["events"] if event["type"]=="spin_result" and event["phase"]=="bonus"][:8]

def main():
    parser=argparse.ArgumentParser(); parser.add_argument("--dir",type=Path,default=Path("math/output/draft")); args=parser.parse_args()
    checked=0
    for base,bonus in zip(read_books(args.dir/"books_base.jsonl.zst"),read_books(args.dir/"books_bonus.jsonl.zst"),strict=True):
        if base["id"] != bonus["id"]: raise ValueError("CATALOG_ID_DRIFT")
        start=bonus_start(base)
        if start and start["source"]=="scatter" and start["awarded"]==8:
            purchase=bonus_start(bonus)
            if not purchase or purchase["source"]!="purchase" or purchase["awarded"]!=8: raise ValueError("PURCHASE_SCENARIO_MISSING")
            if start["bonusScenarioId"] != purchase["bonusScenarioId"]: raise ValueError("SCENARIO_ID_DRIFT")
            if grids(base) != grids(bonus): raise ValueError("COMMON_EIGHT_SPIN_DRIFT")
            checked += 1
    if not checked: raise ValueError("NO_SHARED_SCENARIOS")
    result={"status":"PASS","sharedNaturalThreeScatterBooks":checked,"comparison":"bonusScenarioId and first eight rawGrid events"}
    (args.dir/"shared-scenario-report.json").write_text(json.dumps(result,indent=2)+"\n"); print(json.dumps(result,indent=2))
if __name__=="__main__": main()
