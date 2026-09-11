export type LayoutProfileName = "desktop" | "portrait" | "compact";

export type Rect = Readonly<{ x: number; y: number; width: number; height: number }>;
export type Point = Readonly<{ x: number; y: number }>;

type Profile = Readonly<{
  name: LayoutProfileName;
  viewportWidth: number;
  cabinet: readonly [number, number, number, number];
  field: readonly [number, number, number, number];
  circuits: readonly [number, number, number, number];
  columnWidth: number;
  columnGap: number;
  padX: number;
  padY: number;
  rowHeight: number;
  rowGap: number;
  symbolMaxBody: readonly [number, number];
}>;

// Canonical values copied from docs/source/art-rescue-v4/contracts/scene-layout-v4.json.
// Coordinates below are converted to cabinet-local space before they reach Pixi.
const profiles: Record<LayoutProfileName, Profile> = {
  desktop: {
    name: "desktop", viewportWidth: 1920, cabinet: [296, 152, 1328, 734], field: [320, 244, 1280, 576],
    circuits: [320, 828, 1280, 54], columnWidth: 240, columnGap: 20, padX: 16, padY: 14,
    rowHeight: 128, rowGap: 12, symbolMaxBody: [120, 120]
  },
  portrait: {
    name: "portrait", viewportWidth: 390, cabinet: [6, 164, 378, 390], field: [12, 216, 366, 288],
    circuits: [12, 512, 366, 36], columnWidth: 68.4, columnGap: 6, padX: 4, padY: 10,
    rowHeight: 64, rowGap: 4, symbolMaxBody: [56, 56]
  },
  compact: {
    name: "compact", viewportWidth: 320, cabinet: [4, 84, 312, 300], field: [8, 128, 304, 216],
    circuits: [8, 352, 304, 28], columnWidth: 56, columnGap: 6, padX: 4, padY: 10,
    rowHeight: 46, rowGap: 4, symbolMaxBody: [44, 44]
  }
};

const localRect = (rect: readonly [number, number, number, number], cabinet: Profile["cabinet"]): Rect => ({
  x: rect[0] - cabinet[0], y: rect[1] - cabinet[1], width: rect[2], height: rect[3]
});

export function selectLayoutProfile(viewportWidth: number): LayoutProfileName {
  if (viewportWidth <= 340) return "compact";
  if (viewportWidth <= 600) return "portrait";
  return "desktop";
}

export class LayoutModel {
  readonly profile: LayoutProfileName;
  readonly cabinet: Rect;
  readonly field: Rect;
  readonly circuits: Rect;
  readonly columnWidth: number;
  readonly columnGap: number;
  readonly rowHeight: number;
  readonly rowGap: number;
  readonly symbolMaxBody: readonly [number, number];
  private readonly padX: number;
  private readonly padY: number;

  constructor(width: number, height: number, viewportWidth = width) {
    const source = profiles[selectLayoutProfile(viewportWidth)];
    const sx = width / source.cabinet[2];
    const sy = height / source.cabinet[3];
    const scaleRect = (rect: Rect): Rect => ({ x: rect.x * sx, y: rect.y * sy, width: rect.width * sx, height: rect.height * sy });
    this.profile = source.name;
    this.cabinet = { x: 0, y: 0, width, height };
    this.field = scaleRect(localRect(source.field, source.cabinet));
    this.circuits = scaleRect(localRect(source.circuits, source.cabinet));
    this.columnWidth = source.columnWidth * sx;
    this.columnGap = source.columnGap * sx;
    this.rowHeight = source.rowHeight * sy;
    this.rowGap = source.rowGap * sy;
    this.padX = source.padX * sx;
    this.padY = source.padY * sy;
    this.symbolMaxBody = [source.symbolMaxBody[0] * sx, source.symbolMaxBody[1] * sy];
  }

  columnRect(col: number): Rect {
    return {
      x: this.field.x + col * (this.columnWidth + this.columnGap), y: this.field.y,
      width: this.columnWidth, height: this.field.height
    };
  }

  cellRect(col: number, row: number): Rect {
    const column = this.columnRect(col);
    return {
      x: column.x + this.padX, y: column.y + this.padY + row * (this.rowHeight + this.rowGap),
      width: column.width - this.padX * 2, height: this.rowHeight
    };
  }

  cellCenter(col: number, row: number): Point {
    const cell = this.cellRect(col, row);
    return { x: cell.x + cell.width / 2, y: cell.y + cell.height / 2 };
  }

  lock(col: number): Point {
    const column = this.columnRect(col);
    return { x: column.x + column.width / 2, y: this.cabinet.height * .105 };
  }

  core(col: number): Point {
    const column = this.columnRect(col);
    return { x: column.x + column.width / 2, y: column.y + column.height / 2 };
  }

  contact(col: number, side: "left" | "right"): Point {
    const column = this.columnRect(col);
    return { x: side === "left" ? column.x + column.width * .08 : column.x + column.width * .92, y: this.circuits.y + this.circuits.height / 2 };
  }
}

export function referenceCabinetSize(profile: LayoutProfileName): readonly [number, number] {
  return [profiles[profile].cabinet[2], profiles[profile].cabinet[3]];
}
