import {
  CAP_X100, nextVaultValue, ordinarySymbols, paylines, paytableX100,
  type EffectiveSymbol, type OrdinarySymbol, type RawSymbol, type VaultValue
} from "./config";

export type RawGrid = readonly [
  readonly [RawSymbol, RawSymbol, RawSymbol, RawSymbol],
  readonly [RawSymbol, RawSymbol, RawSymbol, RawSymbol],
  readonly [RawSymbol, RawSymbol, RawSymbol, RawSymbol],
  readonly [RawSymbol, RawSymbol, RawSymbol, RawSymbol],
  readonly [RawSymbol, RawSymbol, RawSymbol, RawSymbol]
];
export type Vaults = readonly [VaultValue, VaultValue, VaultValue, VaultValue, VaultValue];
export type Group = { id: string; fromCol: number; toCol: number; multiplier: number };
export type KeyChange = { col: number; from: VaultValue; to: VaultValue };
export type Win = {
  lineId: number; symbol: OrdinarySymbol; length: 3 | 4 | 5;
  positions: readonly (readonly [number, number])[]; multiplier: number;
  appliedGroupId: string | null; rawX100: number; creditedX100: number;
};

export function validateGrid(grid: readonly (readonly string[])[]): asserts grid is RawGrid {
  if (grid.length !== 5 || grid.some((column) => column.length !== 4)) throw new Error("GRID_SHAPE");
  const allowed = new Set<string>([...ordinarySymbols, "K", "S"]);
  for (const column of grid) {
    if (column.some((symbol) => !allowed.has(symbol))) throw new Error("GRID_SYMBOL");
    if (column.filter((symbol) => symbol === "K").length > 1) throw new Error("GRID_MULTI_KEY");
    if (column.filter((symbol) => symbol === "S").length > 1) throw new Error("GRID_MULTI_SCATTER");
  }
}

export function applyKeys(grid: RawGrid, before: Vaults): { vaultAfter: Vaults; keyChanges: KeyChange[] } {
  const after = [...before] as VaultValue[];
  const keyChanges: KeyChange[] = [];
  for (let col = 0; col < 5; col += 1) {
    if (grid[col]?.includes("K")) {
      const from = before[col]!;
      const to = nextVaultValue(from);
      after[col] = to;
      keyChanges.push({ col, from, to });
    }
  }
  return { vaultAfter: after as unknown as Vaults, keyChanges };
}

export function buildGroups(vaults: Vaults): Group[] {
  const groups: Group[] = [];
  let col = 0;
  while (col < 5) {
    if (vaults[col] === 0) { col += 1; continue; }
    const fromCol = col;
    let multiplier = 0;
    while (col < 5 && vaults[col] !== 0) { multiplier += vaults[col]!; col += 1; }
    groups.push({ id: `g${groups.length}`, fromCol, toCol: col - 1, multiplier });
  }
  return groups;
}

export function overlayWilds(grid: RawGrid, vaults: Vaults): EffectiveSymbol[][] {
  return grid.map((column, col) => column.map((symbol) => vaults[col] === 0 ? symbol : "V"));
}

function bestGroup(groups: readonly Group[], wildColumns: readonly number[]): Group | null {
  const candidates = groups.filter((group) => wildColumns.some((col) => col >= group.fromCol && col <= group.toCol));
  return candidates.reduce<Group | null>((best, group) => !best || group.multiplier > best.multiplier ? group : best, null);
}

export function evaluateLine(
  grid: readonly (readonly EffectiveSymbol[])[], lineIndex: number, groups: readonly Group[]
): Omit<Win, "creditedX100"> | null {
  const line = paylines[lineIndex];
  if (!line) throw new Error("LINE_ID");
  let best: Omit<Win, "creditedX100"> | null = null;
  for (const symbol of ordinarySymbols) for (const length of [3, 4, 5] as const) {
    const cells = Array.from({ length }, (_, col) => grid[col]?.[line[col]!]!);
    if (!cells.every((cell) => cell === symbol || cell === "V")) continue;
    const wildColumns = cells.flatMap((cell, col) => cell === "V" ? [col] : []);
    const group = bestGroup(groups, wildColumns);
    const multiplier = group?.multiplier ?? 1;
    const rawX100 = paytableX100[symbol][length] * multiplier;
    const candidate = {
      lineId: lineIndex + 1, symbol, length,
      positions: Array.from({ length }, (_, col) => [col, line[col]!] as const),
      multiplier, appliedGroupId: group?.id ?? null, rawX100
    };
    if (!best || rawX100 > best.rawX100 ||
      (rawX100 === best.rawX100 && length > best.length) ||
      (rawX100 === best.rawX100 && length === best.length && ordinarySymbols.indexOf(symbol) < ordinarySymbols.indexOf(best.symbol))) best = candidate;
  }
  return best;
}

export function resolveReveal(grid: RawGrid, vaultBefore: Vaults, roundTotalX100 = 0) {
  validateGrid(grid);
  const scatterPositions = grid.flatMap((column, col) => column.flatMap((symbol, row) => symbol === "S" ? [[col, row] as const] : []));
  const { vaultAfter, keyChanges } = applyKeys(grid, vaultBefore);
  const groups = buildGroups(vaultAfter);
  const effectiveGrid = overlayWilds(grid, vaultAfter);
  const nominal = paylines.map((_, lineIndex) => evaluateLine(effectiveGrid, lineIndex, groups)).filter((win): win is NonNullable<typeof win> => win !== null);
  const spinRawX100 = nominal.reduce((sum, win) => sum + win.rawX100, 0);
  const wins: Win[] = [];
  let totalPayoutX100 = roundTotalX100;
  for (const win of nominal) {
    const creditedX100 = Math.min(win.rawX100, Math.max(0, CAP_X100 - totalPayoutX100));
    if (creditedX100 > 0) wins.push({ ...win, creditedX100 });
    totalPayoutX100 += creditedX100;
  }
  return {
    vaultAfter, keyChanges, groups, scatterPositions, wins, spinRawX100,
    spinCreditedX100: totalPayoutX100 - roundTotalX100,
    totalPayoutX100, capReached: totalPayoutX100 === CAP_X100
  };
}
