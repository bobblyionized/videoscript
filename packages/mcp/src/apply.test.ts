import { describe, expect, it } from "vitest";
import { applyEdits, type Edit } from "./apply.js";

const FILE = 'project "t" 100x100 @10\nscene a for 1s:\n  rect 10 10:  #box\n    fill red\n  text "hi"\n';
/** The text after the edits, or the refusal. */
const after = (source: string, ...edits: Edit[]): string => {
  const result = applyEdits(source, edits);
  return "text" in result ? result.text : `edit ${result.refused.edit}, line ${result.refused.line} "${result.refused.found}": ${result.refused.why}`;
};

describe("applyEdits", () => {
  it("replaces a line, a block, and what an id names", () => {
    expect(after(FILE, { op: "replace", at: "4", expect: "fill red", text: "fill blue" })).toBe(FILE.replace("red", "blue"));
    expect(after(FILE, { op: "replace", at: "#box", expect: "rect 10 10:  #box", text: "ellipse 4 4:  #box\n  fill white" })).toBe(FILE.replace("rect 10 10:  #box\n    fill red", "ellipse 4 4:  #box\n    fill white"));
    expect(after(FILE, { op: "delete", at: "#box", expect: "rect 10 10:  #box" }, { op: "insert_after", at: "5", expect: 'text "hi"', text: "rect 1 1" }))
      .toBe('project "t" 100x100 @10\nscene a for 1s:\n  text "hi"\n  rect 1 1\n');
  });

  it("leaves the lines under a statement where they are when it is given the head alone", () => {
    expect(after(FILE, { op: "replace", at: "2", expect: "scene a for 1s:", text: "scene a for 2s:" })).toBe(FILE.replace("for 1s", "for 2s"));
    expect(after(FILE, { op: "replace", at: "#box", expect: "rect 10 10:  #box", text: "    ellipse 4 4:  #box  # rounder\n" })).toBe(FILE.replace("rect 10 10:  #box", "ellipse 4 4:  #box  # rounder"));
    expect(after(FILE, { op: "replace", at: "3", expect: "rect 10 10:  #box\n  fill red", text: "rect 1 1\nrect 20 20:  #box" })).toBe(FILE.replace("rect 10 10:  #box", "rect 1 1\n  rect 20 20:  #box"));
    // The lines under it can be changed at the same time.
    expect(after(FILE, { op: "replace", at: "2", expect: "scene a for 1s:", text: "scene a for 2s:" }, { op: "delete", at: "#box", expect: "rect 10 10:  #box" })).toBe('project "t" 100x100 @10\nscene a for 2s:\n  text "hi"\n');
    // No head: a text that ends in a colon, a line that has none, and one that something else is under.
    const bare = FILE.replace("  rect 10 10:  #box\n    fill red\n", "  text \"now:\":\n    size 10px\n");
    expect(after(bare, { op: "replace", at: "3", expect: 'text "now:":', text: 'text "then: #1:"' })).toBe(bare.replace('  text "now:":\n    size 10px\n', '  text "then: #1:"\n'));
    expect(after(FILE, { op: "replace", at: "#box", expect: "rect 10 10:  #box", text: "rect 10 10  #box" })).toBe(FILE.replace("  rect 10 10:  #box\n    fill red\n", "  rect 10 10  #box\n"));
    expect(after(FILE, { op: "replace", at: "#box", expect: "rect 10 10:  #box", text: "group:\n  rect 1 1:" })).toBe(FILE.replace("  rect 10 10:  #box\n    fill red\n", "  group:\n    rect 1 1:\n"));
  });

  it("says which lines have another number now", () => {
    const moved = (...edits: Edit[]): unknown => (applyEdits(FILE, edits) as { moved: unknown }).moved;
    expect(moved({ op: "replace", at: "4", expect: "fill red", text: "fill blue" })).toEqual([]);
    expect(moved({ op: "insert_after", at: "1", expect: 'project "t" 100x100 @10', text: "seed 1\nseed 2" })).toEqual([{ from: 2, to: null, by: 2 }]);
    expect(moved({ op: "delete", at: "#box", expect: "rect 10 10:  #box" })).toEqual([{ from: 5, to: null, by: -2 }]);
    expect(moved({ op: "delete", at: "5", expect: 'text "hi"' })).toEqual([]);
    expect(moved({ op: "delete", at: "4", expect: "fill red" }, { op: "insert_after", at: "1", expect: 'project "t" 100x100 @10', text: "seed 1" })).toEqual([{ from: 2, to: 3, by: 1 }]);
    expect(moved({ op: "insert_after", at: "1", expect: 'project "t" 100x100 @10', text: "seed 1" }, { op: "insert_after", at: "4", expect: "fill red", text: "blur 1px" })).toEqual([{ from: 2, to: 4, by: 1 }, { from: 5, to: null, by: 2 }]);
    // Nobody names a blank line.
    const [change] = [{ op: "delete", at: "1", expect: "seed 1" }] as Edit[];
    expect(applyEdits("seed 1\n\n", [change!])).toEqual({ text: "\n", moved: [] });
  });

  it("puts what is inserted after the whole block, as deep as the statement stands", () => {
    expect(after(FILE, { op: "insert_after", at: "#box", expect: "rect 10 10:  #box", text: "group:\n  rect 1 1" })).toBe(FILE.replace("    fill red\n", "    fill red\n  group:\n    rect 1 1\n"));
    expect(after(FILE, { op: "insert_after", at: "2", expect: "scene a for 1s:", text: "scene b for 1s:\n  bg red" })).toBe(`${FILE}scene b for 1s:\n  bg red\n`);
  });

  it("takes the new text at any depth, and keeps the shape it has", () => {
    const text = "      ellipse 4 4:\n        fill white\n\n        group:\n          rect 1 1\n";
    expect(after(FILE, { op: "replace", at: "3", expect: "rect 10 10:  #box", text })).toBe(FILE.replace("  rect 10 10:  #box\n    fill red\n", "  ellipse 4 4:\n    fill white\n\n    group:\n      rect 1 1\n"));
  });

  it("does not take a blank line, or a comment that belongs to what follows, for part of a block", () => {
    const source = "scene a for 1s:\n  rect 1 1:  #a\n    fill red\n    # why it is red\n\n  # the next one\n  rect 2 2:  #b\n";
    expect(after(source, { op: "delete", at: "#a", expect: "rect 1 1:  #a" })).toBe("scene a for 1s:\n\n  # the next one\n  rect 2 2:  #b\n");
    expect(after(source, { op: "delete", at: "6", expect: "# the next one" })).toBe(source.replace("  # the next one\n", ""));
  });

  it("counts every line in the file as it was", () => {
    expect(after(FILE, { op: "insert_after", at: "4", expect: "fill red", text: "opacity 50%\nblur 3px" }, { op: "replace", at: "5", expect: 'text "hi"', text: 'text "ho"' }, { op: "replace", at: "1", expect: 'project "t" 100x100 @10', text: 'project "t" 200x200 @10' }))
      .toBe('project "t" 200x200 @10\nscene a for 1s:\n  rect 10 10:  #box\n    fill red\n    opacity 50%\n    blur 3px\n  text "ho"\n');
    expect(after(FILE, { op: "insert_after", at: "4", expect: "fill red", text: "opacity 50%" }, { op: "insert_after", at: "4", expect: "fill red", text: "blur 3px" })).toBe(FILE.replace("fill red\n", "fill red\n    opacity 50%\n    blur 3px\n"));
    expect(after(FILE, { op: "insert_after", at: "#box", expect: "rect 10 10:  #box", text: "rect 1 1" }, { op: "replace", at: "4", expect: "fill red", text: "fill blue" })).toBe(FILE.replace("fill red\n", "fill blue\n  rect 1 1\n"));
  });

  it("refuses what is not there any more, and says what is", () => {
    expect(applyEdits(FILE, [{ op: "replace", at: "4", expect: "fill green", text: "fill blue" }])).toEqual({ refused: { edit: 0, line: 4, found: "fill red", why: expect.any(String) } });
    expect(after(FILE, { op: "delete", at: "3", expect: 'text "hi"' })).toBe('edit 0, line 3 "rect 10 10:  #box": this is another line; the one expected is line 5 now');
    expect(after(FILE, { op: "delete", at: "3", expect: "rect 9 9" })).toBe('edit 0, line 3 "rect 10 10:  #box": this is another line');
    expect(after(FILE, { op: "delete", at: "9", expect: "fill red" })).toBe('edit 0, line 0 "": the file has 5 lines; the one expected is line 4');
    expect(after(FILE, { op: "delete", at: "0", expect: "x" })).toBe('edit 0, line 0 "": the file has 5 lines');
    expect(after(FILE, { op: "delete", at: "#bax", expect: "rect 10 10:  #box" })).toBe('edit 0, line 0 "": there is no statement #bax; did you mean #box?');
    expect(after(FILE, { op: "delete", at: "", expect: "x" })).toBe('edit 0, line 0 "": "at" is the ID of a statement, as "#box", or the number of a line');
  });

  it("holds more than the first line against the file when it is given more", () => {
    const whole = "rect 10 10:  #box\n  fill red\n";
    expect(after(FILE, { op: "delete", at: "#box", expect: whole })).toBe(FILE.replace("  rect 10 10:  #box\n    fill red\n", ""));
    expect(after(FILE, { op: "delete", at: "#box", expect: whole.replace("red", "blue") })).toBe('edit 0, line 4 "fill red": this is another line');
    expect(after(FILE, { op: "delete", at: "#box", expect: `${whole}text "hi"` })).toBe('edit 0, line 5 "text "hi"": this line is not part of the statement in line 3');
  });

  it("asks for the line when an id stands twice", () =>
    expect(after("rect 1 1  #a\nrect 2 2  #a\n", { op: "delete", at: "#a", expect: "rect 1 1  #a" })).toBe('edit 0, line 1 "rect 1 1  #a": #a stands in lines 1 and 2: give the number of the line'));

  it("refuses edits that meet", () => {
    const box: Edit = { op: "delete", at: "#box", expect: "rect 10 10:  #box" };
    const fill: Edit = { op: "replace", at: "4", expect: "fill red", text: "x" };
    expect(applyEdits(FILE, [box, fill])).toHaveProperty("refused.edit", 1);
    expect(applyEdits(FILE, [fill, box])).toHaveProperty("refused.edit", 1);
    expect(applyEdits(FILE, [box, box])).toHaveProperty("refused.edit", 1);
    expect(after(FILE, box, { op: "insert_after", at: "4", expect: "fill red", text: "x" })).toBe('edit 1, line 4 "fill red": edits[0] already changes this line');
    expect(after(FILE, box, { op: "insert_after", at: "#box", expect: box.expect, text: "x" })).toMatch(/^edit 1, line 3/);
  });

  it("refuses an edit that has nothing to put there", () => {
    expect(after(FILE, { op: "insert_after", at: "4", expect: "fill red" })).toBe('edit 0, line 4 "fill red": there is no text to put here');
    expect(after(FILE, { op: "replace", at: "4", expect: "fill red" })).toMatch(/there is no text/);
    expect(after(FILE, { op: "replace", at: "4", expect: "fill red", text: "\n" })).toMatch(/there is no text/);
  });

  it("changes nothing when one edit of several is refused, or when there is none", () => {
    expect(applyEdits(FILE, [{ op: "replace", at: "4", expect: "fill red", text: "fill blue" }, { op: "delete", at: "5", expect: "no" }])).toHaveProperty("refused.edit", 1);
    expect(applyEdits(FILE, [])).toEqual({ text: FILE, moved: [] });
  });

  it("keeps Windows line ends and a byte order mark", () => {
    const { text } = applyEdits("\ufeff" + FILE.replaceAll("\n", "\r\n"), [{ op: "replace", at: "4", expect: "fill red", text: "fill blue\nopacity 50%" }]) as { text: string };
    expect(text).toBe("\ufeff" + FILE.replace("fill red", "fill blue\n    opacity 50%").replaceAll("\n", "\r\n"));
    expect(after("\ufeff" + FILE, { op: "delete", at: "1", expect: 'project "t" 100x100 @10' })).toBe("\ufeff" + FILE.slice(FILE.indexOf("\n") + 1));
  });

  it("keeps a file that ends without a line end that way", () => {
    const open = FILE.trimEnd();
    expect(after(open, { op: "insert_after", at: "5", expect: 'text "hi"', text: "rect 1 1\n" })).toBe(`${open}\n  rect 1 1`);
    expect(after(open, { op: "replace", at: "5", expect: 'text "hi"', text: "rect 1 1" })).toBe(open.replace('text "hi"', "rect 1 1"));
    expect(after(open, { op: "delete", at: "5", expect: 'text "hi"' })).toBe(open.replace('\n  text "hi"', ""));
    expect(after("rect 1 1", { op: "delete", at: "1", expect: "rect 1 1" })).toBe("");
  });

  it("finds an id in a file with a mistake in it, and one that looks like a colour", () => {
    const source = "scene a for 1s:\n  rect 1 1:  #abc\n    fill #abc\n    opacity 50%%\n  rect 2 2:  #b\n";
    expect(after(source, { op: "replace", at: "#abc", expect: "rect 1 1:  #abc", text: "rect 3 3:  #abc" })).toBe(source.replace("rect 1 1", "rect 3 3"));
    expect(after(source, { op: "delete", at: "b", expect: "rect 2 2:  #b" })).toBe(source.replace("  rect 2 2:  #b\n", ""));
  });
});
