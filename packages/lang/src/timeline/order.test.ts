import { describe, expect, it } from "vitest";
import { compileOk } from "../testing.js";
import { identity, multiply, rotationX, rotationY, rotationZ, transformPoint, translation, type Vec3 } from "./mat.js";
import { drawOrder, type OrderItem } from "./order.js";
import { frameRecipe } from "./recipe.js";

const inOrder = (list: readonly string[], first: string, then: string): void => {
  expect(list, first).toContain(first);
  expect(list.indexOf(first), `${first} before ${then} in ${list.join(" ")}`).toBeLessThan(list.indexOf(then));
};

describe("what the camera has passed", () => {
  // A train that stands beside a line, seen from the side. The line and the posts along the way go on behind the camera.
  const drawn = compileOk(`project "train" 1440x1080 @24
scene s for 1s:
  look 0px 0px 0px
  orbit -52deg 3deg
  each far in -3000px, -1500px, 0px:
    rect 14 1500:
      pos 0px 0px far
      tilt 90deg 0deg
    rect 1500 14:
      pos 0px 0px far
      tilt 0deg 90deg
  group:
    pos -120px 0px -700px
    tilt 0deg -90deg
    rect 1900 340:  #wall
      pos -950px 0px
    each x in -1600px, -900px, -200px:  #window
      rect 100 180:
        pos x 0px
  each far in -3200px, -1960px, -720px, 520px:  #post
    rect 22 1040:
      pos -1150px 0px far
`);
  const names = frameRecipe(drawn, 0).picture.layers.map(({ id }) => id);

  it("puts no order on what is before it", () => {
    const wall = names.findIndex((id) => id.endsWith("wall"));
    const windows = names.flatMap((id, i) => (id.includes("window") ? [i] : []));
    expect(wall, names.join(" ")).toBeGreaterThanOrEqual(0);
    expect(windows, names.join(" ")).toHaveLength(3);
    for (const window of windows) expect(window, names.join(" ")).toBeGreaterThan(wall);
  });
});

/** A sheet as the camera at the origin sees it that looks along Z: where its middle is, how large it is and how it is turned. */
interface Sheet {
  at: Vec3;
  size: [number, number];
  tilt?: [number, number, number];
}

function item({ at, size: [width, height], tilt: [x, y, z] = [0, 0, 0] }: Sheet, order: number): OrderItem {
  const turned = multiply(multiply(rotationZ(z), rotationY(y)), rotationX(x));
  const model = multiply(multiply(translation(...at), turned), translation(-width / 2, -height / 2, 0));
  return { model, width, height, ax: 0.5, ay: 0.5, reach: 0, depth: at[2], order, z: [], fixed: false, of: null };
}

const sight = { view: identity(), near: 10 };
/** The names of the sheets in the order they are drawn. */
const drawn = (sheets: Record<string, Sheet>): string[] => {
  const names = Object.keys(sheets);
  return drawOrder(Object.values(sheets).map(item), sight).map((i) => names[i]!);
};

/** Three bars that go round in a circle, each of them before the next, all of them beyond the wall. */
const circle: Record<string, Sheet> = {
  a: { at: [900, -50, 1400], size: [1200, 60], tilt: [-80, 20, 10] },
  b: { at: [700, -50, 1400], size: [800, 60], tilt: [-10, 30, -50] },
  c: { at: [850, 100, 1600], size: [400, 60], tilt: [20, -20, -10] },
};
const wall: Record<string, Sheet> = {
  wall: { at: [300, 0, 2000], size: [3000, 400], tilt: [0, 90, 0] },
  window: { at: [300, 0, 3200], size: [100, 200], tilt: [0, 90, 0] },
};

describe("sheets that go round in a circle", () => {
  it("are drawn from the farthest of them on", () => {
    expect(drawn(circle)[0]).toBe("c");
    expect(drawn(circle).sort()).toEqual(["a", "b", "c"]);
  });

  it("leave everything as it is that only waits for them", () => {
    const list = drawn({ ...wall, ...circle });
    for (const bar of ["a", "b", "c"]) inOrder(list, bar, "wall");
    inOrder(list, "wall", "window");
  });

  it("go in no circle any more when one of them is not seen at all", () => {
    const list = frameRecipe(compileOk(`project "bars" 1440x1080 @24
scene s for 1s:
  look 0px 0px 0px
${Object.entries(circle).map(([name, { at: [x, y, z], size, tilt }]) => `  rect ${size.join(" ")}:  #${name}
    pos ${x}px ${y}px ${z - 2000}px
    tilt ${tilt![0]}deg ${tilt![1]}deg
    rotate ${tilt![2]}deg${name === "b" ? "\n    opacity 0%" : ""}
`).join("")}`), 0).picture.layers.map(({ id }) => id);
    expect(list).toContain("b");
    inOrder(list, "a", "c");
  });

  it("never take a picture off the sheet that it is on, however they stand", () => {
    let seed = 11;
    const between = (from: number, to: number): number => {
      seed = (seed * 1664525 + 1013904223) % 2 ** 32;
      return Math.round(from + (seed / 2 ** 32) * (to - from));
    };
    const angle = (): number => between(-80, 80);
    for (let round = 0; round < 300; round++) {
      const sheets: Record<string, Sheet> = {};
      for (let i = 0; i < 4; i++) {
        const tilt: Vec3 = [angle(), angle(), angle()];
        const at: Vec3 = [between(-700, 700), between(-400, 400), between(300, 2600)];
        const middle = (order: number, size: [number, number]): Sheet => ({ at, size: size.map((s) => s - order) as [number, number], tilt });
        sheets[`sheet${i}`] = middle(0, [between(300, 2400), between(60, 500)]);
        sheets[`bar${i}`] = { at: [between(-700, 700), between(-400, 400), between(-300, 2600)], size: [between(300, 4000), 40], tilt: [angle(), angle(), angle()] };
        sheets[`picture${i}`] = middle(20, [90, 50]);
      }
      const list = drawn(sheets);
      for (let i = 0; i < 4; i++) inOrder(list, `sheet${i}`, `picture${i}`);
    }
  });
});

