// Pieces put together by chance, for tests that ask for something that must
// hold for every picture. The same seed gives the same piece on every machine.

/** Numbers and choices from a seed. */
export interface Dice {
  pick<T>(from: readonly T[]): T;
  /** A whole number from `a` to `b`, both included. */
  int(a: number, b: number): number;
  /** True in this share of all cases. */
  some(share: number): boolean;
}

export function dice(seed: number): Dice {
  let state = (seed * 2654435761 + 12345) >>> 0;
  const next = (): number => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  return {
    pick: (from) => from[Math.floor(next() * from.length)]!,
    int: (a, b) => Math.floor(a + next() * (b - a + 1)),
    some: (share) => next() < share,
  };
}

const COLORS = ["#e8432d", "#2d7be8", "#f2c230", "#33a35a", "#eceae4", "#16181d", "#ffffff", "#000000", "#b04ad8"];
/** What the `svg` in a random piece shows: a hole, two parts that touch, a dashed line and one that is half there. */
export const DRAWING = `<svg viewBox="0 0 60 40"><path fill="#e8432d" fill-rule="evenodd" d="M0 0H30V40H0Z M8 8H22V32H8Z"/><path fill="#2d7be8" d="M30 0C50 0 60 10 60 20S50 40 30 40Z"/>
<path fill="none" stroke="#16181d" stroke-width="3" stroke-dasharray="6 4" stroke-linecap="round" d="M4 20H56"/><circle cx="44" cy="20" r="9" fill="#ffffff" opacity=".6"/></svg>`;
/** What a clause that can be left out adds, for a third of the numbers from 0 to 100. It takes the one that is there already: the pieces of all seeds stay what they were. */
const also = (n: number, clause: (n: number) => string): string => (n % 3 === 0 ? ` ${clause((n * 37) % 101)}` : "");
/** Any of the effects that change what is there already, with values from the whole of their range. */
function randomEffect({ pick, int, some }: Dice): string {
  const chain = (value: () => string): string => (some(0.4) ? `${value()} -> ${value()}` : value());
  return pick([
    () => `gradientmap ${pick(COLORS)}, ${pick(COLORS)} ${int(20, 80)}%, ${pick(COLORS)}`,
    () => `duotone ${chain(() => `${pick(COLORS)} ${pick(COLORS)}`)}`,
    () => `threshold ${chain(() => `${int(0, 100)}%`)}`,
    () => `posterize ${int(2, 6)}`,
    () => `invert ${chain(() => `${int(0, 100)}%`)}`,
    () => `tint ${chain(() => `${pick(COLORS)} ${int(0, 100)}%`)}`,
    () => `halftone ${chain(() => `${int(0, 14)}px ${int(-90, 90)}deg`)}`,
    () => `pixelate ${chain(() => `${int(0, 40)}px`)}`,
    () => `scramble ${chain(() => `${int(1, 12)} ${int(0, 50)}px`)}${some(0.5) ? ` every ${int(1, 4)}f` : ""}`,
    () => `rgbsplit ${chain(() => `${int(-9, 9)}px ${int(-9, 9)}px`)}`,
    () => `zoomblur ${chain(() => `${int(0, 90)}%`)}`,
    () => `displace ${chain(() => `${int(0, 20)}px ${int(5, 80)}px`)}`,
    () => `grit ${chain(() => { const share = int(0, 100); return `${share}%${also(share, (n) => `${n / 8}px`)}`; })}`,
    () => `reflect ${chain(() => `${int(0, 40)}px ${int(0, 100)}% ${int(0, 100)}%`)}`,
  ])();
}
/** A pattern, or one that turns into another of its kind. Not finer than a few pixels: then it is a grey, and nothing could go wrong with it. */
function randomPattern({ pick, int, some }: Dice): string {
  const [ground, marks] = [pick(COLORS), some(0.2) ? `alpha(${pick(COLORS)}, ${int(0, 100)}%)` : pick(COLORS)];
  const one = pick([
    () => `rings(${ground}, ${marks}, gap=${int(4, 60)}px, width=${int(0, 100)}%, phase=${int(-9, 9) / 4}, x=${int(0, 100)}%)`,
    () => `burst(${ground}, ${marks}, rays=${int(1, 40)}, turn=${int(-90, 90)}deg, y=${int(0, 100)}%)`,
    () => `dots(${ground}, ${marks}, gap=${int(4, 40)}px, size=${int(0, 150)}%, angle=${int(-90, 90)}deg, fade=${int(0, 100)}%)`,
    () => `stripes(${ground}, ${marks}, gap=${int(4, 60)}px, width=${int(0, 100)}%, angle=${int(-90, 90)}deg, phase=${int(-9, 9) / 4})`,
    () => `grid(${ground}, ${marks}, gap=${int(6, 60)}px, width=${int(1, 9)}px)`,
    () => `checker(${ground}, ${marks}, size=${int(4, 60)}px)`,
    () => `paper(${ground}, amount=${int(0, 100)}%)`,
    () => `noise(${ground}, ${marks}, size=${int(5, 120)}px, phase=${int(-9, 9) / 4})`,
  ]);
  return some(0.4) ? `${one()} -> ${one()}` : one();
}
const indented = (lines: readonly string[]): string[] => lines.map((line) => `  ${line}`);
/** The lines that leave a group what it is: things that are drawn each by themselves, and may have a mask from outside. Any other makes a picture of it. */
const LOOSE = /^(pos|pin|scale|rotate|tilt|opacity|turn|echo|(in|out) (fade|rise|left|pop|flip|scatter)) /;
/** The names of the masks that these lines ask for, at every depth. */
const masksIn = (lines: readonly string[]): string[] => lines.flatMap((line) => /^ *mask (\w+)/.exec(line)?.[1] ?? []);

