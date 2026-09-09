import source from "../../../math/config/rules.v1.json";

export const RULES_VERSION = source.rulesVersion;
export const SCHEMA_VERSION = source.schemaVersion as 1;
export const CAP_X100 = source.capX100;
export const BONUS_COST_MULTIPLIER = source.bonusCostMultiplier as 100;
export const BONUS_VAULT_START = source.bonusVaultStart as unknown as readonly [0, 0, 2, 0, 0];
export const VAULT_VALUES = source.vaultValues as unknown as readonly [0, 2, 3, 5, 8];

export const ordinarySymbols = ["H1", "H2", "H3", "H4", "L1", "L2", "L3", "L4"] as const;
export const rawSymbols = [...ordinarySymbols, "K", "S"] as const;
export type OrdinarySymbol = (typeof ordinarySymbols)[number];
export type RawSymbol = (typeof rawSymbols)[number];
export type EffectiveSymbol = OrdinarySymbol | "K" | "S" | "V";
export type VaultValue = (typeof VAULT_VALUES)[number];
export type Mode = "base" | "bonus";

export const paytableX100 = source.paytableX100 as unknown as Readonly<Record<OrdinarySymbol, Readonly<Record<3 | 4 | 5, number>>>>;

export const paylines = source.paylines as unknown as readonly (readonly [number, number, number, number, number])[];

export function nextVaultValue(value: VaultValue): VaultValue {
  return value === 0 ? 2 : value === 2 ? 3 : value === 3 ? 5 : 8;
}

export function scatterAward(count: number): 0 | 8 | 10 | 12 {
  return count === 3 ? 8 : count === 4 ? 10 : count === 5 ? 12 : 0;
}

export function retriggerAdded(scatterCount: number, awarded: number): number {
  return scatterCount >= 2 ? Math.min(2, Math.max(0, 20 - awarded)) : 0;
}
