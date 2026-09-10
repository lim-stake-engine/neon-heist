import { describe, expect, it } from "vitest";
import { payoutMicro, roundCostMicro, toWireNumber, wireInteger } from "@neon-heist/contracts";
import { formatMicro } from "../apps/game/src/money";

describe("money boundary", () => {
  it("E11 preserves a 0.0005 payout", () => expect(payoutMicro(10_000n, 5)).toBe(500n));
  it("bonus costs 100B but request amount remains B", () => expect(roundCostMicro(100_000n, 100)).toBe(10_000_000n));
  it("rejects unsafe wire integers", () => expect(() => wireInteger(Number.MAX_SAFE_INTEGER + 1, "amount")).toThrow());
  it("rejects unsafe bigint serialization", () => expect(() => toWireNumber(BigInt(Number.MAX_SAFE_INTEGER) + 1n, "amount")).toThrow());

  it("never rounds a positive micro-unit to zero", () => {
    expect(formatMicro(1n, "en", "XGC")).toBe("0.000001 XGC");
    expect(formatMicro(10n, "ru", "XSC")).toBe("0,00001 XSC");
  });

  it("keeps long bigint amounts and currencies exact", () => {
    expect(formatMicro(12_345_678_901_234_567_890n, "en", "USD")).toBe("12,345,678,901,234.56789 $");
    expect(formatMicro(-1_000_001n, "ru", "XGC")).toBe("−1,000001 XGC");
  });
});
