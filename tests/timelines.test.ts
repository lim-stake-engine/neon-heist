import { describe, expect, it } from "vitest";
import { timelineDuration, timelineSpecs } from "../apps/game/src/timelines";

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
});