describe("sheets that stand anyhow in space", () => {
  let seed = 5;
  const between = (from: number, to: number): number => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return Math.round(from + (seed / 2 ** 32) * (to - from));
  };
  const angle = (): number => between(-85, 85);
  const det = (p: Vec3, q: Vec3, r: Vec3): number =>
    p[0] * (q[1] * r[2] - q[2] * r[1]) - q[0] * (p[1] * r[2] - p[2] * r[1]) + r[0] * (p[1] * q[2] - p[2] * q[1]);
  /** The pixel of a sheet from which a way leads to a point, and how many times as long as `way` it is. */
  const from = ({ model: m }: OrderItem, [x, y, z]: Vec3, way: Vec3): Vec3 => {
    const [a, b, o]: Vec3[] = [[m[0]!, m[1]!, m[2]!], [m[4]!, m[5]!, m[6]!], [x - m[12]!, y - m[13]!, z - m[14]!]];
    const whole = det(a!, b!, way);
    return [det(o!, b!, way) / whole, det(a!, o!, way) / whole, det(a!, b!, o!) / whole];
  };
  const isOn = ({ width, height }: OrderItem, x: number, y: number): boolean => x > 0 && y > 0 && x < width && y < height;
  /** How far away a sheet is where a ray from the eye meets it; null when it goes by. */
  const met = (sheet: OrderItem, x: number, y: number): number | null => {
    const [px, py, back] = from(sheet, [0, 0, 0], [x, y, 1]);
    return isOn(sheet, px, py) && -back > sight.near ? -back : null;
  };
  /** Whether a side of the one goes through the other. */
  const goesThrough = (one: OrderItem, other: OrderItem): boolean => {
    const [w, h] = [one.width, one.height];
    const { model: m } = other;
    const across: Vec3 = [m[1]! * m[6]! - m[2]! * m[5]!, m[2]! * m[4]! - m[0]! * m[6]!, m[0]! * m[5]! - m[1]! * m[4]!];
    const corners = [[0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]].map((corner) => from(other, transformPoint(one.model, corner as Vec3), across));
    return corners.some(([x, y, off], i) => {
      const [u, v, then] = corners[(i + 1) % 4]!;
      const t = off / (off - then);
      return off > 0 !== then > 0 && isOn(other, x + (u - x) * t, y + (v - y) * t);
    });
  };

  /** Of every two sheets that do not go through each other and are seen one behind the other, the farther one and the nearer: along rays this far apart. */
  const behind = (sheets: readonly OrderItem[], step: number): (readonly [number, number])[] => {
    const farther = new Map<string, readonly [number, number]>();
    for (let x = -0.72; x <= 0.72; x += step) {
      for (let y = -0.54; y <= 0.54; y += step) {
        const seen = sheets.flatMap((sheet, i) => {
          const far = met(sheet, x, y);
          return far === null ? [] : [[i, far] as const];
        });
        for (const [i, far] of seen) for (const [j, other] of seen) if (far > other) farther.set(`${i} ${j}`, [i, j]);
      }
    }
    return [...farther.values()].filter(([i, j]) => !goesThrough(sheets[i]!, sheets[j]!) && !goesThrough(sheets[j]!, sheets[i]!));
  };
  /** Whether some go round in a circle, each of them behind the next. */
  const inCircle = (pairs: readonly (readonly [number, number])[]): boolean => {
    let left = pairs;
    for (let n = -1; n !== left.length; ) {
      n = left.length;
      left = left.filter(([i]) => left.some(([, j]) => i === j));
    }
    return left.length > 0;
  };

  it("are drawn so that along every ray from the eye the farther one comes first", () => {
    let [circles, asked] = [0, 0];
    for (let round = 0; round < 400; round++) {
      const sheets = Array.from({ length: 6 }, (_, i) => item({
        at: [between(-600, 600), between(-400, 400), between(400, 2400)],
        // Sheets, and rods that reach past the eye.
        size: i % 2 === 0 ? [between(200, 1200), between(100, 700)] : [between(1000, 5000), 30],
        tilt: [angle(), angle(), angle()],
      }, i));
      const order = drawOrder(sheets, sight);
      const wrong = (pairs: readonly (readonly [number, number])[]): string[] =>
        pairs.filter(([i, j]) => order.indexOf(i) > order.indexOf(j)).map(([i, j]) => `round ${round}: ${i} is behind ${j} in ${order.join(" ")}`);
      const pairs = behind(sheets, 0.02);
      asked += pairs.length;
      if (wrong(pairs).length === 0) continue;
      // There is no order for a circle. It may take a closer look to see that there is one.
      const closer = behind(sheets, 0.002);
      if (inCircle(closer)) circles++;
      else expect(wrong(closer)).toEqual([]);
    }
    expect(asked).toBeGreaterThan(1000);
    expect(circles).toBeLessThan(40);
  });
});
