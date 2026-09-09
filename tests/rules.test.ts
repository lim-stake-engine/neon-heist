import { describe, expect, it } from "vitest";
import { CAP_X100, buildGroups, nextVaultValue, ordinarySymbols, paylines, resolveReveal, type RawGrid, type RawSymbol, type Vaults } from "@neon-heist/rules";

const grid = (rows: RawSymbol[][]): RawGrid => rows as unknown as RawGrid;
const filler = (top: RawSymbol[]): RawGrid => grid(top.map((value, i) => [value, ordinarySymbols[(i + 1) % 8]!, ordinarySymbols[(i + 3) % 8]!, ordinarySymbols[(i + 5) % 8]!])) ;

describe("fixed rules", () => {
  it("contains 20 unique five-column lines", () => {
    expect(paylines).toHaveLength(20);
    expect(new Set(paylines.map((line) => line.join(""))).size).toBe(20);
  });
  it("implements 0→2→3→5→8→8", () => {
    expect([0, 2, 3, 5, 8, 8]).toEqual([0, nextVaultValue(0), nextVaultValue(2), nextVaultValue(3), nextVaultValue(5), nextVaultValue(8)]);
  });
  it("E01 pays 0.25B", () => {
    const result = resolveReveal(filler(["H2", "H2", "H2", "L1", "L2"]), [0,0,0,0,0]);
    expect(result.wins.find((win) => win.lineId === 1)?.rawX100).toBe(25);
  });
  it("E03 joins [0,3,0,5,0] into 10x and pays H1x4 as 15B", () => {
    const input = filler(["H1", "H1", "K", "H1", "L1"]);
    const result = resolveReveal(input, [0,3,0,5,0]);
    expect(result.vaultAfter).toEqual([0,3,2,5,0]);
    expect(result.groups).toEqual([{ id: "g0", fromCol: 1, toCol: 3, multiplier: 10 }]);
    expect(result.wins.find((win) => win.lineId === 1)?.rawX100).toBe(1500);
  });
  it("E05 chooses the larger of two groups, never sum/product", () => {
    const result = resolveReveal(filler(["K", "H1", "K", "H1", "L2"]), [2,0,3,0,0]);
    expect(result.wins.find((win) => win.lineId === 1)?.multiplier).toBe(5);
  });
  it("E06 all wild is 4000B", () => {
    const result = resolveReveal(filler(["K","K","K","K","K"]), [8,8,8,8,8]);
    expect(result.spinRawX100).toBe(400_000);
  });
  it("E08 credits only the CAP remainder", () => {
    const result = resolveReveal(filler(["H1","H1","H1","L1","L2"]), [0,0,0,0,0], CAP_X100 - 10);
    expect(result.spinCreditedX100).toBe(10);
    expect(result.totalPayoutX100).toBe(CAP_X100);
  });
  it("enumerates all 3125 vault states with valid contiguous groups", () => {
    const values = [0,2,3,5,8] as const; let count = 0;
    for (const a of values) for (const b of values) for (const c of values) for (const d of values) for (const e of values) {
      const vaults: Vaults = [a,b,c,d,e]; const groups = buildGroups(vaults); count += 1;
      for (const group of groups) expect(group.multiplier).toBe(vaults.slice(group.fromCol, group.toCol + 1).reduce((sum, value) => sum + value, 0));
    }
    expect(count).toBe(3125);
  });
});
