import { afterEach, describe, expect, it, vi } from "vitest";
import { playTimeline, PresentationClock, timelineDuration, timelineSpecs } from "../apps/game/src/timelines";

function fakeFrames() {
  let now = 0, hidden = false, nextId = 0;
  let frame: FrameRequestCallback | null = null;
  const listeners = new Set<() => void>();
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frame = callback; return ++nextId; });
  vi.stubGlobal("cancelAnimationFrame", () => { frame = null; });
  vi.stubGlobal("document", {
    get hidden() { return hidden; },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener)
  });
  return {
    step(milliseconds: number) { now += milliseconds; const callback = frame; frame = null; callback?.(now); },
    visibility(value: boolean) { hidden = value; for (const listener of listeners) listener(); }
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("NH-VIS timeline contract", () => {
  it("defines M00–M12 with explicit terminal states", () => {
    const families = new Set(Object.keys(timelineSpecs).map((id) => id.split("_")[0]));
    for (let id = 0; id <= 12; id += 1) expect(families.has(`M${String(id).padStart(2, "0")}`)).toBe(true);
    for (const spec of Object.values(timelineSpecs)) {
      expect(spec.endStateId).toBeTruthy();
      expect(spec.markers.every((marker) => marker.at >= 0 && marker.at <= 1)).toBe(true);
    }
  });
  it("pins the required normal/fast/reduced durations", () => {
    expect([timelineDuration("M01","normal"),timelineDuration("M01","fast"),timelineDuration("M01","reduced")]).toEqual([1800,1080,700]);
    expect([timelineDuration("M06","normal"),timelineDuration("M06","fast"),timelineDuration("M06","reduced")]).toEqual([2200,1400,500]);
    expect([timelineDuration("M11","normal"),timelineDuration("M11","fast"),timelineDuration("M11","reduced")]).toEqual([4000,4000,600]);
  });
  it("finishes a skipped stage once and emits every marker once", async () => {
    fakeFrames();
    const clock = new PresentationClock(), markers: string[] = [];
    const completed = playTimeline("M02", "normal", (marker) => markers.push(marker), undefined, clock);
    expect(clock.finish()).toBe(true);
    expect(clock.finish()).toBe(false);
    await completed;
    expect(markers).toEqual(["key_glow", "key_land", "doors_open", "wild_on"]);
    clock.dispose();
  });
  it("excludes hidden time from stage progress", async () => {
    const frames = fakeFrames();
    const clock = new PresentationClock();
    let final = 0;
    const completed = clock.run(100, (progress) => { final = progress; });
    frames.step(40);
    frames.visibility(true);
    frames.step(1_000);
    expect(final).toBe(.4);
    frames.visibility(false);
    frames.step(60);
    await completed;
    expect(final).toBe(1);
    clock.dispose();
  });
});
