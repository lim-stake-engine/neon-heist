import { describe, expect, it } from "vitest";
import { payoutMicro, roundCostMicro, toWireNumber, wireInteger } from "@neon-heist/contracts";

describe("money boundary", () => {
  it("E11 preserves a 0.0005 payout", () => expect(payoutMicro(10_000n, 5)).toBe(500n));
  it("bonus costs 100B but request amount remains B", () => expect(roundCostMicro(100_000n, 100)).toBe(10_000_000n));
  it("rejects unsafe wire integers", () => expect(() => wireInteger(Number.MAX_SAFE_INTEGER + 1, "amount")).toThrow());
  it("rejects unsafe bigint serialization", () => expect(() => toWireNumber(BigInt(Number.MAX_SAFE_INTEGER) + 1n, "amount")).toThrow());
});
