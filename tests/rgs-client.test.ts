import { describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/rgs/authenticate-active.json";
import { RgsClient, normalizeRgsUrl, type Transport } from "@neon-heist/rgs-client";
import { payoutMicro } from "@neon-heist/contracts";
import { fixtureBonusBook } from "../apps/game/src/fixture";

class QueueTransport implements Transport {
  calls: Array<{ input: string; init?: RequestInit }> = [];
  constructor(private readonly bodies: unknown[]) {}
  async fetch(input: string, init?: RequestInit): Promise<Response> {
    this.calls.push({ input, ...(init ? { init } : {}) });
    return new Response(JSON.stringify(this.bodies.shift()), { status: 200, headers: { "Content-Type": "application/json" } });
  }
}

describe("RGS boundary", () => {
  it("requires HTTPS and rejects credentials", () => {
    expect(normalizeRgsUrl("rgs.example.test")).toBe("https://rgs.example.test");
    expect(() => normalizeRgsUrl("http://rgs.example.test")).toThrow();
    expect(() => normalizeRgsUrl("https://user:pass@rgs.example.test")).toThrow();
  });
  it("normalizes authenticate raw fixture", async () => {
    const transport = new QueueTransport([fixture]);
    const client = new RgsClient("fixture-session", "rgs.example.test", transport);
    const result = await client.authenticate();
    expect(result.round?.id).toBe("9007199254740990");
    expect(result.round?.baseBetMicro).toBe(1_000_000n);
    expect(result.jurisdiction.displayRTP).toBe(true);
  });
  it("sends base amount unchanged and uppercase wire mode for bonus", async () => {
    const amount = 100_000n;
    const play = { balance: fixture.balance, round: { ...fixture.round, active: false, mode: "BONUS", amount: Number(amount), payout: Number(payoutMicro(amount, fixtureBonusBook.payoutMultiplier)), payoutMultiplier: fixtureBonusBook.payoutMultiplier, state: fixtureBonusBook } };
    const transport = new QueueTransport([play]);
    const client = new RgsClient("fixture-session", "https://rgs.example.test", transport);
    await client.play(100_000n, "bonus");
    expect(JSON.parse(String(transport.calls[0]!.init!.body))).toEqual({ sessionID: "fixture-session", amount: 100000, mode: "BONUS" });
  });
  it("retries a safe authenticate read but never changes its request", async () => {
    vi.useFakeTimers(); let attempts = 0;
    const transport: Transport = { fetch: async () => {
      attempts += 1; if (attempts === 1) throw new TypeError("connection reset");
      return new Response(JSON.stringify(fixture), { status: 200, headers: { "Content-Type": "application/json" } });
    } };
    const pending = new RgsClient("fixture-session", "rgs.example.test", transport).authenticate();
    await vi.advanceTimersByTimeAsync(500);
    await expect(pending).resolves.toMatchObject({ balance: { currency: fixture.balance.currency } });
    expect(attempts).toBe(2); vi.useRealTimers();
  });
});
