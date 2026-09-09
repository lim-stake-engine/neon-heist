import { Application, Assets, Container, Graphics, Rectangle, Sprite, Text, Texture } from "pixi.js";
import { buildGroups, type RawGrid, type Vaults } from "@neon-heist/rules";

const colors: Record<string, number> = { H1: 0xf3c878, H2: 0xb48cff, H3: 0x3de0d0, H4: 0x82dfe8, L1: 0xe8a64a, L2: 0x39c7b5, L3: 0x9b6cf4, L4: 0x5e8be8, K: 0xf5d69a, S: 0xd8d9d1 };

export class VaultScene {
  private app = new Application();
  private root = new Container();
  private observer?: ResizeObserver;
  private last?: { grid: RawGrid; vaults: Vaults };
  private specialTextures = new Map<string, Texture>();
  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, antialias: true, backgroundAlpha: 0, resolution: Math.min(devicePixelRatio, 2), autoDensity: true });
    const [atlas, key, blackout] = await Promise.all([
      Assets.load<Texture>("/assets/art/symbol-atlas-v2.png"),
      Assets.load<Texture>("/assets/art/key-master-v1.png"),
      Assets.load<Texture>("/assets/art/blackout-master-v2.png")
    ]);
    const cellWidth = atlas.width / 5, cellHeight = atlas.height / 2;
    const atlasCells: Array<[string, number, number]> = [
      ["H1",0,0],["H2",1,0],["H3",2,0],["H4",3,0],
      ["L1",4,0],["L2",0,1],["L3",1,1],["L4",2,1]
    ];
    for (const [symbol, col, row] of atlasCells) {
      this.specialTextures.set(symbol, new Texture({ source: atlas.source, frame: new Rectangle(col * cellWidth, row * cellHeight, cellWidth, cellHeight) }));
    }
    this.specialTextures.set("K", key); this.specialTextures.set("S", blackout);
    host.appendChild(this.app.canvas); this.app.stage.addChild(this.root);
    this.observer = new ResizeObserver(() => {
      if (!this.last) return;
      requestAnimationFrame(() => this.last && this.draw(this.last.grid, this.last.vaults));
    });
    this.observer.observe(host);
  }
  draw(grid: RawGrid, vaults: Vaults, showCircuits = true): void {
    this.last = { grid, vaults };
    this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
    const width = this.app.screen.width, height = this.app.screen.height;
    const gap = Math.max(4, width * 0.008); const vaultWidth = (width - gap * 4) / 5;
    const cellHeight = height / 4;
    grid.forEach((column, col) => {
      const open = vaults[col]! > 0;
      const frame = new Graphics().roundRect(col * (vaultWidth + gap), 0, vaultWidth, height, Math.min(14, vaultWidth * .08)).fill({ color: open ? 0x102f3c : 0x111923, alpha: .94 }).stroke({ width: 2, color: open ? 0x3de0d0 : 0x9c8159, alpha: .75 });
      this.root.addChild(frame);
      column.forEach((symbol, row) => {
        const cx = col * (vaultWidth + gap) + vaultWidth / 2; const cy = row * cellHeight + cellHeight / 2;
        const special = !open ? this.specialTextures.get(symbol) : undefined;
        if (special) {
          const sprite = new Sprite(special); const target = Math.min(vaultWidth, cellHeight) * .72;
          sprite.anchor.set(.5); sprite.position.set(cx, cy); sprite.scale.set(target / Math.max(special.width, special.height));
          this.root.addChild(sprite); return;
        }
        const item = new Graphics().circle(cx, cy, Math.min(vaultWidth, cellHeight) * .25).fill({ color: open ? 0x3de0d0 : colors[symbol]!, alpha: open ? .32 : .9 }).stroke({ width: 2, color: open ? 0xbdfcf3 : 0xf3c878, alpha: .7 });
        this.root.addChild(item);
        const label = new Text({ text: open ? "WILD" : symbol, style: { fontFamily: "Inter, sans-serif", fontSize: Math.max(12, Math.min(22, vaultWidth * .18)), fontWeight: "700", fill: 0xe8f3f7 } });
        label.anchor.set(.5); label.position.set(cx, cy); this.root.addChild(label);
      });
    });
    if (showCircuits) {
      for (const group of buildGroups(vaults)) {
        if (group.fromCol === group.toCol) continue;
        const from = group.fromCol * (vaultWidth + gap) + vaultWidth * .5;
        const to = group.toCol * (vaultWidth + gap) + vaultWidth * .5;
        const y = Math.max(8, height - 13);
        const link = new Graphics().moveTo(from, y).lineTo(to, y).stroke({ width: Math.max(2, width / 640), color: 0x7ffcff, alpha: .95 });
        link.circle(from, y, 5).fill({ color: 0xf3c878 }).circle(to, y, 5).fill({ color: 0xf3c878 });
        this.root.addChild(link);
        const sum = new Text({ text: `${group.multiplier}×`, style: { fontFamily: "Inter, sans-serif", fontSize: Math.max(12, Math.min(20, vaultWidth * .15)), fontWeight: "700", fill: 0xdfffff, stroke: { color: 0x071018, width: 4 } } });
        sum.anchor.set(.5, 1); sum.position.set((from + to) / 2, y - 3); this.root.addChild(sum);
      }
    }
  }
  destroy(): void { this.observer?.disconnect(); this.app.destroy(true, { children: true }); }
}
