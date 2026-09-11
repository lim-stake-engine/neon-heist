import { describe, expect, it } from "vitest";
import { replayBook } from "@neon-heist/replay-core";
import { fixtureBook, fixtureBonusBook, fixtureCapBook, fixtureMergeBook, fixtureNaturalFiveBook, fixtureNaturalFourBook, fixtureNaturalThreeBook, fixtureRetriggerBook } from "../apps/game/src/fixture";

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
    const mergeSpins = fixtureMergeBook.events.filter((event) => event.type === "spin_result");
    expect(mergeSpins[0]).toMatchObject({ vaultBefore: [0, 0, 2, 0, 0], vaultAfter: [0, 2, 2, 2, 0] });
    expect(mergeSpins[1]).toMatchObject({ vaultBefore: [0, 2, 2, 2, 0], vaultAfter: [0, 3, 3, 3, 0] });
    const cap = replayBook(fixtureCapBook);
    expect(cap.totalPayoutX100).toBe(2_000_000);
    expect(cap.stopReason).toBe("cap");
  });
  it("provides strict natural-three and retrigger paths", () => {
    const natural = replayBook(fixtureNaturalThreeBook);
    expect(fixtureNaturalThreeBook.events.find((event) => event.type === "bonus_start")).toMatchObject({ source: "scatter", awarded: 8 });
    expect(natural.bonus?.played).toBe(8);
    const retrigger = replayBook(fixtureRetriggerBook);
    expect(fixtureRetriggerBook.events.find((event) => event.type === "bonus_extend")).toMatchObject({ added: 2, awardedAfter: 10 });
    expect(retrigger.bonus).toMatchObject({ played: 10, awarded: 10, remaining: 0 });
  });
  it("provides natural four/five awards with exact spin counts", () => {
    for (const [book, awarded] of [[fixtureNaturalFourBook, 10], [fixtureNaturalFiveBook, 12]] as const) {
      const state = replayBook(book);
      expect(book.events.find((event) => event.type === "bonus_start")).toMatchObject({ source: "scatter", awarded });
      expect(state.bonus).toMatchObject({ played: awarded, awarded, remaining: 0 });
    }
  });
});
