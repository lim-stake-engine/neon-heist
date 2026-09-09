import {
  authenticateWireSchema, bookSchema, endRoundWireSchema, playWireSchema, replayWireSchema,
  payoutMicro as bookPayoutMicro, roundCostMicro, toWireNumber, wireInteger, type GameBook, type WireRound
} from "@neon-heist/contracts";
import { BONUS_COST_MULTIPLIER, type Mode } from "@neon-heist/rules";

export type Jurisdiction = {
  socialCasino: boolean; disabledFullscreen: boolean; disabledTurbo: boolean; disabledSuperTurbo: boolean;
  disabledAutoplay: boolean; disabledSlamstop: boolean; disabledSpacebar: boolean; disabledBuyFeature: boolean;
  displayNetPosition: boolean; displayRTP: boolean; displaySessionTimer: boolean; minimumRoundDuration: number;
};
export type NormalizedBalance = { amountMicro: bigint; currency: string };
export type NormalizedRound = {
  id: string; active: boolean; mode: Mode; baseBetMicro: bigint; costMultiplier: 1 | 100;
  roundCostMicro: bigint; payoutMicro: bigint | null; payoutX100: number; book: GameBook; cursor: string | null;
};
export type AuthResult = {
  balance: NormalizedBalance; config: { minBetMicro: bigint; maxBetMicro: bigint; stepBetMicro: bigint; defaultBetMicro: bigint; betLevelsMicro: bigint[] };
  jurisdiction: Jurisdiction; round: NormalizedRound | null;
};

export class RgsError extends Error {
  constructor(public readonly code: string, public readonly ambiguous: boolean, message = code) { super(message); }
}

export interface Transport { fetch(input: string, init?: RequestInit): Promise<Response> }
const safeReadBackoffMs = [0, 500, 1_500, 3_000] as const;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function normalizeRgsUrl(input: string): string {
  const candidate = input.includes("://") ? input : `https://${input}`;
  const url = new URL(candidate);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("INVALID_RGS_URL");
  return url.toString().replace(/\/$/, "");
}

function modeFromWire(mode: string): Mode {
  const value = mode.toLowerCase();
  if (value !== "base" && value !== "bonus") throw new Error("UNKNOWN_ROUND_MODE");
  return value;
}

function parseBook(state: unknown): GameBook {
  if (Array.isArray(state)) throw new Error("UNCONFIRMED_STATE_ARRAY_WRAPPER");
  if (typeof state === "object" && state !== null && "events" in state && "id" in state && "payoutMultiplier" in state) return bookSchema.parse(state);
  throw new Error("UNKNOWN_ROUND_STATE");
}

function normalizeRound(round: WireRound, expected?: { baseBetMicro: bigint; mode: Mode }): NormalizedRound {
  const book = parseBook(round.state);
  const mode = modeFromWire(round.mode);
  const costMultiplier = mode === "bonus" ? BONUS_COST_MULTIPLIER : 1;
  if (round.amount === undefined) throw new Error("ROUND_AMOUNT_REQUIRED");
  const baseBetMicro = wireInteger(round.amount, "round_amount");
  const payout = round.payout === undefined ? null : wireInteger(round.payout, "round_payout");
  const start = book.events[0];
  if (start?.type !== "round_start" || start.mode !== mode || start.costMultiplier !== costMultiplier) throw new Error("ROUND_BOOK_MODE_MISMATCH");
  if (expected && (expected.mode !== mode || expected.baseBetMicro !== baseBetMicro)) throw new Error("ROUND_REQUEST_MISMATCH");
  if (round.payoutMultiplier !== undefined && round.payoutMultiplier !== book.payoutMultiplier) throw new Error("ROUND_PAYOUT_MULTIPLIER_MISMATCH");
  if (payout !== null && payout !== bookPayoutMicro(baseBetMicro, book.payoutMultiplier)) throw new Error("ROUND_PAYOUT_MISMATCH");
  return {
    id: String(round.betID), active: round.active, mode, baseBetMicro, costMultiplier,
    roundCostMicro: roundCostMicro(baseBetMicro, costMultiplier), payoutMicro: payout,
    payoutX100: book.payoutMultiplier, book, cursor: round.event ?? null
  };
}

async function responseJson(response: Response, ambiguous: boolean): Promise<unknown> {
  let body: unknown;
  try { body = await response.json(); } catch { throw new RgsError("INVALID_JSON", ambiguous); }
  if (!response.ok) {
    const code = typeof body === "object" && body !== null && "code" in body ? String(body.code) : `HTTP_${response.status}`;
    throw new RgsError(code, ambiguous || response.status >= 500);
  }
  return body;
}

