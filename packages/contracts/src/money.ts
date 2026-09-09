export const MICRO_PER_UNIT = 1_000_000n;

export function wireInteger(value: unknown, field: string): bigint {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error(`INVALID_${field.toUpperCase()}`);
  return BigInt(value);
}

export function toWireNumber(value: bigint, field: string): number {
  if (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`UNSAFE_${field.toUpperCase()}`);
  return Number(value);
}

export function roundCostMicro(baseBetMicro: bigint, costMultiplier: number): bigint {
  if (!Number.isSafeInteger(costMultiplier) || costMultiplier <= 0) throw new Error("INVALID_COST_MULTIPLIER");
  return baseBetMicro * BigInt(costMultiplier);
}

export function payoutMicro(baseBetMicro: bigint, payoutX100: number): bigint {
  if (!Number.isSafeInteger(payoutX100) || payoutX100 < 0) throw new Error("INVALID_PAYOUT_X100");
  const numerator = baseBetMicro * BigInt(payoutX100);
  if (numerator % 100n !== 0n) throw new Error("UNREPRESENTABLE_PAYOUT");
  return numerator / 100n;
}