/**
 * How something comes and goes, and for a text how its letters do: nothing at all for most. `d` is a dice of its own, so that
 * the rest of a piece is what it would be without. All of it is on its way for about `length` frames from the start on, and the
 * same number up to the end. `never` has the ways that would make two things of what a test holds for one: a `flip` leaves
 * the plane, by letter also that of the text it is in, and what `scatter` and `decode` do is another thing for every element.
 */
function comings({ pick, int, some }: Dice, kind: string, length: number, never: readonly string[] = []): string[] {
  const isText = kind === "text";
  const outlined = !["group", "flat", "panel", "row", "ring", "pixels"].includes(kind);
  const unit = pick(["letter", "letter", "word", "line"]);
  const move = (way: string, by: string): string => {
    const name = pick(["fade", "rise", "left", "pop", "focus", "flip", "scatter", "cover", "cover", "uncover", "wipe", "wipe", "wipe", ...(outlined ? ["draw", "draw"] : [])].filter((way) => !never.includes(way)));
    const args = name === "cover" || name === "uncover" ? ` ${pick(COLORS)}` : name === "wipe" ? ` ${int(0, 359)}deg` : "";
    return `${way} ${name}${args} ${int(Math.ceil(length / 2), length)}f${never.includes(`${name} by`) ? "" : by}`;
  };
  const by = (): string => (isText && some(0.6) ? ` by ${unit}${some(0.6) ? ` stagger ${int(1, 2)}f` : ""}` : "");
  const lines: string[] = [];
  if (some(0.3)) lines.push(move("in", by()));
  if (some(0.2)) lines.push(move("out", by()));
  if (isText && unit === "letter" && some(0.2)) {
    const said = pick([`type ${int(1, 3)}f cursor ${pick(["bar", "block"])}`, `decode ${int(4, 10)}f stagger 1f`]);
    if (!never.some((way) => said.startsWith(way))) lines.push(said);
  }
  return lines;
}

/**
 * A second of moving things at 30 fps: panels, flat groups and plain ones up to
 * four deep, rows and rings of things, with shapes and texts in them, patterns, lines that are bent and tapered, pictures in
 * rows, drawings, what goes round some of them, what comes and goes, masks, blend modes, shadows, glows, other effects,
 * blurs, echoes and a camera that may have some of it out of focus. One that does not make sense
 * together does not compile, and is left out: there are few of them.
 */
