import { describe, expect, it } from "vitest";
import { tile, type Room } from "./tiles.js";

const ROOM: Room = { side: 1568, gap: 6, strip: 22, largest: 1 };
const TALL = { width: 1080, height: 1920 };
const WIDE = { width: 1920, height: 1080 };

/** The size of the whole sheet. */
const sheet = ({ columns, rows, width, height }: ReturnType<typeof tile>, { gap, strip }: Room) => ({ width: gap + columns * (width + gap), height: gap + rows * (height + strip + gap) });

describe("tile", () => {
  it("makes the pictures as large as the sheet lets them be", () => {
    expect(tile(12, TALL, ROOM)).toMatchObject({ columns: 6, rows: 2 });
    expect(tile(12, WIDE, ROOM)).toMatchObject({ columns: 3, rows: 4 });
    expect(tile(1, TALL, ROOM)).toEqual({ columns: 1, rows: 1, width: 862, height: 1534 });
    expect(tile(1, WIDE, ROOM)).toEqual({ columns: 1, rows: 1, width: 1556, height: 875 });
  });

  it("stays inside the sheet, whatever the number and the shape", () => {
    for (const shape of [TALL, WIDE, { width: 500, height: 500 }, { width: 3000, height: 100 }]) {
      for (let count = 1; count <= 60; count++) {
        const tiling = tile(count, shape, ROOM);
        const whole = sheet(tiling, ROOM);
        expect(Math.max(whole.width, whole.height), `${count} of ${shape.width}x${shape.height}`).toBeLessThanOrEqual(ROOM.side);
        expect(tiling.columns * tiling.rows).toBeGreaterThanOrEqual(count);
        expect(tiling.columns * (tiling.rows - 1)).toBeLessThan(count);
        expect(tiling.width / tiling.height / (shape.width / shape.height)).toBeCloseTo(1, tiling.height > 40 ? 1 : 0);
      }
    }
  });

  it("is no larger than it has to be: pictures a little smaller for much less of a sheet", () => {
    // Five to a row would be 277 pixels wide instead of 254, on a sheet half as large again.
    const { width, ...rest } = tile(12, TALL, ROOM);
    expect([width, sheet({ width, ...rest }, ROOM).height]).toEqual([254, 966]);
    // And no place stays empty where that costs nothing.
    expect(tile(4, { width: 100, height: 100 }, { ...ROOM, side: 330 })).toMatchObject({ columns: 2, rows: 2 });
  });

  it("does not enlarge a picture beyond what it is told", () => {
    expect(tile(2, { width: 100, height: 100 }, ROOM)).toEqual({ columns: 2, rows: 1, width: 100, height: 100 });
    expect(tile(2, { width: 100, height: 100 }, { ...ROOM, largest: 1.6 })).toMatchObject({ width: 160, height: 160 });
  });

  it("has a pixel for each picture even where there is no room", () => {
    expect(tile(3, { width: 100000, height: 1 }, ROOM)).toMatchObject({ height: 1 });
    expect(tile(500, TALL, { ...ROOM, side: 50 }).width).toBeGreaterThanOrEqual(1);
  });
});
