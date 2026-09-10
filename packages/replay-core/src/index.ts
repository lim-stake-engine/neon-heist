import { gameEventSchema, type GameBook, type GameEvent } from "@neon-heist/contracts";
import { BONUS_VAULT_START, CAP_X100, resolveReveal, retriggerAdded, scatterAward, type Mode, type RawGrid, type Vaults, type Win } from "@neon-heist/rules";

export type ReplayState = {
  started: boolean; ended: boolean; mode: Mode | null; lastIndex: number; roundId: number | null;
  vaults: Vaults; totalPayoutX100: number; bonus: null | { source: "scatter" | "purchase"; played: number; awarded: number; remaining: number; payoutX100: number };
  baseSpinSeen: boolean; lastSpinPhase: "base" | "bonus" | null; lastScatterCount: number;
  grid: RawGrid | null; wins: readonly Win[]; spinPayoutX100: number; capForfeitedSpins: number;
  stopReason: "complete" | "cap" | null; lastEventType: GameEvent["type"] | null; bonusEnded: boolean;
};

export const initialReplayState = (): ReplayState => ({
  started: false, ended: false, mode: null, lastIndex: -1, roundId: null,
  vaults: [0, 0, 0, 0, 0], totalPayoutX100: 0, bonus: null,
  baseSpinSeen: false, lastSpinPhase: null, lastScatterCount: 0,
  grid: null, wins: [], spinPayoutX100: 0, capForfeitedSpins: 0, stopReason: null,
  lastEventType: null, bonusEnded: false
});

function assertEqual(actual: unknown, expected: unknown, code: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(code);
}

