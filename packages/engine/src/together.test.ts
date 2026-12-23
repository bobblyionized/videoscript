import { frameRecipe, multiply, transformPoint, type DrawLayer, type Picture } from "@videoscript/lang";
import { compileOk } from "@videoscript/lang/testing";
import { describe, expect, test } from "vitest";
import { cameraOf, layerHomography } from "./math.js";
import { together } from "./together.js";

/** A frame of a scene of a second, 1000 by 1000 at 30 frames a second. */
const frameOf = (body: string, frame = 5): Picture =>
  frameRecipe(compileOk(`project "t" 1000x1000 @30\nscene a for 1s:\n${body.replace(/^(?=.)/gm, "  ")}\n`), frame).picture;
/** Lines inside of a group that goes 40 px a frame to the right, 20 of them while the shutter is open. */
const going = (body: string, how = "pos 100px 500px -> 900px 500px ease linear over 20f"): string => `group:\n  ${how}\n${body.replace(/^(?=.)/gm, "  ")}`;
/** Two halves of one square, side by side. */
const HALVES = "rect 50 100:\n  pos -25px 0px\nrect 50 100:\n  pos 25px 0px";

const gathered = (picture: Picture): readonly DrawLayer[] => together(picture, picture.layers, { motion: true, focus: true });
/** How the layers are put together: a number for each that is drawn by itself, and for a sheet how many are on it. */
const shape = (layers: readonly DrawLayer[]): (number | string)[] => layers.map((layer, i) => (isSheet(layer) ? `sheet of ${layer.picture!.layers.length}` : i));
const isSheet = ({ id, picture }: DrawLayer): boolean => picture !== null && picture.layers.some((one) => one.id === id);

type Way = (x: number, y: number) => [number, number];
const way = (h: number[] | null): Way => (x, y) => {
  const [a, b, c, d, e, f, g, i, j] = h!;
  const w = g! * x + i! * y + j!;
  return [(a! * x + b! * y + c!) / w, (d! * x + e! * y + f!) / w];
};
/** Where the corners of everything are on the picture at both ends of the shutter and at the frame, what is on a sheet too. */
function places(picture: Picture, layers: readonly DrawLayer[]): number[][] {
  const times = [["viewProj", "model"], ["open", "open"], ["close", "close"]] as const;
  return layers.flatMap((layer) => times.flatMap(([seen, at]): number[][] => {
    const onto = way(layerHomography(cameraOf(picture, layer)[seen], layer[at], picture.width, picture.height));
    const corners = ({ width, height }: DrawLayer, to: Way): number[][] => [to(0, 0), to(width, 0), to(width, height), to(0, height)];
    if (!isSheet(layer)) return corners(layer, onto);
    const { width, height, camera, layers: parts } = layer.picture!;
    // Nothing on a sheet moves on it.
    return parts.flatMap((part) => {
      expect([part.open, part.close]).toEqual([part.model, part.model]);
      const on = way(layerHomography(camera.viewProj, part.model, width, height));
      return corners(part, (x, y) => onto(...on(x, y)));
    });
  }));
}
/** That everything is where it was. The order of the times differs between a sheet and its parts, so they are sorted. */
function expectInPlace(picture: Picture, layers: readonly DrawLayer[]): void {
  const sorted = (list: number[][]): number[][] => list.map(([x, y]) => [Math.round(x! * 1e3) / 1e3 + 0, Math.round(y! * 1e3) / 1e3 + 0]).sort(([a, b], [c, d]) => a! - c! || b! - d!);
  expect(sorted(places(picture, layers))).toEqual(sorted(places(picture, picture.layers)));
}

