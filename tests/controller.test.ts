import { describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/rgs/authenticate-active.json";
import { bookSchema } from "@neon-heist/contracts";
import { RoundController, type LivePort, type PlayerPort } from "@neon-heist/game-core";
import { RgsError, type AuthResult, type NormalizedRound } from "@neon-heist/rgs-client";

const book = bookSchema.parse(fixture.round!.state);
const balance = { amountMicro: 10_000_000n, currency: "USD" };
const round = (active = true): NormalizedRound => ({
  id: "42", active, mode: "base", baseBetMicro: 1_000_000n, costMultiplier: 1,
  roundCostMicro: 1_000_000n, payoutMicro: 0n, payoutX100: 0, book, cursor: null
});
const auth = (activeRound: NormalizedRound | null): AuthResult => ({
  balance, config: { minBetMicro: 100_000n, maxBetMicro: 10_000_000n, stepBetMicro: 100_000n, defaultBetMicro: 1_000_000n, betLevelsMicro: [1_000_000n] },
  jurisdiction: { socialCasino: false, disabledFullscreen: false, disabledTurbo: false, disabledSuperTurbo: true, disabledAutoplay: true, disabledSlamstop: true, disabledSpacebar: false, disabledBuyFeature: false, displayNetPosition: false, displayRTP: false, displaySessionTimer: false, minimumRoundDuration: 0 },
  round: activeRound
});

function ports(overrides: Partial<LivePort> = {}) {
  const live: LivePort = {
    authenticate: vi.fn(async () => auth(null)),
    play: vi.fn(async () => ({ balance, round: round(true) })),
    endRound: vi.fn(async () => balance),
    saveCursor: vi.fn(async () => undefined),
    ...overrides
  };
  const player: PlayerPort = { play: vi.fn(async (candidate, start, completed) => {
    for (const event of candidate.events) if (event.index > start) await completed(event.index);
  }) };
  return { live, player };
}

describe("round controller", () => {
  it("boots into IDLE only after authenticate", async () => {
    const { live, player } = ports(); const controller = new RoundController(live, player);
    await controller.boot();
    expect(controller.state).toBe("IDLE");
    expect(live.authenticate).toHaveBeenCalledOnce();
  });

  it("persists event cursors, settles once, and requires result acknowledgement", async () => {
    const { live, player } = ports(); const controller = new RoundController(live, player);
    await controller.boot(); await controller.request(1_000_000n, "base");
    expect(controller.state).toBe("RESULT");
    expect(live.saveCursor).toHaveBeenCalledTimes(book.events.length);
    expect(live.endRound).toHaveBeenCalledOnce();
    await controller.request(1_000_000n, "base");
    expect(live.play).toHaveBeenCalledOnce();
    controller.acknowledgeResult(); expect(controller.state).toBe("IDLE");
  });

  it("re-authenticates after an ambiguous play without blindly replaying it", async () => {
    const recovered = round(false);
    const { live, player } = ports({
      play: vi.fn(async () => { throw new RgsError("NETWORK", true); }),
      authenticate: vi.fn().mockResolvedValueOnce(auth(null)).mockResolvedValueOnce(auth(recovered))
    });
    const controller = new RoundController(live, player);
    await controller.boot(); await controller.request(1_000_000n, "base");
    expect(live.play).toHaveBeenCalledOnce();
    expect(live.authenticate).toHaveBeenCalledTimes(2);
    expect(controller.state).toBe("RESULT");
  });

  it("does not settle a round that the Engine already marks inactive", async () => {
    const { live, player } = ports({ play: vi.fn(async () => ({ balance, round: round(false) })) });
    const controller = new RoundController(live, player);
    await controller.boot(); await controller.request(1_000_000n, "base");
    expect(controller.state).toBe("RESULT");
    expect(live.endRound).not.toHaveBeenCalled();
  });

  it("hydrates the completed prefix and checkpoints only after player completion", async () => {
    const resumed = { ...round(true), cursor: "nh1:42:0" };
    const order: string[] = [];
    const live = ports({ authenticate: vi.fn(async () => auth(resumed)) }).live;
    live.saveCursor = vi.fn(async (cursor) => { order.push(`save:${cursor}`); });
    const player: PlayerPort = {
      hydrate: vi.fn(() => { order.push("hydrate"); }),
      play: vi.fn(async (candidate, start, complete) => {
        order.push(`play:${start}`);
        for (const event of candidate.events) if (event.index > start) {
          order.push(`visual:${event.index}`); await complete(event.index);
        }
      })
    };
    const controller = new RoundController(live, player);
    await controller.boot();
    expect(order[0]).toBe("hydrate");
    expect(order.slice(1, 4)).toEqual(["play:0", "visual:1", "save:nh1:42:1"]);
  });

  it("bounds persistent settlement recovery to one authenticate and one retry", async () => {
    const active = round(true);
    const { live, player } = ports({
      authenticate: vi.fn().mockResolvedValueOnce(auth(null)).mockResolvedValueOnce(auth(active)),
      endRound: vi.fn(async () => { throw new RgsError("NETWORK", true); })
    });
    const controller = new RoundController(live, player);
    await controller.boot(); await controller.request(1_000_000n, "base");
    expect(controller.state).toBe("BLOCKED");
    expect(live.authenticate).toHaveBeenCalledTimes(2);
    expect(live.endRound).toHaveBeenCalledTimes(2);
  });

  it("holds RESULT until the jurisdiction minimum round duration has elapsed", async () => {
    let now = 1_000;
    const waits: number[] = [];
    const timedAuth = auth(null); timedAuth.jurisdiction.minimumRoundDuration = 1_000;
    const { live, player } = ports({ authenticate: vi.fn(async () => timedAuth) });
    const controller = new RoundController(live, player, {
      now: () => now,
      wait: async (ms) => { waits.push(ms); now += ms; }
    });
    await controller.boot(); await controller.request(1_000_000n, "base");
    expect(waits).toEqual([1_000]);
    expect(controller.state).toBe("RESULT");
  });
});
