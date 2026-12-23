// The runs of frames in which nothing moves, held against the slow way to find them: every recipe, one after the other.
import { describe, expect, it } from "vitest";
import { frameRecipe } from "../timeline/recipe.js";
import type { Picture } from "../timeline/picture.js";
import type { Timeline } from "../timeline/ir.js";
import { busy, compileOk } from "../testing.js";
import { Stills, type Still } from "./still.js";

/** All that a recipe says of what is seen, and nothing of its grain. The camera counts when there is something that it sees. */
function shown(tl: Timeline, frame: number): string {
  const { picture, next, transition, over, apart, finish } = frameRecipe(tl, frame);
  const seen = (p: Picture): unknown => {
    const layers = p.layers.filter((l) => l.opacity > 0);
    return { ...p, camera: layers.some((l) => l.kind !== "backdrop" && !l.fixed) && p.camera, layers: layers.map(({ id: _, ...l }) => (l.picture === null ? l : { ...l, picture: seen(l.picture) })) };
  };
  return JSON.stringify([seen(picture), next && seen(next.picture), transition, over && seen(over), apart, { ...finish, seed: 0, grain: 0 }]);
}

function slowly(tl: Timeline, most: number): Still[] {
  const runs: Still[] = [];
  const all = Array.from({ length: tl.duration }, (_, f) => shown(tl, f));
  for (let from = 0, f = 1; f <= all.length; f++) {
    if (f < all.length && all[f] === all[from]) continue;
    if (f - from > most) runs.push({ from, to: f });
    from = f;
  }
  return runs;
}

const pieceWith = (header: string, lines: readonly string[]): Timeline =>
  compileOk(['project "t" 200x200 @10', "palette ink #ff0000", "scene a for 4s:", ...lines.map((l) => `  ${l}`), `scene b for 2s${header}:`, "  rect 30 30", ""].join("\n"));
const piece = (...lines: string[]): Timeline => pieceWith("", lines);