describe("the parts of one thing that move as one", () => {
  test("are on one sheet, each where it is at the frame, and the sheet is what moves", () => {
    const picture = frameOf(going(HALVES));
    const layers = gathered(picture);
    expect(shape(layers)).toEqual(["sheet of 2"]);
    const [sheet] = layers;
    expect(sheet).toMatchObject({ kind: "picture", opacity: 1, blend: "normal", width: 100, height: 100, effects: [], blur: 0, mask: null, fixed: false });
    expect(sheet!.picture).toMatchObject({ width: 100, height: 100, clip: null, edge: null, effects: [], blur: 0, holdsMotion: false });
    expect(sheet!.close[12]! - sheet!.open[12]!).toBeCloseTo(20, 4);
    expectInPlace(picture, layers);
  });

  test("whichever way they go: turning, growing, tilted, far away, with the camera", () => {
    for (const how of [
      "rotate 0deg -> 300deg ease linear over 20f", "scale 20% -> 300% ease linear over 10f", "tilt 0deg -80deg -> 60deg 80deg ease linear over 12f",
      "pos 200px 300px 900px -> 700px 600px -400px ease linear over 10f\n  rotate 30deg\n  scale 140% 60%", "scale -100% 100%\n  pos 0px 500px -> 900px 500px ease linear over 10f",
    ]) {
      const picture = frameOf(going(HALVES, how));
      const layers = gathered(picture);
      expect(shape(layers), how).toEqual(["sheet of 2"]);
      expectInPlace(picture, layers);
    }
    const seen = frameOf(`look 500px 500px 0px -> 900px 400px 0px ease linear over 10f\norbit 0deg 0deg -> 40deg 20deg ease linear over 10f\n${going(HALVES, "tilt 20deg 30deg")}`);
    expect(shape(gathered(seen))).toEqual(["sheet of 2"]);
    expectInPlace(seen, gathered(seen));
  });

  test("lie on it in the pixels of the world, however large each of them was drawn", () => {
    const layers = gathered(frameOf(going("rect 1 1:\n  scale 5000%\n  pos -25px 0px\nrect 5000 10000:\n  scale 1%\n  pos 25px 0px")));
    expect(shape(layers)).toEqual(["sheet of 2"]);
    expect(layers[0]!.width).toBeCloseTo(100, 6);
    expect(layers[0]!.height).toBeCloseTo(100, 6);
  });

  test("give the very same sheet on the next frame, so that it need not be drawn again", () => {
    const body = going(`${HALVES}\nellipse 30 30:\n  rotate 31deg\n  pos 11px 7px`, "pos 100px 500px -> 900px 380px ease linear over 20f\n  rotate 0deg -> 77deg ease pro over 20f");
    const [one, other] = [7, 8].map((frame) => gathered(frameOf(body, frame))[0]!);
    expect(one!.picture!.layers).toHaveLength(3);
    expect(other!.picture).toEqual(one!.picture);
    expect(other!.model).not.toEqual(one!.model);
  });

  test("are so in a picture as well, when it is a group around that turns", () => {
    const picture = frameOf(going(`group:\n  tint red 50%\n${HALVES.replace(/^/gm, "  ")}`, "rotate 0deg -> 300deg ease linear over 20f"));
    expect(shape(gathered(picture))).toEqual([0]);
    const inner = picture.layers[0]!.picture!;
    expect(shape(gathered(inner))).toEqual(["sheet of 2"]);
    expectInPlace(inner, gathered(inner));
  });

  test("take what the camera leaves soft along: the sheet is out of focus, and nothing on it", () => {
    const picture = frameOf(`dof 40px\n${going(HALVES, "pos 100px 500px 600px -> 900px 500px 600px ease linear over 20f")}`);
    expect(picture.layers[0]!.defocus).not.toBeNull();
    const [sheet] = gathered(picture);
    expect(sheet!.defocus).toEqual(picture.layers[0]!.defocus);
    expect(sheet!.picture!.layers.map((part) => part.defocus)).toEqual([null, null]);
  });

  test("need not move for that, and a preview without motion blur makes the sheet for it as well", () => {
    const still = frameOf(`dof 40px\n${going(HALVES, "pos 500px 500px 600px")}`);
    expect(shape(gathered(still))).toEqual(["sheet of 2"]);
    expect(shape(together(still, still.layers, { motion: false, focus: true }))).toEqual(["sheet of 2"]);
    expect(together(still, still.layers, { motion: true, focus: false })).toBe(still.layers);
    // What the camera has in focus is as sharp as it is.
    const sharp = frameOf(`dof 40px\n${going(HALVES, "pos 500px 500px 0px")}`);
    expect(gathered(sharp)).toBe(sharp.layers);
    // And without it nothing is made of what only moves.
    const fast = frameOf(going(HALVES));
    expect(together(fast, fast.layers, { motion: false, focus: true })).toBe(fast.layers);
  });

  test("have their masks with them, when those go along", () => {
    const masked = (own: string): Picture => frameOf(going(`ellipse 60 60  #hole\nrect 50 100:\n  pos -25px 0px\n  mask hole\nrect 50 100:\n  pos 25px 0px`.replace("  #hole", own)));
    const [sheet] = gathered(masked("  #hole"));
    const [part] = sheet!.picture!.layers;
    expect(sheet!.picture!.layers).toHaveLength(2);
    expect(part!.mask!.layer.open).toEqual(part!.mask!.layer.model);
    expect(transformPoint(multiply(sheet!.model, part!.mask!.layer.model), [30, 30, 0]).map(Math.round)).toEqual([300, 500, 0]);
    // A light that goes over a thing is not a part of it.
    expect(shape(gathered(masked(":  #hole\n  pos -50px 0px -> 50px 0px ease linear over 10f")))).toEqual([0, 1]);
  });
});

