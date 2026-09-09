import { describe, expect, it } from "vitest";
import fixture from "./fixtures/rgs/authenticate-active.json";
import { authenticateWireSchema, bookSchema } from "@neon-heist/contracts";
import { reduceEvent, initialReplayState, replayBook } from "@neon-heist/replay-core";

describe("deterministic replay", () => {
  const wire = authenticateWireSchema.parse(fixture);
  const book = bookSchema.parse(wire.round!.state);
  it("reaches the declared payout", () => expect(replayBook(book).totalPayoutX100).toBe(0));
  it("is idempotent for the same event", () => {
    const once = reduceEvent(initialReplayState(), book.events[0]);
    expect(reduceEvent(once, book.events[0])).toEqual(once);
  });
});
