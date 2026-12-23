# Milestone 2, Part 1: Groundwork for the Motion Toolkit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `.vs` file can calculate, define parts, make copies and time them against each other; text is drawn from outlines the compiler placed; groups can be drawn as one clipped picture; and blur, focus, shadow and glow run on the GPU.

**Architecture:** An expansion stage between the parser and the compiler turns calculations, parts and copies into the plain tree the compiler already reads. The timeline (version 3) gives each scene its own camera, finish and colours and carries letter outlines. A frame recipe becomes a picture that can hold pictures, and the engine draws the inner ones into pooled targets with the same code as the frame.

**Tech Stack:** as in Milestone 1, plus `fontkit` 3.1.1 (MIT) and `clipper-lib` 6.4.2 (BSL-1.0), both used at compile time only.

**Spec:** `docs/superpowers/specs/2026-12-21-motion-toolkit-design.md` ("the design"; section numbers below are its). The four studies (now finished, as `examples/{cards,type,scramble,pop}`) use its language for what the references do; they are the acceptance test of the milestone, so a task that adds syntax makes sure that their lines with it parse. It extends `2026-12-20-videoscript-design.md`. The numbers behind the defaults are in `docs/research/references/timings.md`.

## Global Constraints

- Everything under "Global Constraints" in `2026-12-20-m1-graphics-engine-core.md` still holds: Windows 11, Node `>=22`, MIT, no GPL, no committed media, original content only, deterministic output, one renderer for preview, board and export, no emoji or icon fonts, `127.0.0.1` only.
- `@videoscript/lang` stays free of Node APIs and of runtime dependencies. Fontkit and Clipper are imported only below `packages/lang/src/fonts/`, which is its own entry, `@videoscript/lang/fonts`. The engine and the editor never import it.
- Exact dependency versions: `fontkit` 3.1.1, `clipper-lib` 6.4.2.
- A statement copied by a loop or a part keeps the line it was written on, in every diagnostic, in `vs explain` and in the editor.
- Every new statement and property is known to the parser, `vs fmt` (which prints it canonically and never loses it), `vs explain` and the diagnostics' suggestions in the same task that adds it.
- A script from Milestone 1 still compiles. What it looks like changes only where the design says so: colours mix in OKLab, text may move by up to half a pixel.
- No test is weakened. A golden image is replaced only when the design changed the picture, and the old and the new one are looked at side by side first.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. **Characters a font does not have** (an emoji, Chinese, an arrow in Anton) and right-to-left text: the piece compiles, `W406` names the characters, and nothing is drawn as an empty box without being told. Test in Task 7.
2. **Runaway scripts:** `repeat 100000`, repeats inside repeats, a part that uses itself, a file that includes itself, `every 0.1f` over a minute: each ends in one clear error in under a second. Tests in Tasks 4 and 5.
3. **One mistake in a part that is used thirty times** gives one diagnostic, on the part's own line. Test in Task 4.
4. **A picture at an awkward size:** a panel that shrinks to nothing (R5's last move), one that fills the screen at zoom 400%, one behind the camera, and one inside another inside another. Nothing is drawn wrong and no texture is larger than 4096 px. Test in Task 8.
5. **Empty and odd texts:** `""`, only spaces, one letter, a line break at the end, `wrap` narrower than the longest word, `fit` on an empty text: no `NaN` in the timeline and no crash. Test in Task 7.

## All of Milestone 2

Part 1 is this file. Part 2 is `2026-12-22-m2-part2-toolkit.md`, written when Tasks 1 and 2 were merged.

| Part | Task | Runs with |
|---|---|---|
| 1 | 1 Split the parser and the compiler | alone |
| 1 | 2 Timeline 3 and what the recipe reads from it | alone |
| 1 | 3 Calculations · 4 Parts and copies · 5 Time · 6 Colour that changes | language stream, in this order |
| 1 | 7 Text from outlines | text stream |
| 1 | 8 One picture: panel, flat, mask · 9 Blur, focus, shadow, glow | engine stream, in this order |
| 2 | 10 Letters, words and lines, moves in `em:` · 11 Ready-made moves, typing, decoding, counting | after 5 and 7 |
| 2 | 12 Layouts, `pin`, `around` and `under` | after 7 and 8 |
| 2 | 13 Treatments and displacements · 14 Patterns · 15 Echo and reflection | after 9 |
| 2 | 16 Lines: caps, taper, wobble, burst, SVG, pixels | after 7 |
| 2 | 17 Space and scenes: places by name, `fixed`, `zindex`, transitions | after 6 and 8 |
| 2 | 18 `expect` | after 11 |
| 2 | 19 Ranges, drafts, single frames, and the MCP server | after 2 |
| 2 | 20 The four studies, finished, and the skill that teaches from them · 21 The two demos · 22 Speed, review, close | last |

**Notes for Part 2, from building Part 1**

- Task 17: the storyboard has to see a `fixed` layer with the camera at rest (`see`, `isSeen` and `groundOf` in `board/moves.ts`, `isSeen` in `board.ts`, `looksTheSame` in `board/frames.ts`). While two scenes overlap in a transition, `sceneAt` gives the first of them; the second's layers need the second's camera.

Two streams never edit the same function. `timeline/recipe.ts` belongs to Task 2, then to the engine stream; the language stream only writes the timeline fields that Task 2 defines.

---

### Task 1: Split the parser and the compiler

Both files have grown to where a change in one place is hard to judge (786 and 1,844 lines), and every task below adds to them. No behaviour changes.

**Files:**
- Create: `packages/lang/src/syntax/parse/cursor.ts` (tokens, failing, ids, comments), `parse/values.ts` (values, tuples, gradients, scalars, times), `parse/statements.ts` (top level and scene statements), `parse/elements.ts` (element headers, properties, flash)
- Create: `packages/lang/src/compile/names.ts` additions or `compile/scope.ts` (declarations, ids, palette, sources), `compile/values.ts`, `compile/times.ts`, `compile/motion.ts` (chains, keys, tracks), `compile/elements.ts`, `compile/piece.ts` (scenes, camera, finish, flash, audio)
- Create: `packages/lang/src/testing.ts`
- Modify: `packages/lang/src/syntax/parser.ts`, `packages/lang/src/compile/compile.ts` (what is left: blocks and `parse`; `run`, `compile`, `compileParsed`, `collectRefs`)

**Interfaces:**
- Produces: `testing.ts` with `compileOk(text: string, over?: Partial<CompileInput>): Timeline` (throws with the formatted diagnostics when there are errors) and `codesOf(text: string, over?: Partial<CompileInput>): string[]` (each as `"E110 3:12"`). Not exported from the package's index.
- The public exports of `@videoscript/lang` do not change.

- [x] **Step 1:** Write down the timelines of `tests/fixtures/mini.vs` and `examples/m1-cards/cards.vs` and the full test count (`npx vitest run packages/lang tests/skill.test.ts`) before touching anything.
- [x] **Step 2:** Move the code. Classes may be layered (`Cursor` → `Values` → `Statements` → `Parser`) or composed; no method changes what it does.
- [x] **Step 3:** Run the same tests. Expected: the same count, all passing, no existing test file changed; both timelines byte-identical; `wc -l` shows no non-test file in `syntax/` or `compile/` above 600 lines.
- [x] **Step 4:** Commit.

**As built:** the classes are layered. Parser: `Cursor` → `Values` → `Elements` → `Statements` → `Parser`. Compiler: `Declarations` (in `scope.ts`) → `Values` → `Times` → `Motions` → `Elements` → `Piece` → `Compiler`. The largest file has 395 lines. Old and new compiler gave the same answer for about 67,000 scripts, good and broken.

### Task 2: Timeline 3 and what the recipe reads from it

**Files:**
- Modify: `packages/lang/src/timeline/ir.ts`, `timeline/recipe.ts`, `timeline/tracks.ts`, `timeline/order.ts`, `compile/piece.ts`, `board.ts`, `explain.ts`, and every reader of a `Timeline` in `packages/engine`, `packages/media`, `packages/editor` and `tests/browser/helpers.ts`
- Create: `packages/lang/src/timeline/placement.ts` (a layer's own transform at a time)
- Test: `packages/lang/src/timeline/placement.test.ts`, additions to `tracks.test.ts` and `recipe.test.ts`, `packages/lang/src/compile/scenes.test.ts`

**Interfaces:**
- Produces the types of the design's section 12 in `ir.ts`, with these exceptions: `ColorTrack` and `Color` names arrive in Task 6 and `glyphs` in Task 7; `Layer.text` stays until Task 7. New `Layer` fields are always present: `of: null, words: string | null, slot: null, clip: false, flat: false, mask: null, effects: [], step: null, fixed: false, z: 0`.
- `type Slot = { x: number; y: number; z: number; rotate: number } | { ring: number; face: "up" | "out" | "camera" }` (`ring` is the child's angle in degrees, clockwise from the right).
- `evalTrack` and `evalTrackFrom` keep their signatures and understand `curve` and `moves`.
- `placement(tl: Timeline, layer: Layer, at: number, from: number): Mat4`: slot, then position + offsets, turns + offsets, scale × offset.
- `cameraAt(tl: Timeline, frame: number, scene?: SceneInfo): { eye: Vec3; viewProj: Mat4 }`; without `scene` it is the scene the frame belongs to.
- `DrawLayer.fixed: boolean`: the engine draws it with the camera a piece has when nothing is set.
- Draw order: `z` first, then (within a `z`) layers that are not fixed, then fixed ones, and inside each of those the plane rule. Layers with the same `of` are ordered as one item unless one of them leaves the others' plane.

- [x] **Step 1: Write the failing tests**

```ts
// scenes.test.ts
const two = `project "t" 100x100 @10
zoom 120%
scene a for 1s:
  rect 10 10
  zoom 100% -> 200% ease linear
scene b for 1s:
  look 10px 20px
`;
it("keeps a scene's camera with the scene", () => {
  const tl = compileOk(two);
  expect(tl.version).toBe(3);
  expect(tl.camera.tracks).toEqual({ zoom: { keys: [{ f: 0, v: 1.2 }] } });
  expect(tl.scenes[0]!.camera.zoom!.keys.map((k) => [k.f, k.v])).toEqual([[0, 1], [10, 2]]);
  expect(tl.scenes[1]!.camera.zoom).toBeUndefined();          // so the piece's own 120% holds
});
it("does not blur across a cut", () => {
  const { camera } = frameRecipe(compileOk(two), 10);
  expect(camera.open).toEqual(camera.viewProj);
  expect(camera.close).toEqual(camera.viewProj);
});
it("lets a scene set what the piece animates", () => expect(codesOf(`project "t" 100x100 @10\nzoom 100% -> 120%\nscene a for 1s:\n  zoom 90%\n`)).toEqual([]));

// placement.test.ts: `box(over, tracks)` is a 10x10 rect at 50,50 in a 100x100 piece at 10 fps
it("adds offsets to a layer's own place, turn and size", () => {
  const plain = place(box({}, { posX: 55, posY: 47, rotate: 30, scaleX: 3, scaleY: 3 }), 0);
  expect(place(box({}, { posX: 50, posY: 50, rotate: 10, scaleX: 1.5, scaleY: 1.5, dx: 5, dy: -3, dRotate: 20, dScale: 2 }), 0)).toEqual(plain);
});
it("moves a stepped layer in steps, without blur", () => {
  const stepped = box({ step: 5, motionBlur: true }, { posX: ramp(0, 0, 10, 100) });
  expect([0, 4, 5, 9].map((f) => drawn(stepped, f).model[12]! + 5)).toEqual([0, 0, 50, 50]);
  expect(drawn(stepped, 7).open).toEqual(drawn(stepped, 7).model);
});
it("puts a child on its parent's ring", () => {
  // ring of radius 100 turned by 90 degrees, child at angle 0: straight below the middle
  expect(ringChild({ ring: 0, face: "up" }, { radius: 100, turn: 90 }).position).toEqual([50, 150, 0]);
});
it("draws a higher z later whatever its depth", () => expect(orderOf([box({ id: "near", z: 0 }), box({ id: "far", z: 1 }, { posZ: 500 })])).toEqual(["near", "far"]));

// tracks.test.ts
it("reads a track through a curve", () => {
  const t: Track = { keys: [{ f: 0, v: 0 }, { f: 10, v: 1 }], curve: { at: [0, 0.5, 1], v: [0, 100, 0] } };
  expect([0, 5, 10].map((f) => evalTrack(t, f, 0))).toEqual([0, 100, 0]);
  expect(evalTrack(t, 2.5, 0)).toBeGreaterThan(50);            // a spline, not a straight line
});
it("adds a sway", () => {
  const t: Track = { keys: [{ f: 0, v: 7 }], moves: [{ kind: "sway", amount: 10, period: 8, from: 0, seed: 0 }] };
  [[0, 7], [2, 17], [4, 7], [6, -3]].forEach(([f, v]) => expect(evalTrack(t, f!, 0)).toBeCloseTo(v!, 9));
});
it("adds a wiggle that is smooth, bounded and seeded", () => {
  const at = (seed: number, f: number) => evalTrack({ keys: [{ f: 0, v: 0 }], moves: [{ kind: "wiggle", amount: 10, period: 10, from: 0, seed }] }, f, 0);
  const values = Array.from({ length: 200 }, (_, f) => at(3, f));
  expect(Math.max(...values.map(Math.abs))).toBeLessThanOrEqual(10);
  expect(Math.max(...values)).toBeGreaterThan(5);
  expect(Math.max(...values.slice(1).map((v, i) => Math.abs(v - values[i]!)))).toBeLessThan(5);
  expect(Array.from({ length: 200 }, (_, f) => at(3, f))).toEqual(values);
  expect(at(4, 5)).not.toBeCloseTo(at(3, 5), 3);
});
```

- [x] **Step 2:** Run them. Expected: they fail on `version` and on missing fields.
- [x] **Step 3:** Implement. A scene's tracks hold only what the scene writes; a value without motion is one key at the scene's first frame. The keys that Milestone 1 wrote to cut the camera between scenes go away, and with them the rule that a camera property is written either at the top level or in scenes (`E305` stays for two overlapping animations in one block). Moves are read at `max(0, f - from)`; the wiggle is value noise with a smooth fade at `1 / period`, mapped to `-amount … amount`.
- [x] **Step 4:** Run `npm run build`, the whole Vitest suite, and every browser spec. Expected: all pass, no golden changed. The `flash` and `finish` specs prove that finish values still cut at a scene's edge.
- [x] **Step 5:** Commit, and push once reviewed. Streams start from this commit.

**As built.** What later tasks use:

- `timeline/camera.ts`: `sceneAt(tl, frame): SceneInfo | null` (the first scene that holds the frame), `cameraTracks(tl, scene)` and `finishTracks(tl, scene)` (the scene's own over the piece's), `cameraPose`, `cameraAtRest(tl)`, `cameraAt(tl, frame, scene?)`.
- `timeline/placement.ts`: `layerIndex(tl)` is made once for a timeline and `layersAt(tl, frame, index, scene)` once for a frame. The second answers for any layer: `alive`, `opacity`, `stepped`, `clock(layer, t)` (the time it is read at, which moves in steps for a stepped one), `box`, `local`, `world`. `placement(tl, layer, at, from)` is the layer's own place, turn and size with the offsets, **without** its slot: the slot belongs to `layersAt`, because a ring needs its parent's tracks and may need the camera.
- Track names for offsets: `dx dy dz dRotate dTiltX dTiltY` are added, `dScale dOpacity` multiply. A ring group has the tracks `radius` and `turn`.
- The engine asks `cameraOf(recipe, layer)` (`packages/engine/src/math.ts`) which camera sees a layer, never `recipe.camera` itself. `FrameRecipe.camera.rest` is the one nobody has touched, for `fixed`.
- `testing.ts` has `layerOf(id, over)`, `sceneOf(name, start, end, over)` and `timelineOf(layers, over)`. Every test that writes a timeline by hand uses them, so a new field is added there and in `tests/browser/helpers.ts` and nowhere else.

Meanings settled while building:

- A scene's step (`zoom 50% at 0.5s`) starts from the piece's value at the scene's first frame.
- For `look`, whatever a scene leaves out counts from the scene's home: its origin plus the piece's still look, or the middle of the frame. If the piece's look is animated, a scene that writes no `look` stays on that flight, and one that writes its own starts from its home.
- `E305` is left for two animations of one property in one block. A flash is the piece's, so it runs on into the next scene.
- What moves keeps its exact times, also past the scene's last frame. (Milestone 1 pulled the last key of a scene's camera to the frame of the cut.)

Compared with Milestone 1 over 14,000 compiled scripts and 417,000 frames: identical but for that last key.

### Task 3: Calculations

Design, section 1.

**Already there:** `expand/random.ts` (`new Random(seed, path)`, `next()`), with tests.

**Files:**
- Create: `packages/lang/src/syntax/parse/expressions.ts`, `packages/lang/src/expand/evaluate.ts` (values from expressions), `expand/functions.ts`, `expand/scope.ts` (names and their values), `expand/random.ts`
- Modify: `syntax/lexer.ts` (`var` tokens, `*` `/` and comparisons), `syntax/ast.ts`, `parse/values.ts`, `parse/statements.ts` and `compile/scope.ts` (`seed`), `compile/values.ts` and `compile/times.ts` (sums), `fmt.ts`, `explain.ts`, `diagnostics.ts`
- Test: `packages/lang/src/expand/evaluate.test.ts`, additions to `lexer.test.ts`, `fmt.test.ts`

Values and expressions call each other, and the parser's classes are layered. `Expressions` therefore goes below `Values` (`Cursor` → `Expressions` → `Values`), takes `hexColor` and `RESERVED` down with it, and declares the one method of `Values` it needs as `protected abstract`.

**Interfaces:**
- `ExprValue { kind: "expr"; node: ExprNode; span: Span }` is a `Value` and may stand for a `Scalar`, a `StrValue` and inside a `TimeExpr`; `ExprNode = { op: "+" | "-" | "*" | "/" | "<" | ">" | "<=" | ">=" | "==" | "!="; a: ExprNode; b: ExprNode } | { op: "neg"; a: ExprNode } | { op: "call"; name: string; args: ExprNode[] } | Value | VarValue`; `VarValue { kind: "var"; name: string; span: Span }`.
- `NumValue.more?: { value: number; unit: Unit }[]`: further parts of a sum, converted one by one where the value is used and added. No parser writes it; only `evaluate` does.
- `TimeExpr.offset` becomes `offsets: { sign: "+" | "-"; value: Scalar }[]`.
- `class Scope { constructor(parent: Scope | null, values: Record<string, Value>); get(name: string): Value | undefined }`
- `evaluate(value: Value, scope: Scope, random: Random, report: Report): Value | null` returns a value without expressions, or reports and returns null.
- `class Random { constructor(seed: number, path: string); next(): number }` in 0..1, from a 32-bit hash of the path.
- `E214` "a calculation without a result": units that cannot be added, a product of two lengths, a division by zero, a function with the wrong arguments.
- Top-level `seed N`.

- [x] **Step 1: Write the failing tests.** `at(line)` compiles the text below and returns the layer's values at rest; `codesFor(line)` and `fixed(line)` use the same text, so the line is line 5 and starts at column 5. `codesFor` returns errors only: most of these lines leave `lift` unused, which is the warning `W401 2:5`.

```ts
const text = (line: string) => `project "t" 100x100 @10\nlet lift = 10px\nscene a for 1s:\n  rect 10 10:\n    ${line}\n`;
```

```ts
it.each([
  ["rotate (3 * 30deg)", { rotate: 90 }],
  ["rotate (-(10deg + 5deg) / 3)", { rotate: -5 }],
  ["pos (50% - 40px) (100% / 4)", { posX: 10, posY: 25 }],
  ["pos (lift + 5px) max(3px, 7px)", { posX: 15, posY: 7 }],
  ["pos 10px -5px", { posX: 10, posY: -5 }],                    // two values, as before
  ["pos (10px -5px) 0px", { posX: 5, posY: 0 }],                // one sum: brackets mean arithmetic
  ["rotate if(2 > 1, 10deg, 20deg)", { rotate: 10 }],
  ["rotate pick(4, 10deg, 20deg, 30deg)", { rotate: 20 }],
  ["rotate (90deg * sin(30deg))", { rotate: 45 }],
])("reads %s", (line, want) => expect(at(line)).toMatchObject(want));

it.each([
  ["rotate 3 * 30deg", "E110 5:14"], ["rotate (10deg + 5px)", "E214 5:12"], ["rotate (1deg / 0)", "E214 5:12"],
  ["pos (10px * 10px) 0px", "E214 5:9"], ["rotate wobbly(3)", "E201 5:12"], ["rotate $i", "E201 5:12"],
])("says what is wrong with %s", (line, code) => expect(codesFor(line)).toEqual([code]));

it("offers the brackets as a fix", () => expect(fixed("rotate 3 * 30deg")).toBe("rotate (3 * 30deg)"));
it("adds beats to frames in a time", () => expect(startOf('rect 10 10 at (hit + 1b - 2f)', { tempo: 60, hit: "1s", fps: 10 })).toBe(18));
it("joins text", () => expect(wordsOf('text ("No. " + pad(3 + 1, 2))')).toBe("No. 04"));
it("gives the same random number for the same place in the piece", () => {
  const a = at("pos rand(-50px, 50px) rand(-50px, 50px)");
  expect(at("pos rand(-50px, 50px) rand(-50px, 50px)")).toEqual(a);           // the same script, the same number
  expect(a.posX).not.toBe(a.posY);                                              // two calls, two numbers
  expect(at("# a line above\n    pos rand(-50px, 50px) rand(-50px, 50px)")).toEqual(a);
});
```

- [x] **Step 2:** Run. Expected: fail with `E101` for `*`.
- [x] **Step 3:** Implement. An operator is read only between brackets; a signed number after a complete term is a subtraction there. `vs fmt` prints one space around each operator and none inside a bracket's ends.
- [x] **Step 4:** Run `npx vitest run packages/lang tests/skill.test.ts`. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use:

- Parser classes: `Cursor` → `Expressions` → `Values` → `Elements` → `Parts` → `Statements` → `Parser`.
- `evaluate(value, scope, random, report)` for a value in a statement, `evaluateGiven(…, copy)` for what is handed to a part or a list, `evaluateTime` for a point in time. All three may be called after the expansion too: a `Scope` is plain data (`parent`, `values`, `path`, `known`), so it can be handed on with statements that are worked out later.
- `FUNCTIONS` (`expand/functions.ts`) is the table of all functions, with what each takes.
- `Span.written` says where a value stands that a part, a loop or a sum has given: a span, or `null` when it is written nowhere. A fix is placed there, and only when it is safe (`correction` in `diagnostics.ts`).
- Limits: 32 brackets inside each other, 1000 operations in a line, 64 colours in one `mix`.

A point in time is not a value for a `let` (`E214`, which advises `mark`).

### Task 4: Parts and copies

Design, section 2.

**Files:**
- Create: `packages/lang/src/expand/expand.ts` (the stage), `expand/parts.ts`, `expand/copies.ts`, `expand/include.ts`, `syntax/parse/parts.ts`
- Modify: `syntax/ast.ts`, `parse/statements.ts` and `parser.ts` (`open`, which says what may hold a block), `compile/scope.ts` (`everyStatement`), `compile/compile.ts` and `pipeline.ts` (the stage runs between parsing and compiling and is remembered like the others), `node/load.ts` (reads included files), `packages/media/src/session.ts` (watches them), `fmt.ts`, `explain.ts`
- Test: `packages/lang/src/expand/expand.test.ts`, `node/load.test.ts`, `pipeline.test.ts`

**Interfaces:**
- Statements: `DefStmt { kind: "def"; name; params: { name: string; default?: Value }[]; body }`, `UseStmt { kind: "use"; name; args: { name?: string; value: Value }[]; at?; duration?; until?; body }`, `RepeatStmt { kind: "repeat"; count: Scalar | SizeValue; as?: string; stagger?; at?; duration?; body }`, `EachStmt { kind: "each"; names: string[]; items: Value[][]; stagger?; at?; duration?; body }`, `IncludeStmt { kind: "include"; path: StrValue }`.
- `expand(ast: File, includes: Record<string, File>, report: Report): File` returns a tree without any of these and without expressions. A copy's statements keep their spans; `StmtBase.copy?: string` holds the path of the copy (`dot.3`, `new`), which prefixes the ids inside.
- `Span.file?: string`: set on statements from an included file; diagnostics and `StatementInfo` use it.
- `RepeatStmt.at` and `duration`, and those of `each`, belong to each copy. The copies stand in the tree as siblings, without a group for the loop, so that a layout sees them as its children.
- `CompileInput.includes?: Record<string, string>` (path to text); `collectRefs(ast).includes: string[]`.
- `E306` a part that uses itself, `E307` a file that cannot be included (missing, or already being read).
- The parser's limit of 32 groups inside each other does not see what a part brings with it, and the recipe follows a layer through 64 parents at most. So `expand` counts the depth itself and reports more than 32 as the parser does.

- [x] **Step 1: Write the failing tests.** `piece(top, body)` is `project "t" 100x100 @10`, then `top`, then `scene a for 1s:` with `body` indented by two.

```ts
const chip = `def chip(label, tint = white):
  rect 60 20:  #plate
    fill tint
  text label
`;
it("makes a group of a part", () => {
  const tl = compileOk(piece(chip, `use chip("New", tint=red) at 5f:  #new\n    pos 10px 20px`));
  expect(tl.layers.map((l) => [l.kind, l.parent])).toEqual([["group", null], ["shape", "new"], ["text", "new"]]);
  expect(tl.layers.slice(0, 2).map((l) => l.id)).toEqual(["new", "new.plate"]);
  expect(tl.layers[0]).toMatchObject({ start: 5 });
  expect(tl.layers[1]!.fill).toEqual({ kind: "solid", color: [1, 0, 0, 1] });
});
it("writes a style's lines where it is used, and lets the element's own win", () => {
  const style = `def small:\n  rotate 5deg\n  opacity 50%\n`;
  expect(at(style, "use small\n    opacity 80%")).toMatchObject({ rotate: 5, opacity: 0.8 });
});
it("counts copies", () => {
  const tl = compileOk(piece("", `repeat 3:  #dot\n    pos ($i * 10px) (100% * $t)\n    ellipse 4 4`));
  expect(tl.layers.filter((l) => l.kind === "group").map((l) => [l.id, l.tracks.posX!.keys[0]!.v, l.tracks.posY!.keys[0]!.v]))
    .toEqual([["dot.1", 0, 0], ["dot.2", 10, 50], ["dot.3", 20, 100]]);
});
it("counts in two directions", () => expect(places("repeat 2x2:\n    pos ($col * 10px) ($row * 10px)\n    rect 4 4")).toEqual([[0, 0], [10, 0], [0, 10], [10, 10]]));
it("gives each copy the time that is written on the loop", () => {
  const tl = compileOk(piece("", "repeat 2 at 3f for 4f:  #d\n    rect 4 4"));
  expect(tl.layers.filter((l) => l.kind === "group").map((l) => [l.parent, l.start, l.end])).toEqual([[null, 3, 7], [null, 3, 7]]);
});
it("goes through a list of pairs", () => expect(wordsOf(`each word, tint in "a" red, "b" blue:\n    text word:\n      color tint`)).toEqual(["a", "b"]));
it("reports one mistake once", () => {
  expect(codesOf(piece(`def bad:\n  rect 10 10:\n    fil red\n`, "repeat 30:\n    use bad"))).toEqual(["E202 4:5"]);
});
it.each([
  ["def a:\n  use b\ndef b:\n  use a\n", "use a", "E306"], ["", "repeat 100000:\n    rect 1 1", "E209"],
  ["", "repeat 200:\n    repeat 200:\n      rect 1 1", "E209"], ["", 'use chp("x")', "E201"], [chip, "use chip()", "E110"],
])("stops a runaway or broken script quickly: %#", (top, body, code) => {
  const t0 = performance.now();
  expect(codesOf(piece(top, body))[0]).toMatch(new RegExp(`^${code} `));
  expect(performance.now() - t0).toBeLessThan(1000);
});
it("names the included file in a diagnostic", () => {
  const r = compile({ ...input('project "t" 100x100 @10\ninclude "parts.vs"\nscene a for 1s:\n  use dot\n'), includes: { "parts.vs": "def dot:\n  elipse 4 4\n" } });
  expect(r.diagnostics[0]).toMatchObject({ code: "E202", file: "parts.vs", line: 2 });
});
```

  In `node/load.test.ts`: an included file is read relative to the main file, its own `image` paths are relative to the main file too, a missing one is `E307` on the `include` line, and `a.vs` including `b.vs` including `a.vs` ends. In `pipeline.test.ts`: changing an included file's text gives a new revision; changing nothing gives none.

- [x] **Step 2:** Run. Expected: `E111` for `def`.
- [x] **Step 3:** Implement. Copies are expanded depth first with a running count of elements, and the limit of 20,000 is checked while expanding, not after. Diagnostics with the same code, place and message are reported once.
- [x] **Step 4:** Run `npx vitest run packages/lang packages/media tests/skill.test.ts`. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use:

- `expand(ast, includes, main): { ast, diagnostics, stopped }`. A file without anything to work out (`File.live` is not set) comes back untouched, so Milestone 1 scripts cost nothing. The stages are `expandParsed` and `compileExpanded` in `compile/compile.ts`.
- `StmtBase.copy` is the path of the copy a statement is in, and `File.copies[path]` says what that is (`outer`, `span`, `part`, `i`, `n`, `t`, `d`). `StmtBase.worked` is set where something was worked out. In the timeline the same is in `StatementInfo.copy` and `StatementInfo.became` (the line as it came out).
- A copy of a loop is a group: `dot.1`, and `dot.1.box` in it; without a name `a/3`. The copies are siblings and there is no group for the loop itself.
- `Declarations.find(name, by): string | null` is the one lookup of an element by its name: in the statement's own copy first, then outwards. `fullId(copy, id)` makes the full ID.
- `Findings` (`compile/findings.ts`) says a mistake in a line once, however many copies have it, and names a copy only when not all have it.
- `isHeader(stmt)` says which statements have others under them. Everything that walks a tree uses `everyStatement`.
- The loader reads included files (paths from the folder of the main file, 256 at most) and finds the fonts in what the script comes to, not only in what it says. `Session.files()` lists all files of a script. `vs check --fix` changes the main file only.
- Limits: 20,000 layers, 16 parts inside each other, 32 groups, and 1,200,000 units of work, so that a runaway loop ends in one error, mostly in under 0.6 s.

### Task 5: Time

Design, section 3.

**Files:**
- Modify: `syntax/lexer.ts` (`fps` unit, `<` `>`), `parse/values.ts`, `parse/elements.ts`, `compile/times.ts`, `compile/motion.ts`, `timeline/easing.ts` (`steps`), `fmt.ts`, `explain.ts`
- Test: `packages/lang/src/compile/motion.test.ts`

**Already there, with tests:** `expand/stagger.ts` (`delays`), `timeline/spline.ts` (`arcSpline`), `timeline/noise.ts`, and `evalTrack` reads `Track.curve` and `Track.moves`. The recipe reads `Layer.step`. What is missing is the syntax that writes them.

**Interfaces:**
- `delays(n: number, spec: { each: number } | { total: number }, from: StaggerFrom, random: Random): number[]` in frames.
- `EaseSpec` gains `{ kind: "steps"; n: number }`. `ease spring(Z)` compiles to `{ kind: "spring", mass: 1, stiffness: 100, damping: 20 * Z }`.
- `ChainStep` may be `{ hold: Scalar; span }`; `Chain` gains `smooth?: boolean`, `every?: Scalar`, `loop?: boolean`, `times?: Scalar`.
- `arcSpline(through: number[][]): { at: number[]; points: number[][] }`: centripetal Catmull-Rom through the points, `at` by arc length, 32 samples a span. Each track of a smooth move gets the same `at`.
- Statement kinds `moveProp` for `wiggle PROP …` and `sway PROP …`; property `step N fps` on elements and groups (written `step 12fps`).
- `E308` "nothing before this" for `<` and `>`, `E302` stays for what ends past its block. More than 10,000 keys from one `every` is `E209`.

- [x] **Step 1: Write the failing tests** (10 fps; `keys(line)` are the `[frame, value]` pairs of the line's first track)

```ts
it.each([
  ["start", [0, 2, 4, 6, 8]], ["end", [8, 6, 4, 2, 0]], ["center", [4, 2, 0, 2, 4]], ["edges", [0, 2, 4, 2, 0]],
])("staggers five from the %s", (from, want) => expect(delays(5, { each: 2 }, from, rnd)).toEqual(want));
it("lets the two middle ones of four start together", () => expect(delays(4, { each: 2 }, "center", rnd)).toEqual([2, 0, 0, 2]));
it("spreads a total", () => expect(delays(5, { total: 20 }, "start", rnd)).toEqual([0, 5, 10, 15, 20]));
it("shuffles without losing one", () => expect([...delays(9, { each: 1 }, "random", rnd)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]));
it("moves a copy's start and tells it by how much", () => {
  const tl = compileOk(piece("", "repeat 3 stagger 2f:  #d\n    rect 4 4:\n      opacity 100% -> 0% over 2f at (6f + $d)"));
  expect(tl.layers.filter((l) => l.kind === "group").map((l) => l.start)).toEqual([0, 2, 4]);
});
it.each([
  ["opacity 0% -> 100% over 2f -> hold 3f -> 0% over 2f", [[0, 0], [2, 1], [5, 1], [7, 0]]],
  ["rotate 0deg -> 90deg over 2f every 5f times 2", [[0, 0], [2, 90], [5, 90], [5, 0], [7, 90]]],
])("writes the keys of %s", (line, want) => expect(keys(line)).toEqual(want));
it("starts with and after the statement before", () => {
  expect(starts("rect 4 4 at 3f for 4f", "rect 4 4 at <+1f", "rect 4 4 at 2f for 4f", "rect 4 4 at >-1f")).toEqual([3, 4, 2, 5]);
  expect(codesOf(scene("rect 4 4 at >"))).toEqual(["E308 3:15"]);
});
it("lives past its scene when it says so", () => expect(endOf("a", 'rect 4 4 until b.start+5f', "b")).toBe(15));
it("overshoots by three tenths with a damping of 0.36, as R5's card does", () => {
  const peak = Math.max(...Array.from({ length: 400 }, (_, i) => evalEase(easeOf("spring(0.36)"), i / 400)));
  expect(peak - 1).toBeGreaterThan(0.27);
  expect(peak - 1).toBeLessThan(0.33);
  expect(Math.max(...Array.from({ length: 400 }, (_, i) => evalEase(easeOf("spring(1)"), i / 400)))).toBeLessThanOrEqual(1);
});
it("moves smoothly through every point at an even speed", () => {
  const tl = compileOk(scene("rect 4 4:\n    pos 0px 0px -> 50px 50px -> 100px 0px smooth ease linear over 20f"));
  const p = Array.from({ length: 21 }, (_, f) => positionOf(tl, f));
  expect(p[10]![0]).toBeCloseTo(50, 1);
  const speeds = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]));
  expect(Math.max(...speeds) / Math.min(...speeds)).toBeLessThan(1.05);
});
```

- [x] **Step 2:** Run. Expected: they fail as unknown words.
- [x] **Step 3:** Implement. `every` repeats a chain's keys and puts a cut (two keys on one frame) where a run begins again. `at` stays the last word of a line.
- [x] **Step 4:** Run `npx vitest run packages/lang tests/skill.test.ts`. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use:

- Compiler classes: `Declarations` → `Values` → `Times` → `Motions` → `Paints` → `Texts` → `Elements` → `Palettes` → `Piece` → `Compiler`.
- `Motions.motion` reads a chain of any kind of value: a `Reader<V>` says how a point is read, `write(keys, motion, i)` puts one run of it on a track, `jump` a cut; `period`, `runs` and `room` do the repeats. Numbers and colours go the same way.
- `Block`, `Beside` and `nearOf` (`compile/times.ts`) are what `<` and `>` count from: the statement of the same kind before this one, in the same copy.
- `ease NAME(…)`: the functions among the easings are in `EASE_FUNCTIONS` (`spring`, `bezier`, `steps`).
- Limits: 10,000 keys from one line, 500,000 in all, a piece of 500,000 frames.

### Task 6: Colour that changes

Design, sections 1 (colours) and 6.

**Files:**
- Modify: `timeline/ir.ts`, `timeline/recipe.ts` (colours only), `timeline/color.ts`, `compile/values.ts`, `compile/motion.ts`, `compile/piece.ts`, `parse/values.ts`, `parse/statements.ts` (`palette` inside a scene), `fmt.ts`, `packages/engine/src/raster.ts` (radial centre and size)
- Test: `compile/color.test.ts`, `tests/browser/raster.spec.ts`

**Interfaces:**
- Already there, with tests: `mixColor(a: RGBA, b: RGBA, t: number): RGBA` in OKLab, alpha linear, exact at 0 and 1, result clipped to the sRGB range.
- `resolveColor(tl: Timeline, scene: SceneInfo | null, color: Color, frame: number): RGBA`; `evalColor(tl, scene, track: ColorTrack | undefined, frame, fallback: Color): RGBA`.
- `Stroke { color: Color; width: number; dash }`, `Shadow { color: Color; blur; x; y }`; tracks `strokeWidth`, `shadowBlur`, `shadowX`, `shadowY`; colour tracks `fill`, `stroke`, `shadow`, `fill.0`, `fill.1`…; tracks `fill.angle`, `fill.x`, `fill.y`, `fill.r`, `fill.at.0`….
- `E215`: the two ends of a paint's move are not of the same kind.
- `palette NAME COLOR, … [ease NAME] [over D] [at T]` inside a scene fills `SceneInfo.colors`. The block `palette [ease NAME] [over D] every D [times N] [at T]:` with one palette to a line fills it too: line after line, again from the first until the scene ends. A name a line leaves out keeps its colour. More than 10,000 keys are `E209`.
- `mix` and `alpha` of a palette name whose meaning changes stay a `Color` with `mix`; everything else is worked out by the compiler.

- [x] **Step 1: Write the failing tests.** `paintOf(recipe, id)` is the colour of a layer's solid fill, or of its first gradient stop, or of its stroke when it has no fill.

```ts
it("mixes in OKLab", () => {
  expect(mixColor([0, 0, 0, 1], [1, 1, 1, 1], 0.5).map((v) => Math.round(v * 255))).toEqual([99, 99, 99, 255]);
  expect(mixColor([1, 0, 0, 1], [0, 0, 1, 0], 0)).toEqual([1, 0, 0, 1]);
  expect(mixColor([1, 0, 0, 1], [0, 0, 1, 0], 1)).toEqual([0, 0, 1, 0]);
});
it("changes everything painted with a name", () => {
  const tl = compileOk(`project "t" 100x100 @10
palette tint red
scene a for 1s:
  palette tint blue over 4f ease linear at 2f
  rect 10 10:  #plain
    fill tint
  rect 10 10:  #edge
    fill none
    stroke tint 2px
  bg linear(tint, white, 90deg)
scene b for 1s:
  rect 10 10:  #later
    fill tint
`);
  const color = (id: string, f: number) => paintOf(frameRecipe(tl, f), id);
  for (const id of ["plain", "edge", "a/bg1"]) expect([color(id, 2), color(id, 6)]).toEqual([[1, 0, 0, 1], [0, 0, 1, 1]]);
  expect(color("later", 10)).toEqual([1, 0, 0, 1]);             // the next scene starts from the palette again
});
it("takes along the colours made from a name", () => {
  const tl = compileOk(`project "t" 100x100 @10\npalette tint red\nscene a for 1s:\n  palette tint blue at 5f\n  rect 10 10:  #wall\n    fill mix(tint, black, 50%)\n  rect 10 10:  #veil\n    fill alpha(tint, 40%)\n`);
  const color = (id: string, f: number) => paintOf(frameRecipe(tl, f), id);
  expect(color("wall", 4)).toEqual(mixColor(RED, BLACK, 0.5));
  expect(color("wall", 5)).toEqual(mixColor(BLUE, BLACK, 0.5));
  expect(color("veil", 5)).toEqual([0, 0, 1, 0.4]);
});
it("goes through a row of palettes, and starts again", () => {
  const tl = compileOk(`project "t" 100x100 @10\npalette a red, b white\nscene s for 1s:\n  palette every 2f:\n    a red, b white\n    a blue\n    b black\n  rect 10 10:  #a\n    fill a\n  rect 10 10:  #b\n    fill b\n`);
  const both = (f: number) => ["a", "b"].map((id) => paintOf(frameRecipe(tl, f), id));
  expect([0, 2, 4, 6].map(both)).toEqual([[RED, WHITE], [BLUE, WHITE], [BLUE, BLACK], [RED, WHITE]]);
});
it("moves a gradient, a stroke and a shadow", () => {
  expect(codesOf(scene(`rect 10 10:
    fill linear(red, blue, 0deg) -> linear(blue, red, 90deg) over 5f
    stroke white 1px -> red 9px over 5f
    shadow #00000000 0px 0px 0px -> #00000088 30px 0px 12px over 5f`))).toEqual([]);
  expect(codesOf(scene("rect 10 10:\n    fill red -> linear(red, blue, 0deg)"))).toEqual(["E215 4:10"]);
});
it("puts stops where they are written", () => expect(fillOf("linear(white 0%, white 35%, blue 100%, 90deg)").stops.map((s) => s.at)).toEqual([0, 0.35, 1]));
```

  In `raster.spec.ts`: `radial(white, black, x=25%, y=50%, r=50%)` on a 200x100 rect is brightest at (50, 50) and black at (150, 50).

- [x] **Step 2:** Run. Expected: fail.
- [x] **Step 3:** Implement. A colour in the timeline keeps a palette name as a name; the recipe resolves it for the layer's scene. A name whose meaning never changes compiles to the plain colour, so scripts without a palette change give the same recipes and the same cached segments as before.
- [x] **Step 4:** Run the language suite and `raster.spec.ts`, `renderer.spec.ts`. Expected: PASS.
- [x] **Step 5:** Commit.

**As built.** What later tasks use:

- In the timeline a `Color` is `RGBA`, `{ name, alpha }` or `{ mix: [Color, Color], t, alpha }`; `Paint`, `Stroke`, `Shadow` and `GradientStop` take the kind of colour as a parameter, and a recipe has them with `RGBA`. Colour tracks are in `Layer.colors` and `SceneInfo.colors`: keys `{ f, c, ease? }` under `fill`, `fill.N`, `stroke` and `shadow`. `Effect.colors` and `Transition.colors` are `Color[]`, whose meaning is looked up when they are drawn.
- `lookOf(layer, now, meaning)` (`timeline/look.ts`) is a layer's fill and stroke on a frame. `meaningAt(tl, scene, frame)` says what the names mean then, once for all layers.
- `Paints` (`compile/paints.ts`): `PAINTED` are the properties that are a paint, and `tracksOfPaint(layer, "stroke")` the tracks that belong to one. `GRADIENTS` in `compile/properties.ts` lists the numbers of each kind of gradient with their ranges, in the shape that patterns need (Task 14).
- `compile/glyphs.ts` changed with it: `cutText(whole, layout, cuts, em)`, where `em` is `{ look, paint, says }`. The paint of a text is on its layers, no longer in `Look`.

Settled while building:

- `x`, `y` and `r` of a radial gradient are shares of the box.
- On the right of a scene's `palette`, a name means the colour of the file's palette, so two names can change places. A change of the palette has to end within its scene (`E302`).
- All statements on one paint have to be of one kind (`E215`). `none` cannot change, and a colour cannot be `smooth` (`E212`).
- Moving colours are mixed in OKLab, also in scripts of Milestone 1.
- A marked word whose own colour comes later keeps the colour that the text begins with, also when the text's colour moves meanwhile. A change of the palette it does follow.

### Task 7: Text from outlines

Design, section 4, "Drawn from outlines". Spike results: fontkit's widths are within 0.014% of Edge's; Clipper merges a glyph in 0.1 to 0.5 ms with no failures over 317 characters of the four fonts, where 14 of Anton's and 137 of Inter's need it.

**The core is built and merged** (`2193374`): `packages/lang/src/fonts/` (its own entry `@videoscript/lang/fonts`), the layout in `compile/text.ts` and `node/fonts.ts`, each with tests against the four real fonts. Nothing uses them yet. What is left is to put them to work.

- `openFonts(files)` makes a `FontBook`; `bundledFonts(folder)` opens the plugin's own (not exported from `@videoscript/lang/node` until something uses it); `boxFonts()` in `fonts/boxes.ts` has letters 0.6 em wide for tests. `fonts/types.ts` has the interfaces as they are; those below are corrected to them.
- `layoutText(input: TextInput, fonts: FontBook): TextLayout` places every letter, wraps as evenly as it can, fits, aligns, sets `*marked*` words in another style and gives lines, words and letters with their boxes. It remembers what it has laid out.
- Cost: importing the font code 165 ms, opening the four fonts 15 ms, laying out 60 texts 520 ms the first time, 2 to 6 ms unchanged, 81 to 126 ms with every text changed. The import is what a `vs check` feels: load it only when a script has a text, and consider `module.enableCompileCache()` in the command.

**Files:**
- Modify: `timeline/ir.ts`, `timeline/recipe.ts` (text boxes), `timeline/outline.ts` (glyph shapes), `compile/elements.ts`, `compile/properties.ts`, `syntax/parse/elements.ts` (`em:`), `pipeline.ts`, `packages/engine/src/raster.ts`, `raster-cache.ts`; `packages/media/src/session.ts` and its callers; `scripts/bundle-plugin.mjs` (licences, the font files for the command line)
- Delete: the parts of `packages/engine/src/text.ts` that lay out `TextSpec`; canvas text stays for the board's captions and the missing-image label
- Test: `compile/glyphs.test.ts` (new), `tests/browser/text.spec.ts`

**Interfaces:**
- `interface FontFace { family; weight; ascent; descent; capHeight; has(char: string): boolean; shape(text: string, options?: { tabular?: boolean; spaced?: boolean }): ShapedGlyph[]; outline(glyph: number): { key: string; d: string } }`, lengths in ems; `ShapedGlyph { glyph: number; at: number; length: number; advance: number; dx: number; dy: number }` (`at`, `length`: the characters it stands for). `spaced` is for text with tracking: no letters are joined then, as in a browser.
- `interface FontBook { families: readonly string[]; face(family: string, weight: number, size: number): FontFace | null }`; `CompileInput.fonts: FontBook`. The size matters below 32 px, where Inter has wider letters.
- `FontBook.key: string`, new: names the font files by their content. The pipeline hashes what the compiler is given, and functions hash as nothing, so two books with the same family names would otherwise count as one.
- `ShapeSpec` gains `{ kind: "glyphs"; size: number; w: number; h: number; glyphs: { g: string; x: number; y: number }[] }`; a text layer has `kind: "text"`, that shape, `words`, and its colour and stroke in `fill` and `stroke`. `Layer.text` and `TextSpec` go away.
- `Timeline.glyphs: Record<string, string>`: 1000 units to the em, two decimals. Key: `family:weight:glyph:hash`, the hash being FNV-1a over the path. `FrameRecipe.glyphs` is the same object, and `segmentKey` leaves it out.
- Properties `wrap`, `fit`, `leading`, `figures`, block `em:`. `W406` a character the font does not have (once for each text, naming up to five), `W407` right-to-left text, which is drawn left to right.
- `font "assets/MyFace.ttf"` (design, section 4): `collectRefs` names the file, the session opens it like any other source and watches it, and the book has it under that path. TTF, OTF and WOFF2. `E208` stays for a file that is no font or cannot be read, and says which.

- [x] **Step 1: Write the failing tests** (those of the first two groups that are about `fonts/` and `layoutText` exist already)

```ts
// book.test.ts, with the four bundled fonts
it("merges what overlaps and keeps the curves of what does not", () => {
  const inter = book.face("Inter", 700)!;
  expect(contours(outlineOf(inter, "A"))).toBe(2);               // the letter and its hole; Inter draws it from overlapping strokes
  expect(outlineOf(inter, "O")).toMatch(/[QC]/);                 // no overlap: its own curves
});
it("finds a weight between the named ones", () => expect(widthOf(book.face("Inter", 650)!, "H")).toBeGreaterThan(widthOf(book.face("Inter", 400)!, "H")));

