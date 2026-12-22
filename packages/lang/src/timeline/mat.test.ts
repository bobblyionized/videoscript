import { describe, expect, test } from "vitest";
import { identity, inverse, lookAt, multiply, perspective, project, rotationX, rotationY, rotationZ, scaling, transformPoint, translation } from "./mat.js";

const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));

describe("mat4", () => {
  test("identity is neutral", () => {
    const m = multiply(translation(3, 4, 5), scaling(2, 2, 2));
    expect(multiply(identity(), m)).toEqual(m);
    expect(multiply(m, identity())).toEqual(m);
  });

  test("multiply applies the right-hand matrix first", () => {
    const m = multiply(translation(10, 0, 0), scaling(2, 2, 2));
    close(transformPoint(m, [1, 1, 1]), [12, 2, 2]);
  });

  test("the inverse of a matrix leads back, and there is none where nothing is left of a space", () => {
    const m = [translation(3, -4, 50), rotationZ(20), rotationY(-35), rotationX(70), scaling(2, -0.5, 1), translation(9, 1, -2)].reduce(multiply);
    for (const p of [[0, 0, 0], [100, -20, 7], [-3, 400, 1000]] as [number, number, number][]) {
      close(transformPoint(inverse(m)!, transformPoint(m, p)), p);
      close(transformPoint(m, transformPoint(inverse(m)!, p)), p);
    }
    close([...inverse(identity())!], [...identity()]);
    expect(inverse(multiply(rotationX(30), scaling(1, 0, 1)))).toBeNull();
    // Small is not flat.
    close(transformPoint(inverse(scaling(0.001, 0.002, 1))!, [0.05, 0.05, 1]), [50, 25, 1]);
  });

  test("rotationZ turns clockwise on a y-down screen", () => {
    close(transformPoint(rotationZ(90), [1, 0, 0]), [0, 1, 0]);
  });

  test("positive rotationY sends the right edge away from the viewer", () => {
    close(transformPoint(rotationY(90), [1, 0, 0]), [0, 0, 1]);
  });

  test("positive rotationX sends the top edge away from the viewer", () => {
    close(transformPoint(rotationX(90), [0, -1, 0]), [0, 0, 1]);
  });

  test("lookAt keeps X right, Y down, Z forward", () => {
    const view = lookAt([0, 0, -10], [0, 0, 0], [0, -1, 0]);
    close(transformPoint(view, [1, 0, 0]), [1, 0, 10]);
    close(transformPoint(view, [0, 1, 0]), [0, 1, 10]);
  });

  test("perspective maps a point at the focal distance one to one, with the top of the frame at +1", () => {
    const vp = multiply(perspective(1500, 1080, 1920, 1, 1e6), lookAt([540, 960, -1500], [540, 960, 0], [0, -1, 0]));
    const tl = project(vp, [0, 0, 0]);
    expect(tl.x).toBeCloseTo(-1, 6);
    expect(tl.y).toBeCloseTo(1, 6);
    expect(tl.w).toBeCloseTo(1500, 6);
    const br = project(vp, [1080, 1920, 0]);
    expect(br.x).toBeCloseTo(1, 6);
    expect(br.y).toBeCloseTo(-1, 6);
  });

  test("project reports a point behind the camera with w <= 0 and finite numbers", () => {
    const vp = multiply(perspective(1500, 1080, 1920, 1, 1e6), lookAt([540, 960, -1500], [540, 960, 0], [0, -1, 0]));
    const p = project(vp, [540, 960, -3000]);
    expect(p.w).toBeLessThan(0);
    expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    const at = project(vp, [540, 960, -1500]);
    expect(Number.isFinite(at.x) && Number.isFinite(at.y)).toBe(true);
  });
});
