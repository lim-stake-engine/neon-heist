import { describe, expect, it } from "vitest";
import { replayBook } from "@neon-heist/replay-core";
import { fixtureBook, fixtureBonusBook, fixtureCapBook, fixtureMergeBook } from "../apps/game/src/fixture";

describe("visual fixture books", () => {
  it("keeps the base fixture schema-valid and replayable", () => expect(replayBook(fixtureBook).ended).toBe(true));
  it("uses one purchase start and eight deterministic bonus spins", () => {
    const state = replayBook(fixtureBonusBook);
    expect(fixtureBonusBook.events.filter((event) => event.type === "bonus_start")).toHaveLength(1);
    expect(fixtureBonusBook.events.filter((event) => event.type === "spin_result")).toHaveLength(8);
    expect(state.bonus?.played).toBe(8);
    expect(fixtureBonusBook.payoutMultiplier).toBeGreaterThan(0);
    expect(fixtureBonusBook.payoutMultiplier).toBeLessThanOrEqual(10_000);
  });
  it("provides valid merge and exact CAP books for visual QA", () => {
    expect(replayBook(fixtureMergeBook).ended).toBe(true);
    const cap = replayBook(fixtureCapBook);
    expect(cap.totalPayoutX100).toBe(2_000_000);
    expect(cap.stopReason).toBe("cap");
  });
});