// compile/glyphs.test.ts, with boxFonts() so that every number can be read: 0.6 em a letter
it("knows a text's box", () => expect(shapeOf('text "abc":\n    size 100px')).toMatchObject({ kind: "glyphs", w: 180, h: 120 }));
it("adds tracking between letters only", () => expect(shapeOf('text "abc":\n    size 100px\n    tracking 10px').w).toBe(200));
it("wraps as evenly as it can", () => expect(linesOf('text "aa bb cc dd":\n    size 10px\n    wrap 50px')).toEqual(["aa bb", "cc dd"]));
it("never breaks a word", () => expect(linesOf('text "aaaaaaaa bb":\n    size 10px\n    wrap 20px')).toEqual(["aaaaaaaa", "bb"]));
it("fits a line to a width", () => expect(shapeOf('text "abc":\n    fit 360px')).toMatchObject({ w: 360, size: 200 }));
it("sets one word in another face", () => {
  const tl = compileOk(scene('text "a *b* c":  #t\n    em:\n      color red'));
  const parts = tl.layers.filter((l) => l.of === "t");
  expect(parts.map((l) => l.words)).toEqual(["a", "b", "c"]);
  expect(parts.map((l) => l.fill)).toEqual([WHITE, RED, WHITE]);
});
it.each(['""', '"   "', '"a"', '"a\\n"', '"\\n\\n"'])("copes with %s", (words) => {
  const tl = compileOk(scene(`text ${words}:\n    wrap 5px\n    fit 100px`));
  expect(JSON.stringify(tl)).not.toMatch(/null,null|NaN/);
  expect(() => frameRecipe(tl, 0)).not.toThrow();
});
it("names the characters a font does not have", () => expect(messagesOf(scene('text "ab\u4e2d\u{1f600}"'), real)).toEqual([expect.stringMatching(/W406.*\u4e2d.*Inter/)]));
```

  In `text.spec.ts`: for each of the four fonts, the width of `Halo One` at 100 px that the compiler works out is within 0.05 px of `measureText` in the page; the golden texts of all four fonts, drawn from outlines, have their ink within half a pixel of the Milestone 1 goldens on every side; a hollow `text "AVOWAL"` in Inter has no ink where strokes cross (the centre of the crossbar of `A` is clear); a line of 200 letters at 160 px is sharp at its far end (edge width ≤ 2 px); two texts that differ only in place share one texture.

- [x] **Step 2:** Run. Expected: fail.
- [x] **Step 3:** Implement. A text wider than a texture allows is cut into several layers `of` the same text at word boundaries. A glyph is merged only when the union's outline is shorter than its own by more than 0.2%; merging flattens at 1/16000 em. Rasterizing uses one `Path2D` for each glyph key, kept across frames.
- [x] **Step 4:** Run everything: build, Vitest, all browser specs. Look at old and new goldens side by side before replacing any. Expected: PASS.
- [x] **Step 5:** Measure and note in the report: compiling a 60-text piece, cold and warm; the size of the bundled command line before and after.
- [x] **Step 6:** Commit.

**As built.** What later tasks use:

- `compile/glyphs.ts` turns a text into layers. `setText(text, fonts)` gives `{ layout, words, marked, cuts }`; `wholeShape(layout)` is the text as one layer; `cutText(whole, layout, cuts, em)` makes one layer for each `LetterRun` (`from`, `to` in the layout's letters, and whether they are marked). All cutting is in there.
- A text in one look is one layer. One with marked words, or larger than 2048 px, is a `group` with the text's ID, place, turn and `words`, and its pieces are `ID:1`, `ID:2` … (`of` and `parent` = the text, a slot, `tracks: {}`). An ID with a slash or a colon is one the compiler made: `isGiven(id)`.
- A glyphs shape has an optional `at`, the corner of a piece's box in the box of the whole. The engine draws the piece on the same grid of pixels, so that it looks as it would in one layer. `Layer.paintBox` and `DrawLayer.paintBox` are what a paint is laid over when that is not the layer's own box: a gradient runs through all pieces.
- `EM_PROPERTIES` are what `em:` takes.
- `CompileInput.fonts` is a `FontBook`. The loader asks for one only when the script has a text (`LoaderIO.fonts(files) → { book, problems }`), and the command loads the font code only then (`fontTools()` in `@videoscript/lang/node`). A session keeps opened font files by path, size and time. No fonts at all is `X007`.
- In the engine, `letters.ts` draws them: one `Path2D` for each outline and each doubling of the size. A small light letter is drawn a little heavier (`thinness`: in full up to 100 texels, not at all from 200), as every browser does with its own text. A text's stroke lies under its fill, with round joins and ends.

Settled while building:

- `trim` does nothing on a text yet. It is built with `in draw` (Task 11).
- Two equal letters share a texture only when they fall on the pixels alike.
- A file of the owner's outside the project's folder is read, but not watched.

Measured: `vs check` of a script with one text 131 → 298 ms, with sixty 224 → 568 ms; one word changed in the editor 81 to 124 ms; the plugin's files 3.6 MB, of which the command is 1.5 MB. Against Milestone 1 a text stands within 0.5 px sideways and 0.7 px up or down.

### Task 8: One picture: panel, flat, mask

Design, section 7 without the effects, and `panel` from section 5 (without `hug`).

**Files:**
- Create: `packages/engine/src/picture.ts` (draws a `Picture`), `packages/engine/src/pool.ts` (targets to borrow), `packages/lang/src/timeline/picture.ts` (builds pictures from layers)
- Modify: `timeline/recipe.ts`, `renderer.ts`, `raster-cache.ts`, `gl/targets.ts`, `shaders`, `syntax/parse/elements.ts`, `syntax/parser.ts` (`open` lets only a `group` hold elements), `compile/elements.ts`, `compile/properties.ts`, `board.ts`, `fmt.ts`, `packages/lang/src/timeline/segments.ts` (ids are left out at every depth)
- Test: `timeline/picture.test.ts`, `compile/panel.test.ts`, `tests/browser/picture.spec.ts`

**Interfaces:**
- `Picture`, `FrameRecipe.picture`, `DrawLayer.picture` and `DrawLayer.mask` as in the design's section 12. `next`, `transition` and `effects` exist and are `null` or empty until their tasks.
- Element `panel W H [radius R]`: a group with `shape` (a rect), `clip: true`, `flat: true`, `fill`, `stroke`, `shadow`, tracks `w h radius`. The stroke is drawn over the children, the fill under them. Properties `clip on|off` (panels), `flat on|off` (groups) and `mask NAME [invert]` (every element).
- Inside a panel a percent in `pos` and `size` is a share of the panel's box at that time: tracks `posXShare posYShare wShare hShare`, added to the pixels, read by `placement` and wherever a layer's size is read.
- Inside a picture the camera looks at the middle of its box from the front, with the piece's lens; a child's matrices are relative to the picture's plane. `camera.rest` moves into `Picture` with the rest of the camera; inside a picture it is that picture's own camera, because nothing in there can leave it.
- `class TargetPool { borrow(width: number, height: number): Target; giveBack(t: Target): void; dispose(): void }`; targets are RGBA8 with premultiplied alpha, sizes rounded up to 64 px, freed when unused for 60 frames.
- A picture's texture is reused when `contentKey(picture)` and its scale step are those of the frame before.

- [x] **Step 1: Write the failing tests** (browser; 200x200 piece, red backdrop)

```ts
test("a panel clips what is inside it, with a clean corner", async () => {
  const px = await draw(panel("p", 100, 100, { radius: 30 }, [rect("big", 400, 400, BLUE)]));
  expect(px(100, 100)).toEqual(BLUE_BYTES);
  expect(px(45, 100)).toEqual(RED_BYTES);
  expect(px(52, 52)).toEqual(RED_BYTES);                         // outside the rounded corner
  expect(await darkFringe(px)).toBe(0);                          // no pixel darker than both colours along the edge
});
test("a fading panel fades as one", async () => {               // a blue square on a white panel, half faded
  const px = await draw(panel("p", 100, 100, { opacity: 0.5, fill: WHITE }, [rect("a", 40, 40, BLUE)]));
  expect(px(100, 100)).toEqual(closeTo([128, 0, 128]));          // blue over red; the white below the blue does not show
});
test("a flat group of things that do not overlap looks as it did", async () => expect(await maxDifference(cardFlat(false), cardFlat(true))).toBeLessThanOrEqual(3));
test("a panel tilts and blurs like one layer", async () => { /* a panel with a 1 px checker inside, tilted by 40 degrees and moving 60 px: equal within 3 levels to an image of that checker on a rect placed the same way */ });
test("a picture inside a picture inside a picture", async () => { /* three panels of 160, 120 and 80 px: each clips the next */ });
test("a mask shows only what the other covers, and inverted the rest", async () => { /* a full-frame blue rect masked by an ellipse: centre blue, corner red; inverted: centre red, corner blue */ });
test("a panel that shrinks to nothing, or stands behind the camera, draws nothing", async () => { /* sizes 1, 0.01, 0; posZ beyond the camera: no error, all red at 0 */ });
test("a full-screen panel at zoom 400% stays within the texture limit", async () => { /* rasterStats: no side above 4096; the picture is still right at the centre */ });
test("a still panel is drawn once", async () => { /* 30 frames of a moving panel with still content: one inner drawing */ });
```

  In `compile/panel.test.ts`: `size 100% 100%` in a panel whose size goes from 100 to 200 over 10 frames is 150 wide at frame 5 of a linear move, `size 40px 40px -> 100% 100%` ends on the panel's size, and `pos 25% 0%` is a quarter of its width right of its middle.

  In `picture.test.ts`: a child at z 100 inside a panel is drawn smaller by F / (F + 100); a tilted child keeps its perspective; a layer that serves as a mask is not in the layer list; two frames whose recipes differ only in ids inside a picture have one segment key.

- [x] **Step 2:** Run. Expected: `panel` is `E111`.
- [x] **Step 3:** Implement. Inside a picture, alpha is written as well: blend factors for alpha are `ONE, ONE_MINUS_SRC_ALPHA` in every mode. The scale of a picture is `rasterScale` of its box, from the same steps as a shape's.
- [x] **Step 4:** Run build, Vitest, all browser specs, `npm run bench`. Expected: PASS, and the fixture's frame time within 10% of before.
- [x] **Step 5:** Commit.

**As built.** What later tasks use:

- `Picture { width, height, layers, camera: { viewProj, open, close, rest }, clip, edge, effects, holdsMotion }`. The fill of a panel is the first layer in its picture, its stroke is the picture's `edge`. `pictureKind(layer, masks)` says how a group is drawn. `"flat"`: a panel, `flat on`, or a group with a mask. Everything in it is seen from straight in front, as on a sheet of paper. `"seen"`: a group with an effect, a blur or a blend mode, or one that is a mask. Its picture is what the camera sees of it, so that it looks as it would without. `null`: its children are drawn one by one.
- A flat group without a box has a picture as large as the frame, with the group's own point in the middle. A panel's is its box, from (0, 0).
- `settle(picture, asSeen)` comes last in `frameRecipe`. Where everything in a seen picture lies in its plane, the picture stays the same however the group moves, and is drawn once. Where something moves in a group that moves itself, both motions are put into the inner picture and `holdsMotion` is set: then it is blurred once and not twice.
- Shares of a panel's size are the tracks `posXShare posYShare wShare hShare`, added to the pixels. Whatever reads a place or a size goes through `placement`.
- A mask has to be in the same picture as what it covers, else `E209`. It is looked up once everything is read, so it may stand below. `mask` and `focus` take the names of copies and of what is in a part (`row.2.hole`).
- In the engine: `Painter` in `picture.ts`. `place(view, layers, glyphs, textures, blurTaps)` begins a frame and works out what it takes, `drawSheets()` draws the inner pictures, `draw(...)` the frame, `done()` ends it. A frame that shows two scenes has to place both between one `place` and one `done`. `TargetPool.borrow(width, height, fine?)` lends a target whose size depends on what is asked for and on nothing else: a spare one that is larger would change the last bits of what is read from it, and a frame would depend on the ones before it. What is lent is larger than asked for, and clear beyond.
- An inner picture has at most 4096 texels a side, and about ten for every pixel of what it is put on.
- `tests/browser/random.spec.ts` draws random pieces: each frame has to be the same whatever was drawn before it, and groups, masks and tilted planes the same whichever way they are drawn. `RANDOM_FROM` and `RANDOM_TIMES` say which and how many. Whoever changes how something is drawn runs it with `RANDOM_TIMES=5`.

Settled while building:

- A panel has no fill until it is given one. Its stroke lies half inside and half outside its edge, over the children, and `clip` does not cut it.
- `fixed` does nothing inside a picture.
- A flat group or panel that moves is blurred together with what moves on it, like a sheet of paper that is carried along. Only seen groups hold their motion.
- An effect, a blur, a blend mode or a mask on a text sits on the text as a whole, once, also when the text is in pieces.

Not done:

- Pictures in pictures in pictures, each much larger than the frame, take a lot of memory: a random piece with a group at 437% and four levels took 600 MB before the limit above. A sheet could be sized by what is seen of it on the frame and not on the sheet around it.

### Task 9: Blur, focus, shadow, glow

Design, section 7 (the first three effects), section 9 (`dof`) and "How the engine draws it".

**Files:**
- Create: `packages/engine/src/blur.ts` (the pyramid), `packages/engine/src/effects.ts` (runs a list of effects over a texture; the others join in Part 2)
- Modify: `shaders`, `renderer.ts`, `picture.ts`, `raster.ts` (shadows leave the canvas), `timeline/recipe.ts` (`blur`, `defocus`, `effects`), `compile/properties.ts`, `compile/elements.ts`, `fix.ts`, `fmt.ts`
- Test: `tests/browser/effects.spec.ts`, `timeline/focus.test.ts`, `compile/effects.test.ts`

**Interfaces:**
- `EffectKind = "shadow" | "glow"` for now, with a table `EFFECTS: Record<EffectKind, { slots; defaults; range; reach(values: number[]): number }>` in `packages/lang/src/compile/effects.ts` that Part 2 extends.
- `DrawLayer.blur: number` (sigma-like radius in the layer's own pixels); `DrawLayer.defocus: { strength: number; focus: number } | null` (output pixels at infinity, and the focus distance along the view axis). The radius at depth `d` is `strength * abs(1 - focus / d)`, at most 200 px.
- `runEffects(texture: LayerTexture, effects: EffectDraw[], scale: number): LayerTexture`.
- Camera property `dof R [focus NAME]`; property `blur R`; `motionblur on|off`; `blur on|off` compiles as before, warns with `W408` and has a fix.

- [x] **Step 1: Write the failing tests** (browser)

```ts
test("a blurred edge is half way at the edge and gone at twice the radius", async () => {
  const across = await row(rect("a", 200, 200, WHITE, { blur: 20 }));     // on black, edge at x = 100
  expect(across[100]).toBeGreaterThan(118); expect(across[100]).toBeLessThan(138);
  expect(across[60]).toBeLessThan(3); expect(across[140]).toBeGreaterThan(252);
  expect(monotone(across.slice(60, 141))).toBe(true);
});
test("blur keeps the amount of light", async () => expect(Math.abs((await light(blurred(24))) / (await light(blurred(0))) - 1)).toBeLessThan(0.01));
test("no blur is exactly no blur", async () => expect(await bytes(blurred(0))).toEqual(await bytes(withoutBlur)));
test("what is in focus is sharp, and the farther from it the softer", async () => {
  // three cards at z 0, 600 and 1800, focus on the first
  const widths = await edgeWidths(cards({ dof: 40 }));
  expect(widths[0]).toBeLessThan(1.6);
  expect(widths[1]).toBeGreaterThan(widths[0]! * 3);
  expect(widths[2]).toBeGreaterThan(widths[1]!);
});
test("a floor is sharp along the line of focus and soft before and behind it", async () => { /* a floor of lines tilted by 80 degrees: contrast of the lines at three heights */ });
test("a shadow is the shape of the whole panel", async () => { /* a panel with children that stick out: the shadow follows the rounded box; a hollow text's shadow shows the hollow */ });
test("a shadow looks as it did", async () => expect(await maxDifference(shadowGolden, shadowNow)).toBeLessThanOrEqual(6));
test("a glow is brightest at its source, falls off smoothly and keeps its hue", async () => { /* a small blue square on black, glow 60px: values along a ray are monotone, no step larger than 2 levels beyond 10 px from the edge, blue stays the largest channel */ });
test("blur and motion blur together show no steps", async () => { /* radius 30, moving 200 px in a frame: along the move no difference between neighbouring pixels above 6 levels */ });
```

- [x] **Step 2:** Run. Expected: fail.
- [x] **Step 3:** Implement. Blur is taps on a disc (golden-angle spiral, radii so distributed that the weights are a Gaussian for `blur` and even for `defocus`), each reading the mipmap whose texel is as large as the gap between taps; with a radius above 2 px the taps of motion blur are spread over the same disc and their number is the larger of the two, at most 48. The quad grows by the radius. Defocus is worked out for each pixel from its depth on the plane.
- [x] **Step 4:** Run build, Vitest, all browser specs, and measure: a full-frame layer blurred by 12, 60 and 150 px; the demo piece; a frame with a floor, five cards at different depths and `dof`. Expected: PASS, the last under 12 ms at final quality.
- [x] **Step 5:** Commit.

**As built.** What later tasks use:

- An effect is an entry in the table `EFFECTS` in `compile/effects.ts` (`usage`, `nothing`, `slots`, `reach`, `idle`) and a function in `RUN` in the engine's `effects.ts`. Properties, messages, the formatter and the recipe read the table. `nothing` is what an effect begins or ends with when it comes or goes (`none -> 40px`). One that ends in a colour that may be left out is added to `LAST_COLORS` in `syntax/parse/elements.ts`.
- An element has one effect of each kind. They are done in the order they are written, then the blur, then the mask.
- `soften(passes, source, sigma, part, of)` in `blur.ts` is the blur for everything: a pyramid, not taps on a disc. Forty-eight taps were 3.4 levels off a Gaussian; the pyramid is held to a hundredth of the full range, at every radius. A pass that writes into a half-float target multiplies by `1 + 1/8192` (`KEPT`), because this GPU cuts such values off and does not round them.
- What is out of focus is drawn by `SOFT_LAYER_FRAG` in one draw with its motion blur, with 16 to 48 reads a pixel. The reads come in pairs across the pixel: with any other pattern there is a line in the picture where the way that the layer is squeezed turns over.
- `Focus { of, weight }[]` in the camera says what is in focus. It is blended where `focus` moves from one thing to another.
- `blur` and `dof` go from 0 to 200 px. A storyboard shows neither.
- `motionblur on|off` replaces `blur on|off`, which still works and warns with `W408`.

Measured at 1080x1920 in final quality: a full frame blurred by 12 to 150 px takes 5.2 to 5.6 ms. The Milestone 1 piece has a median of 8.7 ms against 8.5 before. A floor with five cards at different depths and `dof` takes 13.4 to 14.2 ms, 12.0 to 12.9 with a still camera: **over the 12 that was asked for.** Without `dof` the same floor took 26.8 ms. That was the motion blur of layers that are squeezed, 12 samples each filtered by itself, however little they moved. Since then a layer takes as many samples as its way needs, and the floor takes 13.3 ms (`docs/perf.md`).

---

## Closing Part 1

- [x] The three streams are merged into `main` one at a time, the full suite after each: build, Vitest, every browser spec, the end-to-end test.
- [x] `examples/m1-cards` is rendered and compared with the Milestone 1 render by eye and by number. The mean squared error is 0.68 on average over 600 frames and 3.4 on the worst (42.8 dB). By eye only the edges of letters differ, by a hairline: they are drawn from their outlines now.
- [x] `docs/perf.md` gets the new frame times. Nothing is more than 20% slower, and what moves is up to 2.7 times as fast.
- [x] `ENGINE_VERSION` (0.0.7) and `LANG_VERSION` (0.0.4) went up. `docs/STATUS.md` lists the tasks, the decisions and what the streams found.
- [x] Part 2 (written) is read again beside the merged code, and its interfaces are corrected.
