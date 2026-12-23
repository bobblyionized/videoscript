import {
  frameRecipe, identity, lookAt, multiply, perspective, rotationX, rotationY, rotationZ, scaling, translation, type DrawLayer, type Mat4,
  type Picture, type Timeline,
} from "@videoscript/lang";
import { timelineOf } from "@videoscript/lang/testing";
import { describe, expect, test } from "vitest";
import {
  MAX_BLUR_TAPS, aimHomography, cameraOf, filterReads, invert3, layerHomography, nearEdge, onScreenScale, quadBounds, reachedBy, shiftHomography, shownPart, stretchAt,
  tapBounds, tapHomographies, type Rect,
} from "./math.js";

const W = 1080;
const H = 1920;

const empty: Timeline = timelineOf([], { width: W, height: H });

/** The default camera: focal length 1500 px, eye at (540, 960, -1500), looking down +Z. */
const vp = frameRecipe(empty, 0).picture.camera.viewProj;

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

describe("nearEdge", () => {
  // The eye is at (540, 960, -1500) and looks at what is 1500 px away: nothing is seen that is nearer than 15 px.
  const facing = (ahead: number): Mat4 => translation(540, 960, ahead - 1500);
  /** A sheet 4000 px long that the camera looks along: its left end is `behind` px behind the eye, or before it. */
  const along = (behind: number, beside = 40): Mat4 => multiply(translation(540 + beside, 960, -1500 - behind), rotationY(90));

  test("is null for what is far enough away everywhere", () => {
    expect(nearEdge(vp, facing(1500), 400, 300)).toBeNull();
    expect(nearEdge(vp, facing(15.01), 400, 300)).toBeNull();
    expect(nearEdge(vp, along(-15.01), 4000, 300)).toBeNull();
  });

  test("is \"nothing\" for what is nearer, or behind the camera, everywhere", () => {
    for (const ahead of [14.99, 0, -900]) expect(nearEdge(vp, facing(ahead), 400, 300)).toBe("nothing");
    expect(nearEdge(vp, along(4000 - 14.9), 4000, 300)).toBe("nothing");
  });

  test("runs through where a sheet is just far enough, in the sheet's own pixels", () => {
    // 1000 px of it are behind the eye, and 15 more too near.
    const edge = nearEdge(vp, along(1000), 4000, 300) as { x: number; y: number; d: number };
    expect([edge.x, edge.y, edge.d]).toEqual([expect.closeTo(-1, 6), expect.closeTo(0, 6), expect.closeTo(-1015, 3)]);
    // However large the sheet's pixels are, and however it is turned in its plane, it is as long as 1 and at the same place.
    const half = nearEdge(vp, multiply(along(1000), scaling(0.5, 0.5, 1)), 8000, 600) as { x: number; y: number; d: number };
    expect([half.x, half.d]).toEqual([expect.closeTo(-1, 6), expect.closeTo(-2030, 3)]);
    const slanted = nearEdge(vp, multiply(along(1000), rotationZ(30)), 4000, 300) as { x: number; y: number; d: number };
    expect([slanted.x, slanted.y, slanted.d]).toEqual([expect.closeTo(-Math.cos(Math.PI / 6), 6), expect.closeTo(0.5, 6), expect.closeTo(-1015, 3)]);
  });

  test("follows how far away the camera looks", () => {
    const zoomed = frameRecipe(timelineOf([], { width: W, height: H, camera: { lens: 50, tracks: { zoom: { keys: [{ f: 0, v: 10 }] } } } }), 0).picture.camera.viewProj;
    // 150 px away from what it looks at, so that 1.5 px are far enough.
    expect(nearEdge(zoomed, translation(540, 960, -150 + 1.51), 400, 300)).toBeNull();
    expect(nearEdge(zoomed, translation(540, 960, -150 + 1.49), 400, 300)).toBe("nothing");
  });

  test("a plain projection, as a sheet of parts is seen with, has none", () => {
    const flat: Mat4 = [2 / 400, 0, 0, 0, 0, -2 / 300, 0, 0, 0, 0, 1, 0, -1, 1, 0, 1];
    expect(nearEdge(flat, identity(), 400, 300)).toBeNull();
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
    const zoomed = frameRecipe({ ...empty, camera: { lens: 50, tracks: { zoom: { keys: [{ f: 0, v: 2 }] } } } }, 0).picture.camera.viewProj;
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

  describe("within a frame", () => {
    const frame = { width: 1080, height: 1920 };

    /** The largest stretch of the layer anywhere on the frame and in any direction, found by trying: a grid of points, sixteen directions, a small step. */
    const tried = (h: number[], w: number, hgt: number): number => {
      let most = 0;
      for (let i = 0; i <= 40; i++) {
        for (let j = 0; j <= 40; j++) {
          const x = (w * i) / 40;
          const y = (hgt * j) / 40;
          if (h[6]! * x + h[7]! * y + h[8]! <= 1) continue;
          const [X, Y] = apply(h, x, y);
          if (X < 0 || X > frame.width || Y < 0 || Y > frame.height) continue;
          for (let k = 0; k < 16; k++) {
            const [X2, Y2] = apply(h, x + 1e-3 * Math.cos((k * Math.PI) / 16), y + 1e-3 * Math.sin((k * Math.PI) / 16));
            most = Math.max(most, Math.hypot(X2 - X, Y2 - Y) / 1e-3);
          }
        }
      }
      return most;
    };

    test("is the scale of the nearest part", () => {
      // A 900x1600 card tipped towards the camera by 60 degrees: its near edge is 800 sin 60 nearer than its middle, which is 1500 away.
      const h = centred(rotationX(60), 900, 1600);
      expect(onScreenScale(h, 900, 1600, frame)).toBeCloseTo(1500 / (1500 - 800 * Math.sin(Math.PI / 3)), 6);
      expect(onScreenScale(h, 900, 1600)).toBeCloseTo(1, 6);
    });

    test("leaves no part of a tilted layer stretched by more than a hair, and wastes nothing", () => {
      const cards: Mat4[] = [rotationX(20), rotationX(40), rotationX(-65), rotationY(50), multiply(rotationY(35), rotationX(35)), multiply(rotationX(55), rotationZ(45))];
      for (const place of [translation(540, 960, 0), translation(200, 1500, -300), translation(900, 300, 900)]) {
        for (const turn of cards) {
          const h = layerHomography(vp, multiply(multiply(place, turn), translation(-450, -400, 0)), 1080, 1920)!;
          const scale = onScreenScale(h, 900, 800, frame);
          const most = tried(h, 900, 800);
          expect(scale).toBeGreaterThan(most / 1.25);
          expect(scale).toBeLessThan(most * 1.03);
        }
      }
    });

    test("counts only what shows", () => {
      // A card moved down until its near half has left the frame: the lower edge of the frame is now where it is nearest.
      const h = layerHomography(vp, multiply(multiply(translation(540, 1900, 0), rotationX(60)), translation(-450, -800, 0)), 1080, 1920)!;
      const scale = onScreenScale(h, 900, 1600, frame);
      expect(scale).toBeLessThan(1.2);
      expect(scale).toBeGreaterThan(tried(h, 900, 1600) / 1.25);
    });

    test("is that of the centre for a layer seen square on, on the frame or off it", () => {
      const h = layerHomography(vp, translation(5000, 960, 750), 1080, 1920)!;
      expect(onScreenScale(h, 100, 100, frame)).toBe(onScreenScale(h, 100, 100));
      expect(onScreenScale(h, 100, 100, frame)).toBeCloseTo(1500 / 2250, 9);
    });

    test("is that of the centre for a tilted layer that is off the frame", () => {
      const h = layerHomography(vp, multiply(translation(5000, 960, 0), rotationX(60)), 1080, 1920)!;
      expect(onScreenScale(h, 100, 100, frame)).toBe(onScreenScale(h, 100, 100));
    });

    test("is that of what lies around the box, when none of the box shows", () => {
      // The card of "counts only what shows", moved on until all of it has left the frame. Some of what lies above it on its plane has not.
      const h = layerHomography(vp, multiply(multiply(translation(540, 3000, 0), rotationX(60)), translation(-450, -800, 0)), 1080, 1920)!;
      const above = shiftHomography(h, 0, -900);
      expect(tried(h, 900, 1600)).toBe(0);
      const scale = onScreenScale(h, 900, 1600, frame, [0, 900, 0, 0]);
      expect(scale).toBeGreaterThan(tried(above, 900, 900) / 1.25);
      expect(scale).toBeLessThan(tried(above, 900, 900) * 1.03);
      expect(scale).not.toBeCloseTo(onScreenScale(h, 900, 1600, frame), 1);
      // What lies on the other side of it shows as little, and what lies around a box that shows does not count.
      expect(onScreenScale(h, 900, 1600, frame, [0, 0, 0, 900])).toBe(onScreenScale(h, 900, 1600));
      const shows = centred(rotationX(60), 900, 900);
      expect(onScreenScale(shows, 900, 900, frame, [500, 500, 500, 500])).toBe(onScreenScale(shows, 900, 900, frame));
    });

    test("stays finite for a floor that runs under the camera", () => {
      const floor = layerHomography(vp, multiply(translation(540, 1400, 0), multiply(rotationX(90), translation(-2000, -4000, 0))), 1080, 1920)!;
      const scale = onScreenScale(floor, 4000, 8000, frame);
      // It is seen from 440 above it: at the lower edge of the frame, 960 px under the horizon, it is 1500 x 440 / 960 away.
      expect(scale).toBeCloseTo(960 / 440, 1);
    });
  });
});

describe("stretchAt", () => {
  const centred = (m: Mat4) => layerHomography(vp, multiply(translation(540, 960, 0), m), 1080, 1920)!;

  test("a turn and a scale stretch both ways alike", () => {
    const both = stretchAt(centred(multiply(rotationZ(37), scaling(3, 3, 1))), 0, 0)!;
    expect(both.most).toBeCloseTo(3, 6);
    expect(both.least).toBeCloseTo(3, 6);
  });

  test("a tilt squeezes one way", () => {
    const tilted = stretchAt(centred(rotationX(60)), 0, 0)!;
    expect(tilted.most).toBeCloseTo(1, 6);
    expect(tilted.least).toBeCloseTo(0.5, 6);
  });

  test("it is the direction that counts, not the layer's own axes", () => {
    // Turned by 45 degrees first, neither axis of the layer lies along the squeeze.
    const turned = stretchAt(centred(multiply(rotationX(60), rotationZ(45))), 0, 0)!;
    expect(turned.most).toBeCloseTo(1, 6);
    expect(turned.least).toBeCloseTo(0.5, 6);
  });

  test("has no answer behind the camera", () => {
    expect(stretchAt(layerHomography(vp, translation(540, 960, -3000), 1080, 1920)!, 0, 0)).toBeNull();
  });
});

describe("shownPart", () => {
  const sorted = (points: [number, number][]) => points.map(([x, y]) => [Math.round(x * 1e3) / 1e3, Math.round(y * 1e3) / 1e3]).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);

  test("a layer inside the frame shows whole", () => {
    const h = layerHomography(vp, translation(100, 810, 0), 1080, 1920)!;
    expect(sorted(shownPart(h, 400, 300, 0, 1080, 1920))).toEqual([[0, 0], [0, 300], [400, 0], [400, 300]]);
    expect(sorted(shownPart(h, 400, 300, 5, 1080, 1920))).toEqual([[-5, -5], [-5, 305], [405, -5], [405, 305]]);
  });

  test("it is cut at the edges of the frame", () => {
    const h = layerHomography(vp, translation(-100, 1800, 0), 1080, 1920)!;
    expect(sorted(shownPart(h, 400, 300, 0, 1080, 1920))).toEqual([[100, 0], [100, 120], [400, 0], [400, 120]]);
  });

  test("nothing shows off the frame or behind the camera", () => {
    expect(shownPart(layerHomography(vp, translation(2000, 960, 0), 1080, 1920)!, 100, 100, 0, 1080, 1920)).toEqual([]);
    expect(shownPart(layerHomography(vp, translation(540, 960, -3000), 1080, 1920)!, 100, 100, 0, 1080, 1920)).toEqual([]);
  });

  test("a floor under the camera is cut where it leaves the frame", () => {
    const floor = layerHomography(vp, multiply(translation(540, 1400, 0), multiply(rotationX(90), translation(-2000, -4000, 0))), 1080, 1920)!;
    const part = shownPart(floor, 4000, 8000, 0, 1080, 1920);
    expect(part.length).toBeGreaterThanOrEqual(4);
    for (const [x, y] of part) {
      const [X, Y] = apply(floor, x, y);
      expect(X).toBeGreaterThan(-0.01);
      expect(X).toBeLessThan(1080.01);
      expect(Y).toBeGreaterThan(960);
      expect(Y).toBeLessThan(1920.01);
    }
  });
});

describe("filterReads", () => {
  const size = { width: 1080, height: 1920 };
  const centred = (m: Mat4, w: number, hgt: number) => layerHomography(vp, multiply(multiply(translation(540, 960, 0), m), translation(-w / 2, -hgt / 2, 0)), 1080, 1920)!;

  test("a layer seen square on, from a texture no more than a step too fine, is read as it is", () => {
    expect(filterReads([centred(identity(), 400, 400)], 400, 400, 1, 1, size)).toEqual({ reads: 0, strips: 1, levels: false });
    expect(filterReads([centred(rotationZ(20), 400, 400)], 400, 400, 1, Math.SQRT2, size)).toEqual({ reads: 0, strips: 1, levels: false });
    expect(filterReads([centred(scaling(0.71, 0.71, 1), 400, 400)], 400, 400, 1, 1, size)).toEqual({ reads: 0, strips: 1, levels: false });
  });

  test("a tilted layer is read as many times as a pixel covers texels", () => {
    // Half as high at 60 degrees, and less at the far edge.
    expect(filterReads([centred(rotationX(60), 100, 100)], 100, 100, 1, 1, size)).toEqual({ reads: 3, strips: 3, levels: false });
  });

  test("the reads are limited, and coarser levels take over", () => {
    const steep = filterReads([centred(rotationX(89), 400, 400)], 400, 400, 1, 1, size);
    expect(steep).toEqual({ reads: 16, strips: 16, levels: true });
  });

  test("a blurred layer is read less often at each tap, and what one tap leaves out the others read", () => {
    const steep = (count: number) => filterReads(Array.from({ length: count }, () => centred(rotationX(89), 400, 400)), 400, 400, 1, 1, size);
    expect(steep(4)).toEqual({ reads: 16, strips: 16, levels: true });
    expect(steep(12)).toEqual({ reads: 5, strips: 16, levels: true });
    expect(steep(64)).toEqual({ reads: 1, strips: 16, levels: true });
    // Nine texels to a pixel: no coarser level is needed for them, however few each tap reads.
    const less = (count: number) => filterReads(Array.from({ length: count }, () => centred(rotationX(83), 40, 40)), 40, 40, 1, 1, size);
    expect(less(1)).toEqual({ reads: 9, strips: 9, levels: false });
    expect(less(16)).toEqual({ reads: 4, strips: 9, levels: false });
  });

  test("a layer that shrinks on its way through the shutter is read from coarser levels", () => {
    const { reads, levels } = filterReads([centred(identity(), 400, 400), centred(scaling(0.2, 0.2, 1), 400, 400)], 400, 400, 1, 1, size);
    expect(levels).toBe(true);
    expect(reads).toBeLessThanOrEqual(2);
  });

  test("a layer that is off the frame at every tap needs nothing", () => {
    expect(filterReads([layerHomography(vp, multiply(translation(5000, 960, 0), rotationX(60)), 1080, 1920)!], 100, 100, 1, 1, size)).toEqual({ reads: 0, strips: 1, levels: false });
  });
});

describe("a part of the output", () => {
  const h = layerHomography(vp, multiply(translation(300, 700, 0), rotationX(50)), 1080, 1920)!;
  const seen = (m: number[], x: number, y: number): [number, number] => {
    const w = m[6]! * x + m[7]! * y + m[8]!;
    return [(m[0]! * x + m[1]! * y + m[2]!) / w, (m[3]! * x + m[4]! * y + m[5]!) / w];
  };

  test("aimed at it, a layer is seen from its corner", () => {
    for (const [x, y] of [[0, 0], [100, 50], [-30, 20]] as const) {
      const [[a, b], [c, d]] = [seen(h, x, y), seen(aimHomography(h, 120, -40.5), x, y)];
      expect(c).toBeCloseTo(a - 120, 9);
      expect(d).toBeCloseTo(b + 40.5, 9);
    }
  });

  test("what a rectangle covers of the output is the box round its corners", () => {
    const corners = ([[-10, 5], [90, 5], [90, 60], [-10, 60]] as const).map(([x, y]) => seen(h, x, y));
    const { x0, y0, x1, y1 } = reachedBy(h, { x0: -10, y0: 5, x1: 90, y1: 60 });
    expect([x0, y0, x1, y1]).toEqual([
      Math.min(...corners.map(([x]) => x)), Math.min(...corners.map(([, y]) => y)), Math.max(...corners.map(([x]) => x)), Math.max(...corners.map(([, y]) => y)),
    ]);
  });

  test("and everything, for one that reaches to the camera", () => {
    const floor = layerHomography(vp, multiply(translation(540, 960, 0), rotationX(-80)), 1080, 1920)!;
    expect(reachedBy(floor, { x0: -100, y0: -5000, x1: 100, y1: 5000 })).toEqual({ x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity });
  });
});

describe("tapHomographies", () => {
  /** A 400x300 layer: `model` at the frame, and at shutter open and close unless `over` says otherwise. */
  const layerOf = (model: Mat4, over: Partial<DrawLayer> = {}): DrawLayer => ({
    id: "l", kind: "shape", opacity: 1, blend: "normal", shape: { kind: "rect", w: 400, h: 300, radius: 0 },
    fill: { kind: "solid", color: [1, 1, 1, 1] }, stroke: null, trim: null, wobble: null, edges: null, paintBox: null, source: null, picture: null, effects: [], blur: 0, defocus: null, mask: null,
    width: 400, height: 300, ax: 0.5, ay: 0.5, model, open: model, close: model, fixed: false, depth: 1500, thing: null, ...over,
  });
  /** A picture of one layer under the default camera, still unless `ends` says otherwise. */
  const recipeOf = (layer: DrawLayer, ends: Partial<Picture["camera"]> = {}): Picture =>
    ({ ...frameRecipe(empty, 0).picture, layers: [layer], camera: { viewProj: vp, open: vp, close: vp, rest: vp, ...ends } });
  /** The camera matrix with some of its tracks held at a value. */
  const cameraWith = (values: Record<string, number>): Mat4 =>
    frameRecipe({ ...empty, camera: { lens: 50, tracks: Object.fromEntries(Object.entries(values).map(([name, v]) => [name, { keys: [{ f: 0, v }] }])) } }, 0).picture.camera.viewProj;
  const mix = (a: Mat4, b: Mat4, t: number): Mat4 => a.map((v, i) => v + (b[i]! - v) * t);
  const expectSame = (actual: number[], expected: number[]): void => {
    expect(actual).toHaveLength(expected.length);
    actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 9));
  };

  const at = (x: number, y = 810, z = 0): Mat4 => translation(x, y, z);
  /** At (100, 810) at the frame; at shutter open 10 px to the left, at close 20 px to the right. */
  const sliding = layerOf(at(100), { open: at(90), close: at(120) });
  const atFrame = layerHomography(vp, at(100), W, H)!;

  test("a still layer under a still camera is one tap: the layer at the frame", () => {
    const layer = layerOf(at(100));
    for (const taps of [1, 2, 12, 16, 1000]) expect(tapHomographies(recipeOf(layer), layer, taps), `${taps} taps`).toEqual([atFrame]);
    // Still is what open and close say, whatever the frame: a layer whose model is elsewhere is drawn where its model is.
    const held = layerOf(at(100), { open: at(300), close: at(300) });
    expect(tapHomographies(recipeOf(held), held, 12)).toEqual([atFrame]);
  });

  test("a layer that ignores the camera is seen by the one at rest, which does not move", () => {
    const zooming = (layer: DrawLayer): Picture => recipeOf(layer, { viewProj: cameraWith({ zoom: 3 }), open: cameraWith({ zoom: 0.5 }), close: cameraWith({ zoom: 2 }) });
    const fixed = layerOf(at(100), { fixed: true });
    expect(cameraOf(zooming(fixed), fixed)).toEqual({ viewProj: vp, open: vp, close: vp });
    expect(tapHomographies(zooming(fixed), fixed, 12)).toEqual([atFrame]);
    // Its own motion is blurred as ever.
    const slides = { ...sliding, fixed: true };
    expect(tapHomographies(zooming(slides), slides, 12)).toEqual(tapHomographies(recipeOf(sliding), sliding, 12));
    expect(tapHomographies(zooming(sliding), sliding, 12)).not.toEqual(tapHomographies(recipeOf(sliding), sliding, 12));
  });

  test("a picture that holds the motion of its group is one tap, and one that does not is many", () => {
    const { layers: _, ...rest } = recipeOf(sliding);
    const inside = (holdsMotion: boolean): DrawLayer => ({ ...sliding, kind: "picture", picture: { ...rest, layers: [], holdsMotion } });
    expect(tapHomographies(recipeOf(inside(true)), inside(true), 12)).toEqual([atFrame]);
    expect(tapHomographies(recipeOf(inside(false)), inside(false), 12)).toEqual(tapHomographies(recipeOf(sliding), sliding, 12));
  });

  test("one tap is the layer at the frame, however it moves", () => {
    expect(tapHomographies(recipeOf(sliding), sliding, 1)).toEqual([atFrame]);
    const zooming = recipeOf(sliding, { open: cameraWith({ zoom: 0.5 }), close: cameraWith({ zoom: 2 }) });
    expect(tapHomographies(zooming, sliding, 1)).toEqual([atFrame]);
  });

  test("tap i of N blends open and close at (i + 0.5) / N", () => {
    for (const n of [2, 3, 12, 16, 32]) {
      const taps = tapHomographies(recipeOf(sliding), sliding, n)!;
      expect(taps).toHaveLength(n);
      taps.forEach((h, i) => {
        const t = (i + 0.5) / n;
        expect(apply(h, 0, 0), `tap ${i} of ${n}`).toEqual([expect.closeTo(90 + 30 * t, 6), expect.closeTo(810, 6)]);
        expectSame(h, layerHomography(vp, mix(sliding.open, sliding.close, t), W, H)!);
      });
    }
    // Three taps: 95, 105 and 115. The layer's place at the frame (100) is not one of them: only open and close count.
    expect(tapHomographies(recipeOf(sliding), sliding, 3)!.map((h) => apply(h, 0, 0)[0])).toEqual([expect.closeTo(95, 6), expect.closeTo(105, 6), expect.closeTo(115, 6)]);
  });

  test("the blend is of the matrices, element by element", () => {
    // Open and close a quarter turn apart: halfway, the blend is a turn of 45 degrees shrunk by cos 45, not a turn alone.
    const turning = layerOf(at(540, 960), { open: at(540, 960), close: multiply(at(540, 960), rotationZ(90)) });
    const [first, middle, last] = tapHomographies(recipeOf(turning), turning, 3)!;
    expectSame(middle!, layerHomography(vp, multiply(at(540, 960), multiply(rotationZ(45), scaling(Math.SQRT1_2, Math.SQRT1_2, 1))), W, H)!);
    expect(apply(middle!, 100, 0)).toEqual([expect.closeTo(590, 6), expect.closeTo(1010, 6)]);
    expect(apply(first!, 100, 0)).toEqual([expect.closeTo(540 + 100 * (5 / 6), 6), expect.closeTo(960 + 100 / 6, 6)]);
    expect(apply(last!, 100, 0)).toEqual([expect.closeTo(540 + 100 / 6, 6), expect.closeTo(960 + 100 * (5 / 6), 6)]);
  });

  test("the camera is blended the same way, also under a layer that does not move", () => {
    // From zoom 1 to zoom 2 the eye comes from 1500 px to 750 px away; blended, its distance is 1500 x (1 - t / 2).
    const still = layerOf(at(100));
    const zoom2 = cameraWith({ zoom: 2 });
    const taps = tapHomographies(recipeOf(still, { close: zoom2 }), still, 12)!;
    expect(taps).toHaveLength(12);
    taps.forEach((h, i) => {
      const t = (i + 0.5) / 12;
      const scale = 1 / (1 - t / 2);
      expectSame(h, layerHomography(mix(vp, zoom2, t), at(100), W, H)!);
      expect(apply(h, 0, 0), `tap ${i}`).toEqual([expect.closeTo(540 - 440 * scale, 6), expect.closeTo(960 - 150 * scale, 6)]);
      expect(onScreenScale(h, 400, 300)).toBeCloseTo(scale, 6);
    });
  });

  test("layer and camera move in one blend: a layer that travels with the camera stays put", () => {
    const riding = layerOf(at(100), { open: at(60), close: at(140) });
    const panning = recipeOf(riding, { open: cameraWith({ lookX: 500 }), close: cameraWith({ lookX: 580 }) });
    const taps = tapHomographies(panning, riding, 12)!;
    expect(taps).toHaveLength(12);
    for (const h of taps) expect(apply(h, 0, 0)).toEqual([expect.closeTo(100, 6), expect.closeTo(810, 6)]);
    // Against the camera it moves twice as far.
    const against = tapHomographies(recipeOf(riding, { open: cameraWith({ lookX: 580 }), close: cameraWith({ lookX: 500 }) }), riding, 2)!;
    expect(against.map((h) => apply(h, 0, 0)[0])).toEqual([expect.closeTo(60, 6), expect.closeTo(140, 6)]);
  });

  test("open and close within 1e-4 of each other are still; further apart they are not", () => {
    const nudged = (index: number, by: number): Mat4 => {
      const m = at(100);
      m[index] = m[index]! + by;
      return m;
    };
    // The translation, a scale and a term that is zero in both.
    for (const index of [12, 0, 4]) {
      for (const by of [0.5e-4, -0.5e-4]) {
        const layer = layerOf(at(100), { close: nudged(index, by) });
        expect(tapHomographies(recipeOf(layer), layer, 12), `element ${index} by ${by}`).toEqual([atFrame]);
      }
      for (const by of [2e-4, -2e-4]) {
        const layer = layerOf(at(100), { close: nudged(index, by) });
        expect(tapHomographies(recipeOf(layer), layer, 12), `element ${index} by ${by}`).toHaveLength(12);
      }
    }
    // The camera is held to the same measure, and one of the two moving is enough.
    const layer = layerOf(at(100));
    const camera = (by: number): Mat4 => {
      const m = [...vp];
      m[12] = m[12]! + by;
      return m;
    };
    expect(tapHomographies(recipeOf(layer, { close: camera(0.5e-4) }), layer, 12)).toEqual([atFrame]);
    expect(tapHomographies(recipeOf(layer, { close: camera(2e-4) }), layer, 12)).toHaveLength(12);
    expect(tapHomographies(recipeOf(sliding, { close: camera(0.5e-4) }), sliding, 12)).toHaveLength(12);
  });

  test("the tap count is a whole number from 1 to the shader's limit", () => {
    expect(MAX_BLUR_TAPS).toBe(64);
    for (const taps of [65, 1000, 1e9, Number.POSITIVE_INFINITY]) expect(tapHomographies(recipeOf(sliding), sliding, taps), `${taps}`).toHaveLength(MAX_BLUR_TAPS);
    for (const taps of [0, -3, 0.9, Number.NaN, Number.NEGATIVE_INFINITY]) expect(tapHomographies(recipeOf(sliding), sliding, taps), `${taps}`).toEqual([atFrame]);
    expect(tapHomographies(recipeOf(sliding), sliding, 2.9)).toHaveLength(2);
    expect(tapHomographies(recipeOf(sliding), sliding, 12.5)).toHaveLength(12);
  });

  describe("with a word on what the layer holds, there are as many as the way it goes takes", () => {
    const whole = { x0: 0, y0: 0, x1: 400, y1: 300 };
    const count = (layer: DrawLayer, most = MAX_BLUR_TAPS, holds: Rect | null = whole, output = { width: W, height: H }, drawn: Rect = { x0: 0, y0: 0, x1: output.width, y1: output.height }): number =>
      tapHomographies(recipeOf(layer), layer, most, output, { holds: () => holds, drawn })!.length;

    test("one for every pixel and a quarter, an even number, two at least, and no more than are asked for", () => {
      expect(count(sliding)).toBe(24);                          // 30 px
      expect(count(sliding, 12)).toBe(12);
      expect(count(sliding, 1)).toBe(1);
      expect(count(layerOf(at(101), { open: at(100), close: at(102.6) }))).toBe(4);
      expect(count(layerOf(at(100), { open: at(99.9), close: at(100.1) }))).toBe(2);
      expect(count(layerOf(at(100), { open: at(-100), close: at(300) }))).toBe(64);
      expect(count(layerOf(at(100)))).toBe(1);
      // It is the output's pixels that count.
      expect(count(sliding, 64, whole, { width: W / 2, height: H / 2 })).toBe(12);
    });

    test("there and back is as far as it is", () => {
      expect(count(layerOf(at(120), { open: at(100), close: at(100) }))).toBe(1);
      expect(count(layerOf(at(120), { open: at(100), close: at(105) }))).toBe(28);  // 20 px, and 15 back
    });

    test("one that turns goes as far as the farthest point that holds anything", () => {
      const turned = (by: number): Mat4 => multiply(multiply(translation(540, 960, 0), rotationZ(by)), translation(-200, -150, 0));
      const turning = layerOf(turned(0), { open: turned(-3), close: turned(3) });
      // A corner is 250 px from the middle, and goes 2 x 250 x 2 sin 1.5 degrees.
      expect(count(turning)).toBe(2 * Math.ceil((1000 * Math.sin(Math.PI / 120)) / 2.5));
      expect(count(turning, 64, { x0: 190, y0: 140, x1: 210, y1: 160 })).toBe(2);
      // What lies beyond the edge of the box counts where it is: a shadow, or an outline.
      expect(count(turning, 64, { x0: -300, y0: 0, x1: 400, y1: 300 })).toBeGreaterThan(count(turning));
    });

    test("only what shows counts, at any time of the shutter", () => {
      // A strip ten thousand long that turns about the middle of the frame: its ends are far outside.
      const turned = (by: number): Mat4 => multiply(multiply(translation(540, 960, 0), rotationZ(by)), translation(-5000, -10, 0));
      const strip = layerOf(turned(0), { open: turned(-1), close: turned(1), width: 10000, height: 20 });
      const all = { x0: 0, y0: 0, x1: 10000, y1: 20 };
      const edge = (540 / Math.cos(Math.PI / 180) + 10) * 4 * Math.sin(Math.PI / 360);
      expect(count(strip, 64, all)).toBeLessThanOrEqual(2 * Math.ceil(edge / 2.5));
      expect(count(strip, 64, all)).toBeGreaterThanOrEqual(2 * Math.floor((540 * 4 * Math.sin(Math.PI / 360)) / 2.5));
      // One that is out of the frame at the frame's own time, and comes in while the shutter is open.
      expect(count(layerOf(at(-420), { open: at(-440), close: at(-390) }))).toBe(40);
    });

    test("what is drawn need not be the frame: a group's picture has what lies outside of it too", () => {
      const beside = layerOf(at(-900), { open: at(-915), close: at(-885) });
      const size = { width: W, height: H };
      expect(count(beside)).toBe(2);
      expect(count(beside, 64, whole, size, { x0: -1000, y0: 0, x1: 0, y1: H })).toBe(24);
      expect(count(sliding, 64, whole, size, { x0: -1000, y0: 0, x1: 0, y1: H })).toBe(2);
    });

    test("one of which a part passes the camera has all of them", () => {
      // A floor that the camera stands on. Where it is seen at its feet when the shutter opens, there is none when it closes.
      const floor = (z: number): Mat4 => multiply(translation(540, 1400, z), multiply(rotationX(90), translation(-2000, -4000, 0)));
      const all = { x0: 0, y0: 0, x1: 4000, y1: 8000 };
      const runs = (by: number): DrawLayer => layerOf(floor(0), { open: floor(by), close: floor(-by), width: 4000, height: 8000 });
      expect(count(runs(800), 64, all)).toBe(64);
      expect(count(runs(0.1), 64, all)).toBe(2);
    });

    test("one that holds nothing, or is nowhere in sight, has two", () => {
      expect(count(sliding, 64, null)).toBe(2);
      const away = layerOf(at(5000), { open: at(4900), close: at(5100) });
      expect(count(away)).toBe(2);
    });
  });

  test("homographies are in output pixels: the recipe's frame unless a size is given", () => {
    const half = tapHomographies(recipeOf(sliding), sliding, 12, { width: W / 2, height: H / 2 })!;
    half.forEach((h, i) => {
      const t = (i + 0.5) / 12;
      expect(apply(h, 0, 0)).toEqual([expect.closeTo((90 + 30 * t) / 2, 6), expect.closeTo(405, 6)]);
      expect(apply(h, 400, 300)).toEqual([expect.closeTo((490 + 30 * t) / 2, 6), expect.closeTo(555, 6)]);
    });
    const still = layerOf(at(100));
    expect(tapHomographies(recipeOf(still), still, 12, { width: W / 2, height: H / 2 })).toEqual([layerHomography(vp, at(100), W / 2, H / 2)]);
    expect(tapHomographies(recipeOf(sliding), sliding, 12, { width: 0, height: H })).toBeNull();
  });

  test("a backdrop skips the camera and is never blurred", () => {
    // Matrices that say it moves, under a camera that does: neither is looked at.
    const bg = layerOf(identity(), { kind: "backdrop", width: W, height: H, open: at(-40, 0), close: at(40, 0) });
    const moving = recipeOf(bg, { viewProj: cameraWith({ yaw: 40, zoom: 3 }), open: cameraWith({ zoom: 1 }), close: cameraWith({ zoom: 5 }) });
    for (const taps of [1, 12]) expect(tapHomographies(moving, bg, taps)).toEqual([[1, 0, 0, 0, 1, 0, 0, 0, 1]]);
    expect(tapHomographies(moving, bg, 12, { width: W / 2, height: H / 2 })).toEqual([[0.5, 0, 0, 0, 0.5, 0, 0, 0, 1]]);
    expect(tapHomographies({ ...moving, width: 0 }, bg, 12)).toBeNull();
    expect(tapHomographies(moving, bg, 12, { width: Number.NaN, height: H })).toBeNull();
  });

  test("a layer that is singular at the frame, at open, at close or at a tap draws nothing", () => {
    const flat = multiply(at(540, 960), scaling(0, 0, 1));
    const cases: Record<string, DrawLayer> = {
      "scale 0 at open": layerOf(at(540, 960), { open: flat, close: at(560, 960) }),
      "scale 0 at close": layerOf(at(540, 960), { open: at(520, 960), close: flat }),
      "scale 0 on one axis at open": layerOf(at(540, 960), { open: multiply(at(540, 960), scaling(0, 1, 1)), close: at(560, 960) }),
      "scale 0 at the frame": layerOf(flat, { open: at(520, 960), close: at(560, 960) }),
      "edge-on at close": layerOf(at(540, 960), { close: multiply(at(540, 960), rotationY(90)) }),
    };
    for (const [name, layer] of Object.entries(cases)) {
      for (const taps of [2, 12]) expect(tapHomographies(recipeOf(layer), layer, taps), `${name}, ${taps} taps`).toBeNull();
    }
    // With one tap only the frame counts.
    expect(tapHomographies(recipeOf(cases["scale 0 at open"]!), cases["scale 0 at open"]!, 1)).toHaveLength(1);
    expect(tapHomographies(recipeOf(cases["scale 0 at the frame"]!), cases["scale 0 at the frame"]!, 1)).toBeNull();

    // Mirrored between open and close: halfway its width is nothing. Three taps put one there, twelve do not.
    const flipping = layerOf(at(540, 960), { close: multiply(at(540, 960), scaling(-1, 1, 1)) });
    expect(tapHomographies(recipeOf(flipping), flipping, 3)).toBeNull();
    expect(tapHomographies(recipeOf(flipping), flipping, 12)).toHaveLength(12);
    // A scale that is small and not zero is a layer like any other.
    const growing = layerOf(at(540, 960), { open: multiply(at(540, 960), scaling(0.25, 0.25, 1)) });
    expect(tapHomographies(recipeOf(growing), growing, 12)).toHaveLength(12);
  });

  test("a camera that is degenerate at one end of the shutter draws nothing", () => {
    const layer = layerOf(at(490, 910));
    // The eye on its own look point, in the layer's plane.
    const stuck = multiply(perspective(1500, W, H, 1, 1e6), lookAt([540, 960, 0], [540, 960, 0], [0, -1, 0]));
    for (const end of ["open", "close"] as const) {
      expect(tapHomographies(recipeOf(layer, { [end]: stuck }), layer, 12), end).toBeNull();
      expect(tapHomographies(recipeOf(layer, { [end]: stuck }), layer, 1), `${end}, one tap`).toHaveLength(1);
    }
    expect(tapHomographies(recipeOf(layer, { viewProj: stuck }), layer, 12)).toBeNull();
  });

  test("numbers that are not finite give null, not NaN", () => {
    const spoilt = (index: number, v: number): Mat4 => {
      const m = at(100);
      m[index] = v;
      return m;
    };
    const cameraSpoilt = (index: number, v: number): Mat4 => {
      const m = [...vp];
      m[index] = v;
      return m;
    };
    const still = layerOf(at(100));
    const cases: [string, Picture, DrawLayer][] = [
      ["NaN in open", recipeOf(sliding), { ...sliding, open: spoilt(12, Number.NaN) }],
      ["NaN in close", recipeOf(sliding), { ...sliding, close: spoilt(0, Number.NaN) }],
      ["NaN in open and close alike", recipeOf(still), { ...still, open: spoilt(12, Number.NaN), close: spoilt(12, Number.NaN) }],
      ["Infinity in open", recipeOf(sliding), { ...sliding, open: spoilt(5, Number.POSITIVE_INFINITY) }],
      ["Infinity in open and close alike", recipeOf(still), { ...still, open: spoilt(13, Number.POSITIVE_INFINITY), close: spoilt(13, Number.POSITIVE_INFINITY) }],
      ["open is no matrix", recipeOf(sliding), { ...sliding, open: [] }],
      ["close is a short matrix", recipeOf(sliding), { ...sliding, close: [1, 2, 3] }],
      ["NaN in the camera's open", recipeOf(still, { open: cameraSpoilt(5, Number.NaN) }), still],
      ["Infinity in the camera's close", recipeOf(still, { close: cameraSpoilt(0, Number.POSITIVE_INFINITY) }), still],
      ["the camera's close is no matrix", recipeOf(still, { close: [] }), still],
      ["NaN in the model", recipeOf(sliding), { ...sliding, model: spoilt(12, Number.NaN) }],
    ];
    for (const [name, recipe, layer] of cases) expect(tapHomographies(recipe, layer, 12), name).toBeNull();
  });

  test("a recipe without its shutter matrices draws nothing blurred, and does not throw", () => {
    const missing = undefined as unknown as Mat4;
    const still = layerOf(at(100));
    const cases: [string, Picture, DrawLayer][] = [
      ["no open", recipeOf(sliding), { ...sliding, open: missing }],
      ["no close", recipeOf(sliding), { ...sliding, close: missing }],
      ["neither", recipeOf(still), { ...still, open: missing, close: missing }],
      ["no camera open", recipeOf(still, { open: missing }), still],
      ["no camera close", recipeOf(sliding, { close: missing }), sliding],
    ];
    for (const [name, recipe, layer] of cases) {
      expect(tapHomographies(recipe, layer, 12), name).toBeNull();
      // One tap never looks at them.
      expect(tapHomographies(recipe, layer, 1), `${name}, one tap`).toEqual([atFrame]);
    }
  });

  test("a layer that passes behind the camera during the shutter draws nothing", () => {
    // The eye is at z -1500. In front of it at open, behind it at close, and the other way round.
    const passing = layerOf(at(540, 960, -1450), { open: at(540, 960, -1400), close: at(540, 960, -1600) });
    const arriving = layerOf(at(540, 960, -1450), { open: at(540, 960, -1600), close: at(540, 960, -1400) });
    for (const layer of [passing, arriving]) {
      for (const taps of [2, 3, 12]) expect(tapHomographies(recipeOf(layer), layer, taps), `${taps} taps`).toBeNull();
      // One tap is the layer at the frame, where it is still in front.
      expect(tapHomographies(recipeOf(layer), layer, 1)).toHaveLength(1);
    }
    // Behind it only at close, with no tap behind: two taps sit at z -1355 and -1465.
    const justPast = layerOf(at(540, 960, -1400), { open: at(540, 960, -1300), close: at(540, 960, -1520) });
    expect(tapHomographies(recipeOf(justPast), justPast, 2)).toBeNull();
    // Behind it throughout.
    const behind = layerOf(at(540, 960, -3000), { open: at(540, 960, -2900), close: at(540, 960, -3100) });
    expect(tapHomographies(recipeOf(behind), behind, 12)).toBeNull();
    // Exactly at the eye at close: the layer lies in the camera's own plane.
    const toTheEye = layerOf(at(540, 960, -750), { open: at(540, 960, 0), close: at(540, 960, -1500) });
    expect(tapHomographies(recipeOf(toTheEye), toTheEye, 12)).toBeNull();
    // Of a layer with no size it is the place that must stay in front.
    const point = { width: 0, height: 0 };
    const pointPassing = layerOf(at(540, 960, -1450), { ...point, open: at(540, 960, -1400), close: at(540, 960, -1600) });
    expect(tapHomographies(recipeOf(pointPassing), pointPassing, 12)).toBeNull();
    const pointAhead = layerOf(at(540, 960, -1000), { ...point, open: at(540, 960, -900), close: at(540, 960, -1100) });
    expect(tapHomographies(recipeOf(pointAhead), pointAhead, 12)).toHaveLength(12);
  });

  test("a layer that only crosses the camera plane, part in front at every time, is still drawn", () => {
    // A 4000x4000 floor lying along the view axis, 300 px below the eye, sliding sideways.
    const floor = (x: number): Mat4 => multiply(multiply(translation(x, 1260, -1500), rotationX(90)), translation(-2000, -2000, 0));
    const sliding = layerOf(floor(540), { width: 4000, height: 4000, open: floor(500), close: floor(580) });
    const taps = tapHomographies(recipeOf(sliding), sliding, 12)!;
    expect(taps).toHaveLength(12);
    for (const h of taps) expect(quadBounds(h, 4000, 4000, W, H, 0)).toBe("full");
    expect(tapBounds(taps, 4000, 4000, W, H, 0)).toBe("full");
  });

  test("a size on screen that changes more than 64-fold during the shutter draws nothing", () => {
    const layer = layerOf(at(490, 910), { width: 100, height: 100 });
    const zoom = (open: number, close: number, taps = 12) =>
      tapHomographies(recipeOf(layer, { viewProj: cameraWith({ zoom: (open + close) / 2 }), open: cameraWith({ zoom: open }), close: cameraWith({ zoom: close }) }), layer, taps);
    // The recipe clamps a zoom of zero to 0.001 and of a billion to 1000: a thousandfold from a zoom of 1.
    for (const [open, close] of [[0, 1], [1, 0], [1, 1e9], [1e9, 1], [0, 1e9]] as const) {
      for (const taps of [2, 12]) expect(zoom(open, close, taps), `zoom ${open} to ${close}, ${taps} taps`).toBeNull();
    }
    // Up to 64-fold it is a blur.
    expect(zoom(1, 60)).toHaveLength(12);
    expect(zoom(60, 1)).toHaveLength(12);
    expect(zoom(0.1, 6)).toHaveLength(12);
    expect(zoom(1, 70)).toBeNull();
    expect(zoom(70, 1)).toBeNull();
    // At both ends alike the camera is still, however extreme: one tap, as without blur.
    expect(zoom(0, 0)).toHaveLength(1);
    expect(zoom(1e9, 1e9)).toHaveLength(1);

    // The layer's own scale is held to the same measure.
    const scaled = (s: number): Mat4 => multiply(at(540, 960), scaling(s, s, 1));
    const growing = (from: number) => layerOf(scaled(0.5), { open: scaled(from), close: scaled(1) });
    expect(tapHomographies(recipeOf(growing(0.02)), growing(0.02), 12)).toHaveLength(12);
    expect(tapHomographies(recipeOf(growing(0.01)), growing(0.01), 12)).toBeNull();
    // It is the size that counts, not the distance travelled.
    const far = layerOf(at(540, 960), { open: at(-5000, 960), close: at(6000, 960) });
    expect(tapHomographies(recipeOf(far), far, 12)).toHaveLength(12);

    // A small layer that comes from 100 px in front of the eye to 1 px in front of it grows a hundredfold.
    const small = layerOf(at(490, 910, -1450), { width: 100, height: 100, open: at(490, 910, -1400), close: at(490, 910, -1499) });
    expect(tapHomographies(recipeOf(small), small, 12)).toBeNull();
    // A floor the camera travels over, its middle coming as near: it reaches through the camera's
    // plane all the while, has no one size on screen, and is drawn.
    const floor = (z: number): Mat4 => multiply(multiply(translation(540, 1260, z), rotationX(90)), translation(-2000, -2000, 0));
    const under = layerOf(floor(-1450), { width: 4000, height: 4000, open: floor(-1400), close: floor(-1499) });
    expect(tapHomographies(recipeOf(under), under, 12)).toHaveLength(12);
    // And one whose near edge passes the camera's plane during the shutter: in front at open, through the plane at close.
    const nearing = layerOf(floor(550), { width: 4000, height: 4000, open: floor(600), close: floor(400) });
    const taps = tapHomographies(recipeOf(nearing), nearing, 12)!;
    expect(taps).toHaveLength(12);
    expect(quadBounds(taps[0]!, 4000, 4000, W, H, 0)).not.toBe("full");
    expect(quadBounds(taps[11]!, 4000, 4000, W, H, 0)).toBe("full");
  });
});

