import { describe, expect, it } from "vitest";
import { gridSlots, ringAngles, rowSlots, stackSlots, type Cell } from "./layout.js";

const cells: Cell[] = [[10, 10], [30, 20], [20, 10]].map(([w, h]) => ({ w: w!, h: h!, base: null }));

describe("rowSlots", () => {
  it("lays out a row", () => {
    expect(rowSlots(cells, 5, "center")).toEqual({ slots: [{ x: -30, y: 0 }, { x: -5, y: 0 }, { x: 25, y: 0 }], w: 70, h: 20 });
    expect(rowSlots(cells, 5, "start").slots.map((s) => s.y)).toEqual([-5, 0, -5]);
    expect(rowSlots(cells, 5, "end").slots.map((s) => s.y)).toEqual([5, 0, 5]);
  });

  it("puts texts on one line, and what has no line of its own on it with its lower edge", () => {
    expect(rowSlots([{ w: 10, h: 40, base: 30 }, { w: 10, h: 20, base: 15 }], 0, "baseline")).toEqual({ slots: [{ x: -5, y: 0 }, { x: 5, y: 5 }], w: 20, h: 40 });
    const { slots, h } = rowSlots([{ w: 10, h: 40, base: 30 }, { w: 10, h: 10, base: null }], 0, "baseline");
    expect([slots[1]!.y + 5, h]).toEqual([10, 40]);
  });

  it("overlaps with a gap below zero", () => {
    expect(rowSlots([cells[1]!, cells[1]!], -10, "center")).toMatchObject({ slots: [{ x: -10 }, { x: 10 }], w: 50 });
    // So far that the second stands to the left of the first: what they take up is still what they take up.
    expect(rowSlots([cells[0]!, cells[0]!], -30, "center")).toMatchObject({ slots: [{ x: 10 }, { x: -10 }], w: 30 });
  });

  it("gives a child of no size a place of its own", () =>
    expect(rowSlots([cells[0]!, { w: 0, h: 0, base: null }, cells[0]!], 4, "center")).toEqual({ slots: [{ x: -9, y: 0 }, { x: 0, y: 0 }, { x: 9, y: 0 }], w: 28, h: 10 }));
});

it("lays out a stack as a row that goes down", () => {
  expect(stackSlots(cells, 5, "center")).toEqual({ slots: [{ x: 0, y: -20 }, { x: 0, y: 0 }, { x: 0, y: 20 }], w: 30, h: 50 });
  expect(stackSlots(cells, 5, "start").slots.map((s) => s.x)).toEqual([-10, 0, -5]);
  expect(stackSlots(cells, 5, "end").slots.map((s) => s.x)).toEqual([10, 0, 5]);
});

describe("gridSlots", () => {
  it("fills a grid row by row", () =>
    expect(gridSlots(Array(4).fill(cells[0]), 3, 2, 2, null)).toEqual({ slots: [{ x: -12, y: -6 }, { x: 0, y: -6 }, { x: 12, y: -6 }, { x: -12, y: 6 }], w: 34, h: 22 }));

  it("has cells as large as its largest child, or as it is told", () => {
    expect(gridSlots(cells, 2, 0, 0, null)).toEqual({ slots: [{ x: -15, y: -10 }, { x: 15, y: -10 }, { x: -15, y: 10 }], w: 60, h: 40 });
    expect(gridSlots(cells, 2, 1, 2, { w: 10, h: 6 })).toEqual({ slots: [{ x: -5.5, y: -4 }, { x: 5.5, y: -4 }, { x: -5.5, y: 4 }], w: 21, h: 14 });
  });

  it("is no wider than what is in it", () => expect(gridSlots([cells[0]!, cells[0]!], 7, 2, 2, null)).toEqual({ slots: [{ x: -6, y: 0 }, { x: 6, y: 0 }], w: 22, h: 10 }));
});

describe("ringAngles", () => {
  it.each([[4, null, 360, [-90, 0, 90, 180]], [3, null, 180, [-180, -90, 0]], [2, 0, 360, [0, 180]], [1, null, 90, [-90]], [3, 0, 90, [0, 45, 90]], [2, 10, -90, [10, -80]], [1, 30, 360, [30]], [2, null, 720, [-90, 90]], [0, null, 360, []]])(
    "spaces %i on a ring, from %s over %i degrees", (n, start, arc, want) => expect(ringAngles(n, start, arc)).toEqual(want));
});

it.each([rowSlots, stackSlots])("lays out nothing", (lay) => expect(lay([], 5, "center")).toEqual({ slots: [], w: 0, h: 0 }));
it("makes no grid of nothing", () => expect(gridSlots([], 3, 5, 5, { w: 9, h: 9 })).toEqual({ slots: [], w: 0, h: 0 }));
