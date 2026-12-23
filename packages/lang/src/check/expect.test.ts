// What a script expects of itself. A frame of these pieces has 1000 pixels each way and there are ten in a second.
// In the box font a letter is 0.6 of the size wide.
import { describe, expect, it } from "vitest";
import { compile, type CompileInput } from "../compile/compile.js";
import { formatDiagnostic } from "../diagnostics.js";
import { busy, inputOf } from "../testing.js";

/** A piece with these lines at the top level, line 2 the first of them, and then one scene of two seconds with the others in it. */
const piece = (top: string | string[], ...lines: string[]): string => ['project "t" 1000x1000 @10', ...[top].flat(), "scene a for 2s:", ...lines.map((l) => `  ${l}`), ""].join("\n");
/** What is said of a script, each thing as `vs check` prints it, without the name of the file. */
const said = (text: string, over: Partial<CompileInput> = {}): string[] => compile(inputOf(text, over)).diagnostics.map((d) => formatDiagnostic(d).replace(/t\.vs:/, ""));
/** The codes of that. */
const codes = (text: string): string[] => compile(inputOf(text)).diagnostics.map(({ code, line }) => `${code} ${line}`);

describe("while one scene goes over into the next", () => {
  /** Two scenes of a second and a half, of which the second begins half a second before the first is over. */
  const cut = (top: string | string[], inA: string[], inB: string[], how = "wipe 5f"): string =>
    ['project "t" 1000x1000 @10', ...[top].flat(), "scene a for 1.5s:", ...inA.map((l) => `  ${l}`), `scene b for 1.5s transition ${how}:`, ...inB.map((l) => `  ${l}`), ""].join("\n");
  const FIVE = '"one two three four five"';

  it("a text counts until that begins, and from when it is over", () => {
    // Five words take 1.25 s, and each scene has a second to itself.
    expect(said(cut("expect text readable", [`text ${FIVE}`], [`text ${FIVE}`]))).toEqual([
      'W501 4:3 "one two three four five" can be read for 1.00 s (from 0.00s) and needs 1.25 s: keep it for longer, let it come in faster, or say it in fewer words; one that nobody has to read says "decorative on"',
      'W501 6:3 "one two three four five" can be read for 1.00 s (from 1.50s) and needs 1.25 s: keep it for longer, let it come in faster, or say it in fewer words; one that nobody has to read says "decorative on"',
    ]);
    expect(said(cut("expect text readable", ['text "one two three"'], ['text "one two three"']))).toEqual([]);
  });

  it("one that lies over both goes on being read, and any other outside the scenes does not", () => {
    const outside = (...more: string[]): string[] => ["expect text readable", 'text "one two three four five six" for 2s:', "  color black", ...more.map((l) => `  ${l}`)];
    expect(said(cut(outside(), ["rect 9 9"], ["rect 9 9"]))[0]).toContain("can be read for 1.00 s (from 0.00s) and needs 1.50 s");
    expect(said(cut(outside("fixed on", "zindex 1"), ["rect 9 9"], ["rect 9 9"]))).toEqual([]);
  });

  it("the contrast of a text is that at rest in its own scene, whichever camera and ground that has", () => {
    const [light, dark] = [["bg white", 'text "Hello":', "  color black"], ["look 5000px 500px", "bg black", 'text "Hello":', "  color white", "  pos 5000px 500px"]];
    expect(said(cut(["expect contrast >= 4.5", "expect margin >= 4%", "expect text readable"], light, dark))).toEqual([]);
    expect(said(cut("expect contrast >= 4.5", light, [...dark.slice(0, 3), "  color #222222", "  pos 5000px 500px"]))).toHaveLength(1);
  });

  it("the colours that come over the picture count, in the scene that they lead to", () => {
    const top = (what: string): string[] => ["palette sun #ffcc00, ink #111111, sea #0077cc", what];
    const of = (what: string): string[] => said(cut(top(what), ["bg ink"], ["bg ink"], "blocks sun, sea 4f")).filter((line) => line.startsWith("W502"));
    expect(of("expect palette <= 3")).toEqual([]);
    expect(of("expect palette <= 2")[0]).toContain("3 colours are seen");
  });

  it("nothing stands still", () => {
    // Each scene stands for a second by itself, and what is between them moves.
    expect(said(cut("expect still <= 1s", ["rect 9 9"], ["rect 9 9"]))).toEqual([]);
    expect(said(cut("expect still <= 0.8s", ["rect 9 9"], ["rect 9 9"]))[0]).toContain("nothing moves for 1.00 s, from 0.00s to 1.00s");
  });
});

