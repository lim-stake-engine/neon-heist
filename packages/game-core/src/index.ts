import type { GameBook } from "@neon-heist/contracts";
import { replayBook, parseCursor } from "@neon-heist/replay-core";
import { RgsError, type AuthResult, type NormalizedBalance, type NormalizedRound } from "@neon-heist/rgs-client";
import type { Mode } from "@neon-heist/rules";

export type ControllerState = "BOOT" | "LOADING" | "IDLE" | "CONFIRMING" | "REQUESTING" | "PLAYING" | "SETTLING" | "RESULT" | "RECOVERING" | "RECONCILING" | "BLOCKED" | "REPLAY_LOADING" | "REPLAY_PLAYING" | "REPLAY_RESULT";
export interface LivePort { authenticate(): Promise<AuthResult>; play(baseBetMicro: bigint, mode: Mode): Promise<{ balance: NormalizedBalance; round: NormalizedRound }>; endRound(): Promise<NormalizedBalance>; saveCursor(cursor: string): Promise<void> }
export interface PlayerPort { play(book: GameBook, startAfterIndex: number, onEventComplete: (index: number) => Promise<void>): Promise<void> }

export class RoundController {
  state: ControllerState = "BOOT";
  auth: AuthResult | null = null;
  currentRound: NormalizedRound | null = null;
  lastError: string | null = null;
  private requestInFlight = false;
  constructor(private readonly live: LivePort, private readonly player: PlayerPort) {}

  async boot(): Promise<void> {
    this.state = "LOADING";
    try {
      this.auth = await this.live.authenticate();
      if (this.auth.round) { this.currentRound = this.auth.round; this.state = "RECOVERING"; await this.resume(this.auth.round); }
      else this.state = "IDLE";
    } catch (error) { this.block(error); }
  }

  async request(baseBetMicro: bigint, mode: Mode): Promise<void> {
    if (this.state !== "IDLE" || this.requestInFlight) return;
    this.requestInFlight = true; this.state = "REQUESTING";
    try {
      const result = await this.live.play(baseBetMicro, mode);
      this.currentRound = result.round;
      if (this.auth) this.auth.balance = result.balance;
      await this.resume(result.round);
    } catch (error) {
      if (error instanceof RgsError && error.ambiguous) { this.state = "RECONCILING"; await this.reconcile(); }
      else this.block(error);
    } finally { this.requestInFlight = false; }
  }

  private async resume(round: NormalizedRound): Promise<void> {
    const completed = parseCursor(round.cursor, round.id);
    replayBook(round.book, completed);
    this.state = "PLAYING";
    await this.player.play(round.book, completed, async (index) => { await this.live.saveCursor(`nh1:${round.id}:${index}`); });
    replayBook(round.book);
    if (round.active) {
      this.state = "SETTLING";
      try { const balance = await this.live.endRound(); if (this.auth) this.auth.balance = balance; }
      catch { this.state = "RECONCILING"; await this.reconcile(); return; }
    }
    this.state = "RESULT";
  }

  async reconcile(): Promise<void> {
    this.state = "RECONCILING";
    try {
      const auth = await this.live.authenticate(); this.auth = auth;
      if (auth.round && (!this.currentRound || auth.round.id !== this.currentRound.id || auth.round.active)) { this.currentRound = auth.round; await this.resume(auth.round); return; }
      if (auth.round && this.currentRound && auth.round.id === this.currentRound.id && !auth.round.active) { this.currentRound = auth.round; this.state = "RESULT"; return; }
      this.block(new Error("ROUND_STATUS_UNCERTAIN"));
    } catch (error) { this.block(error); }
  }

  acknowledgeResult(): void { if (this.state === "RESULT") { this.currentRound = null; this.state = "IDLE"; } }
  private block(error: unknown): void { this.lastError = error instanceof Error ? error.message : "UNKNOWN"; this.state = "BLOCKED"; }
}
