import { describe, expect, test } from "vitest";
import { EASINGS } from "../timeline/easing.js";
import { editDistance, nearest } from "./names.js";

describe("editDistance", () => {
  test("counts insertions, deletions and replacements", () => {
    expect(editDistance("snap", "snap")).toBe(0);
    expect(editDistance("snapp", "snap")).toBe(1);
    expect(editDistance("scael", "scale")).toBe(2);
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("kitten", "sitting")).toBe(3);
  });
});

describe("nearest", () => {
  test("finds the word that was probably meant", () => {
    expect(nearest("snapp", Object.keys(EASINGS))).toBe("snap");
    expect(nearest("inky", ["paper", "ink", "signal"])).toBe("ink");
    expect(nearest("scael", ["pos", "scale", "rotate"])).toBe("scale");
    expect(nearest("Nope Sans", ["Inter", "Anton"])).toBeUndefined();
  });
  test("never reaches further than two edits", () => {
    expect(nearest("opacity", ["opaque"])).toBeUndefined(); // four edits
    expect(nearest("opacty", ["opacity"])).toBe("opacity");
    expect(nearest("opcty", ["opacity"])).toBe("opacity");
  });
  test("a short word is only corrected by one edit, and a single letter never", () => {
    expect(nearest("ink", ["line"])).toBeUndefined();
    expect(nearest("pso", ["pos"])).toBeUndefined(); // a swap is two edits
    expect(nearest("poss", ["pos"])).toBe("pos");
    expect(nearest("x", ["y", "xy"])).toBeUndefined();
  });
  test("the closest candidate wins, and the first one wins a tie", () => {
    expect(nearest("arive", ["arriveSoft", "arrive", "depart"])).toBe("arrive");
    expect(nearest("smooht", ["smooth", "smoosh"])).toBe("smooth");
    expect(nearest("bat", ["cat", "hat"])).toBe("cat");
  });
  test("no candidates, no suggestion", () => {
    expect(nearest("anything", [])).toBeUndefined();
  });
});