describe("expect text readable", () => {
  const TEXT = "expect text readable";

  it("wants 0.6 s for one or two words", () => {
    expect(said(piece(TEXT, 'text "Field Toys" for 0.6s'))).toEqual([]);
    expect(said(piece(TEXT, 'text "Field Toys" at 0.3s for 0.5s:', "  in fade 0.1s"))).toEqual([
      'W501 4:3 "Field Toys" can be read for 0.40 s (from 0.40s) and needs 0.60 s: keep it for longer, let it come in faster, or say it in fewer words; one that nobody has to read says "decorative on"',
    ]);
  });

  it("wants a quarter of a second for every word of more", () => {
    expect(said(piece(TEXT, 'text "one two three four five six seven eight"'))).toEqual([]);
    expect(said(piece(TEXT, 'text "one two three\\nfour five six seven eight nine"'))[0]).toContain("can be read for 2.00 s (from 0.00s) and needs 2.25 s");
  });

  it("counts from when the last word has arrived until the first one leaves", () => {
    // The fourth word starts on frame 12 and takes two.
    const words = (...more: string[]): string => piece(TEXT, 'text "one two three four":', "  in rise 2f by word stagger 4f", ...more);
    expect(said(words())[0]).toContain("can be read for 0.60 s (from 1.40s) and needs 1.00 s");
    expect(said(words("  out rise 2f by word stagger 1f"))[0]).toContain("can be read for 0.10 s (from 1.40s) and needs 1.00 s");
    expect(said(piece(TEXT, 'text "one two three four":', "  in rise 2f by word stagger 2f"))).toEqual([]);
  });

  it("counts from the last letter that is typed or found", () => {
    expect(said(piece(TEXT, 'text "typed so.":', "  type 2f"))[0]).toContain("can be read for 0.40 s (from 1.60s)");
    expect(said(piece(TEXT, 'text "typed so.":', "  type 1f"))).toEqual([]);
    expect(said(piece(TEXT, 'text "found":', "  decode 15f stagger 0f"))[0]).toContain("can be read for 0.50 s (from 1.50s)");
  });

  it("counts what the letters do by hand", () => {
    // The last of three letters is there from frame 16 on.
    expect(said(piece(TEXT, 'text "abc":', "  each letter stagger 8f:", "    opacity 100%"))[0]).toContain("can be read for 0.40 s (from 1.60s)");
    // A text that is faded by hand counts from half of what it comes to.
    expect(said(piece(TEXT, 'text "abc":', "  opacity 0% -> 40% ease linear over 1s -> 0% over 0.4s"))).toEqual([]);
    expect(said(piece(TEXT, 'text "abc":', "  opacity 0% -> 40% ease linear over 0.9s -> 0% over 0.1s"))[0]).toContain("can be read for 0.50 s (from 0.50s)");
  });

  it("counts what the groups around it do", () => {
    const group = (...lines: string[]): string => piece(TEXT, "group:", ...lines.map((line) => `  ${line}`), '  text "Hello"');
    expect(said(group("in pop 15f"))[0]).toContain("can be read for 0.50 s (from 1.50s)");
    expect(said(group("opacity 100%", "opacity 0% at 0.4s"))[0]).toContain("can be read for 0.40 s (from 0.00s)");
    expect(said(group("in pop 5f"))).toEqual([]);
  });

  it("counts only while its middle is in the frame", () => {
    expect(said(piece(TEXT, 'text "Hello":', "  pos 1200px 500px -> 500px 500px ease linear over 2s"))).toEqual([]);
    expect(said(piece(TEXT, 'text "Hello":', "  pos 2450px 500px -> 500px 500px ease linear over 2s"))[0]).toContain("can be read for 0.50 s (from 1.50s)");
    expect(said(piece(TEXT, 'text "Hello":', "  pos 1200px 500px"))).toEqual([
      'W501 4:3 "Hello" cannot be read: its middle is outside the frame for all the time it is there, and it needs 0.60 s in it. Move it in, or let it stop on its way',
    ]);
    // It is the middle of the whole text, also when that is made of pieces and the marked word is far outside.
    expect(said(piece(TEXT, 'text "nobody needs noise":', "  size 200px"))).toEqual([]);
    for (const words of ["nobody needs *noise*", "*nobody* needs noise", "nobody\\nneeds much more *noise*"]) expect(said(piece(TEXT, `text "${words}":`, "  size 200px", "  em:", "    color red"))).toEqual([]);
    expect(said(piece(TEXT, 'text "nobody needs *noise*":', "  size 200px", "  pos -300px 500px", "  em:", "    color red"))[0]).toContain("its middle is outside the frame");
    // The camera goes there.
    expect(said(piece(TEXT, "look 500px 500px -> 1200px 500px over 0.5s", 'text "Hello":', "  pos 1200px 500px"))).toEqual([]);
  });

  it("says so when a text goes before all of it has come", () => {
    const tooShort = said(piece(TEXT, 'text "one two three" for 1s:', "  in rise 2f by word stagger 4f", "  out rise 3f"));
    // Both have been made shorter by then, which is said as well.
    expect(tooShort.map((line) => line.slice(0, 4))).toEqual(["W501", "W409"]);
    expect(tooShort.slice(0, 1)).toEqual([
      'W501 4:3 "one two three" is never all there to be read, and needs 0.75 s: some of it goes, or its time is over, before all of it has come (at 0.80s). Let it come in faster, or go later',
    ]);
  });

  it("does not ask it of what is no text to read", () => {
    expect(said(piece(TEXT, 'text "" for 0.1s', 'text "  " for 0.1s', 'text "unseen" for 0.1s:', "  opacity 0%", 'text "mask" for 0.3s  #m', "rect 10 10 for 0.3s:", "  mask m"))).toEqual([]);
  });

  it("says it once for a line in a loop, and for which copy", () => {
    expect(said(piece(TEXT, 'each w in "one", "two":', '  text w for (0.3s + $i * 0.6s)'))).toEqual([
      'W501 5:5 "one" can be read for 0.30 s (from 0.00s) and needs 0.60 s: keep it for longer, let it come in faster, or say it in fewer words; one that nobody has to read says "decorative on" (in copy 1 of 2)',
    ]);
  });
});