describe("no sheet is made", () => {
  const same = (picture: Picture): void => expect(gathered(picture)).toBe(picture.layers);

  test("of what does not move, or not so far that a seam would show", () => {
    same(frameOf(going(HALVES, "pos 300px 500px")));
    same(frameOf(going(HALVES, "pos 300px 500px -> 315px 500px ease linear over 20f")));
    expect(shape(gathered(frameOf(going(HALVES, "pos 300px 500px -> 325px 500px ease linear over 20f"))))).toEqual(["sheet of 2"]);
  });

  test("of parts that do not touch each other", () => {
    const apart = (more = ""): string => going(`rect 50 100:\n  pos -40px 0px${more}\nrect 50 100:\n  pos 40px 0px`);
    same(frameOf(apart()));
    // The line round a box is outside of it by half.
    expect(shape(gathered(frameOf(apart("\n  stroke red 60px"))))).toEqual(["sheet of 2"]);
  });

  test("of things that have nothing to do with each other, whatever the camera does", () => {
    const pan = "look 500px 500px -> 900px 500px ease linear over 10f\n";
    const loose = "rect 50 100:\n  pos 475px 500px\nrect 50 100:\n  pos 525px 500px";
    same(frameOf(`${pan}${loose}`));
    expect(shape(gathered(frameOf(`${pan}${going(HALVES, "pos 500px 500px")}`)))).toEqual(["sheet of 2"]);
    same(frameOf(`${pan}${loose.replace(/rect 50 100:\n/g, "group:\n  rect 50 100\n")}`));
  });

  test("with a part that does something of its own, but with those before it and after it", () => {
    const own = "rect 50 100:\n  rotate 0deg -> 90deg ease linear over 10f";
    expect(shape(gathered(frameOf(going(`${HALVES}\n${own}`))))).toEqual(["sheet of 2", 1]);
    expect(shape(gathered(frameOf(going(`${HALVES}\n${own}\n${HALVES}`))))).toEqual(["sheet of 2", 1, "sheet of 2"]);
    same(frameOf(going("rect 50 100\nrect 50 100:\n  motionblur off")));
  });

  test("with a part that is nearer or farther than the others, or tilted out of their plane", () => {
    same(frameOf(going("rect 50 100\nrect 50 100:\n  pos 0px 0px 5px")));
    same(frameOf(going("rect 50 100\nrect 50 100:\n  tilt 10deg 0deg")));
  });

  test("with one that does more to the picture than lie on it", () => {
    for (const blend of ["add", "screen", "multiply"]) same(frameOf(going(`rect 50 100\nrect 50 100:\n  blend ${blend}`)));
  });

  test("with a picture that has the motion of its group in it already", () => {
    const picture = frameOf(going(`rect 50 100\ngroup:\n  glow 10px\n  rect 50 100:\n    pos 0px 0px -> 0px 90px ease linear over 10f`));
    expect(picture.layers[1]!.picture!.holdsMotion).toBe(true);
    same(picture);
  });

  test("of what ignores the camera together with what does not", () => {
    const picture = frameOf(going(HALVES));
    const [a, b] = picture.layers as [DrawLayer, DrawLayer];
    const mixed = [a, { ...b, fixed: true }];
    expect(together(picture, mixed, { motion: true, focus: true })).toBe(mixed);
    expect(gathered({ ...picture, layers: [{ ...a, fixed: true }, { ...b, fixed: true }] })[0]).toMatchObject({ kind: "picture", fixed: true });
  });
});

test("a recipe that does not say where a part is while the shutter is open goes through as it is", () => {
  const picture = frameOf(going(HALVES));
  const [a, b] = picture.layers as [DrawLayer, DrawLayer];
  const { open: _, ...lost } = a;
  const { close: __, ...blind } = picture.camera;
  const { NaN } = Number;
  for (const layers of [[lost as DrawLayer, b], [b, lost as DrawLayer], [{ ...a, open: [] }, b], [b, { ...a, close: a.close.map(() => NaN) }], [{ ...a, model: a.model.map(() => 0) }, b]]) {
    expect(together(picture, layers, { motion: true, focus: true })).toBe(layers);
  }
  expect(gathered({ ...picture, camera: blind as Picture["camera"] })).toBe(picture.layers);
});

test("what cannot be seen parts nothing, and is left out", () => {
  expect(shape(gathered(frameOf(going("rect 50 100\nrect 50 100:\n  opacity 0%\n  tilt 40deg 0deg\nrect 50 100"))))).toEqual(["sheet of 2"]);
});

test("a thousand parts take no time", () => {
  const picture = frameOf(going("repeat 40x25:\n  rect 8 8:\n    pos ($col * 10px) ($row * 10px)"));
  expect(picture.layers).toHaveLength(1000);
  const start = performance.now();
  for (let i = 0; i < 10; i++) expect(gathered(picture)).toBe(picture.layers);
  expect((performance.now() - start) / 10).toBeLessThan(30);
});