const PIECES: Record<string, string[]> = {
  "nothing": ["rect 10 10"],
  "a move and a pause": ["rect 10 10:", "  pos 0px 0px -> 90px 90px over 0.7s", "  rotate 0deg -> 40deg over 0.5s at 2s"],
  "a jump": ["rect 10 10:", "  scale 100%", "  scale 150% at 1.5s"],
  "something that comes by itself": ["rect 10 10", "ellipse 20 20 at 1.3s for 1s"],
  "something nobody sees": ["rect 10 10", "rect 9 9:", "  opacity 0%", "  rotate 0deg -> 90deg over 3s", "group:", "  opacity 0%", "  rect 8 8:", "    sway pos 9px 0px every 1s"],
  "something that is seen for a while": ["rect 9 9:", "  opacity 0% -> 100% over 0.5s at 1s", "  opacity 100% -> 0% over 0.5s at 2s", "  rotate 0deg -> 90deg over 4s"],
  "a sway": ["rect 10 10:", "  sway rotate 5deg every 2s"],
  "a camera": ["rect 10 10", "zoom 100% -> 120% over 1s at 1s", "look 100px 100px -> 90px 100px over 0.5s at 3s"],
  "a camera with nothing to see": ["bg #112233", "rect 10 10 for 1s", "rect 30 30:", "  fixed on", "  pos 20px 20px -> 90px 20px over 0.5s at 2s", "zoom 100% -> 120% over 3s"],
  "a camera and what comes behind an edge": ["zoom 100% -> 120% over 3s", "rect 30 30 for 1s:", "  in wipe 5f at 5f", 'text "abc" at 2s:', "  type 3f at 0.3s"],
  "a camera and what fades": ["zoom 100% -> 120% over 3s", "rect 30 30 for 1s:", "  opacity 0% -> 100% over 5f at 3f", "group at 2s:", "  opacity 100% -> 0% over 5f", "  step 5", "  rect 9 9:", "    opacity 50%"],
  "a camera and an echo": ["bg #112233", "zoom 100% -> 120% over 3s", "rect 10 10 for 1s:", "  echo 2 every 4f", "  pos 0px 0px -> 50px 0px over 1s"],
  "a colour and an effect": ["rect 10 10:", "  fill white -> black over 0.5s at 1s", "  shadow black 0px 4px 9px -> black 0px 9px 9px over 0.5s at 2.5s"],
  "grain and a finish": ["rect 10 10", "grain 20%", "vignette 0% -> 40% over 1s at 2s"],
  "a scene that comes into focus": ["rect 10 10", "blur 12px -> 0px over 1s at 1s"],
  "steps": ["rect 10 10:", "  step 4", "  rotate 0deg -> 90deg over 1.5s", "group:", "  step 5", "  rect 4 4:", "    pos 0px 0px -> 50px 0px over 1s at 2s"],
  "steps in steps": ["group:", "  step 7", "  rotate 0deg -> 90deg over 3s", "  rect 10 10:", "    step 3", "    pos 0px 0px -> 50px 0px over 1.5s", "  rect 5 5 at 1.1s for 1s:", "    scale 100% -> 40% over 1s"],
  "steps that are no whole frames": ["rect 10 10:", "  step 2.5", "  rotate 0deg -> 90deg over 1.5s", "  opacity 100% -> 0% over 1s at 2s"],
  "steps that fade": ["rect 10 10:", "  step 4", "  opacity 0% -> 100% over 1s at 1s", "  opacity 100% -> 0% over 1s at 2.5s", "  rotate 0deg -> 90deg over 4s", "group:", "  step 6", "  opacity 0% -> 100% over 0.2s at 1.5s", "  rect 4 4:", "    sway pos 9px 0px every 1.3s"],
  "steps and a jump": ["rect 10 10:", "  step 4", "  pos 0px 0px", "  pos 9px 0px at 1.5s", "  scale 100%", "  scale 150% at 2.6s"],
  "steps under a camera": ["zoom 100% -> 120% over 1s at 1s", "rect 10 10 for 1.7s:", "  step 5", "  opacity 0% -> 100% over 0.4s at 0.8s"],
  "colours, effects and lines in steps": ["group:", "  step 5", "  rect 10 10:", "    fill white -> black over 1s at 0.5s", "    shadow black 0px 4px 9px -> black 0px 9px 9px over 1s at 2s", "  ellipse 40 40 for 1s:", "    wobble 3px 30px every 2f", "  rect 40 40 at 2s for 1s:", "    scramble 3 5px every 2f"],
  "steps, a wipe and letters": ["group:", "  step 3", "  rect 30 30:", "    in wipe 9f at 5f", '  text "Hello":', "    in rise 4f by letter stagger 2f at 1s", '  text "typed" at 2s:', "    type 2f"],
  "steps and an echo": ["group:", "  step 4", "  rect 10 10:", "    pos 0px 0px -> 90px 0px over 1s", "    echo 2 every 5f"],
  "a mask in steps": ["rect 90 90:", "  mask m", "ellipse 40 40:  #m", "  step 6", "  pos 50px 50px -> 90px 50px over 1.5s"],
  "a focus on what goes in steps": ["dof 9px focus near", "rect 4 4 for 2s:  #near", "  step 5", "  pos 0px 0px 0px -> 0px 0px 90px over 3s", "rect 50 50"],
  "a palette and steps": ["palette ink #0000ff over 0.5s at 1s", "rect 40 40:", "  fill ink", "  step 7", "  rotate 0deg -> 9deg over 1s at 2s"],
  "one thing in steps, and one that is not": ["rect 10 10:", "  step 9", "  rotate 0deg -> 90deg over 3s", "ellipse 9 9:", "  pos 0px 0px -> 50px 0px over 1s at 1s"],
  "letters": ['text "Hello you":', "  size 20px", "  in rise 4f by letter stagger 2f", "  out fade 4f by letter"],
  "typed, found and counted": ['text "typed":', "  type 2f cursor bar", 'text "found" at 2s:', "  decode 5f", 'text "{}":', "  count 0 -> 3 over 1s"],
  "an echo": ["rect 10 10:", "  pos 0px 0px -> 90px 0px over 0.5s", "  echo 3 every 3f"],
  "echoes of echoes": ["group:", "  rotate 0deg -> 50deg over 0.5s", "  echo 2 every 5f fade 0%", "  rect 10 10:", "    pos 0px 0px -> 90px 0px over 0.5s at 1s", "    echo 2 every 4f fade 0%"],
  "what the copies of a group still show": ["group:", "  echo 2 every 7f fade 0%", "  pos 0px 0px -> 90px 0px over 0.6s", "  rect 9 9 for 5f", "  rect 5 5 at 1.5s"],
  "a mask that moves for an echo": ["rect 90 90:", "  mask m", "  echo 2 every 6f fade 0%", "ellipse 40 40:  #m", "  pos 50px 50px -> 90px 50px over 0.5s"],
  "a palette that copies remember": ["palette ink #0000ff over 0.5s at 1s", "rect 40 40:", "  fill ink", "  echo 2 every 7f fade 0%"],
  "a focus on what nobody sees": ["dof 9px focus far", "rect 4 4 for 1s:  #far", "  opacity 0%", "  pos 0px 0px 0px -> 0px 0px 90px over 2s", "rect 50 50"],
  "covers": ["rect 40 40:", "  in cover red 8f", "  echo 1 every 9f fade 0%", "  pos 0px 0px -> 90px 0px over 0.4s"],
  "drawn again and again": ["rect 40 40 for 1s:", "  scramble 3 5px every 4f", "ellipse 40 40 at 2s for 1s:", "  wobble 3px 30px every 5f"],
  "effects on the scene": ["rect 10 10", "tint red 0% -> red 50% over 0.5s at 1s", "posterize 4 at 2s"],
  "a scene that is drawn again and again": ["rect 10 10", "displace 0px 30px -> 5px 30px over 0.5s every 3f at 1s"],
  "a pattern": ["rect 90 90:", "  fill rings(red, blue, phase=0) -> rings(red, blue, phase=1) over 0.5s at 1s"],
  "flat things and masks": ["ellipse 40 40:  #m", "  pos 50px 50px -> 90px 50px over 1s", "rect 60 60:", "  mask m", "panel 90 90:", '  text "in"', "  rect 5 5:", "    pos 0px 0px -> 9px 0px over 0.5s at 2s"],
};

