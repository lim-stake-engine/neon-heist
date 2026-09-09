import { z } from "zod";
import { CAP_X100, ordinarySymbols, rawSymbols } from "@neon-heist/rules";

const safeUnsigned = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const vaultValue = z.union([z.literal(0), z.literal(2), z.literal(3), z.literal(5), z.literal(8)]);
const vaults = z.tuple([vaultValue, vaultValue, vaultValue, vaultValue, vaultValue]);
const rawSymbol = z.enum(rawSymbols);
const gridColumn = z.tuple([rawSymbol, rawSymbol, rawSymbol, rawSymbol]);
const rawGrid = z.tuple([gridColumn, gridColumn, gridColumn, gridColumn, gridColumn]).superRefine((grid, context) => {
  grid.forEach((column, col) => {
    if (column.filter((symbol) => symbol === "K").length > 1) context.addIssue({ code: "custom", message: `multiple K in column ${col}` });
    if (column.filter((symbol) => symbol === "S").length > 1) context.addIssue({ code: "custom", message: `multiple S in column ${col}` });
  });
});
const position = z.tuple([z.number().int().min(0).max(4), z.number().int().min(0).max(3)]);
const eventBase = { index: z.number().int().nonnegative() };

export const roundStartSchema = z.object({
  ...eventBase, type: z.literal("round_start"), schemaVersion: z.literal(1), rulesVersion: z.string().min(1),
  mathVersion: z.string().min(1), mode: z.enum(["base", "bonus"]), costMultiplier: z.union([z.literal(1), z.literal(100)]), capX100: z.literal(CAP_X100)
}).strict();
export const bonusStartSchema = z.object({
  ...eventBase, type: z.literal("bonus_start"), source: z.enum(["scatter", "purchase"]), awarded: z.union([z.literal(8), z.literal(10), z.literal(12)]),
  vaults: z.tuple([z.literal(0), z.literal(0), z.literal(2), z.literal(0), z.literal(0)]), bonusScenarioId: z.string().min(1)
}).strict();
export const spinResultSchema = z.object({
  ...eventBase, type: z.literal("spin_result"), phase: z.enum(["base", "bonus"]), spinIndex: z.number().int().min(0).max(20), rawGrid,
  vaultBefore: vaults, vaultAfter: vaults,
  keyChanges: z.array(z.object({ col: z.number().int().min(0).max(4), from: vaultValue, to: vaultValue }).strict()),
  scatterPositions: z.array(position),
  groups: z.array(z.object({ id: z.string().regex(/^g\d+$/), fromCol: z.number().int().min(0).max(4), toCol: z.number().int().min(0).max(4), multiplier: z.number().int().min(2).max(40) }).strict()),
  wins: z.array(z.object({
    lineId: z.number().int().min(1).max(20), symbol: z.enum(ordinarySymbols), length: z.union([z.literal(3), z.literal(4), z.literal(5)]),
    positions: z.array(position).min(3).max(5), multiplier: z.number().int().min(1).max(40), appliedGroupId: z.string().regex(/^g\d+$/).nullable(),
    rawX100: safeUnsigned, creditedX100: safeUnsigned
  }).strict()),
  spinRawX100: safeUnsigned, spinCreditedX100: safeUnsigned, totalPayoutX100: safeUnsigned.max(CAP_X100),
  counters: z.object({ played: z.number().int().min(1).max(20), awarded: z.number().int().min(8).max(20), remaining: z.number().int().min(0).max(19) }).strict().nullable(),
  capReached: z.boolean()
}).strict();
export const bonusExtendSchema = z.object({ ...eventBase, type: z.literal("bonus_extend"), scatterCount: z.number().int().min(2).max(5), added: z.number().int().min(0).max(2), awardedAfter: z.number().int().min(8).max(20), remainingAfter: z.number().int().min(0).max(20) }).strict();
export const capReachedSchema = z.object({ ...eventBase, type: z.literal("cap_reached"), totalPayoutX100: z.literal(CAP_X100), forfeitedSpins: z.number().int().nonnegative().max(19) }).strict();
export const bonusEndSchema = z.object({ ...eventBase, type: z.literal("bonus_end"), played: z.number().int().min(1).max(20), bonusPayoutX100: safeUnsigned, reason: z.enum(["complete", "cap"]) }).strict();
export const roundEndSchema = z.object({ ...eventBase, type: z.literal("round_end"), payoutX100: safeUnsigned.max(CAP_X100), stopReason: z.enum(["complete", "cap"]) }).strict();

export const gameEventSchema = z.discriminatedUnion("type", [roundStartSchema, bonusStartSchema, spinResultSchema, bonusExtendSchema, capReachedSchema, bonusEndSchema, roundEndSchema]);
export type GameEvent = z.infer<typeof gameEventSchema>;
export const bookSchema = z.object({ id: safeUnsigned, payoutMultiplier: safeUnsigned.max(CAP_X100), events: z.array(gameEventSchema).min(3) }).strict();
export type GameBook = z.infer<typeof bookSchema>;

const jurisdictionSchema = z.object({
  socialCasino: z.boolean().default(false), disabledFullscreen: z.boolean().default(false), disabledTurbo: z.boolean().default(false),
  disabledSuperTurbo: z.boolean().default(true), disabledAutoplay: z.boolean().default(true), disabledSlamstop: z.boolean().default(true),
  disabledSpacebar: z.boolean().default(false), disabledBuyFeature: z.boolean().default(false), displayNetPosition: z.boolean().default(false),
  displayRTP: z.boolean().default(false), displaySessionTimer: z.boolean().default(false), minimumRoundDuration: safeUnsigned.default(0)
}).passthrough();
const balanceSchema = z.object({ amount: safeUnsigned, currency: z.string().min(3).max(8) }).strict();
const wireRoundSchema = z.object({
  betID: z.union([safeUnsigned, z.string().regex(/^\d+$/)]), amount: safeUnsigned.optional(), payout: safeUnsigned.optional(), payoutMultiplier: safeUnsigned.optional(),
  active: z.boolean(), mode: z.string().min(1).max(64), event: z.string().max(256).optional(), state: z.unknown()
}).passthrough();
export const authenticateWireSchema = z.object({ balance: balanceSchema, config: z.object({
  minBet: safeUnsigned, maxBet: safeUnsigned, stepBet: safeUnsigned, defaultBetLevel: safeUnsigned, betLevels: z.array(safeUnsigned), jurisdiction: jurisdictionSchema
}).strict(), round: wireRoundSchema.nullable() }).strict();
export const playWireSchema = z.object({ balance: balanceSchema, round: wireRoundSchema }).strict();
export const endRoundWireSchema = z.object({ balance: balanceSchema }).strict();
export const replayWireSchema = z.object({ payoutMultiplier: z.number().nonnegative(), costMultiplier: z.number().positive(), state: z.unknown() }).strict();
export type AuthenticateWire = z.infer<typeof authenticateWireSchema>;
export type WireRound = z.infer<typeof wireRoundSchema>;
