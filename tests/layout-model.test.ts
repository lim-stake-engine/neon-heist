import { describe, expect, it } from "vitest";
import { LayoutModel, referenceCabinetSize } from "../apps/game/src/layout-model";

describe("art rescue v4 layout model", () => {
  it.each([
    ["desktop", 1920, [144, 170], [1184, 590]],
    ["portrait", 390, [40.2, 94], [337.8, 298]],
    ["compact", 320, [32, 77], [280, 227]]
  ] as const)("maps the %s reference profile to exact cell centres", (profile, viewportWidth, first, last) => {
    const [width, height] = referenceCabinetSize(profile);
    const layout = new LayoutModel(width, height, viewportWidth);
    expect([layout.cellCenter(0, 0).x, layout.cellCenter(0, 0).y]).toEqual(first);
    expect([layout.cellCenter(4, 3).x, layout.cellCenter(4, 3).y]).toEqual(last);
  });

  it("keeps every cell inside its column mask", () => {
    for (const [profile, viewportWidth] of [["desktop", 1920], ["portrait", 390], ["compact", 320]] as const) {
      const [width, height] = referenceCabinetSize(profile);
      const layout = new LayoutModel(width, height, viewportWidth);
      for (let col = 0; col < 5; col += 1) for (let row = 0; row < 4; row += 1) {
        const column = layout.columnRect(col), cell = layout.cellRect(col, row);
        expect(cell.x).toBeGreaterThanOrEqual(column.x);
        expect(cell.y).toBeGreaterThanOrEqual(column.y);
        expect(cell.x + cell.width).toBeLessThanOrEqual(column.x + column.width);
        expect(cell.y + cell.height).toBeLessThanOrEqual(column.y + column.height);
      }
    }
  });
});
