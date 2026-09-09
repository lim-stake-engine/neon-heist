import { Application, Assets, Container, Graphics, Rectangle, Sprite, Text, Texture } from "pixi.js";
import { buildGroups, paylines, type RawGrid, type Vaults, type Win } from "@neon-heist/rules";

export type SceneTempo = "normal" | "fast" | "reduced";
type VaultView = {
  root: Container; frame: Sprite; reel: Container; reelMask: Graphics; slots: Sprite[];
  shutters: [Graphics, Graphics]; wild: Container; wildBody: Graphics; wildLabel: Text;
  special: Container; specialSlots: Sprite[]; value: Text; contacts: [Graphics, Graphics];
};

const reelStops: Record<SceneTempo, readonly number[]> = {
  normal: [1040, 1140, 1240, 1340, 1440], fast: [540, 600, 660, 720, 780], reduced: [160, 200, 240, 280, 320]
};
const completeAt: Record<SceneTempo, number> = { normal: 1800, fast: 1080, reduced: 700 };
const emptyGrid: RawGrid = [["H1","H3","L3","L2"],["H2","L2","L4","H1"],["H3","L3","H1","L1"],["H2","L1","L2","L3"],["H1","H4","L1","L4"]];

export class VaultScene {
  private app = new Application();
  private root = new Container();
  private field = new Container();
  private circuits = new Container();
  private circuitInk = new Graphics();
  private circuitLabels = new Container();
  private winInk = new Graphics();
  private observer?: ResizeObserver;
  private textures = new Map<string, Texture>();
  private vaultViews: VaultView[] = [];
  private grid: RawGrid = emptyGrid;
  private vaults: Vaults = [0, 0, 0, 0, 0];
  private wins: readonly Win[] = [];
  private showCircuits = true;
  private abort?: AbortController;

  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, antialias: true, backgroundAlpha: 0, resolution: Math.min(devicePixelRatio, 2), autoDensity: true });
    const [atlas, frame, h1, h2, l1, key, blackout] = await Promise.all([
      Assets.load<Texture>("/assets/art/symbol-atlas-v2.png"), Assets.load<Texture>("/assets/art/remediation/vault-housing-v1.png"),
      Assets.load<Texture>("/assets/art/remediation/H1-v1.png"), Assets.load<Texture>("/assets/art/remediation/H2-v1.png"),
      Assets.load<Texture>("/assets/art/remediation/L1-v1.png"), Assets.load<Texture>("/assets/art/remediation/K-v1.png"),
      Assets.load<Texture>("/assets/art/remediation/S-v1.png")
    ]);
    const cellWidth = Math.floor(atlas.width / 5), cellHeight = Math.floor(atlas.height / 2);
    const cells: Array<[string, number, number]> = [["H1",0,0],["H2",1,0],["H3",2,0],["H4",3,0],["L1",4,0],["L2",0,1],["L3",1,1],["L4",2,1]];
    for (const [symbol, col, row] of cells) this.textures.set(symbol, new Texture({ source: atlas.source, frame: new Rectangle(col * cellWidth, row * cellHeight, cellWidth, cellHeight) }));
    this.textures.set("H1", h1); this.textures.set("H2", h2); this.textures.set("L1", l1);
    this.textures.set("K", key); this.textures.set("S", blackout);
    host.appendChild(this.app.canvas); this.app.stage.addChild(this.root); this.root.addChild(this.field, this.circuits, this.winInk);
    this.circuits.addChild(this.circuitInk, this.circuitLabels);
    for (let col = 0; col < 5; col += 1) this.vaultViews.push(this.createVault(frame));
    this.layout(); this.hydrate(this.grid, this.vaults);
    this.observer = new ResizeObserver(() => requestAnimationFrame(() => this.layout())); this.observer.observe(host);
  }

  private createVault(frameTexture: Texture): VaultView {
    const root = new Container(); this.field.addChild(root);
    const frame = new Sprite(frameTexture); root.addChild(frame);
    const reelMask = new Graphics(); root.addChild(reelMask);
    const reel = new Container(); reel.mask = reelMask; root.addChild(reel);
    const slots = Array.from({ length: 6 }, () => { const sprite = new Sprite(Texture.EMPTY); sprite.anchor.set(.5); reel.addChild(sprite); return sprite; });
    const wild = new Container();
    const wildBody = new Graphics();
    const wildLabel = new Text({ text: "WILD", style: { fontFamily: "Inter, sans-serif", fontWeight: "800", fill: 0xf4e1af, stroke: { color: 0x071018, width: 5 } } }); wildLabel.anchor.set(.5);
    wild.addChild(wildBody, wildLabel); root.addChild(wild);
    const special = new Container(); const specialSlots = Array.from({ length: 4 }, () => { const sprite = new Sprite(Texture.EMPTY); sprite.anchor.set(.5); special.addChild(sprite); return sprite; }); root.addChild(special);
    const shutterLeft = new Graphics(), shutterRight = new Graphics(); root.addChild(shutterLeft, shutterRight);
    const value = new Text({ text: "LOCKED", style: { fontFamily: "Inter, sans-serif", fontWeight: "800", fill: 0xf3d49a, stroke: { color: 0x05080c, width: 5 } } }); value.anchor.set(.5, 0); root.addChild(value);
    const contactLeft = new Graphics(), contactRight = new Graphics(); root.addChild(contactLeft, contactRight);
    return { root, frame, reel, reelMask, slots, shutters: [shutterLeft, shutterRight], wild, wildBody, wildLabel, special, specialSlots, value, contacts: [contactLeft, contactRight] };
  }

  private metrics() {
    const width = this.app.screen.width, height = this.app.screen.height;
    const gap = width <= 400 ? 6 : Math.max(8, width * .0125);
    const vaultWidth = (width - gap * 4) / 5; return { width, height, gap, vaultWidth, rowHeight: height / 4 };
  }

  private layout(): void {
    const { width, height, gap, vaultWidth, rowHeight } = this.metrics();
    this.vaultViews.forEach((view, col) => {
      view.root.position.set(col * (vaultWidth + gap), 0);
      view.frame.position.set(0, 0); view.frame.width = vaultWidth; view.frame.height = height;
      view.reelMask.clear().rect(vaultWidth * .14, height * .065, vaultWidth * .72, height * .87).fill(0xffffff);
      view.slots.forEach((sprite, slot) => { sprite.position.set(vaultWidth / 2, (slot - .5) * rowHeight); this.fitSymbol(sprite, vaultWidth, rowHeight); });
      view.specialSlots.forEach((sprite, row) => { sprite.position.set(vaultWidth / 2, (row + .5) * rowHeight); this.fitSymbol(sprite, vaultWidth, rowHeight); });
      view.wildBody.clear().roundRect(vaultWidth * .19, height * .075, vaultWidth * .62, height * .85, Math.max(5, vaultWidth * .05)).fill({ color: 0x071c24, alpha: .93 }).stroke({ width: Math.max(1, vaultWidth * .012), color: 0x3de0d0, alpha: .95 });
      for (let channel = 0; channel < 4; channel += 1) {
        const x = vaultWidth * (.38 + channel * .08);
        view.wildBody.moveTo(x, height * .15).bezierCurveTo(x - vaultWidth * .12, height * .35, x + vaultWidth * .12, height * .65, x, height * .84).stroke({ width: Math.max(1, vaultWidth * .012), color: channel % 2 ? 0xf3c878 : 0x3de0d0, alpha: channel < this.channelCount(this.vaults[col]!) ? .85 : .08 });
      }
      view.wildLabel.style.fontSize = Math.max(12, vaultWidth * .16); view.wildLabel.position.set(vaultWidth / 2, height / 2);
      this.drawShutters(view, vaultWidth, height, 1);
      view.value.style.fontSize = Math.max(10, vaultWidth * .115); view.value.position.set(vaultWidth / 2, Math.max(2, height * .012));
      const contactY = height * .88, contactSize = Math.max(4, vaultWidth * .035);
      view.contacts[0].clear().circle(vaultWidth * .08, contactY, contactSize).fill({ color: 0xf3c878 }).stroke({ width: 2, color: 0x3de0d0 });
      view.contacts[1].clear().circle(vaultWidth * .92, contactY, contactSize).fill({ color: 0xf3c878 }).stroke({ width: 2, color: 0x3de0d0 });
    });
    this.renderState(); this.renderCircuits(); this.highlightWin(null);
  }

  private fitSymbol(sprite: Sprite, vaultWidth: number, rowHeight: number): void {
    if (!sprite.texture || sprite.texture === Texture.EMPTY) return;
    const target = Math.min(vaultWidth * .68, rowHeight * .78); sprite.scale.set(target / Math.max(sprite.texture.width, sprite.texture.height));
  }
  private channelCount(value: number): number { return value === 2 ? 1 : value === 3 ? 2 : value === 5 ? 3 : value === 8 ? 4 : 0; }
  private drawShutters(view: VaultView, width: number, height: number, progress: number): void {
    const shutterWidth = width * .39, travel = shutterWidth * progress;
    view.shutters[0].clear().roundRect(width * .11 - travel, height * .07, shutterWidth, height * .87, 4).fill({ color: 0x111923, alpha: .98 }).stroke({ width: 2, color: 0xb99a63 });
    view.shutters[1].clear().roundRect(width * .50 + travel, height * .07, shutterWidth, height * .87, 4).fill({ color: 0x111923, alpha: .98 }).stroke({ width: 2, color: 0xb99a63 });
    view.shutters[0].visible = view.shutters[1].visible = progress < .96;
  }

  hydrate(grid: RawGrid | null, vaults: Vaults, wins: readonly Win[] = []): void {
    if (grid) this.grid = structuredClone(grid); this.vaults = [...vaults] as Vaults; this.wins = structuredClone(wins);
    this.renderState(); this.renderCircuits();
  }
  draw(grid: RawGrid, vaults: Vaults, showCircuits = true): void { this.showCircuits = showCircuits; this.hydrate(grid, vaults, this.wins); }

  private setColumn(col: number, final: boolean): void {
    const view = this.vaultViews[col]!; const column = this.grid[col]!;
    view.slots.forEach((sprite, slot) => { const row = (slot + 3) % 4; sprite.texture = this.textures.get(column[row]!) ?? Texture.EMPTY; sprite.visible = final ? slot >= 1 && slot <= 4 : true; });
    const { vaultWidth, rowHeight } = this.metrics(); view.slots.forEach((sprite) => this.fitSymbol(sprite, vaultWidth, rowHeight));
  }
  private renderState(): void {
    this.vaultViews.forEach((view, col) => {
      const open = this.vaults[col]! > 0; this.setColumn(col, true); view.reel.visible = !open;
      view.wild.visible = open; view.value.text = open ? `${this.vaults[col]}×` : "";
      this.drawShutters(view, this.metrics().vaultWidth, this.metrics().height, 1);
      view.specialSlots.forEach((sprite, row) => { const symbol = this.grid[col]![row]!; sprite.texture = this.textures.get(symbol) ?? Texture.EMPTY; sprite.visible = open && (symbol === "K" || symbol === "S"); this.fitSymbol(sprite, this.metrics().vaultWidth, this.metrics().rowHeight); });
    });
  }

  async spinTo(grid: RawGrid, tempo: SceneTempo, onStop: (col: number) => void = () => {}): Promise<void> {
    this.abort?.abort(); const control = new AbortController(); this.abort = control; this.grid = structuredClone(grid);
    this.vaultViews.forEach((view, col) => { view.reel.visible = this.vaults[col] === 0; view.special.visible = false; this.setColumn(col, false); });
    const start = performance.now(), stopped = [false, false, false, false, false];
    await new Promise<void>((resolve) => {
      const frame = () => {
        if (control.signal.aborted) { this.renderState(); resolve(); return; }
        const elapsed = performance.now() - start; const { rowHeight } = this.metrics();
        this.vaultViews.forEach((view, col) => {
          if (stopped[col]) return;
          if (elapsed >= reelStops[tempo][col]!) { stopped[col] = true; view.reel.y = 0; this.setColumn(col, true); onStop(col); }
          else view.reel.y = (elapsed * (tempo === "normal" ? .52 : .8)) % rowHeight;
        });
        if (elapsed >= completeAt[tempo]) { this.vaultViews.forEach((view) => { view.reel.y = 0; }); this.renderState(); resolve(); }
        else requestAnimationFrame(frame);
      }; requestAnimationFrame(frame);
    });
  }

  async transitionVaults(before: Vaults, after: Vaults, tempo: SceneTempo): Promise<void> {
    const duration = tempo === "normal" ? 600 : tempo === "fast" ? 360 : 180;
    const changed = after.flatMap((value, col) => value !== before[col] ? [col] : []);
    if (!changed.length) { this.vaults = [...after] as Vaults; this.renderState(); return; }
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const frame = () => {
        const progress = Math.min(1, (performance.now() - start) / duration);
        changed.forEach((col) => { const view = this.vaultViews[col]!; const opening = before[col] === 0; if (opening) { view.wild.visible = true; view.wild.alpha = Math.max(0, (progress - .55) / .45); this.drawShutters(view, this.metrics().vaultWidth, this.metrics().height, Math.min(1, progress / .7)); } else view.wild.alpha = .72 + .28 * Math.sin(progress * Math.PI); });
        if (progress < 1) requestAnimationFrame(frame); else { this.vaults = [...after] as Vaults; this.renderState(); resolve(); }
      }; requestAnimationFrame(frame);
    });
  }

  setCircuits(vaults: Vaults, visible = true): void { this.vaults = [...vaults] as Vaults; this.showCircuits = visible; this.renderCircuits(); }
  private renderCircuits(): void {
    this.circuitInk.clear(); this.circuitLabels.removeChildren().forEach((child) => child.destroy());
    if (!this.showCircuits) return;
    const { gap, vaultWidth, height } = this.metrics();
    for (const group of buildGroups(this.vaults)) {
      if (group.fromCol === group.toCol) continue;
      const from = group.fromCol * (vaultWidth + gap) + vaultWidth * .88, to = group.toCol * (vaultWidth + gap) + vaultWidth * .12, y = height * .89;
      this.circuitInk.moveTo(from, y).lineTo(to, y).stroke({ width: Math.max(2, vaultWidth * .025), color: 0x3de0d0, alpha: .95 });
      const label = new Text({ text: `${group.multiplier}×`, style: { fontFamily: "Inter, sans-serif", fontSize: Math.max(12, vaultWidth * .14), fontWeight: "900", fill: 0xf3c878, stroke: { color: 0x071018, width: 5 } } }); label.anchor.set(.5, 1); label.position.set((from + to) / 2, y - 5); this.circuitLabels.addChild(label);
    }
  }

  highlightWin(win: Win | null): void {
    this.winInk.clear(); if (!win) return;
    const { gap, vaultWidth, rowHeight } = this.metrics(); const line = paylines[win.lineId - 1]; if (!line) return;
    win.positions.forEach(([col, row], index) => { const x = col * (vaultWidth + gap) + vaultWidth / 2, y = (row + .5) * rowHeight; if (!index) this.winInk.moveTo(x, y); else this.winInk.lineTo(x, y); this.winInk.circle(x, y, Math.min(vaultWidth, rowHeight) * .12).stroke({ width: 3, color: 0xf3c878 }); });
    this.winInk.stroke({ width: 3, color: 0xf3c878, alpha: .95 });
  }
  destroy(): void { this.abort?.abort(); this.observer?.disconnect(); this.app.destroy(true, { children: true }); }
}