export function randomPiece(seed: number, width: number, height: number): string {
  const chances = dice(seed);
  const { pick, int, some } = chances;
  const coming = dice(seed + 70_000);
  /** A value that stays, or a chain to another one. */
  const chain = (value: () => string): string => (some(0.45) ? `${value()} -> ${value()}${some(0.4) ? ` over ${int(3, 20)}f` : ""}` : value());
  const percent = (a: number, b: number) => (): string => `${int(a, b)}%`;
  const two = (a: number, b: number) => (): string => `${int(-a, a)}deg ${int(-b, b)}deg`;

  const camera: string[] = [];
  if (some(0.4)) camera.push(`look ${chain(() => `${int(width * 0.2, width * 0.8)}px ${int(height * 0.2, height * 0.8)}px`)}`);
  if (some(0.3)) camera.push(`zoom ${chain(percent(60, 260))}`);
  if (some(0.3)) camera.push(`orbit ${chain(two(40, 30))}`);
  if (some(0.2)) camera.push(`roll ${chain(() => `${int(-30, 30)}deg`)}`);
  if (some(0.35)) camera.push(`dof ${chain(() => `${int(0, 30)}px`)}`);
  // What is done to the frame. Its fringes, its grain and its mirror image are no effects like the others: the finish has the ones, and a frame has no edge for the others.
  const onFrame = some(0.25) ? randomEffect(chances) : "";
  if (!/^(rgbsplit|grit|reflect|$)/.test(onFrame)) camera.push(onFrame);

  let names = 0;
  // Every copy is a picture of its own while something in it moves, and one that is blown up nine times over takes tens of megabytes.
  let trails = 3;
  const things = (depth: number, masks: readonly string[]): string[] => {
    const known = [...masks];
    const lines: string[] = [];
    for (let left = depth === 0 ? int(2, 4) : int(1, 3); left > 0; left--) {
      const kind = pick(depth < 3 ? ["rect", "ellipse", "star", "text", "burst", "pixels", "svg", "panel", "panel", "group", "flat", "row", "ring"] : ["rect", "ellipse", "star", "text", "burst", "pixels", "svg"]);
      const name = `n${++names}`;
      const radius = some(0.4) ? ` radius ${int(1, 30)}` : "";
      const head = {
        rect: `rect ${int(10, 150)} ${int(10, 110)}${radius}`, ellipse: `ellipse ${int(10, 150)} ${int(10, 110)}`, star: `star ${int(4, 8)} ${int(10, 70)} ${int(4, 40)}`,
        text: `text "${pick(["Ab", "HELLO", "slow down", "x\\ny"])}"`, burst: `burst ${int(1, 12)} ${int(0, 30)} ${int(10, 70)}`, pixels: `pixels ${int(3, 20)}`, svg: `svg drawing ${int(20, 180)}`, panel: `panel ${int(30, 200)} ${int(30, 130)}${radius}`, group: "group", flat: "group",
        row: `row gap ${int(-20, 30)}px`, ring: `ring ${int(10, 80)}px face ${pick(["up", "out", "camera"])}`,
      }[kind]!;
      const own: string[] = [];
      const deep = some(0.3);
      if (left > 1 && some(0.12)) own.push(`pin ${pick(["top left", "bottom right", "left"])} ${int(0, 40)}px${some(0.5) ? ` -> ${int(0, 90)}px` : ""}`);
      else own.push(`pos ${chain(() => `${depth > 0 ? int(-60, 60) : int(10, width - 10)}px ${depth > 0 ? int(-40, 40) : int(10, height - 10)}px${deep ? ` ${int(-60, 160)}px` : ""}`)}`);
      if (some(0.4)) own.push(`scale ${chain(some(0.5) ? percent(20, 160) : percent(200, 900))}`);
      if (some(0.35)) own.push(`rotate ${chain(() => `${int(-180, 180)}deg`)}`);
      if (some(0.35)) own.push(`tilt ${chain(two(75, 75))}`);
      if (some(0.35)) own.push(`opacity ${chain(percent(0, 100))}`);
      if (some(0.2)) own.push(`blend ${pick(["add", "screen", "multiply"])}`);
      if (kind === "text") own.push(`size ${int(12, 60)}px`, `color ${some(0.25) ? randomPattern(chances) : pick(COLORS)}`);
      else if (kind === "pixels") own.push(`fill ${chain(() => pick(COLORS))}`, `key a ${pick(COLORS)}, b alpha(${pick(COLORS)}, ${pick([40, 100])}%)`, ...["#a.b#", "ab#a", ".##ab"].slice(int(0, 2)).map((row) => `row "${row}"`));
      else if (kind === "svg") own.push(...(some(0.4) ? [`fill ${chain(() => pick(COLORS))}`] : []), ...(some(0.3) ? [`trim ${chain(() => `0% ${int(20, 100)}%`)}`] : []));
      else if (kind === "burst") own.push(`stroke ${pick(COLORS)} ${int(1, 9)}px`, `trim ${chain(() => `0% ${int(20, 100)}%`)}`);
      else if (kind === "flat") own.push("flat on");
      else if (kind === "ring") own.push(`turn ${chain(() => `${int(-180, 180)}deg`)}`);
      else if (kind !== "group" && kind !== "row") {
        if (some(0.25)) own.push(`fill ${randomPattern(chances)}`);
        else own.push(`fill ${some(0.25) ? `linear(${pick(COLORS)}, alpha(${pick(COLORS)}, ${int(0, 100)}%), ${int(0, 360)}deg)` : chain(() => pick(COLORS))}`);
        if (some(0.3)) own.push(`stroke ${pick(COLORS)} ${int(1, 9)}px`);
        if (kind === "panel" && some(0.3)) own.push(`size ${int(30, 200)}px ${int(30, 130)}px -> ${int(30, 200)}px ${int(30, 130)}px`);
        if (kind === "panel" && some(0.15)) own.push("clip off");
      }
      if (["rect", "ellipse", "star", "text", "burst", "svg"].includes(kind) && some(0.25)) own.push(pick([`wobble ${int(1, 9)}px ${int(20, 120)}px${some(0.6) ? ` every ${int(1, 6)}f` : ""}`, `taper ${int(0, 60)}% ${int(0, 60)}%`, `cap ${pick(["round", "square"])}`]));
      if (kind === "svg" && some(0.4)) {
        own.push(`each path${some(0.7) ? ` stagger ${int(1, 5)}f` : ""}:`, ...indented([`pos ${chain(() => `${int(-30, 30)}px ${int(-30, 30)}px`)}`, `rotate ${chain(() => `${int(-90, 90)}deg`)}`, ...(some(0.5) ? [`opacity ${chain(percent(0, 100))}`] : []), ...(some(0.4) ? [`fill ${chain(() => pick(COLORS))}`] : [])]));
      }
      if (some(0.3)) own.push(`shadow ${chain(() => `${pick(["black", "alpha(black, 50%)", "#2d7be8"])} ${int(0, 20)}px ${int(-12, 12)}px ${int(-12, 12)}px`)}`);
      if (some(0.25)) {
        const color = some(0.5) ? ` ${pick(COLORS)}` : "";
        own.push(`glow ${chain(() => `${int(0, 40)}px ${int(30, 150)}%${color}`)}`);
      }
      if (some(0.35)) {
        const [first, second] = [randomEffect(chances), randomEffect(chances)];
        own.push(first);
        // One kind can only be there once.
        if (some(0.5) && second.split(" ")[0] !== first.split(" ")[0]) own.push(second);
      }
      if (some(0.25)) own.push(`blur ${chain(() => `${int(0, 14)}px`)}`);
      const copies = some(0.15) ? int(1, 3) : 0;
      if (copies > 0 && copies <= trails) {
        trails -= copies;
        const [apart, lost] = [int(1, 5), int(0, 100)];
        own.push(`echo ${copies} every ${apart}f fade ${lost}%${also(lost, (n) => `taper ${n}%`)}`);
      }
      if (known.length > 0 && some(0.3)) own.push(`mask ${pick(known)}${some(0.4) ? " invert" : ""}`);
      // How much of an outline is drawn is said once.
      own.push(...comings(coming, kind, 12, own.some((line) => line.startsWith("trim ")) ? ["draw"] : []));
      const outer = own.every((line) => LOOSE.test(line)) ? known : [];
      const inside = ["panel", "flat", "group", "row", "ring"].includes(kind) ? things(depth + 1, outer) : [];
      own.push(...inside);
      lines.push(`${head}:  #${name}`, ...indented(own));
      if (some(0.12)) lines.push(`rect around ${name} ${int(-4, 20)}px radius ${int(0, 12)}:`, ...indented(["fill none", `stroke ${pick(COLORS)} ${int(1, 5)}px`]));
      // Something that may be the mask of what comes after it. A group that is one is a picture as well.
      if (some(0.25) && !masksIn(inside).some((mask) => outer.includes(mask))) known.push(name);
    }
    return lines;
  };
  return [`project "random" ${width}x${height} @30`, 'svg drawing = "drawing.svg"', `bg ${some(0.2) ? randomPattern(chances) : pick(COLORS)}`, "scene a for 30f:", ...indented([...camera, ...things(0, [])]), ""].join("\n");
}

