import { describe, expect, it } from "vitest";
import { compileOk, scene } from "../testing.js";
import { edgesAt, edgesOn, type Edge } from "./edges.js";
import { multiply, rotationY, transformPoint, translation } from "./mat.js";
import { frameRecipe, type DrawLayer } from "./recipe.js";

const box = { x: 0, y: 0, w: 40, h: 20 };
const RIGHT = { in: 0, out: 0, box: null };
const isSeen = (edges: readonly Edge[], x: number, y: number): boolean => edges.every((e) => e.x * x + e.y * y <= e.d);

describe("the edges of a wipe", () => {
  it.each<[string, Parameters<typeof edgesAt>, ReturnType<typeof edgesAt>]>([
    ["comes from the left", [RIGHT, 0.25, 0, box], [{ x: 1, y: 0, d: 10 }]],
    ["goes to the right", [RIGHT, 1, 0.25, box], [{ x: -1, y: 0, d: -10 }]],
    ["does both", [RIGHT, 0.75, 0.25, box], [{ x: 1, y: 0, d: 30 }, { x: -1, y: 0, d: -10 }]],
    ["runs up", [{ ...RIGHT, in: -90 }, 0.25, 0, box], [{ x: 0, y: -1, d: -15 }]],
    ["has a corner to go to", [{ ...RIGHT, in: 45 }, 0.5, 0, box], [{ x: expect.closeTo(Math.SQRT1_2, 8), y: expect.closeTo(Math.SQRT1_2, 8), d: expect.closeTo(30 * Math.SQRT1_2, 8) }]],
    ["begins as far out as there is something to be seen", [RIGHT, 0.5, 0, box, 10], [{ x: 1, y: 0, d: 20 }]],
    ["begins there", [RIGHT, 0.1, 0, box, 10], [{ x: 1, y: 0, d: -4 }]],
    ["is over", [RIGHT, 1, 0, box], null], ["goes past its end", [RIGHT, 1.2, -0.2, box], null],
    ["has not begun", [RIGHT, 0, 0, box], "nothing"], ["is gone", [RIGHT, 1, 1, box], "nothing"], ["has been overtaken", [RIGHT, 0.4, 0.4, box], "nothing"],
    ["crosses over", [{ ...RIGHT, out: 90 }, 0.5, 0.5, box], [{ x: 1, y: 0, d: 20 }, { x: 0, y: -1, d: -10 }]],
    ["has no way to go", [RIGHT, 0.5, 0, { x: 3, y: 0, w: 0, h: 0 }], [{ x: 1, y: 0, d: 3 }]],
  ])("one that %s", (_, args, want) => {
    const edges = edgesAt(...args);
    expect(edges).toEqual(want);
    expect(JSON.stringify(edges)).not.toContain("-0,");
  });
});

describe("edges on another plane", () => {
  const before = { x: 50, y: 50, distance: 200 };

  it("move with it", () => expect(edgesOn([{ x: 1, y: 0, d: 10 }], translation(7, 3, 0), before)).toEqual([{ x: 1, y: 0, d: 17 }]));

  it("cut the same points of it, however it is tilted", () => {
    const to = multiply(translation(50, 50, 0), rotationY(50));
    for (const edge of [{ x: 1, y: 0, d: 10 }, { x: -0.6, y: 0.8, d: -4 }]) {
      const there = edgesOn([edge], to, before);
      for (const [x, y] of [[9, 40], [11, -40], [-30, 5], [30, 30], [0, 0], [5, -20]] as const) {
        const p = transformPoint(to, [x, y, 0]);
        const near = before.distance / (before.distance + p[2]);
        expect(isSeen(there, before.x + (p[0] - before.x) * near, before.y + (p[1] - before.y) * near), `${x}, ${y}`).toBe(isSeen([edge], x, y));
      }
    }
  });
});

describe("a group that is wiped", () => {
  const wiped = (more: string): DrawLayer => frameRecipe(compileOk(scene(`group:  #g\n  pos 50px 50px\n  in wipe 10f ease linear\n${more}  rect 60 20`)), 5).picture.layers[0]!;

  it("has the edge at the same place of it when it is tilted", () => {
    // Half way across it is on the group's own point, which is in the middle of the picture.
    for (const tilt of ["", "  tilt 0deg 60deg\n", "  tilt 30deg 40deg\n", "  rotate 30deg\n"]) {
      const { edges, kind } = wiped(tilt);
      expect(kind).toBe("picture");
      expect(edges).toHaveLength(1);
      const [{ x, y, d }] = edges as [Edge];
      expect(x * 50 + y * 50, tilt).toBeCloseTo(d, 3);
      expect(Math.hypot(x, y)).toBeCloseTo(1, 8);
    }
    expect(wiped("  tilt 30deg 40deg\n").edges![0]!.y).not.toBeCloseTo(0, 2);
  });

  it("is no picture without one", () => expect(frameRecipe(compileOk(scene("group:\n  in rise 10f\n  rect 60 20")), 5).picture.layers.map((l) => l.kind)).toEqual(["shape"]));
});
