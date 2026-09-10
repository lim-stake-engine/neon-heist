import type { GameBook } from "@neon-heist/contracts";
import { replayBook, parseCursor, type ReplayState } from "@neon-heist/replay-core";
import { RgsError, type AuthResult, type Jurisdiction, type NormalizedBalance, type NormalizedRound } from "@neon-heist/rgs-client";
import type { Mode } from "@neon-heist/rules";

export type ControllerState = "BOOT" | "LOADING" | "IDLE" | "CONFIRMING" | "REQUESTING" | "PLAYING" | "SETTLING" | "RESULT" | "RECOVERING" | "RECONCILING" | "BLOCKED" | "REPLAY_LOADING" | "REPLAY_PLAYING" | "REPLAY_RESULT";
export interface LivePort { authenticate(): Promise<AuthResult>; play(baseBetMicro: bigint, mode: Mode): Promise<{ balance: NormalizedBalance; round: NormalizedRound }>; endRound(): Promise<NormalizedBalance>; saveCursor(cursor: string): Promise<void> }
export interface PlayerPort {
  hydrate?(snapshot: ReplayState): void;
  play(book: GameBook, startAfterIndex: number, onEventComplete: (index: number) => Promise<void>): Promise<void>;
}
export type RoundContext = Readonly<{
  betID: string; mode: Mode; baseBetMicro: bigint; costMultiplier: 1 | 100; costMicro: bigint;
  currency: string; bookId: number; rulesVersion: string; mathVersion: string;
  authoritativeActive: boolean; acceptedAtMs: number;
}>;
export type ControllerViewModel = Readonly<{
  state: ControllerState; balance: NormalizedBalance | null; config: AuthResult["config"] | null;
  jurisdiction: Jurisdiction | null; round: RoundContext | null; lastError: string | null;
  canSpin: boolean; canBuy: boolean; canAcknowledge: boolean;
}>;

export class RoundController {
  private stateValue: ControllerState = "BOOT";
  private authValue: AuthResult | null = null;
  private balanceValue: NormalizedBalance | null = null;
  private currentRoundValue: NormalizedRound | null = null;
  private contextValue: RoundContext | null = null;
  private errorValue: string | null = null;
  private requestInFlight = false;
  private cycleStartedAtMs = 0;
  private listeners = new Set<(view: ControllerViewModel) => void>();
  constructor(
    private readonly live: LivePort,
    private readonly player: PlayerPort,
    private readonly clock: { now(): number; wait(ms: number): Promise<void> } = {
      now: () => Date.now(), wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    }
  ) {}

  get state(): ControllerState { return this.stateValue; }
  get auth(): AuthResult | null { return this.authValue; }
  get currentRound(): NormalizedRound | null { return this.currentRoundValue; }
  get lastError(): string | null { return this.errorValue; }
  get view(): ControllerViewModel {
    const idle = this.stateValue === "IDLE";
    const balance = this.balanceValue;
    const base = this.authValue?.config.defaultBetMicro ?? 0n;
    return Object.freeze({
      state: this.stateValue, balance, config: this.authValue?.config ?? null,
      jurisdiction: this.authValue?.jurisdiction ?? null, round: this.contextValue,
      lastError: this.errorValue,
      canSpin: idle && !!balance && balance.amountMicro >= base,
      canBuy: idle && !!balance && !this.authValue?.jurisdiction.disabledBuyFeature && balance.amountMicro >= base * 100n,
      canAcknowledge: this.stateValue === "RESULT"
    });
  }
  subscribe(listener: (view: ControllerViewModel) => void): () => void {
    this.listeners.add(listener); listener(this.view); return () => this.listeners.delete(listener);
  }
  private transition(state: ControllerState): void { this.stateValue = state; this.emit(); }
  private emit(): void { const view = this.view; for (const listener of this.listeners) listener(view); }