/** Two of those as the scenes of one piece, each with a finish of its own now and then, a transition from the one to the other that takes `length` frames, and something that stands outside of both. The second scene begins at frame 30 - `length`. */
export function randomCut(seed: number, width: number, height: number): { text: string; length: number } {
  const { pick, int, some } = dice(seed + 30_000);
  const colors = (): string => Array.from({ length: int(1, 5) }, () => pick(COLORS)).join(", ");
  const length = int(1, 14);
  const finish = (): string[] => [
    ...(some(0.3) ? [`exposure ${int(-15, 10) / 10}`] : []), ...(some(0.2) ? [`saturation ${int(0, 150)}%`] : []), ...(some(0.2) ? [`vignette ${int(10, 80)}%`] : []), ...(some(0.2) ? [`rgbsplit ${int(1, 6)}px`] : []), ...(some(0.2) ? [`grain ${int(2, 20)}%`] : []),
  ];
  const [one, two] = [randomPiece(seed, width, height), randomPiece(seed + 400, width, height).replace(/\bn(\d+)\b/g, "m$1")].map((text) => text.trimEnd().split("\n")) as [string[], string[]];
  const [project, drawing, ground, scene, ...first] = one as [string, string, string, string, ...string[]];
  const way = pick(["fade", `blur ${int(2, 60)}px`, `wipe ${int(-180, 180)}deg`, "zoom", `glow ${pick(COLORS)}`, `scramble rows ${int(1, 20)}`, `scramble bars ${colors()}`, `blocks ${colors()}`]);
  const around = some(0.6) ? [`rect ${int(20, 120)} ${int(10, 60)}:`, ...indented([`pos ${int(10, width - 10)}px ${int(10, height - 10)}px`, `fill ${pick(COLORS)}`, `opacity ${int(30, 100)}%`, "zindex 3", ...(some(0.7) ? ["fixed on"] : []), ...(some(0.3) ? ["echo 2 every 3f"] : [])])] : [];
  const kind = way.split(" ")[0]!;
  const text = [
    project, drawing, ground, ...around, scene, ...indented(finish()), ...first,
    `scene b for 30f transition ${kind === "scramble" ? `scramble ${some(0.5) ? "0deg " : ""}${length}f${way.slice(8)}` : `${way} ${length}f`}:`, ...indented([two[2]!, ...finish()]), ...two.slice(4), "",
  ].join("\n");
  return { text, length };
}

