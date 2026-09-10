import { describe, expect, it } from "vitest";
import { LocalRoundPort } from "../apps/game/src/demo";

describe("interactive demo round port", () => {
  it("runs ten paid rounds with one debit/credit each and varied deterministic books", async () => {
    const port = new LocalRoundPort();
    const opening = await port.authenticate();
    let expected = opening.balance.amountMicro;
    const ids: number[] = [], payouts: number[] = [], grids: string[] = [];
    for (let index = 0; index < 10; index += 1) {
      const before = (await port.authenticate()).balance.amountMicro;
      const played = await port.play(1_000_000n, "base");
      expected -= 1_000_000n;
      expect(played.balance.amountMicro).toBe(expected);
      expect(played.balance.amountMicro).toBe(before - 1_000_000n);
      ids.push(played.round.book.id); payouts.push(played.round.payoutX100);
      const reveal = played.round.book.events.find((event) => event.type === "spin_result");
      if (reveal?.type === "spin_result") grids.push(JSON.stringify(reveal.rawGrid));
      const settled = await port.endRound();
      expected += played.round.payoutMicro ?? 0n;
      expect(settled.amountMicro).toBe(expected);
      expect((await port.authenticate()).round).toBeNull();
    }
    expect(new Set(ids).size).toBeGreaterThanOrEqual(6);
    expect(new Set(payouts).size).toBeGreaterThanOrEqual(3);
    expect(grids[4]).toBe(grids[5]);
  });

  it("keeps free spins inside one purchased round", async () => {
    const port = new LocalRoundPort("retrigger");
    const before = (await port.authenticate()).balance.amountMicro;
    const played = await port.play(1_000_000n, "bonus");
    expect(played.balance.amountMicro).toBe(before - 100_000_000n);
    expect(played.round.book.events.filter((event) => event.type === "spin_result")).toHaveLength(10);
    expect((await port.authenticate()).round?.id).toBe(played.round.id);
    await port.endRound();
  });
});