  async boot(): Promise<void> {
    this.transition("LOADING");
    try {
      this.authValue = await this.live.authenticate(); this.balanceValue = this.authValue.balance;
      if (this.authValue.round) {
        this.currentRoundValue = this.authValue.round; this.captureContext(this.authValue.round);
        this.transition("RECOVERING"); await this.resume(this.authValue.round, true);
      } else this.transition("IDLE");
    } catch (error) { this.block(error); }
  }

  async request(baseBetMicro: bigint, mode: Mode): Promise<void> {
    if (this.stateValue !== "IDLE" || this.requestInFlight) return;
    this.requestInFlight = true; this.errorValue = null; this.cycleStartedAtMs = this.clock.now(); this.transition("REQUESTING");
    try {
      const result = await this.live.play(baseBetMicro, mode);
      this.balanceValue = result.balance; this.currentRoundValue = result.round; this.captureContext(result.round);
      await this.resume(result.round, true);
    } catch (error) {
      if (error instanceof RgsError && error.ambiguous) await this.reconcileOnce();
      else this.block(error);
    } finally { this.requestInFlight = false; this.emit(); }
  }

  private captureContext(round: NormalizedRound): void {
    const start = round.book.events[0];
    if (start?.type !== "round_start") throw new Error("ROUND_CONTEXT_START");
    this.contextValue = Object.freeze({
      betID: round.id, mode: round.mode, baseBetMicro: round.baseBetMicro,
      costMultiplier: round.costMultiplier, costMicro: round.roundCostMicro,
      currency: this.balanceValue?.currency ?? "", bookId: round.book.id,
      rulesVersion: start.rulesVersion, mathVersion: start.mathVersion,
      authoritativeActive: round.active, acceptedAtMs: this.cycleStartedAtMs || this.clock.now()
    });
  }

  private async resume(round: NormalizedRound, mayReconcile: boolean): Promise<void> {
    const completed = parseCursor(round.cursor, round.id);
    if (completed >= round.book.events.length) throw new Error("CURSOR_OUT_OF_RANGE");
    const prefix = replayBook(round.book, completed);
    this.player.hydrate?.(prefix);
    this.transition("PLAYING");
    await this.player.play(round.book, completed, async (index) => {
      if (index < 0 || index >= round.book.events.length) throw new Error("CURSOR_OUT_OF_RANGE");
      await this.live.saveCursor(`nh1:${round.id}:${index}`);
    });
    replayBook(round.book);
    if (round.active) {
      this.transition("SETTLING");
      try { this.balanceValue = await this.live.endRound(); }
      catch (error) {
        if (mayReconcile) { await this.reconcileOnce(); return; }
        this.block(error); return;
      }
    }
    const minimum = this.authValue?.jurisdiction.minimumRoundDuration ?? 0;
    const remaining = Math.max(0, this.contextValue!.acceptedAtMs + minimum - this.clock.now());
    if (remaining) await this.clock.wait(remaining);
    this.transition("RESULT");
  }

  async reconcile(): Promise<void> { await this.reconcileOnce(); }
  private async reconcileOnce(): Promise<void> {
    this.transition("RECONCILING");
    try {
      const auth = await this.live.authenticate(); this.authValue = auth; this.balanceValue = auth.balance;
      if (!auth.round) { this.block(new Error("ROUND_STATUS_UNCERTAIN")); return; }
      this.currentRoundValue = auth.round; this.captureContext(auth.round);
      if (!auth.round.active) { this.transition("RESULT"); return; }
      await this.resume(auth.round, false);
    } catch (error) { this.block(error); }
  }

  acknowledgeResult(): void {
    if (this.stateValue !== "RESULT") return;
    this.currentRoundValue = null; this.contextValue = null; this.transition("IDLE");
  }
  private block(error: unknown): void { this.errorValue = error instanceof Error ? error.message : "UNKNOWN"; this.transition("BLOCKED"); }
}