/** A few shapes and texts that lie in one plane, in a group that is turned, tilted and near or far: once as a plain group, and once pressed flat. The frame to look at is the third: some of them are still on their way in, or on their way out already. */
export function randomPlane(seed: number): { plain: string; flat: string } {
  const { pick, int, some } = dice(seed);
  const coming = dice(seed + 70_000);
  const camera: string[] = [];
  if (some(0.5)) camera.push(`look ${int(60, 180)}px ${int(30, 100)}px`);
  if (some(0.4)) camera.push(`zoom ${int(60, 400)}%`);
  if (some(0.4)) camera.push(`orbit ${int(-50, 50)}deg ${int(-40, 40)}deg`);
  if (some(0.3)) camera.push(`roll ${int(-40, 40)}deg`);
  const group = [`pos ${int(40, 200)}px ${int(20, 120)}px${some(0.4) ? ` ${int(-200, 300)}px` : ""}`];
  if (some(0.6)) group.push(`tilt ${int(-70, 70)}deg ${int(-70, 70)}deg`);
  if (some(0.5)) group.push(`rotate ${int(-180, 180)}deg`);
  if (some(0.6)) group.push(`scale ${pick([int(20, 100), int(100, 300), int(300, 900)])}%`);
  const inside = Array.from({ length: int(2, 5) }, () => {
    const text = some(0.25);
    // Thin outlines. One that is wider than the curve under it is something else at each size to the browser's canvas itself: it draws no two alike.
    const own = [`pos ${int(-70, 70)}px ${int(-50, 50)}px`, ...(text ? [`size ${int(14, 50)}px`, `color ${pick(COLORS)}`] : [`fill ${pick(COLORS)}`, `stroke ${pick(COLORS)} ${int(1, 3)}px`])];
    if (some(0.4)) own.push(`rotate ${int(-90, 90)}deg`);
    if (some(0.3)) own.push(`scale ${int(40, 250)}%`);
    if (some(0.3)) own.push(`opacity ${int(20, 100)}%`);
    own.push(...comings(coming, text ? "text" : "rect", 4, ["flip"]));
    return [`${text ? `text "${pick(["Ab", "HELLO"])}"` : `${pick(["rect", "ellipse"])} ${int(10, 120)} ${int(10, 80)}`}:`, ...indented(own)];
  }).flat();
  const script = (more: string[]): string => ['project "plane" 240x136 @30', "bg #26282c", "scene a for 5f:", ...indented([...camera, "group:", ...indented([...group, ...more, ...inside])]), ""].join("\n");
  return { plain: script([]), flat: script(["flat on"]) };
}

