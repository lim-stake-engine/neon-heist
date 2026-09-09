#!/usr/bin/env python3
"""Deterministic experience-risk simulations from the exact weighted base catalog."""
from __future__ import annotations
import argparse, bisect, csv, json, random, subprocess
from pathlib import Path

SEED = 0x53455353494F4E

def bonus_ids(path: Path) -> set[int]:
    process = subprocess.Popen(["zstd", "-dc", str(path)], stdout=subprocess.PIPE, text=True)
    assert process.stdout is not None
    result = set()
    for line in process.stdout:
        book = json.loads(line)
        if any(event["type"] == "bonus_start" for event in book["events"]): result.add(book["id"])
    if process.wait() != 0: raise RuntimeError("zstd failed")
    return result

def percentile(values: list[float], q: float):
    ordered = sorted(values); return ordered[min(len(ordered)-1, round((len(ordered)-1)*q))]

def simulate(directory: Path, runs: int):
    rows = [(int(book), int(weight), int(payout)) for book,weight,payout in csv.reader((directory/"lookUpTable_base_0.csv").open())]
    cumulative=[]; total=0
    for _,weight,_ in rows: total+=weight; cumulative.append(total)
    bonuses=bonus_ids(directory/"books_base.jsonl.zst"); rng=random.Random(SEED)
    result={"seed":SEED,"runsPerLength":runs,"stakeB":1,"sessions":{}}
    for length in (50,100,250):
        nets=[]; drawdowns=[]; no_bonus=0; zero_streaks=[]
        for _ in range(runs):
            bankroll=peak=0.0; max_drawdown=0.0; found_bonus=False; zero_run=max_zero=0
            for _round in range(length):
                index=bisect.bisect_right(cumulative,rng.randrange(total)); book_id,_,payout=rows[index]
                value=payout/100; bankroll+=value-1; peak=max(peak,bankroll); max_drawdown=max(max_drawdown,peak-bankroll)
                found_bonus |= book_id in bonuses
                if payout==0: zero_run+=1; max_zero=max(max_zero,zero_run)
                else: zero_run=0
            nets.append(bankroll); drawdowns.append(max_drawdown); zero_streaks.append(max_zero); no_bonus += not found_bonus
        result["sessions"][str(length)]={
          "netB":{"mean":sum(nets)/runs,"p05":percentile(nets,.05),"p50":percentile(nets,.5),"p95":percentile(nets,.95)},
          "maxDrawdownB":{"p50":percentile(drawdowns,.5),"p95":percentile(drawdowns,.95),"p99":percentile(drawdowns,.99)},
          "noBlackoutPercent":no_bonus/runs*100,
          "maxZeroReturnStreak":{"p50":percentile(zero_streaks,.5),"p95":percentile(zero_streaks,.95)}
        }
    return result

def main():
    parser=argparse.ArgumentParser(); parser.add_argument("--dir",type=Path,default=Path("math/output/draft")); parser.add_argument("--runs",type=int,default=20_000); args=parser.parse_args()
    report=simulate(args.dir,args.runs); path=args.dir/"session-report.json"; path.write_text(json.dumps(report,indent=2)+"\n"); print(json.dumps(report,indent=2))
if __name__=="__main__": main()