export class RgsClient {
  readonly baseUrl: string;
  private generation = 0;
  constructor(private readonly sessionID: string, rgsUrl: string, private readonly transport: Transport = { fetch: globalThis.fetch.bind(globalThis) }) {
    if (!sessionID || sessionID.length > 512) throw new Error("INVALID_SESSION_ID");
    this.baseUrl = normalizeRgsUrl(rgsUrl);
  }

  private async post(path: string, body: object, ambiguous: boolean): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await this.transport.fetch(`${this.baseUrl}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
      return await responseJson(response, ambiguous);
    } catch (error) {
      if (error instanceof RgsError) throw error;
      throw new RgsError("NETWORK", ambiguous, error instanceof Error ? error.message : "NETWORK");
    } finally { clearTimeout(timer); }
  }

  private async safeReadPost(path: string, body: object): Promise<unknown> {
    let lastError: unknown;
    for (const delay of safeReadBackoffMs) {
      if (delay) await wait(delay);
      try { return await this.post(path, body, false); }
      catch (error) {
        lastError = error;
        if (!(error instanceof RgsError) || (!error.ambiguous && error.code !== "NETWORK")) throw error;
      }
    }
    throw lastError;
  }

  async authenticate(): Promise<AuthResult> {
    const requestGeneration = ++this.generation;
    const wire = authenticateWireSchema.parse(await this.safeReadPost("/wallet/authenticate", { sessionID: this.sessionID }));
    if (requestGeneration !== this.generation) throw new RgsError("STALE_RESPONSE", false);
    return {
      balance: { amountMicro: wireInteger(wire.balance.amount, "balance"), currency: wire.balance.currency },
      config: {
        minBetMicro: wireInteger(wire.config.minBet, "min_bet"), maxBetMicro: wireInteger(wire.config.maxBet, "max_bet"),
        stepBetMicro: wireInteger(wire.config.stepBet, "step_bet"), defaultBetMicro: wireInteger(wire.config.defaultBetLevel, "default_bet"),
        betLevelsMicro: wire.config.betLevels.map((value) => wireInteger(value, "bet_level"))
      },
      jurisdiction: wire.config.jurisdiction, round: wire.round ? normalizeRound(wire.round) : null
    };
  }

  async play(baseBetMicro: bigint, mode: Mode): Promise<{ balance: NormalizedBalance; round: NormalizedRound }> {
    const body = { sessionID: this.sessionID, amount: toWireNumber(baseBetMicro, "base_bet"), mode: mode.toUpperCase() };
    const wire = playWireSchema.parse(await this.post("/wallet/play", body, true));
    return { balance: { amountMicro: wireInteger(wire.balance.amount, "balance"), currency: wire.balance.currency }, round: normalizeRound(wire.round, { baseBetMicro, mode }) };
  }

  async endRound(): Promise<NormalizedBalance> {
    const wire = endRoundWireSchema.parse(await this.post("/wallet/end-round", { sessionID: this.sessionID }, true));
    return { amountMicro: wireInteger(wire.balance.amount, "balance"), currency: wire.balance.currency };
  }

  async saveCursor(cursor: string): Promise<void> {
    if (!/^nh1:\d+:[0-9]+$/.test(cursor)) throw new Error("INVALID_CURSOR");
    await this.post("/bet/event", { sessionID: this.sessionID, event: cursor }, false);
  }
}

export async function fetchReplay(transport: Transport, rgsUrl: string, parts: { game: string; version: string; mode: string; event: string }) {
  for (const value of Object.values(parts)) if (!/^[A-Za-z0-9._-]{1,128}$/.test(value)) throw new Error("INVALID_REPLAY_PARAM");
  const base = normalizeRgsUrl(rgsUrl);
  const path = [parts.game, parts.version, parts.mode, parts.event].map(encodeURIComponent).join("/");
  let lastError: unknown;
  for (const delay of safeReadBackoffMs) {
    if (delay) await wait(delay);
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await transport.fetch(`${base}/bet/replay/${path}`, { signal: controller.signal });
      const wire = replayWireSchema.parse(await responseJson(response, false));
      return { costMultiplier: wire.costMultiplier, payoutMultiplier: wire.payoutMultiplier, book: parseBook(wire.state) };
    } catch (error) {
      lastError = error instanceof RgsError ? error : new RgsError("NETWORK", false, error instanceof Error ? error.message : "NETWORK");
      if (!(lastError instanceof RgsError) || (!lastError.ambiguous && lastError.code !== "NETWORK")) throw lastError;
    } finally { clearTimeout(timer); }
  }
  throw lastError;
}
