import { Application, Assets, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { buildGroups, paylines, type RawGrid, type Vaults, type Win } from "@neon-heist/rules";
import { LayoutModel, type Point, type Rect } from "./layout-model";
import { PresentationClock } from "./timelines";

export type SceneTempo = "normal" | "fast" | "reduced";
type VaultView = {
  root: Container; reel: Container; reelMask: Graphics; slots: Sprite[];
  shutters: [Container, Container]; shutterSprites: [Sprite, Sprite]; shutterMasks: [Graphics, Graphics];
  wild: Container; wildBody: Sprite; wildLabel: Text;
  special: Container; specialSlots: Sprite[]; keyFx: Sprite; value: Text;
};

type BodyBounds = readonly [number, number, number, number, number, number];
const bodyBounds: Record<string, BodyBounds> = {
  H1: [90, 65, 1142, 1110, 1254, 1254], H2: [273, 31, 1012, 1197, 1293, 1217],
  H3: [172, 159, 1363, 862, 1536, 1024], H4: [209, 144, 1107, 1112, 1254, 1254],
  K: [107, 79, 1512, 1015, 1536, 1024], L1: [226, 104, 1070, 1043, 1312, 1199],
  L2: [197, 138, 1129, 1054, 1310, 1201], L3: [188, 129, 1182, 956, 1369, 1149],
  L4: [161, 134, 1092, 1065, 1254, 1254], S: [172, 86, 1127, 1103, 1302, 1208]
};

const reelStops: Record<SceneTempo, readonly number[]> = {
  normal: [1040, 1140, 1240, 1340, 1440], fast: [540, 600, 660, 720, 780], reduced: [160, 200, 240, 280, 320]
};
const completeAt: Record<SceneTempo, number> = { normal: 1800, fast: 1080, reduced: 700 };
const spinSymbols = ["H1", "L3", "H4", "L1", "H2", "L4", "H3", "L2"] as const;
const emptyGrid: RawGrid = [["H1","H3","L3","L2"],["H2","L2","L4","H1"],["H3","L3","H1","L1"],["H2","L1","L2","L3"],["H1","H4","L1","L4"]];

export class VaultScene {
  private app = new Application();
  private root = new Container();
  private cabinet = new Sprite(Texture.EMPTY);
  private field = new Container();
  private circuits = new Container();
  private circuitCover = new Graphics();
  private circuitInk = new Graphics();
  private circuitLabels = new Container();
  private winInk = new Graphics();
  private winAccents = new Graphics();
  private debugInk = new Graphics();
  private observer?: ResizeObserver;
  private layoutModel = new LayoutModel(1328, 734, 1920);
  private textures = new Map<string, Texture>();
  private wildTexture = Texture.EMPTY;
  private shutterTexture = Texture.EMPTY;
  private symbolIds = new WeakMap<Sprite, string>();
  private vaultViews: VaultView[] = [];
  private grid: RawGrid = emptyGrid;
  private vaults: Vaults = [0, 0, 0, 0, 0];
  private wins: readonly Win[] = [];
  private showCircuits = false;
  private abort?: AbortController;
  private readonly layoutDebug = new URLSearchParams(location.search).get("layoutDebug") === "true";

  constructor(private readonly clock: PresentationClock) {}

  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, antialias: true, backgroundAlpha: 0, resolution: Math.min(devicePixelRatio, 2), autoDensity: true });
    const [cabinet, wildCore, shutters, h1, h2, h3, h4, l1, l2, l3, l4, key, blackout] = await Promise.all([
      Assets.load<Texture>("/assets/art/rescue-v4/cabinet-master-v1.webp"),
      Assets.load<Texture>("/assets/art/rescue-v4/wild-core-master-v1.webp"),
      Assets.load<Texture>("/assets/art/rescue-v4/shutters-master-v1.webp"),
      Assets.load<Texture>("/assets/art/remediation/H1-v1.webp"), Assets.load<Texture>("/assets/art/remediation/H2-v1.webp"),
      Assets.load<Texture>("/assets/art/remediation/H3-v1.webp"), Assets.load<Texture>("/assets/art/remediation/H4-v1.webp"),
      Assets.load<Texture>("/assets/art/remediation/L1-v2.webp"), Assets.load<Texture>("/assets/art/remediation/L2-v1.webp"),
      Assets.load<Texture>("/assets/art/remediation/L3-v1.webp"), Assets.load<Texture>("/assets/art/remediation/L4-v1.webp"),
      Assets.load<Texture>("/assets/art/remediation/K-v1.webp"), Assets.load<Texture>("/assets/art/remediation/S-v2.webp")
    ]);
    this.cabinet.texture = cabinet; this.wildTexture = wildCore; this.shutterTexture = shutters;
    for (const [id, texture] of [["H1", h1], ["H2", h2], ["H3", h3], ["H4", h4], ["L1", l1], ["L2", l2], ["L3", l3], ["L4", l4]] as const) this.textures.set(id, texture);
    this.textures.set("K", key); this.textures.set("S", blackout);
    host.appendChild(this.app.canvas); this.app.stage.addChild(this.root);
    this.root.addChild(this.cabinet, this.field, this.circuits, this.winInk, this.winAccents, this.debugInk);
    this.circuits.addChild(this.circuitCover, this.circuitInk, this.circuitLabels);
    for (let col = 0; col < 5; col += 1) this.vaultViews.push(this.createVault());
    this.layout(); this.hydrate(this.grid, this.vaults);
    this.observer = new ResizeObserver(() => requestAnimationFrame(() => this.layout())); this.observer.observe(host);
  }

  private createVault(): VaultView {
    const root = new Container(); this.field.addChild(root);
    const reelMask = new Graphics(); root.addChild(reelMask);
    const reel = new Container(); reel.mask = reelMask; root.addChild(reel);
    const slots = Array.from({ length: 6 }, () => { const sprite = new Sprite(Texture.EMPTY); sprite.anchor.set(.5); reel.addChild(sprite); return sprite; });
    const wild = new Container(), wildBody = new Sprite(this.wildTexture); wildBody.anchor.set(.5); wildBody.blendMode = "screen";
    const wildLabel = new Text({ text: "", style: { fontFamily: "Inter, sans-serif", fontWeight: "800", fill: 0xf4e1af, stroke: { color: 0x071018, width: 5 } } });
    wildLabel.anchor.set(.5); wild.addChild(wildBody, wildLabel); root.addChild(wild);
    const special = new Container();
    const specialSlots = Array.from({ length: 4 }, () => { const sprite = new Sprite(Texture.EMPTY); sprite.anchor.set(.5); special.addChild(sprite); return sprite; });
    const shutterLeft = new Container(), shutterRight = new Container();
    const shutterSpriteLeft = new Sprite(this.shutterTexture), shutterSpriteRight = new Sprite(this.shutterTexture);
    const shutterMaskLeft = new Graphics(), shutterMaskRight = new Graphics();
    shutterLeft.addChild(shutterSpriteLeft, shutterMaskLeft); shutterRight.addChild(shutterSpriteRight, shutterMaskRight);
    shutterSpriteLeft.mask = shutterMaskLeft; shutterSpriteRight.mask = shutterMaskRight; root.addChild(shutterLeft, shutterRight);
    root.addChild(special);
    const keyFx = new Sprite(Texture.EMPTY); keyFx.anchor.set(.5); keyFx.visible = false; root.addChild(keyFx);
    const value = new Text({ text: "", style: { fontFamily: "Inter, sans-serif", fontWeight: "800", fill: 0xf3d49a, stroke: { color: 0x05080c, width: 5 } } });
    value.anchor.set(.5); root.addChild(value);
    return { root, reel, reelMask, slots, shutters: [shutterLeft, shutterRight], shutterSprites: [shutterSpriteLeft, shutterSpriteRight], shutterMasks: [shutterMaskLeft, shutterMaskRight], wild, wildBody, wildLabel, special, specialSlots, keyFx, value };
  }

  private metrics() {
    const model = this.layoutModel;
    return { width: model.cabinet.width, height: model.field.height, gap: model.columnGap, vaultWidth: model.columnWidth,
      rowHeight: model.rowHeight, rowGap: model.rowGap, fieldX: model.field.x, fieldY: model.cellRect(0, 0).y };
  }

  private layout(): void {
    const width = this.app.screen.width, height = this.app.screen.height;
    this.layoutModel = new LayoutModel(width, height, innerWidth);
    const model = this.layoutModel;
    this.cabinet.position.set(0, 0); this.cabinet.width = width; this.cabinet.height = height;
    this.vaultViews.forEach((view, col) => {
      const column = model.columnRect(col);
      view.reelMask.clear().rect(column.x, column.y, column.width, column.height).fill(0xffffff);
      view.slots.forEach((sprite, slot) => this.placeSymbol(sprite, this.symbolIds.get(sprite), model.cellCenter(col, slot - 1), model));
      view.specialSlots.forEach((sprite, row) => this.placeSymbol(sprite, this.symbolIds.get(sprite), model.cellCenter(col, row), model));
      this.drawWild(view, col); this.drawShutters(view, col, 1);
      const lock = model.lock(col); view.value.style.fontSize = Math.max(10, model.columnWidth * .115); view.value.position.set(lock.x, Math.max(10, model.cabinet.height * .035));
    });
    this.renderState(); this.renderCircuits(); this.highlightWin(null); this.renderDebug();
  }

  private placeSymbol(sprite: Sprite, id: string | undefined, center: Point, model = this.layoutModel): void {
    if (!id || !sprite.texture || sprite.texture === Texture.EMPTY) { sprite.position.set(center.x, center.y); return; }
    const [x1, y1, x2, y2, sourceWidth, sourceHeight] = bodyBounds[id]!;
    const scale = Math.min(model.symbolMaxBody[0] / (x2 - x1), model.symbolMaxBody[1] / (y2 - y1));
    const dx = ((x1 + x2) / 2 - sourceWidth / 2) * scale, dy = ((y1 + y2) / 2 - sourceHeight / 2) * scale;
    sprite.scale.set(scale); sprite.position.set(center.x - dx, center.y - dy);
  }

  private drawWild(view: VaultView, col: number): void {
    const rect = this.layoutModel.columnRect(col), core = this.layoutModel.core(col);
    view.wildBody.position.set(core.x, core.y); view.wildBody.width = rect.width * .92; view.wildBody.height = rect.height * .96;
    view.wildLabel.style.fontSize = Math.max(12, rect.width * .16); view.wildLabel.position.set(core.x, rect.y + rect.height * .78);
  }

  private drawShutters(view: VaultView, col: number, progress: number): void {
    const rect = this.layoutModel.columnRect(col), shutterWidth = rect.width * .5, travel = shutterWidth * progress;
    view.shutterSprites.forEach((sprite) => { sprite.position.set(0, 0); sprite.width = rect.width; sprite.height = rect.height; });
    view.shutterMasks[0].clear().rect(0, 0, shutterWidth, rect.height).fill(0xffffff);
    view.shutterMasks[1].clear().rect(shutterWidth, 0, shutterWidth, rect.height).fill(0xffffff);
    view.shutters[0].position.set(rect.x - travel, rect.y); view.shutters[1].position.set(rect.x + travel, rect.y);
    view.shutters[0].visible = view.shutters[1].visible = progress < .96;
  }

  hydrate(grid: RawGrid | null, vaults: Vaults, wins: readonly Win[] = []): void {
    if (grid) this.grid = structuredClone(grid);
    this.vaults = [...vaults] as Vaults; this.wins = structuredClone(wins); this.renderState(); this.renderCircuits();
  }
  draw(grid: RawGrid, vaults: Vaults, showCircuits = false): void { this.showCircuits = showCircuits; this.hydrate(grid, vaults, this.wins); }
  private assignSymbol(sprite: Sprite, id: string): void { sprite.texture = this.textures.get(id) ?? Texture.EMPTY; this.symbolIds.set(sprite, id); }

  private setColumn(col: number, final: boolean): void {
    const view = this.vaultViews[col]!, column = this.grid[col]!;
    view.slots.forEach((sprite, slot) => {
      const row = (slot + 3) % 4, id = final ? column[row]! : spinSymbols[(slot + col * 3) % spinSymbols.length]!; this.assignSymbol(sprite, id);
      sprite.visible = final ? slot >= 1 && slot <= 4 : true; this.placeSymbol(sprite, id, this.layoutModel.cellCenter(col, slot - 1));
    });
  }

  private renderState(): void {
    this.vaultViews.forEach((view, col) => {
      const open = this.vaults[col]! > 0; this.setColumn(col, true); view.reel.visible = !open;
      view.special.visible = true; view.wild.visible = open; view.value.text = open ? `${this.vaults[col]}×` : "LOCKED";
      this.drawWild(view, col); this.drawShutters(view, col, 1);
      view.specialSlots.forEach((sprite, row) => {
        const id = this.grid[col]![row]!; this.assignSymbol(sprite, id);
        sprite.visible = open && (id === "K" || id === "S"); this.placeSymbol(sprite, id, this.layoutModel.cellCenter(col, row));
      });
    });
  }

  async spinTo(grid: RawGrid, tempo: SceneTempo, onStop: (col: number) => void = () => {}): Promise<void> {
    this.abort?.abort(); const control = new AbortController(); this.abort = control;
    if (tempo === "reduced") {
      let swapped = false;
      this.vaultViews.forEach((view, col) => { view.reel.visible = this.vaults[col] === 0; view.special.visible = false; this.setColumn(col, true); });
      await this.clock.run(completeAt.reduced, (progress) => {
        if (progress >= .5 && !swapped) { swapped = true; this.grid = structuredClone(grid); this.vaultViews.forEach((_, col) => { this.setColumn(col, true); onStop(col); }); }
        const alpha = progress < .5 ? 1 - progress * 2 : (progress - .5) * 2;
        this.vaultViews.forEach((view) => { view.reel.alpha = alpha; });
        if (progress === 1) { this.vaultViews.forEach((view) => { view.reel.alpha = 1; view.reel.y = 0; }); this.renderState(); }
      }, control.signal);
      return;
    }
    this.grid = structuredClone(grid);
    this.vaultViews.forEach((view, col) => { view.reel.visible = this.vaults[col] === 0; view.special.visible = false; this.setColumn(col, false); });
    const stopped = [false, false, false, false, false], duration = completeAt[tempo];
    await this.clock.run(duration, (progress) => {
      const elapsed = progress * duration, travelPerMs = tempo === "normal" ? .52 : .8;
      this.vaultViews.forEach((view, col) => {
        if (stopped[col]) return;
        if (elapsed >= reelStops[tempo][col]!) { stopped[col] = true; view.reel.y = 0; this.setColumn(col, true); onStop(col); }
        else view.reel.y = (elapsed * travelPerMs) % (this.layoutModel.rowHeight + this.layoutModel.rowGap);
      });
      if (progress === 1) { this.vaultViews.forEach((view) => { view.reel.y = 0; }); this.renderState(); }
    }, control.signal);
  }

  async transitionVaults(before: Vaults, after: Vaults, tempo: SceneTempo): Promise<void> {
    const duration = tempo === "normal" ? 600 : tempo === "fast" ? 360 : 180;
    const changed = after.flatMap((value, col) => value !== before[col] ? [col] : []);
    if (!changed.length) { this.vaults = [...after] as Vaults; this.renderState(); return; }
    const keyRows = changed.map((col) => this.grid[col]!.findIndex((id) => id === "K"));
    changed.forEach((col, index) => {
      const row = keyRows[index]!; if (row < 0) return;
      const view = this.vaultViews[col]!;
      this.assignSymbol(view.keyFx, "K"); view.keyFx.visible = true; view.keyFx.alpha = 1; this.placeSymbol(view.keyFx, "K", this.layoutModel.cellCenter(col, row));
    });
    await this.clock.run(duration, (progress) => {
      changed.forEach((col, index) => {
        const view = this.vaultViews[col]!, opening = before[col] === 0, row = keyRows[index]!;
        if (row >= 0) {
          const key = view.keyFx, start = this.layoutModel.cellCenter(col, row), lock = this.layoutModel.lock(col), core = this.layoutModel.core(col);
          const first = Math.max(0, Math.min(1, (progress - .133) / .267)), second = Math.max(0, Math.min(1, (progress - .4) / .3));
          const from = first < 1 ? start : lock, to = first < 1 ? lock : core, amount = first < 1 ? first : second;
          const arc = first < 1 ? Math.sin(first * Math.PI) * this.layoutModel.columnWidth * .08 * (col % 2 ? -1 : 1) : 0;
          this.placeSymbol(key, "K", { x: from.x + (to.x - from.x) * amount + arc, y: from.y + (to.y - from.y) * amount });
          key.alpha = progress < .58 ? 1 : Math.max(0, 1 - (progress - .58) / .12);
        }
        if (opening) {
          const shutterProgress = progress < .133 ? 1 : progress < .4 ? 1 - (progress - .133) / .267 : Math.min(1, (progress - .4) / .3);
          this.drawShutters(view, col, shutterProgress);
          if (progress >= .4) { view.reel.visible = false; view.wild.visible = true; view.wild.alpha = Math.min(1, (progress - .4) / .3); }
        } else view.wild.alpha = .72 + .28 * Math.sin(progress * Math.PI);
      });
      if (progress === 1) { changed.forEach((col) => { this.vaultViews[col]!.keyFx.visible = false; }); this.vaults = [...after] as Vaults; this.renderState(); }
    });
  }

  setCircuits(vaults: Vaults, visible = true): void { this.vaults = [...vaults] as Vaults; this.showCircuits = visible; this.renderCircuits(); }
  private renderCircuits(): void {
    this.circuitInk.clear(); this.circuitCover.clear(); this.circuitLabels.removeChildren().forEach((child) => child.destroy());
    const rail = this.layoutModel.circuits;
    this.circuitCover.rect(rail.x, rail.y, rail.width, rail.height).fill({ color: 0x030609, alpha: this.showCircuits ? .7 : .97 });
    if (!this.showCircuits) return;
    for (const group of buildGroups(this.vaults)) {
      if (group.fromCol === group.toCol) continue;
      const from = this.layoutModel.contact(group.fromCol, "right"), to = this.layoutModel.contact(group.toCol, "left"), y = (from.y + to.y) / 2;
      this.circuitInk.moveTo(from.x, y).lineTo(to.x, y).stroke({ width: Math.max(2, this.layoutModel.columnWidth * .025), color: 0x3de0d0, alpha: .95 });
      const label = new Text({ text: `${group.multiplier}×`, style: { fontFamily: "Inter, sans-serif", fontSize: Math.max(12, this.layoutModel.columnWidth * .14), fontWeight: "900", fill: 0xf3c878, stroke: { color: 0x071018, width: 5 } } });
      label.anchor.set(.5, 1); label.position.set((from.x + to.x) / 2, y - 5); this.circuitLabels.addChild(label);
    }
  }

  highlightWin(win: Win | null): void {
    this.winInk.clear(); this.winAccents?.clear(); if (!win) return;
    const { gap, vaultWidth, rowHeight, rowGap = 0, fieldX = 0, fieldY = 0 } = this.metrics();
    const line = paylines[win.lineId - 1]; if (!line) return;
    const points = win.positions.map(([col, row]) => ({ x: fieldX + col * (vaultWidth + gap) + vaultWidth / 2, y: fieldY + row * (rowHeight + rowGap) + rowHeight / 2 }));
    points.forEach((point, index) => { if (!index) this.winInk.moveTo(point.x, point.y); else this.winInk.lineTo(point.x, point.y); });
    this.winInk.stroke({ width: 3, color: 0xf3c878, alpha: .95 });
    if (this.winAccents) for (const point of points) this.winAccents.circle(point.x, point.y, Math.min(vaultWidth, rowHeight) * .12).stroke({ width: 3, color: 0xf3c878 });
  }

  private renderDebug(): void {
    this.debugInk.clear(); if (!this.layoutDebug) return;
    const drawRect = (rect: Rect, color: number) => this.debugInk.rect(rect.x, rect.y, rect.width, rect.height).stroke({ width: 1, color, alpha: .9 });
    drawRect(this.layoutModel.field, 0xff3b7f); drawRect(this.layoutModel.circuits, 0x3de0d0);
    for (let col = 0; col < 5; col += 1) { drawRect(this.layoutModel.columnRect(col), 0xf3c878);
      for (let row = 0; row < 4; row += 1) { const cell = this.layoutModel.cellRect(col, row), center = this.layoutModel.cellCenter(col, row); drawRect(cell, 0x67a9ff); this.debugInk.circle(center.x, center.y, 2).fill(0xffffff); } }
  }

  destroy(): void { this.abort?.abort(); this.observer?.disconnect(); this.app.destroy(true, { children: true }); }
}