describe("tapBounds", () => {
  const at = (x: number, y: number, z = 0) => layerHomography(vp, translation(x, y, z), 1080, 1920)!;

  test("one tap is that tap's bounds", () => {
    const cases: [number[], number, number, number][] = [
      [at(100, 810), 400, 300, 0],
      [at(100, 810), 400, 300, 10],
      [at(1000, 1800), 400, 300, 0],
      [at(100.4, 810.6), 10, 10, 0],
      [at(1080, 0), 100, 100, 0],
      [at(540, 960, -3000), 100, 100, 50],
      [at(540, 960), 0, 0, 0],
      [[Number.NaN, 0, 0, 0, 1, 0, 0, 0, 1], 100, 100, 0],
    ];
    for (const [h, w, hgt, pad] of cases) expect(tapBounds([h], w, hgt, 1080, 1920, pad)).toEqual(quadBounds(h, w, hgt, 1080, 1920, pad));
    expect(tapBounds([at(100, 810)], 400, 300, 1080, 1920, 0)).toEqual({ x0: 100, y0: 810, x1: 500, y1: 1110 });
  });

  test("several taps are covered by the union of their bounds", () => {
    expect(tapBounds([at(100, 810), at(130, 800), at(160, 790)], 400, 300, 1080, 1920, 0)).toEqual({ x0: 100, y0: 790, x1: 560, y1: 1110 });
    expect(tapBounds([at(160, 790), at(100, 810)], 400, 300, 1080, 1920, 10)).toEqual({ x0: 90, y0: 780, x1: 570, y1: 1120 });
    // A layer that grows: the largest tap holds the others.
    const grown = layerHomography(vp, multiply(translation(540, 960, 0), multiply(scaling(2, 2, 1), translation(-50, -50, 0))), 1080, 1920)!;
    expect(tapBounds([at(490, 910), grown], 100, 100, 1080, 1920, 0)).toEqual({ x0: 440, y0: 860, x1: 640, y1: 1060 });
  });

  test("a tap that touches nothing of the frame adds nothing", () => {
    expect(tapBounds([at(-500, 810), at(100, 810), at(5000, 810)], 400, 300, 1080, 1920, 0)).toEqual({ x0: 100, y0: 810, x1: 500, y1: 1110 });
    expect(tapBounds([at(900, 810), at(1200, 810)], 400, 300, 1080, 1920, 0)).toEqual({ x0: 900, y0: 810, x1: 1080, y1: 1110 });
    expect(tapBounds([at(-500, 810), at(5000, 810)], 400, 300, 1080, 1920, 0)).toBeNull();
    expect(tapBounds([at(540, 960, -3000), at(100, 810)], 400, 300, 1080, 1920, 0)).toEqual({ x0: 100, y0: 810, x1: 500, y1: 1110 });
    expect(tapBounds([], 400, 300, 1080, 1920, 0)).toBeNull();
    expect(tapBounds([at(100, 810), at(130, 810)], 0, 300, 1080, 1920, 0)).toBeNull();
  });

  test("a tap that crosses the camera plane asks for the full frame", () => {
    const floor = layerHomography(vp, multiply(multiply(translation(540, 1260, -1500), rotationX(90)), translation(-2000, -2000, 0)), 1080, 1920)!;
    expect(tapBounds([at(100, 810), floor], 4000, 4000, 1080, 1920, 0)).toBe("full");
    expect(tapBounds([floor, at(100, 810)], 4000, 4000, 1080, 1920, 0)).toBe("full");
  });
});
