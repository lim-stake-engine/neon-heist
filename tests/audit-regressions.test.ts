import { describe, expect, it } from "vitest";
import rawFixture from "./fixtures/rgs/authenticate-active.json";
import { bookSchema } from "@neon-heist/contracts";
import { replayBook } from "@neon-heist/replay-core";
import { RgsClient, type Transport } from "@neon-heist/rgs-client";
import { fixtureBonusBook } from "../apps/game/src/fixture";

// Correctness expectations added by the remediation audit. These intentionally
// fail on d1787c3026aad32a786b36bea8f5ccfdc800ffc6; do not invert the assertions.
const transportFor = (body: unknown): Transport => ({
  fetch: async () => new Response(JSON.stringify(body), {
    status: 200, headers: { "Content-Type": "application/json" }
  })
});

describe("remediation: reject inconsistent authoritative input", () => {
  it("rejects wire BONUS mode paired with a BASE event book", async () => {
    const wire = { balance: rawFixture.balance, round: { ...rawFixture.round, mode: "BONUS" } };
    const client = new RgsClient("audit-synthetic", "rgs.example.test", transportFor(wire));
    await expect(client.play(1_000_000n, "bonus")).rejects.toThrow();
  });

  it("rejects a wire payout inconsistent with amount and book payout", async () => {
    const wire = { balance: rawFixture.balance, round: { ...rawFixture.round, payout: 123_456 } };
    const client = new RgsClient("audit-synthetic", "rgs.example.test", transportFor(wire));
    await expect(client.play(1_000_000n, "base")).rejects.toThrow();
  });

  it("rejects natural Blackout without a triggering base reveal", () => {
    const book = structuredClone(fixtureBonusBook);
    const first = book.events[0]; const second = book.events[1];
    if (first?.type !== "round_start" || second?.type !== "bonus_start") throw new Error("test setup");
    first.mode = "base"; first.costMultiplier = 1; second.source = "scatter";
    expect(() => replayBook(book)).toThrow();
  });

  it("rejects two base reveals in one base round", () => {
    const book = bookSchema.parse(structuredClone(rawFixture.round.state));
    const spin = book.events.find(event => event.type === "spin_result");
    if (!spin || spin.totalPayoutX100 !== 0 || spin.vaultAfter.some(Boolean)) throw new Error("test setup");
    book.events.splice(2, 0, structuredClone(spin));
    book.events.forEach((event, index) => { event.index = index; });
    expect(() => replayBook(book)).toThrow();
  });

  it("rejects spin credit inconsistent with the cumulative total", () => {
    const book = bookSchema.parse(structuredClone(rawFixture.round.state));
    const spin = book.events.find(event => event.type === "spin_result");
    if (!spin) throw new Error("test setup");
    spin.spinCreditedX100 += 100;
    expect(() => replayBook(book)).toThrow();
  });
});
