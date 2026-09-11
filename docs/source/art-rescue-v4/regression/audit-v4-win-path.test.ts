import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { VaultScene } from "../apps/game/src/scene";

const requireGame = createRequire(new URL("../apps/game/package.json", import.meta.url));
const { GraphicsContext } = await import(requireGame.resolve("pixi.js"));

// Diagnostic against the real implementation at b212d63. No browser or RNG.
// If the renderer is refactored, adapt this harness to its actual path builder;
// preserve the invariant and verify the resulting image in the browser too.
describe("audit v4: winning-line geometry", () => {
  it("does not introduce an origin that is not one of the winning cell centres", () => {
    const ink = new GraphicsContext();
    const host = {
      winInk: ink,
      metrics: () => ({ gap: 20, vaultWidth: 240, rowHeight: 128 })
    };
    const win = { lineId: 1, positions: [[0, 0], [1, 0], [2, 0]] };
    VaultScene.prototype.highlightWin.call(host as never, win as never);
    const paths = ink.instructions.map((instruction) => instruction.data.path.instructions);
    const linePaths = paths.filter((path) => path.some((command) => command.action === "lineTo"));
    expect(linePaths.length).toBeGreaterThan(0);
    const allowed = new Set(["120,64", "380,64", "640,64"]);
    for (const path of linePaths) {
      for (const command of path) {
        if (command.action === "moveTo" || command.action === "lineTo") {
          expect(allowed.has(command.data.slice(0, 2).join(","))).toBe(true);
        }
      }
    }
  });
});