describe("expect palette", () => {
  const PALETTE = "palette ink #101418, paper #f4efe6, flag #e8432d";

  /** Without what is said of a name that a script does not use. */
  const counted = (text: string): string[] => said(text).filter((line) => !line.startsWith("W401"));

  it("counts the names that are seen", () => {
    const lines = ["bg paper", "rect 10 10:", "  fill flag", 'text "Hi":', "  color ink"];
    expect(counted(piece([PALETTE, "expect palette <= 3"], ...lines))).toEqual([]);
    expect(counted(piece([PALETTE, "expect palette <= 2"], ...lines))).toEqual([
      "W502 3:1 3 colours are seen, and no more than 2 are expected: paper, flag, ink. Do without one of them, or raise the number if all are meant",
    ]);
  });

  it("counts a colour that is written in place, and says where that is", () => {
    expect(counted(piece([PALETTE, "expect palette <= 2"], "bg paper", "rect 10 10:", "  fill flag", 'text "Hi":', "  color #8a8a8a"))).toEqual([
      "W502 3:1 3 colours are seen, and no more than 2 are expected: paper, flag, #8a8a8a (line 9). Take a colour of the palette for the one with a line behind it, or raise the number if all are meant",
    ]);
    // One that is the same as the palette's has its name.
    expect(counted(piece([PALETTE, "expect palette <= 2"], "bg paper", "rect 10 10:", "  fill #e8432d"))).toEqual([]);
    expect(counted(piece(["expect palette <= 1"], "bg black", "rect 10 10:", "  fill linear(white, #2d7be8)"))[0]).toContain("3 colours are seen, and no more than 1 is expected: black (line 4), white (line 6), #2d7be8 (line 6). Take a colour of the palette for those with a line behind them,");
  });

  it("counts two that nobody can tell apart once, by the palette's name", () => {
    expect(counted(piece([PALETTE, "expect palette <= 2"], "bg #f4eee5", "rect 10 10:", "  fill paper", "rect 10 10:", "  fill flag"))).toEqual([]);
  });

  it("counts a mixed colour as what it is made from, also when a name of it changes", () => {
    const lines = ["bg mix(ink, paper, 30%)", "rect 10 10:", "  fill alpha(paper, 40%)", "  stroke mix(alpha(ink, 50%), paper, 80%) 3px"];
    expect(counted(piece([PALETTE, "expect palette <= 2"], ...lines))).toEqual([]);
    expect(counted(piece([PALETTE, "expect palette <= 1"], ...lines))[0]).toContain("2 colours are seen, and no more than 1 is expected: ink, paper.");
    expect(counted(piece([PALETTE, "expect palette <= 3"], "palette ink flag at 1s", ...lines))).toEqual([]);
    expect(counted(piece([PALETTE, "expect palette <= 2"], "palette ink flag at 1s", ...lines))[0]).toContain("3 colours are seen, and no more than 2 are expected: ink, flag, paper.");
  });

  it("leaves out what is not seen, shadows, and images", () => {
    const hidden = ["rect 10 10:  #m", "  fill #ff00ff", "rect 10 10:", "  mask m", "  fill flag", "  stroke #00ff00 0px", "  shadow #000000 0px 4px 9px", "rect 10 10:", "  fill #0000ff", "  opacity 0%", "rect 10 10:", "  fill alpha(#ffff00, 0%)"];
    expect(counted(piece([PALETTE, "expect palette <= 1"], ...hidden))).toEqual([]);
  });

  it("counts a glow, a stroke, and every colour that something takes on its way", () => {
    expect(counted(piece([PALETTE, "expect palette <= 3"], "rect 10 10:", "  fill flag -> #00ff00 over 1s", "  stroke ink 2px", "  glow 9px #0000ff"))[0]).toContain("4 colours are seen, and no more than 3 are expected: flag, ink, green (line 6), blue (line 8).");
  });

  it("does not count what an effect leaves nothing of", () => {
    const inside = ["  rect 10 10:", "    fill #00ff00", "    stroke #0000ff 2px"];
    const both = "2 colours are seen, and no more than 1 is expected: ink, flag.";
    // Of a group with two colours of its own only these are seen, whatever is in it, and of a scene.
    expect(counted(piece([PALETTE, "expect palette <= 1"], "group:", "  duotone ink flag", ...inside))[0]).toContain(both);
    expect(counted(piece([PALETTE, "expect palette <= 1"], "rect 10 10:", "  fill #00ff00", "  gradientmap ink, flag"))[0]).toContain(both);
    expect(counted(piece([PALETTE, "expect palette <= 1"], "duotone ink flag", "bg paper", "group:", ...inside))[0]).toContain(both);
    // Dots are black on white, until a treatment after them gives them other colours.
    expect(counted(piece([PALETTE, "expect palette <= 1"], "bg paper", "halftone 9px"))[0]).toContain("2 colours are seen, and no more than 1 is expected: black, white.");
    expect(counted(piece([PALETTE, "expect palette <= 1"], "bg paper", "halftone 9px", "duotone ink flag"))[0]).toContain(both);
    expect(counted(piece([PALETTE, "expect palette <= 1"], "bg paper", "threshold 40%"))[0]).toContain("expected: black, white.");
    // One before it is among what goes, and one after it is seen.
    expect(counted(piece([PALETTE, "expect palette <= 2"], "bg paper", "tint #00ff00 20%", "duotone ink flag"))).toEqual([]);
    expect(counted(piece([PALETTE, "expect palette <= 2"], "bg paper", "duotone ink flag", "tint paper 20%"))[0]).toContain("expected: ink, flag, paper.");
  });

  it("counts what was there before such an effect began, or is there without it", () => {
    expect(counted(piece([PALETTE, "expect palette <= 2"], "bg paper", "duotone ink flag at 1s"))[0]).toContain("expected: paper, ink, flag.");
    // The dots grow from nothing, and what is under them is seen until then.
    expect(counted(piece([PALETTE, "expect palette <= 2"], "bg paper", "halftone 0px -> 9px over 0.5s"))[0]).toContain("expected: paper, black, white.");
    // It is on in both scenes, and only one of them does something to it.
    const two = `project "t" 1000x1000 @10\n${PALETTE}\nexpect palette <= 2\nrect 10 10:\n  fill paper\nscene a for 1s:\n  duotone ink flag\nscene b for 1s:\n`;
    expect(counted(`${two}  look 9px 9px\n`)[0]).toContain("expected: paper, ink, flag.");
    expect(counted(`${two}  duotone ink flag\n`)).toEqual([]);
  });
});