/** Things that stand and lie about in the space of one group, seen by a camera that may move: once as they are, and once as a picture of the group, which a blur makes of it even when it is one of nothing. */
export function randomGroup(seed: number): { plain: string; picture: string } {
  const { pick, int, some } = dice(seed);
  const coming = dice(seed + 70_000);
  const chain = (value: () => string): string => (some(0.4) ? `${value()} -> ${value()}` : value());
  const camera: string[] = [];
  if (some(0.4)) camera.push(`look ${chain(() => `${int(60, 180)}px ${int(30, 100)}px`)}`);
  if (some(0.4)) camera.push(`zoom ${chain(() => `${int(60, 300)}%`)}`);
  if (some(0.5)) camera.push(`orbit ${chain(() => `${int(-50, 50)}deg ${int(-40, 40)}deg`)}`);
  const group = [`pos ${chain(() => `${int(60, 180)}px ${int(30, 100)}px ${int(-60, 100)}px`)}`];
  if (some(0.5)) group.push(`tilt ${chain(() => `${int(-60, 60)}deg ${int(-60, 60)}deg`)}`);
  if (some(0.4)) group.push(`rotate ${chain(() => `${int(-180, 180)}deg`)}`);
  if (some(0.5)) group.push(`scale ${chain(() => `${pick([int(40, 100), int(100, 300)])}%`)}`);
  // One behind the other, far enough apart that it is always clear which is in front.
  const inside = Array.from({ length: int(1, 3) }, (_, i) => {
    const text = some(0.3);
    const own = [`pos ${int(-50, 50)}px ${int(-40, 40)}px ${-90 * i}px`, ...(text ? [`size ${int(20, 60)}px`, `color ${pick(COLORS)}`] : [`fill ${pick(COLORS)}`, `stroke ${pick(COLORS)} ${int(1, 9)}px`])];
    if (some(0.6)) own.push(`tilt ${chain(() => `${int(-35, 35)}deg ${int(-35, 35)}deg`)}`);
    if (some(0.4)) own.push(`rotate ${chain(() => `${int(-90, 90)}deg`)}`);
    own.push(...comings(coming, text ? "text" : "rect", 10));
    return [`${text ? `text "${pick(["Ab", "HELLO"])}"` : `${pick(["rect", "ellipse"])} ${int(20, 110)} ${int(20, 80)}`}:`, ...indented(own)];
  }).flat();
  const script = (more: string[]): string => ['project "group" 240x136 @30', "bg #26282c", "scene a for 12f:", ...indented([...camera, "group:", ...indented([...group, ...more, ...inside])]), ""].join("\n");
  return { plain: script([]), picture: script(["blur 0px"]) };
}