describe("the runs in which nothing moves", () => {
  it.each(["", " transition wipe 0.6s"].flatMap((header) => Object.entries(PIECES).map(([name, lines]) => [`${name}${header && `, and a${header}`}`, header, lines] as const)))("are those that every frame's recipe says: %s", (_, header, lines) => {
    const tl = pieceWith(header, lines);
    for (const most of [1, 3, 10]) {
      const found = new Stills(tl).longer(most, { from: 0, to: tl.duration });
      expect([...found].sort((a, b) => a.from - b.from), `more than ${most}`).toEqual(slowly(tl, most));
      expect(found.map((r) => r.to - r.from)).toEqual(found.map((r) => r.to - r.from).sort((a, b) => b - a));
    }
  });

  it("are looked for between two frames", () => {
    const tl = piece("rect 10 10:", "  rotate 0deg -> 90deg over 1s");
    expect(new Stills(tl).longer(5, { from: 15, to: 30 })).toEqual([{ from: 15, to: 30 }]);
    expect(new Stills(tl).longer(5, { from: 0, to: 14 })).toEqual([]);
    expect(new Stills(tl).longer(5, { from: 30, to: 30 })).toEqual([]);
  });

  it("are found in little time where something moves that nobody sees", () => {
    const tl = compileOk(['project "t" 200x200 @60', "scene a for 60s:", "  rect 9 9:", "    opacity 0%", "    rotate 0deg -> 90deg over 60s", ...Array.from({ length: 300 }, (_, i) => `  rect 10 ${i + 1}`), ""].join("\n"));
    const began = busy();
    expect(new Stills(tl).longer(60, { from: 0, to: tl.duration })).toEqual([{ from: 0, to: 3600 }]);
    expect(busy() - began).toBeLessThan(500);
  });

  it("are looked for in little time where one thing goes in steps, and all the others move", () => {
    const tl = compileOk(['project "t" 200x200 @60', "scene a for 60s:", "  rect 9 9:", "    step 8", "    rotate 0deg -> 90deg over 60s", "  group:", "    pos 0px 0px -> 90px 0px over 60s",
      ...Array.from({ length: 300 }, (_, i) => `    rect 10 ${i + 1}`), ""].join("\n"));
    const began = busy();
    // Each pair of frames is asked about: with a recipe for each that would be some seconds.
    expect(new Stills(tl).longer(1, { from: 0, to: tl.duration })).toEqual([]);
    expect(busy() - began).toBeLessThan(500);
  });
});