export function reduceEvent(state: ReplayState, untrusted: unknown): ReplayState {
  const event = gameEventSchema.parse(untrusted);
  if (event.index <= state.lastIndex) return state;
  if (event.index !== state.lastIndex + 1) throw new Error("EVENT_INDEX_GAP");
  if (state.ended) throw new Error("EVENT_AFTER_END");
  if (state.stopReason === "cap" && event.type !== "bonus_end" && event.type !== "round_end") throw new Error("EVENT_AFTER_CAP");
  const next: ReplayState = structuredClone(state);
  next.lastIndex = event.index; next.lastEventType = event.type;
  switch (event.type) {
    case "round_start":
      if (state.started || event.index !== 0) throw new Error("INVALID_ROUND_START");
      next.started = true; next.mode = event.mode;
      break;
    case "bonus_start":
      if (!state.started || state.bonus) throw new Error("INVALID_BONUS_START");
      if (event.source === "purchase" && (state.mode !== "bonus" || event.awarded !== 8)) throw new Error("INVALID_PURCHASE_START");
      if (event.source === "scatter" && (state.mode !== "base" || !state.baseSpinSeen || state.lastSpinPhase !== "base" || scatterAward(state.lastScatterCount) !== event.awarded)) throw new Error("INVALID_NATURAL_BONUS_START");
      if (event.vaults.some((value, i) => value !== BONUS_VAULT_START[i])) throw new Error("INVALID_BONUS_VAULTS");
      next.vaults = [...event.vaults];
      next.bonus = { source: event.source, played: 0, awarded: event.awarded, remaining: event.awarded, payoutX100: 0 };
      break;
    case "spin_result":
      if (!state.started) throw new Error("SPIN_BEFORE_START");
      if (event.vaultBefore.some((value, i) => value !== state.vaults[i])) throw new Error("VAULT_SEQUENCE");
      const resolved = resolveReveal(event.rawGrid, event.vaultBefore, state.totalPayoutX100);
      for (const key of ["vaultAfter", "keyChanges", "scatterPositions", "groups", "wins", "spinRawX100", "spinCreditedX100", "totalPayoutX100", "capReached"] as const) {
        assertEqual(event[key], resolved[key], `SPIN_MISMATCH_${key.toUpperCase()}`);
      }
      next.vaults = [...event.vaultAfter]; next.totalPayoutX100 = event.totalPayoutX100;
      next.grid = structuredClone(event.rawGrid); next.wins = structuredClone(event.wins); next.spinPayoutX100 = event.spinCreditedX100;
      if (event.phase === "base") {
        if (state.mode !== "base" || state.baseSpinSeen || state.bonus || event.spinIndex !== 0 || event.counters !== null) throw new Error("INVALID_BASE_SPIN");
        next.baseSpinSeen = true;
      } else {
        if (!state.bonus || !event.counters) throw new Error("BONUS_COUNTERS_REQUIRED");
        if (state.bonusEnded || state.bonus.remaining <= 0) throw new Error("BONUS_SPIN_AFTER_END");
        const expected = { played: state.bonus.played + 1, awarded: state.bonus.awarded, remaining: state.bonus.remaining - 1 };
        assertEqual(event.counters, expected, "BONUS_COUNTER_MISMATCH");
        if (event.spinIndex !== expected.played) throw new Error("BONUS_SPIN_INDEX");
        next.bonus = { ...state.bonus, ...expected, payoutX100: state.bonus.payoutX100 + event.spinCreditedX100 };
      }
      next.lastSpinPhase = event.phase; next.lastScatterCount = event.scatterPositions.length;
      break;
    case "bonus_extend":
      if (!state.bonus || state.bonusEnded || state.lastEventType !== "spin_result" || state.lastSpinPhase !== "bonus" || state.totalPayoutX100 === CAP_X100) throw new Error("EXTEND_WITHOUT_BONUS");
      const added = retriggerAdded(state.lastScatterCount, state.bonus.awarded);
      if (!added || event.scatterCount !== state.lastScatterCount || event.added !== added || event.awardedAfter !== state.bonus.awarded + added || event.remainingAfter !== state.bonus.remaining + added) throw new Error("BONUS_EXTEND_MISMATCH");
      next.bonus = { ...state.bonus, awarded: event.awardedAfter, remaining: event.remainingAfter };
      break;
    case "cap_reached":
      if (state.totalPayoutX100 !== CAP_X100 || state.lastEventType !== "spin_result" || event.totalPayoutX100 !== CAP_X100 || event.forfeitedSpins !== (state.bonus?.remaining ?? 0)) throw new Error("CAP_WITHOUT_TOTAL");
      next.stopReason = "cap"; next.capForfeitedSpins = event.forfeitedSpins;
      break;
    case "bonus_end":
      if (!state.bonus || state.bonusEnded || event.played !== state.bonus.played || event.bonusPayoutX100 !== state.bonus.payoutX100) throw new Error("INVALID_BONUS_END");
      if (event.reason === "complete" && state.bonus.remaining !== 0) throw new Error("BONUS_END_REMAINING");
      if (event.reason === "cap" && state.stopReason !== "cap") throw new Error("BONUS_END_CAP");
      next.bonusEnded = true;
      break;
    case "round_end":
      if (state.mode === "base" && !state.baseSpinSeen) throw new Error("MISSING_BASE_SPIN");
      if (state.mode === "bonus" && !state.bonus) throw new Error("MISSING_PURCHASE_BONUS");
      if (state.mode === "base" && !state.bonus && scatterAward(state.lastScatterCount) > 0) throw new Error("MISSING_NATURAL_BONUS");
      if (state.bonus && (!state.bonusEnded || state.lastEventType !== "bonus_end")) throw new Error("ROUND_BEFORE_BONUS_END");
      if (event.payoutX100 !== state.totalPayoutX100) throw new Error("ROUND_TOTAL_MISMATCH");
      if (event.stopReason !== (state.totalPayoutX100 === CAP_X100 ? "cap" : "complete")) throw new Error("INVALID_CAP_END");
      next.ended = true; next.stopReason = event.stopReason;
      break;
  }
  return next;
}

export function replayBook(book: GameBook, throughIndex = Number.MAX_SAFE_INTEGER): ReplayState {
  let state = initialReplayState();
  for (const event of book.events) if (event.index <= throughIndex) state = reduceEvent(state, event);
  if (throughIndex === Number.MAX_SAFE_INTEGER) {
    if (!state.ended || state.totalPayoutX100 !== book.payoutMultiplier) throw new Error("BOOK_PAYOUT_MISMATCH");
    if (book.events.at(-1)?.type !== "round_end") throw new Error("ROUND_END_NOT_LAST");
  }
  return state;
}

export function parseCursor(cursor: string | null, betID: string): number {
  if (!cursor) return -1;
  const match = /^nh1:(\d+):(\d+)$/.exec(cursor);
  if (!match || match[1] !== betID) throw new Error("INVALID_CURSOR");
  return Number(match[2]);
}

export function cursorFor(betID: string, event: GameEvent): string { return `nh1:${betID}:${event.index}`; }