/** Something that adds its light to a black frame: once by itself, and once as two halves, what a mask shows of it and what it hides. The frame to look at is the seventh, in which most of them move. */
export function randomMask(seed: number): { whole: string; halves: string } {
  const chances = dice(seed);
  const { pick, int, some } = chances;
  const coming = dice(seed + 70_000);
  const thing = (mask: boolean): { head: string; own: string[] } => {
    const kind = pick(["rect", "ellipse", "text", "panel", "flat", "group"]);
    const deep = some(0.3);
    const place = (): string => `${int(40, 200)}px ${int(20, 110)}px${deep ? ` ${int(-80, 200)}px` : ""}`;
    const own = [`pos ${place()}${some(0.6) ? ` -> ${place()}` : ""}`];
    if (some(0.4)) own.push(`tilt ${int(-60, 60)}deg ${int(-60, 60)}deg`);
    if (some(0.4)) own.push(`rotate ${int(-90, 90)}deg -> ${int(-90, 90)}deg`);
    if (some(0.4)) own.push(`scale ${int(30, 100)}% -> ${int(100, 400)}%`);
    if (some(0.3)) own.push(`opacity ${int(20, 100)}%`);
    if (some(0.3)) own.push(randomEffect(chances));
    if (some(0.3)) own.push(`blur ${int(1, 14)}px`);
    if (!mask && some(0.3)) own.push(`shadow #6090d0 ${int(0, 20)}px ${int(-10, 10)}px 8px`);
    if (kind === "text") own.push(`size ${int(30, 60)}px`, "color #b0d040");
    else if (kind === "panel") own.push("fill linear(#803020, #2040a0, 30deg)", "stroke #40a040 5px", "ellipse 60 60:", "  fill #60a0c0", "  pos 30px 10px");
    // A group that is masked is pressed flat for it, so it is flat without a mask as well.
    else if (kind === "flat" || kind === "group") own.push(...(kind === "flat" || !mask ? ["flat on"] : []), "rect 90 60:", "  fill #7060a0", `  pos -20px 0px ${int(-30, 30)}px`, "ellipse 60 90:", "  fill alpha(#a08030, 60%)", "  pos 20px 0px");
    else own.push(some(0.4) ? `fill ${randomPattern(chances)}` : "fill #a06040");
    own.push(...comings(coming, kind, 10, ["flip by", "scatter", "decode"]));
    return { head: kind === "text" ? 'text "HELLO"' : kind === "flat" || kind === "group" ? "group" : `${kind} ${int(40, 180)} ${int(30, 110)}`, own };
  };
  const camera: string[] = [];
  if (some(0.4)) camera.push(`look ${int(60, 180)}px ${int(40, 100)}px -> ${int(60, 180)}px ${int(40, 100)}px`);
  if (some(0.3)) camera.push(`orbit ${int(-40, 40)}deg ${int(-30, 30)}deg`);
  if (some(0.3)) camera.push(`zoom ${int(60, 300)}%`);
  const [layer, mask] = [thing(false), thing(true)];
  const block = ({ head, own }: { head: string; own: string[] }, name: string, more: string[]): string[] => [`${head}:${name}`, ...indented([...own, ...more])];
  const script = (blocks: string[]): string => ['project "mask" 240x136 @30', "bg black", "scene a for 12f:", ...indented([...camera, ...blocks]), ""].join("\n");
  return {
    whole: script(block(layer, "", ["blend add"])),
    halves: script([...block(mask, "  #m", []), ...block(layer, "", ["blend add", "mask m"]), ...block(layer, "", ["blend add", "mask m invert"])]),
  };
}