describe("expect fonts", () => {
  const TEXTS = ['text "One":', '  font "Anton"', 'text "Two"', 'text "Three":', "  weight 400"];

  it("counts families, and says where each is first", () => {
    expect(said(piece("expect fonts <= 2", ...TEXTS))).toEqual([]);
    expect(said(piece("expect fonts <= 1", ...TEXTS))).toEqual([
      "W503 2:1 2 fonts are seen, and no more than 1 is expected: Anton (line 4), Inter (line 6), each with the first text that has it. Set the odd one in one of the others, or raise the number if all are meant",
    ]);
  });

  it("counts that of the marked words, if there are any, and not that of a text nobody sees", () => {
    const marked = (words: string): string => piece("expect fonts <= 1", `text "${words}":`, "  em:", '    font "Instrument Serif"');
    expect(said(marked("one *word*"))[0]).toContain("Inter (line 4), Instrument Serif (line 4)");
    expect(codes(marked("one word"))).toEqual(["W401 5"]);
    expect(codes(marked("*all of it*"))).toEqual([]);
    expect(said(piece("expect fonts <= 1", 'text "One"', 'text "Two":', '  font "Anton"', "  opacity 0%"))).toEqual([]);
  });
});

describe("expect contrast", () => {
  const CONTRAST = "expect contrast >= 4.5";
  const on = (...lines: string[]): string => piece(CONTRAST, "bg white", ...lines);

  it("compares a text with what is behind it, and says which shade would do", () => {
    expect(said(on('text "Hi":', "  color #767676"))).toEqual([]);
    expect(said(on('text "Hi":', "  color #999999"))).toEqual([
      'W504 5:3 "Hi" has a contrast of 2.84 to what is behind it, and 4.5 is expected: #999999 on #ffffff (at 0.90s). In #767676 it would have that, and a plain shape between the two helps as well',
    ]);
  });

  it("calls a colour by its name in the palette", () => {
    expect(said(piece(["palette grey #999999, paper #ffffff", CONTRAST], "bg paper", 'text "Hi":', "  color grey"))[0]).toContain("grey (#999999) on paper (#ffffff)");
  });

  it("takes the topmost thing behind the middle of the text", () => {
    const card = ["rect 400 400:", "  fill #222222", 'text "Hi":', "  color #999999"];
    expect(said(on(...card))).toEqual([]);
    // It lies on the card, and not where that is; and what is over the text is not behind it.
    expect(codes(on(...card, "  pos 900px 500px"))).toEqual(["W504 7"]);
    expect(codes(on('text "Hi":', "  color #999999", "rect 400 400:", "  fill #222222"))).toEqual(["W504 5"]);
    expect(codes(on("ellipse 400 400:", "  fill #222222", 'text "Hi":', "  color #999999", "  pos 330px 330px"))).toEqual(["W504 7"]);
  });

  it("sees through what lets light through, and mixes it as it is drawn", () => {
    // Black at 40% on white is #999999.
    expect(said(on("rect 400 400:", "  fill alpha(black, 40%)", 'text "Hi":', "  color white"))[0]).toContain("has a contrast of 2.84 to what is behind it, and 4.5 is expected: #ffffff on #999999");
    expect(said(on('text "Hi":', "  color black", "  opacity 30%"))[0]).toMatch(/#000000 at 30% on #ffffff \(at 0\.90s\)\. At \d+% of its opacity it would have that,/);
  });

  it("takes a gradient at the place of the text", () => {
    const across = (x: number): string => piece(CONTRAST, "bg linear(black, white, 0deg)", 'text "Hi":', "  color white", `  pos ${x}px 500px`);
    expect(said(across(150))).toEqual([]);
    expect(said(across(850))[0]).toContain("#ffffff on #d9d9d9");
  });

  it("follows groups, panels, their cuts and a camera that has moved", () => {
    const panel = (x: number): string[] => ["panel 400 400:", "  fill #222222", '  text "Hi":', "    color #999999", `    pos ${x}px 0px`];
    expect(said(on(...panel(100)))).toEqual([]);
    expect(said(on("look 900px 500px", "zoom 150%", ...panel(100)))).toEqual([]);
    // In a panel nothing is seen outside its box, and a text there has nothing behind it.
    expect(said(on("group:", "  pos 200px 200px", "  tilt 0deg 40deg", "  rect 300 300:", "    fill #222222", '  text "Hi":', "    color #999999"))).toEqual([]);
  });

  it("judges a text where it has come to rest, and not on its way", () => {
    expect(said(on("rect 400 400:", "  fill #222222", 'text "Hi":', "  color #999999", "  pos 950px 500px -> 500px 500px over 0.5s"))).toEqual([]);
    expect(codes(on("rect 400 400:", "  fill #222222", 'text "Hi":', "  color #999999", "  pos 500px 500px -> 950px 500px over 0.5s"))).toEqual(["W504 7"]);
  });

  it("has no verdict over what has to be drawn first", () => {
    const image = { sources: { "a.png": { kind: "image" as const, id: "a", path: "a.png", duration: 0, width: 400, height: 400 } } };
    const over = (...more: string[]): string => piece([CONTRAST, 'image pic = "a.png"'], "image pic", ...more, 'text "Hi":', "  color #999999");
    expect(said(over(), image)).toEqual([]);
    // With a plain shape between the two there is one again.
    expect(said(over("rect 300 300:", "  fill #888888"), image)[0]).toContain("#999999 on #888888");
    expect(said(on("rect 400 400:", "  fill #888888", "  blend multiply", 'text "Hi":', "  color #999999"))).toEqual([]);
  });

  it("has none for a text whose colour is another in the end, nor over such a thing", () => {
    const grey = (...lines: string[]): string[] => said(on(...lines, 'text "Hi":', "  color #999999"));
    for (const effect of ["invert 100%", "duotone black white", "tint black 80%", "gradientmap black, white", "threshold 90%", "posterize 2"]) {
      expect(said(on('text "Hi":', "  color #999999", `  ${effect}`)), effect).toEqual([]);
      expect(grey("rect 400 400:", "  fill #888888", `  ${effect}`), effect).toEqual([]);
      expect(grey(effect), effect).toEqual([]);
      expect(said(on("group:", `  ${effect}`, '  text "Hi":', "    color #999999")), effect).toEqual([]);
    }
    expect(said(on('text "Hi":', "  color #999999", "  blend multiply"))).toEqual([]);
    // These leave it as it is, wherever they put it.
    for (const effect of ["shadow black 9px 0px 0px", "glow 9px", "reflect 4px", "displace 4px 40px", "scramble 4 9px"]) {
      expect(said(on('text "Hi":', "  color #999999", `  ${effect}`))[0], effect).toContain("#999999 on #ffffff");
    }
    expect(grey("rect 400 400:", "  fill #888888", "  reflect 4px")[0]).toContain("#999999 on #888888");
    expect(grey("displace 4px 40px")[0]).toContain("#999999 on #ffffff");
  });

  it("goes by the worst of its words", () => {
    const words = (color: string): string => on('text "one *two*":', "  color black", "  em:", `    color ${color}`);
    expect(said(words("#444444"))).toEqual([]);
    expect(said(words("#bbbbbb"))[0]).toContain("#bbbbbb on #ffffff");
  });

  it("goes by the line of a hollow text", () => {
    const hollow = (color: string): string => on('text "Hi":', "  color alpha(black, 0%)", `  stroke ${color} 3px`);
    expect(said(hollow("black"))).toEqual([]);
    expect(codes(hollow("#cccccc"))).toEqual(["W504 5"]);
  });

  it("says so when no shade of the colour would do", () => {
    expect(said(piece("expect contrast >= 18", "bg #777777", 'text "Hi"'))[0]).toContain("No shade of it has that: make what is behind it darker or lighter, and a plain shape");
  });

  it("has black behind a text when nothing else is there", () => {
    expect(said(piece(CONTRAST, 'text "Hi"'))).toEqual([]);
    expect(said(piece(CONTRAST, 'text "Hi":', "  color #333333"))[0]).toContain("#333333 on #000000");
  });
});

describe("expect margin", () => {
  const MARGIN = "expect margin >= 5%";
  // "Hello" is 300 px wide, and its ink begins 5 px further in.
  const at = (x: number, y: number, ...more: string[]): string => piece(MARGIN, 'text "Hello":', "  size 100px", `  pos ${x}px ${y}px`, ...more);

  it("measures from the ink to the nearest edge", () => {
    expect(said(at(200, 500))).toEqual([]);
    expect(said(at(170, 500))).toEqual([
      'W505 4:3 "Hello" is 2.5% (25px) from the left edge of the frame, and 5% (50px) is expected (at 0.90s): move it 25px to the right, or make it smaller',
    ]);
  });

  it("says each way in which it has to go", () => {
    expect(said(at(830, 965))[0]).toMatch(/from the bottom edge of the frame.* move it 25px to the left and \d+px up, or make it smaller/);
  });

  it("says so when it reaches past the edge, or is too large to have the room", () => {
    expect(said(at(130, 500))[0]).toContain('"Hello" reaches 15px past the left edge of the frame, and is to stay 5% (50px) away from it (at 0.90s): move it 65px to the right, or make it smaller');
    expect(said(piece(MARGIN, 'text "Hello you":', "  size 170px"))[0]).toContain("there is no room for it in this size, so make it smaller or break it into lines");
  });

  it("does not count one that is larger than the frame", () => {
    expect(said(piece(MARGIN, 'text "Hello you":', "  size 400px"))).toEqual([]);
  });

  it("measures where the text has come to rest", () => {
    expect(said(piece(MARGIN, 'text "Hello":', "  size 100px", "  pos 0px 500px -> 500px 500px over 0.5s"))).toEqual([]);
    expect(said(piece(MARGIN, 'text "Hello":', "  size 100px", "  in scatter 5f"))).toEqual([]);
  });

  it("measures it there also when the camera never stops", () => {
    const creeping = (from: number): string[] => ["zoom 100% -> 102% ease linear over 2s", 'text "Hello":', "  size 100px", `  pos ${from}px 500px -> 500px 500px ease linear over 0.8s`];
    expect(said(piece(MARGIN, ...creeping(100)))).toEqual([]);
    expect(said(piece(MARGIN, ...creeping(500).map((line) => line.replace("-> 500px 500px", "-> 170px 500px"))))[0]).toContain("from the left edge of the frame, and 5% (50px) is expected (at 1.30s)");
  });

  it("is a share of the shorter side", () => {
    expect(said(at(170, 500).replace("1000x1000", "4000x400").replace("500px\n", "200px\n"))).toEqual([]);
  });
});

describe("expect still", () => {
  const STILL = "expect still <= 1s";

  it("looks for the longest time in which nothing moves", () => {
    const moves = "  rotate 0deg -> 90deg over 1s";
    expect(said(piece(STILL, "rect 10 10:", moves))).toEqual([]);
    // On the frame it lands on, the shutter has still seen it move.
    expect(said(piece(STILL, "rect 10 10:", "  rotate 0deg -> 90deg over 0.5s"))).toEqual([
      'W506 2:1 nothing moves for 1.40 s, from 0.60s to 2.00s, and no more than 1.00 s is expected. Keep something moving there, as a camera that creeps in or a "sway" does, or let what comes next begin earlier',
    ]);
  });

  it("does not count grain as something that moves", () => {
    expect(codes(piece([STILL, "grain 20%"], "rect 10 10"))).toEqual(["W506 2"]);
  });

  it("does not count a camera that nothing is seen with", () => {
    const creeps = "zoom 100% -> 110% over 2s";
    expect(codes(piece(STILL, creeps, "bg #102030", "rect 10 10:", "  fixed on"))).toEqual(["W506 2"]);
    expect(codes(piece(STILL, creeps, "bg #102030", "rect 10 10"))).toEqual([]);
  });

  it("does not count what is not seen to move", () => {
    expect(codes(piece(STILL, "rect 10 10", "rect 10 10:", "  opacity 0%", "  rotate 0deg -> 90deg over 2s"))).toEqual(["W506 2"]);
    expect(codes(piece(STILL, "ellipse 10 10", "rect 10 10:", "  rotate 20deg -> 20deg over 2s"))).toEqual(["W506 2"]);
  });

  it("counts a camera, a sway, a change of colour, and what comes and goes", () => {
    for (const lines of [["zoom 100% -> 110% over 2s", "rect 10 10"], ["rect 10 10:", "  sway pos 5px 0px every 2s"], ["bg black -> white over 2s"], ["rect 10 10", "rect 10 10 at 1s"], ["repeat 4:", "  rect 10 10 at ($i * 0.5s)"]]) {
      expect(said(piece(STILL, ...lines)), lines.join()).toEqual([]);
    }
  });

  it("names the others that are too long as well", () => {
    const text = `${piece(STILL, "rect 10 10")}scene b for 0.2s:\n  rect 30 30\nscene c for 1.5s:\n  rect 50 50\n`;
    expect(said(text)[0]).toContain("nothing moves for 2.00 s, from 0.00s to 2.00s, and no more than 1.00 s is expected; too long as well: 2.20s to 3.70s. Keep");
  });
});

describe("a decorative text", () => {
  /** A page number: grey on grey, at the very edge, and gone after three frames. */
  const number = (...lines: string[]): string[] => ["bg #777777", 'text "481" for 0.3s:', "  pos 30px 500px", "  size 40px", "  color #808080", ...lines.map((line) => `  ${line}`)];
  const ASKED = ["expect text readable", "expect contrast >= 4.5", "expect margin >= 5%"];

  it("is not asked for the time, the contrast or the margin that reading takes", () => {
    expect(codes(piece(ASKED, ...number()))).toEqual(["W501 7", "W504 7", "W505 7"]);
    expect(codes(piece(ASKED, ...number("decorative off")))).toEqual(["W501 7", "W504 7", "W505 7"]);
    expect(said(piece(ASKED, ...number("decorative on")))).toEqual([]);
    expect(said(piece([], ...ASKED, ...number("decorative on")))).toEqual([]);
  });

  it("says nothing of the texts beside it, also when it is taken apart or stands in a loop", () => {
    expect(codes(piece(ASKED, ...number("decorative on"), 'text "Hi" for 0.3s:', "  color black"))).toEqual(["W501 12"]);
    expect(said(piece(ASKED, ...number("decorative on", "in rise 1f by letter stagger 1f")))).toEqual([]);
    expect(said(piece(ASKED, "bg #777777", "repeat 3:", '  text "48" for 0.3s:', "    pos ($i * 10px) 500px", "    decorative on"))).toEqual([]);
  });

  it("has a font like any other, and moves like any other", () => {
    expect(codes(piece("expect fonts <= 1", 'text "Hello"', 'text "481":', '  font "Anton"', "  decorative on"))).toEqual(["W503 2"]);
    expect(codes(piece("expect still <= 1s", 'text "481":', "  decorative on"))).toEqual(["W506 2"]);
  });

  it("is what the warning names for a text that nobody has to read", () => {
    expect(said(piece(ASKED[0]!, ...number()))[0]).toContain('one that nobody has to read says "decorative on"');
  });
});

describe("an expectation", () => {
  it("in a scene is about that scene, and nothing in the next", () => {
    const two = (one: string, other: string): string => `project "t" 1000x1000 @10\nscene a for 1s:\n  ${one}\n  text "One" for 0.3s\nscene b for 1s:\n  ${other}\n  text "Two" for 0.3s\n`;
    expect(codes(two("expect text readable", "note \"\""))).toEqual(["W501 4"]);
    expect(codes(two("note \"\"", "expect text readable"))).toEqual(["W501 7"]);
  });

  it("in a scene stands in the place of the piece's", () => {
    const script = (own: string): string => `project "t" 1000x1000 @10\nexpect still <= 0.5s\nscene a for 1s:\n  ${own}\n  rect 10 10\nscene b for 0.5s:\n  rect 20 20\n`;
    expect(said(script('note ""'))).toHaveLength(1);
    expect(said(script("expect still <= 2s"))).toEqual([]);
    expect(said(script("expect still <= 0.8s"))[0]).toContain("W506 4:3 nothing moves for 1.00 s, from 0.00s to 1.00s");
  });

  it("counts the colours and fonts of its scene, and those of the piece as well", () => {
    const script = 'project "t" 1000x1000 @10\nexpect palette <= 2\nscene a for 1s:\n  expect palette <= 1\n  bg black\n  rect 10 10:\n    fill white\nscene b for 1s:\n  bg red\n';
    expect(said(script)).toEqual([
      expect.stringContaining("W502 2:1 3 colours are seen, and no more than 2 are expected: black (line 5), white (line 7), red (line 9)."),
      expect.stringContaining("W502 4:3 2 colours are seen in this scene, and no more than 1 is expected: black (line 5), white (line 7)."),
    ]);
  });

  it("says nothing of a piece without texts, without scenes, or with an error", () => {
    const ALL = ["expect text readable", "expect palette <= 1", "expect fonts <= 1", "expect contrast >= 21", "expect margin >= 10%", "expect still <= 9s"];
    expect(said(piece(ALL, "bg black"))).toEqual([]);
    expect(codes(['project "t" 100x100 @10', ...ALL, ""].join("\n"))).toEqual(["W404 1"]);
    expect(codes(piece(ALL, 'text "Hi" for 0.1s', "rect 10 10:", "  fill nothing"))).toEqual(["E201 11"]);
    expect(compile(inputOf(piece(ALL, 'text "Hi" for 0.1s'))).timeline).not.toBeNull();
  });

  it("can be worked out, and written in any place at the top", () => {
    expect(codes(piece(["let n = 1", "expect palette <= (n + 1)"], "bg black", "rect 10 10:", "  fill white"))).toEqual([]);
    expect(codes(`${piece([], "bg black", "rect 10 10:", "  fill white")}expect palette <= 1\n`)).toEqual(["W502 6"]);
  });

  it("wants a bound that means something", () => {
    const wrong = (line: string): string[] => said(piece(line, "bg black"));
    expect(wrong("expect palette <= 0")).toEqual(['E209 2:19 "expect palette" takes a whole number of colours, 1 or more']);
    expect(wrong("expect fonts <= 1.5")).toEqual(['E209 2:17 "expect fonts" takes a whole number of fonts, 1 or more']);
    expect(wrong("expect contrast >= 30")).toEqual(['E209 2:20 a contrast is from 1, no difference at all, to 21, black on white: 4.5 is the least for what is to be read, and 3 for large type']);
    expect(wrong("expect margin >= 50%")).toEqual(['E209 2:18 a margin is more than 0% and less than 50%, which would leave no room between two edges']);
    expect(wrong("expect still <= 0s")).toEqual(['E209 2:17 the longest time in which nothing moves is more than zero']);
    expect(wrong("expect still <= 3")[0]).toContain("E204 2:17");
  });

  it("is said once for the piece and once for a scene", () => {
    expect(said(piece(["expect palette <= 3", "expect palette <= 4"], "bg black"))).toEqual(['E206 3:1 "expect palette" is already said on line 2: one of the two is enough']);
    expect(said(piece("expect palette <= 3", "expect palette <= 4", "bg black"))).toEqual([]);
  });

  it("is checked in little time, however long the piece", () => {
    const scenes = Array.from({ length: 30 }, (_, i) => [`scene s${i} for 2s:`, "  zoom 100% -> 104% over 2s", "  bg paper", ...Array.from({ length: 6 }, (_, k) => [`  text "word number ${k}" at ${k}f:`, `    pos ${200 + 90 * k}px ${150 + 120 * k}px`, "    color ink", "    in rise 10f by letter", "    out fade 5f"]).flat()]).flat();
    const text = (...lines: string[]): string => ['project "t" 1080x1080 @60', "palette ink #101418, paper #f4efe6", ...lines, ...scenes, ""].join("\n");
    const time = (script: string): number => {
      const began = busy();
      const { timeline } = compile(inputOf(script));
      expect(timeline?.duration).toBe(3600);
      return busy() - began;
    };
    time(text());
    const [without, all] = [text(), text("expect text readable", "expect palette <= 5", "expect fonts <= 2", "expect contrast >= 4.5", "expect margin >= 4%", "expect still <= 1s")].map((script) => Math.min(...[0, 1, 2].map(() => time(script))));
    expect(all! - without!).toBeLessThan(1000);
  });
});
