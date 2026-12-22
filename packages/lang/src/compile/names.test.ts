import { describe, expect, test } from "vitest";
import { EASINGS } from "../timeline/easing.js";
import { editDistance, nearest, suggest } from "./names.js";

describe("editDistance", () => {
  test("counts insertions, deletions and replacements", () => {
    expect(editDistance("snap", "snap")).toBe(0);
    expect(editDistance("snapp", "snap")).toBe(1);
    expect(editDistance("scael", "scale")).toBe(2);
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("kitten", "sitting")).toBe(3);
  });
});

describe("suggest: a suggestion is safe to apply unasked only when it is hardly a guess", () => {
  const safe = (suggestion: string): unknown => ({ suggestion, safe: true });
  const unsafe = (suggestion: string): unknown => ({ suggestion, safe: false });

  test("a difference in case only, however long the word", () => {
    expect(suggest("OPACITY", ["opacity", "pos"])).toEqual(safe("opacity"));
    expect(suggest("arrivesoft", ["arrive", "arriveSoft"])).toEqual(safe("arriveSoft"));
    expect(suggest("m3emph", ["m3Emph", "m3Exit"])).toEqual(safe("m3Emph"));
    // Two names that differ in case only: which one is a guess.
    expect(suggest("INK", ["ink", "Ink"])).toEqual(unsafe("ink"));
  });
  test("one edit, or two neighbouring letters swapped", () => {
    expect(suggest("snapp", Object.keys(EASINGS))).toEqual(safe("snap"));
    expect(suggest("opacty", ["opacity"])).toEqual(safe("opacity"));
    expect(suggest("rext", ["rect"])).toEqual(safe("rect"));
    expect(suggest("scael", ["scale", "tilt"])).toEqual(safe("scale"));
    expect(suggest("centre", ["left", "center", "right"])).toEqual(safe("center"));
  });
  test("two edits are a suggestion, and no more", () => {
    expect(suggest("opcty", ["opacity"])).toEqual(unsafe("opacity"));
    expect(suggest("pallete", ["palette"])).toEqual(unsafe("palette"));
    // Two letters have changed places, but they are not neighbours.
    expect(suggest("celas", ["cales"])).toEqual(unsafe("cales"));
  });
  test("two candidates that are equally likely are a guess: siblings and opposites of one list", () => {
    expect(suggest("of", ["on", "off"])).toEqual(unsafe("off"));
    expect(suggest("bat", ["cat", "hat"])).toEqual(unsafe("cat"));
    // One swap and one edit are equally likely too, whichever of them `nearest` prefers.
    expect(suggest("smooht", ["smooth", "smoohs"])).toEqual(unsafe("smoohs"));
    // The same candidate twice is one candidate.
    expect(suggest("snapp", ["snap", "slam", "snap"])).toEqual(safe("snap"));
  });
  test("not when a digit is added, dropped or changed", () => {
    expect(suggest("card3", ["card2"])).toEqual(unsafe("card2"));
    expect(suggest("card", ["card2"])).toEqual(unsafe("card2"));
    expect(suggest("card2", ["card"])).toEqual(unsafe("card"));
    expect(suggest("wide21", ["wide12"])).toEqual(unsafe("wide12"));
    expect(suggest("crad2", ["card2"])).toEqual(safe("card2"));
  });
  test("not when the letter of an axis at the end is added, dropped or changed", () => {
    expect(suggest("rotateX", ["rotate"])).toEqual(unsafe("rotate"));
    expect(suggest("scaley", ["scale"])).toEqual(unsafe("scale"));
    expect(suggest("gap", ["gapX"])).toEqual(unsafe("gapX"));
    expect(suggest("gapX", ["gapY"])).toEqual(unsafe("gapY"));
    expect(suggest("gpaX", ["gapX"])).toBeUndefined(); // too short for two edits
    expect(suggest("marginn_x", ["margin_x"])).toEqual(safe("margin_x"));
    // A word that merely ends in one of these letters is not about an axis.
    expect(suggest("opacit", ["opacity"])).toEqual(safe("opacity"));
    expect(suggest("opaciyt", ["opacity"])).toEqual(safe("opacity"));
  });
  test("what is not close is not suggested at all", () => {
    expect(suggest("ink", ["line"])).toBeUndefined();
    expect(suggest("x", ["y", "xy"])).toBeUndefined();
    expect(suggest("anything", [])).toBeUndefined();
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
  test("in a tie, the candidate the word is the beginning of goes first", () => {
    expect(nearest("of", ["on", "off"])).toBe("off");
    expect(nearest("of", ["off", "on"])).toBe("off");
  });
  test("no candidates, no suggestion", () => {
    expect(nearest("anything", [])).toBeUndefined();
  });
});
