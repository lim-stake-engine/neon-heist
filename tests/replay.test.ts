import { describe, expect, it } from "vitest";
import fixture from "./fixtures/rgs/authenticate-active.json";
import { authenticateWireSchema, bookSchema } from "@neon-heist/contracts";
import { reduceEvent, initialReplayState, replayBook } from "@neon-heist/replay-core";
import { fixtureBonusBook, fixtureRetriggerBook } from "../apps/game/src/fixture";

describe("deterministic replay", () => {
  const wire = authenticateWireSchema.parse(fixture);
  const book = bookSchema.parse(wire.round!.state);
  it("reaches the declared payout", () => expect(replayBook(book).totalPayoutX100).toBe(0));
  it("is idempotent for the same event", () => {
    const once = reduceEvent(initialReplayState(), book.events[0]);
    expect(reduceEvent(once, book.events[0])).toEqual(once);
  });
  it("rejects broken bonus counter arithmetic", () => {
    const broken = structuredClone(fixtureBonusBook);
    const spin = broken.events.find((event) => event.type === "spin_result");
    if (!spin || spin.type !== "spin_result" || !spin.counters) throw new Error("test setup");
    spin.counters.remaining += 1;
    expect(() => replayBook(broken)).toThrow("BONUS_COUNTER_MISMATCH");
  });
  it("accepts an exact retrigger and rejects round_end before bonus_end", () => {
    expect(replayBook(fixtureRetriggerBook).bonus).toMatchObject({ awarded: 10, remaining: 0 });
    const broken = structuredClone(fixtureRetriggerBook);
    broken.events.splice(-2, 1);
    broken.events.at(-1)!.index -= 1;
    expect(() => replayBook(broken)).toThrow("ROUND_BEFORE_BONUS_END");
  });
});
