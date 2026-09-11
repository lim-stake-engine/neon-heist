import { payoutMicro, type GameBook } from "@neon-heist/contracts";
import type { LivePort } from "@neon-heist/game-core";
import type { AuthResult, NormalizedBalance, NormalizedRound } from "@neon-heist/rgs-client";
import type { Mode } from "@neon-heist/rules";
import { demoBaseBooks, fixtureBook, fixtureBonusBook, fixtureCapBook, fixtureMergeBook, fixtureNaturalFiveBook, fixtureNaturalFourBook, fixtureNaturalThreeBook, fixtureRetriggerBook } from "./fixture";

const jurisdiction: AuthResult["jurisdiction"] = {
  socialCasino: false, disabledFullscreen: false, disabledTurbo: false, disabledSuperTurbo: true,
  disabledAutoplay: true, disabledSlamstop: true, disabledSpacebar: false, disabledBuyFeature: false,
  displayNetPosition: true, displayRTP: false, displaySessionTimer: true, minimumRoundDuration: 0
};

export class LocalRoundPort implements LivePort {
  private balance: NormalizedBalance = { amountMicro: 1_000_000_000n, currency: "USD" };
  private sequence = 0;
  private active: NormalizedRound | null = null;
  private cursor: string | null = null;
  constructor(private readonly scenario: string | null = null) {}

  async authenticate(): Promise<AuthResult> {
    return {
      balance: { ...this.balance },
      config: { minBetMicro: 100_000n, maxBetMicro: 10_000_000n, stepBetMicro: 100_000n, defaultBetMicro: 1_000_000n, betLevelsMicro: [100_000n, 200_000n, 500_000n, 1_000_000n, 2_000_000n, 5_000_000n, 10_000_000n] },
      jurisdiction, round: this.active ? { ...this.active, cursor: this.cursor } : null
    };
  }

  async play(baseBetMicro: bigint, mode: Mode): Promise<{ balance: NormalizedBalance; round: NormalizedRound }> {
    if (this.active) throw new Error("DEMO_ROUND_ACTIVE");
    const costMultiplier: 1 | 100 = mode === "bonus" ? 100 : 1;
    const cost = baseBetMicro * BigInt(costMultiplier);
    if (this.balance.amountMicro < cost) throw new Error("INSUFFICIENT_DEMO_FUNDS");
    const book = this.selectBook(mode);
    this.balance = { ...this.balance, amountMicro: this.balance.amountMicro - cost };
    this.sequence += 1; this.cursor = null;
    this.active = {
      id: String(9_100_000 + this.sequence), active: true, mode, baseBetMicro,
      costMultiplier, roundCostMicro: cost, payoutMicro: payoutMicro(baseBetMicro, book.payoutMultiplier),
      payoutX100: book.payoutMultiplier, book, cursor: null
    };
    return { balance: { ...this.balance }, round: this.active };
  }

  async endRound(): Promise<NormalizedBalance> {
    if (!this.active) throw new Error("NO_ACTIVE_DEMO_ROUND");
    this.balance = { ...this.balance, amountMicro: this.balance.amountMicro + (this.active.payoutMicro ?? 0n) };
    this.active = null; this.cursor = null;
    return { ...this.balance };
  }
  async saveCursor(cursor: string): Promise<void> { this.cursor = cursor; }

  private selectBook(mode: Mode): GameBook {
    if (mode === "base") {
      if (this.scenario === "p2") return fixtureBook;
      if (this.scenario === "natural3") return fixtureNaturalThreeBook;
      if (this.scenario === "natural4") return fixtureNaturalFourBook;
      if (this.scenario === "natural5") return fixtureNaturalFiveBook;
      return demoBaseBooks[this.sequence % demoBaseBooks.length]!;
    }
    if (this.scenario === "merge" || this.scenario === "p2") return fixtureMergeBook;
    if (this.scenario === "cap") return fixtureCapBook;
    if (this.scenario === "retrigger") return fixtureRetriggerBook;
    return fixtureBonusBook;
  }
}
