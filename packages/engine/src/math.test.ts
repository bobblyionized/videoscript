import {
  frameRecipe, lookAt, multiply, perspective, rotationX, rotationY, rotationZ, scaling, translation, type Mat4, type Timeline,
} from "@videoscript/lang";
import { describe, expect, test } from "vitest";
import { invert3, layerHomography, onScreenScale, quadBounds, shiftHomography } from "./math.js";

const W = 1080;
const H = 1920;

const empty: Timeline = {
  version: 2, name: "t", width: W, height: H, fps: 30, duration: 90, tempo: null, palette: {}, sources: {}, layers: [],
  camera: { lens: 50, tracks: {} }, finish: {}, audio: [], marks: {}, scenes: [], statements: {},
};

/** The default camera: focal length 1500 px, eye at (540, 960, -1500), looking down +Z. */
const vp = frameRecipe(empty, 0).camera.viewProj;

/** The output pixel a layer point lands on: the homography applied, then the divide. */
const apply = (h: number[], x: number, y: number): [number, number] => {
  const w = h[6]! * x + h[7]! * y + h[8]!;
  return [(h[0]! * x + h[1]! * y + h[2]!) / w, (h[3]! * x + h[4]! * y + h[5]!) / w];
};

const mul3 = (a: number[], b: number[]): number[] => {
  const out: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!);
  return out;
};

describe("layerHomography", () => {
  test("homography of a layer at depth 0", () => {
    const h = layerHomography(vp, translation(100, 810, 0), 1080, 1920)!;
    expect(apply(h, 0, 0)).toEqual([expect.closeTo(100, 4), expect.closeTo(810, 4)]);
    expect(apply(h, 400, 300)).toEqual([expect.closeTo(500, 4), expect.closeTo(1110, 4)]);
    expect(quadBounds(h, 400, 300, 1080, 1920, 0)).toEqual({ x0: 100, y0: 810, x1: 500, y1: 1110 });
    expect(onScreenScale(h, 400, 300)).toBeCloseTo(1, 4);
  });

  test("a layer at depth f is half size", () => {
    const h = layerHomography(vp, translation(540, 960, 1500), 1080, 1920)!;
    expect(apply(h, 100, 0)).toEqual([expect.closeTo(590, 4), expect.closeTo(960, 4)]);
    expect(onScreenScale(h, 100, 100)).toBeCloseTo(0.5, 4);
  });

  test("the third row carries the depth in front of the camera", () => {
    const h = layerHomography(vp, translation(540, 960, 250), 1080, 1920)!;
    expect(h[6]! * 10 + h[7]! * 20 + h[8]!).toBeCloseTo(1750, 6);
  });

  test("the frame size only rescales the output", () => {
    const half = layerHomography(vp, translation(100, 810, 0), 540, 960)!;
    expect(apply(half, 400, 300)).toEqual([expect.closeTo(250, 4), expect.closeTo(555, 4)]);
  });

  test("degenerate layers", () => {
    expect(layerHomography(vp, multiply(translation(540, 960, 0), scaling(0, 0, 1)), 1080, 1920)).toBeNull();
    const behind = layerHomography(vp, translation(540, 960, -3000), 1080, 1920)!;
    expect(quadBounds(behind, 100, 100, 1080, 1920, 0)).toBeNull();
    expect(quadBounds(layerHomography(vp, translation(5000, 960, 0), 1080, 1920)!, 100, 100, 1080, 1920, 0)).toBeNull();
  });

  test("a layer squashed flat along one axis is singular", () => {
    expect(layerHomography(vp, multiply(translation(540, 960, 0), scaling(0, 1, 1)), 1080, 1920)).toBeNull();
    expect(layerHomography(vp, multiply(translation(540, 960, 0), scaling(1, 0, 1)), 1080, 1920)).toBeNull();
  });

  test("a layer seen exactly edge-on is singular", () => {
    // Turned 90 degrees about the vertical axis through the frame centre: its plane contains the eye.
    expect(layerHomography(vp, multiply(translation(540, 960, 0), rotationY(90)), 1080, 1920)).toBeNull();
    // A 4000x4000 layer lying along the view axis with the eye in its plane: it projects to a line.
    const through = multiply(multiply(translation(540, 960, -1500), rotationX(90)), translation(-2000, -2000, 0));
    expect(layerHomography(vp, through, 1080, 1920)).toBeNull();
  });

  test("a layer a hair away from edge-on is still drawn", () => {
    const h = layerHomography(vp, multiply(translation(540, 960, 0), rotationY(89.9)), 1080, 1920);
    expect(h).not.toBeNull();
    expect(invert3(h!)).not.toBeNull();
  });

  test("a tiny or a huge scale is not singular: only the picture is small or large", () => {
    for (const s of [1e-4, 1e4]) {
      const h = layerHomography(vp, multiply(translation(540, 960, 0), scaling(s, s, 1)), 1080, 1920)!;
      expect(onScreenScale(h, 100, 100) / s).toBeCloseTo(1, 8);
    }
  });

  test("a camera at its look point sees nothing of the plane it sits in", () => {
    const stuck = multiply(perspective(1500, W, H, 1, 1e6), lookAt([540, 960, 0], [540, 960, 0], [0, -1, 0]));
    expect(stuck.every(Number.isFinite)).toBe(true);
    expect(layerHomography(stuck, translation(490, 910, 0), 1080, 1920)).toBeNull();
    // The same camera still draws what is in front of it.
    const ahead = layerHomography(stuck, translation(490, 910, 1500), 1080, 1920)!;
    expect(quadBounds(ahead, 100, 100, 1080, 1920, 0)).toEqual({ x0: 490, y0: 910, x1: 590, y1: 1010 });
  });

  test("numbers that are not finite give null, not NaN", () => {
    const bad: Mat4 = translation(100, 810, 0);
    bad[12] = Number.NaN;
    expect(layerHomography(vp, bad, 1080, 1920)).toBeNull();
    expect(layerHomography(vp, translation(Number.POSITIVE_INFINITY, 0, 0), 1080, 1920)).toBeNull();
    const nanCamera = [...vp];
    nanCamera[0] = Number.NaN;
    expect(layerHomography(nanCamera, translation(100, 810, 0), 1080, 1920)).toBeNull();
    expect(layerHomography(vp, translation(100, 810, 0), 0, 1920)).toBeNull();
    expect(layerHomography(vp, translation(100, 810, 0), 1080, Number.NaN)).toBeNull();
  });
});

describe("invert3", () => {
  test("inverts", () => {
    expect(invert3([1, 0, 0, 0, 1, 0, 0, 0, 1])).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const m = [2, 0, 30, 0, 4, -50, 0.001, 0.002, 1];
    const product = mul3(m, invert3(m)!);
    [1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((v, i) => expect(product[i]).toBeCloseTo(v, 9));
  });

  test("a singular matrix has no inverse", () => {
    expect(invert3([1, 2, 3, 4, 5, 6, 7, 8, 9])).toBeNull();
    expect(invert3([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9])).toBeNull(); // singular but for rounding
    expect(invert3([0, 0, 0, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(invert3([1, 0, 0, 0, 1, 0, 0, 0, Number.NaN])).toBeNull();
    expect(invert3([1, 0, 0, 0, 1, 0, 0, 0, Number.POSITIVE_INFINITY])).toBeNull();
  });

  test("the inverse of a homography maps an output pixel back to the layer", () => {
    const model = multiply(multiply(translation(540, 960, 200), multiply(rotationZ(20), rotationY(50))), translation(-200, -150, 0));
    const h = layerHomography(vp, model, 1080, 1920)!;
    const inv = invert3(h)!;
    for (const [x, y] of [[0, 0], [400, 300], [123, 45]] as const) {
      const [px, py] = apply(h, x, y);
      const back = apply(inv, px, py);
      expect(back[0]).toBeCloseTo(x, 6);
      expect(back[1]).toBeCloseTo(y, 6);
      // With the true inverse the third component is 1 / depth: positive in front of the camera.
      expect(inv[6]! * px + inv[7]! * py + inv[8]!).toBeGreaterThan(0);
    }
  });

  test("a mirrored layer, or one seen from its back, inverts like any other", () => {
    for (const turn of [scaling(-1, 1, 1), scaling(1, -1, 1), rotationY(180), rotationY(120)]) {
      const h = layerHomography(vp, multiply(translation(540, 960, 0), turn), 1080, 1920)!;
      const inv = invert3(h)!;
      const [px, py] = apply(h, 30, 40);
      const back = apply(inv, px, py);
      expect(back[0]).toBeCloseTo(30, 6);
      expect(back[1]).toBeCloseTo(40, 6);
      // Still in front of the camera, whichever way the layer faces.
      expect(inv[6]! * px + inv[7]! * py + inv[8]!).toBeGreaterThan(0);
    }
  });

  test("behind the camera the inverse's third component is negative", () => {
    const h = layerHomography(vp, translation(540, 960, -3000), 1080, 1920)!;
    const inv = invert3(h)!;
    const [px, py] = apply(h, 50, 50);
    expect(inv[6]! * px + inv[7]! * py + inv[8]!).toBeLessThan(0);
  });
});

describe("shiftHomography", () => {
  test("is the layer moved in its own plane, whatever the camera makes of that plane", () => {
    const flat = layerHomography(vp, translation(100, 810, 0), W, H)!;
    const tilted = layerHomography(vp, multiply(multiply(translation(540, 960, 200), rotationY(50)), rotationZ(20)), W, H)!;
    for (const h of [flat, tilted]) {
      const shifted = shiftHomography(h, -37.5, 12.25);
      for (const [x, y] of [[0, 0], [400, 300], [-80, 55.5]] as const) {
        const want = apply(h, x - 37.5, y + 12.25);
        expect(apply(shifted, x, y)).toEqual([expect.closeTo(want[0], 6), expect.closeTo(want[1], 6)]);
      }
    }
    // A layer at depth 0 seen one to one moves by as many output pixels.
    expect(apply(shiftHomography(flat, -50, 20), 0, 0)).toEqual([expect.closeTo(50, 6), expect.closeTo(830, 6)]);
  });

  test("no shift is no change, and the scale on screen is unchanged by any", () => {
    const h = layerHomography(vp, multiply(translation(540, 960, 0), scaling(2, 2, 1)), W, H)!;
    expect(shiftHomography(h, 0, 0)).toEqual(h);
    expect(onScreenScale(shiftHomography(h, -120, 45), 100, 100)).toBeCloseTo(onScreenScale(h, 100, 100), 9);
  });
});

describe("quadBounds", () => {
  const at = (x: number, y: number, z = 0) => layerHomography(vp, translation(x, y, z), 1080, 1920)!;

  test("the pad widens the box on every side, in layer pixels", () => {
    expect(quadBounds(at(100, 810), 400, 300, 1080, 1920, 10)).toEqual({ x0: 90, y0: 800, x1: 510, y1: 1120 });
    // At depth f a layer pixel is half an output pixel, and so is the pad.
    expect(quadBounds(at(540, 960, 1500), 100, 100, 1080, 1920, 20)).toEqual({ x0: 530, y0: 950, x1: 600, y1: 1020 });
  });

  test("bounds are clipped to the frame", () => {
    expect(quadBounds(at(1000, 1800), 400, 300, 1080, 1920, 0)).toEqual({ x0: 1000, y0: 1800, x1: 1080, y1: 1920 });
    expect(quadBounds(at(-50, -60), 400, 300, 1080, 1920, 0)).toEqual({ x0: 0, y0: 0, x1: 350, y1: 240 });
  });

  test("fractional edges round outward to whole pixels", () => {
    expect(quadBounds(at(100.4, 810.6), 10, 10, 1080, 1920, 0)).toEqual({ x0: 100, y0: 810, x1: 111, y1: 821 });
  });

  test("a rotated layer is bounded by its corners", () => {
    const model = multiply(multiply(translation(540, 960, 0), rotationZ(90)), translation(-200, -50, 0));
    expect(quadBounds(layerHomography(vp, model, 1080, 1920)!, 400, 100, 1080, 1920, 0)).toEqual({ x0: 490, y0: 760, x1: 590, y1: 1160 });
  });

  test("nothing to draw", () => {
    expect(quadBounds(at(1080, 0), 100, 100, 1080, 1920, 0)).toBeNull(); // touches the frame from outside
    expect(quadBounds(at(-100, 0), 100, 100, 1080, 1920, 0)).toBeNull();
    expect(quadBounds(at(540, 960), 0, 0, 1080, 1920, 0)).toBeNull(); // an empty box
    expect(quadBounds(at(540.3, 960.3), 0, 0, 1080, 1920, 0)).toBeNull(); // wherever it sits
    expect(quadBounds(at(540, 960), 100, 0, 1080, 1920, 0)).toBeNull();
    expect(quadBounds(at(540, 960, -3000), 100, 100, 1080, 1920, 50)).toBeNull(); // wholly behind, pad or not
    expect(quadBounds([Number.NaN, 0, 0, 0, 1, 0, 0, 0, 1], 100, 100, 1080, 1920, 0)).toBeNull();
    expect(quadBounds(at(540, 960), 100, 100, 0, 0, 0)).toBeNull();
  });

  test("a layer crossing the camera plane asks for the full frame", () => {
    // A 4000x4000 layer lying along the view axis, 300 px below the eye: two corners in front, two behind.
    const model = multiply(multiply(translation(540, 1260, -1500), rotationX(90)), translation(-2000, -2000, 0));
    expect(quadBounds(layerHomography(vp, model, 1080, 1920)!, 4000, 4000, 1080, 1920, 0)).toBe("full");
  });

  test("one corner behind the camera, or all but one, asks for the full frame", () => {
    // A 2000x2000 square turned 45 degrees about both axes, so its four corners sit at four different depths.
    const turned = (centreDepth: number) =>
      multiply(multiply(translation(540, 960, centreDepth - 1500), multiply(rotationY(45), rotationX(45))), translation(-1000, -1000, 0));
    const behind = (h: number[]) =>
      [[0, 0], [2000, 0], [2000, 2000], [0, 2000]].filter(([x, y]) => h[6]! * x! + h[7]! * y! + h[8]! <= 0).length;

    const one = layerHomography(vp, turned(700), 1080, 1920)!;
    expect(behind(one)).toBe(1);
    expect(quadBounds(one, 2000, 2000, 1080, 1920, 0)).toBe("full");

    const three = layerHomography(vp, turned(-700), 1080, 1920)!;
    expect(behind(three)).toBe(3);
    expect(quadBounds(three, 2000, 2000, 1080, 1920, 0)).toBe("full");
  });
});

describe("onScreenScale", () => {
  const centred = (m: Mat4, w: number, hgt: number) => layerHomography(vp, multiply(multiply(translation(540, 960, 0), m), translation(-w / 2, -hgt / 2, 0)), 1080, 1920)!;

  test("is the larger of the two axes", () => {
    expect(onScreenScale(centred(scaling(2, 0.5, 1), 100, 100), 100, 100)).toBeCloseTo(2, 6);
    expect(onScreenScale(centred(scaling(0.25, 3, 1), 100, 100), 100, 100)).toBeCloseTo(3, 6);
  });

  test("a turn in the picture plane does not change it", () => {
    expect(onScreenScale(centred(rotationZ(37), 100, 100), 100, 100)).toBeCloseTo(1, 6);
  });

  test("a tilt shortens one axis and leaves the other", () => {
    expect(onScreenScale(centred(rotationY(60), 100, 100), 100, 100)).toBeCloseTo(1, 6);
  });

  test("follows the camera zoom", () => {
    const zoomed = frameRecipe({ ...empty, camera: { lens: 50, tracks: { zoom: { keys: [{ f: 0, v: 2 }] } } } }, 0).camera.viewProj;
    const h = layerHomography(zoomed, translation(490, 910, 0), 1080, 1920)!;
    expect(onScreenScale(h, 100, 100)).toBeCloseTo(2, 6);
  });

  test("is measured at the box centre", () => {
    // Tilted about its left edge: the far side is smaller than the near side, the centre in between.
    const h = layerHomography(vp, multiply(translation(540, 960, 0), rotationY(60)), 1080, 1920)!;
    const near = onScreenScale(h, 0, 0);
    const mid = onScreenScale(h, 1000, 0);
    expect(near).toBeCloseTo(1, 6);
    expect(mid).toBeLessThan(near);
    expect(mid).toBeGreaterThan(0);
  });

  test("is finite and positive even where the centre is behind the camera", () => {
    const h = layerHomography(vp, translation(540, 960, -3000), 1080, 1920)!;
    expect(onScreenScale(h, 100, 100)).toBe(1);
    expect(onScreenScale([Number.NaN, 0, 0, 0, 1, 0, 0, 0, 1], 100, 100)).toBe(1);
  });
});
