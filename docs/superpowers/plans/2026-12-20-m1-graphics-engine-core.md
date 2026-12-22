# Milestone 1: Language Core, Graphics Engine Core and Storyboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `.vs` file with shapes, text, images, groups, 3D placement, a camera and eased motion compiles to a timeline, renders a storyboard sheet, plays in a localhost editor that hot-reloads on save, and exports to an MP4 that matches the preview, re-rendering only the segments an edit touched.

**Architecture:** `@videoscript/lang` is pure TypeScript: it parses `.vs` text, compiles it to a `Timeline`, and turns any frame into a `FrameRecipe` (every visible layer with its resolved content and world matrix, the camera matrix, the finish values). `@videoscript/engine` rasterizes each layer's content with a 2D canvas into a texture and composites the textures in 3D with WebGL2 inside a Worker; the preview, the storyboard and the exporter all call the same `Renderer`. `@videoscript/media` is the Node side: toolchain, probing, the localhost server, export assembly, the headless browser driver, and the `vs` CLI.

**Tech Stack:** TypeScript 5, Node 22+, Vitest, Vite, WebGL2, OffscreenCanvas 2D, WebCodecs, Mediabunny (MPL-2.0, npm), `ws`, Playwright (`@playwright/test` in dev, `playwright-core` at runtime, driving the installed Microsoft Edge), FFmpeg 6 from the toolchain installer.

**Spec:** `docs/superpowers/specs/2026-12-20-videoscript-design.md` (sections 1 to 4, 7, 8 and Milestone 1). The reference breakdown is `docs/research/references/README.md`. Corrections from `docs/research/verification/README.md` apply. The earlier plan `2026-12-20-m1-v1-superseded.md` is kept for history only.

## Global Constraints

- Windows 11 is the supported platform. Node `>=22`. No Python in this milestone.
- The repository is MIT. No GPL code or binaries are committed. FFmpeg comes from `plugin/scripts/setup.mjs` into the data directory. Mediabunny is used unmodified from npm.
- No media files are committed. Tests generate their media with FFmpeg (`scripts/gen-test-media.mjs`).
- Demo and test content is original: no real brands, logos or copyrighted artwork.
- Compile and render outputs are deterministic: no wall clock, no unseeded randomness, stable key order.
- The house default easing is `pro` = `cubic-bezier(0.76, 0, 0.24, 1)`.
- Preview, storyboard and export go through the same `Renderer` class and the same shaders.
- The server listens on `127.0.0.1` only.
- The data directory is resolved in this order: `--data`, `VIDEOSCRIPT_DATA`, `CLAUDE_PLUGIN_DATA`, then `./.vsdata`.
- Project caches live in `.videoscript/` next to the `.vs` file: `cache/segments`, `cache/hashes.json`, `out/`.
- Diagnostics print as `CODE file:line:col message`, then optionally ` → did you mean "x"?` and ` fix: L:C-L:C="text"`.
- The editor UI uses no emoji and no icon fonts. Every icon is an inline SVG drawn for this project.
- Packages import each other by name (`@videoscript/lang`). Vitest and Vite alias `@videoscript/*` to `packages/*/src`.
- Every commit message ends with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. **Awkward asset files.** An image path with spaces or non-ASCII characters, a very large image (8000x6000), and an image file that is missing must each probe, compile and draw without a crash: the large one is drawn from a texture no bigger than 4096 px, the missing one as a crossed box with its name. Tests in Tasks 5, 8 and 12.
2. **A bad save.** When the `.vs` file is saved with a syntax error (or half-written), the editor keeps showing the last good timeline and lists the diagnostics; it never goes blank. Tests in Tasks 7, 15 and 17.
3. **Interrupted export.** A segment upload that is truncated, or a tab closed mid-export, must never leave a file that a later export trusts. Test in Task 18.
4. **Empty and out-of-range.** A project with no scenes, a zero-length timeline, or a seek past the end must not throw: the editor shows an empty state, `vs board` writes nothing and says so, and export refuses with a clear message. Tests in Tasks 3, 16, 17 and 18.
5. **Other websites.** A page on another origin must not be able to read project files or drive an export through the localhost server. Test in Task 15.
6. **Degenerate geometry.** A layer scaled to zero, a layer behind the camera, and a camera zoom of zero or of a billion must draw nothing for that layer, never garbage, `NaN` or a crash. Tests in Tasks 3 and 10.

## Scope decisions for Milestone 1

- **In:** the statements in "Language subset" below; seconds, frames, and beats/bars from a manual `tempo` line; `check`, `fmt`, `explain`, `compile`, `board`, `serve`, `render` in the CLI.
- **Deferred to Milestone 2:** text animators, `stagger`, relative times (`<`, `>`), macros, patterns, selectors, includes, packs, effects other than `shadow` and the finish pass, clipping and mattes, layout helpers, generators, depth of field, scene transitions and overlap between scenes, SVG import, `vs metrics`, `vs thumbs`, `vs q`, the MCP server.
- **Deferred to Milestone 4:** video layers, cutouts, music analysis, a 3D model layer.
- **Deferred to Milestone 5:** notes, locks, pause, storyboard approval in the editor, the automatic quality governor, the "render this range at final quality" button.
- **Audio in this milestone:** the `music` file plays in the editor and is muxed into the export.

## Language subset

Blocks are indented with spaces (any consistent width; `vs fmt` rewrites it to two; a tab is `E102`). One statement per line. A line starting with `#`, or `# ` after a statement, is a comment. A trailing `#name` (no space after `#`) on a statement line is that statement's ID and, on an element, the element's name, unless the statement's grammar expects a color there.

```
project "halo" 1080x1920 @60
palette ink #0d0d0e, paper #f4f1ea, signal #ff5b2e
tempo 120
music "assets/bed.wav" gain -6db
image badge = "assets/badge.png"
let lift = -90px
mark hit at 2.5s
lens 50
bg linear(#ffffff, #8fa8ff, 90deg)

scene logo for 2s intent "a ring of dots resolves into the mark":
  note "dots orbit in, snap to centre, mark pops"
  ellipse 28 28:  #dot
    fill ink
    pos 50% 42%
    scale 0% -> 100% ease pop over 10f
  zoom 100% -> 106% ease soft

scene card for 3s intent "the card tilts in and settles":
  group:  #card
    pos 50% 50%
    tilt 0deg 28deg -> 0deg 0deg ease spring.default over 36f
    rect 760 940 radius 72:
      fill white
      shadow #00000033 60px 0px 24px
    image badge:
      pos 0px lift
    text "Halo One" at 12f:
      font "Inter"
      size 3.4%
      color ink
      pos 0px 300px
      opacity 0% -> 100% over 10f
  flash white 2f at hit
```

- **Values.** Time and duration: `1.5s`, `250ms`, `12f`, `2b`, `1bar` (4 beats), and positions `@17:3` or `@17:3.2` (bar:beat.sixteenth, 1-based). Others: `108%`, `1.2`, `40px`, `15deg`, `-3db`, `"text"`, `1080x1920`, `@60`, colours `#rgb`, `#rrggbb`, `#rrggbbaa`, the names `white black red green blue yellow cyan magenta`, and palette names. A `let` name can stand wherever its value could.
- **Paints.** A colour, `none`, `linear(C1, C2, …, ANGLE)` or `radial(C1, C2, …)`. Stops are evenly spaced. `0deg` runs left to right, `90deg` top to bottom.
- **Lenient numbers.** A bare number given to a percent property is a ratio (`scale 1.05` is `105%`). A bare number given to a length is pixels. `vs fmt` rewrites both, except in element headers, where sizes stay bare.
- **Time expressions.** `TIME`, a mark name, `scene.start`, `scene.end`, or `end` (inside an element), each optionally followed by `+DUR` or `-DUR`. A bare time is relative to the start of the enclosing block (element, else scene, else the timeline). Marks, `scene.start/.end` and `@bar:beat` are absolute.
- **Top level.** `project "NAME" WxH @FPS` (size and rate are required), `palette NAME COLOR, …`, `tempo BPM [offset T]`, `music "PATH" [from T] [gain DB]`, `image NAME = "PATH"`, `let NAME = VALUE`, `mark NAME at TIME`, `lens N` (default 50), `bg PAINT`, camera and finish properties, elements, and scenes.
- **Scenes.** `scene NAME for D [origin X Y Z] [intent "…"]:`. `for` is required. Scenes play in sequence; the piece ends when the last scene ends. `origin` moves the scene's elements, and the meaning of its `look`, by that offset. `note "…"` lines inside a scene are kept for the storyboard.
- **Elements.** `group`, `rect W H [radius R]`, `ellipse W H`, `poly SIDES R`, `star POINTS R INNER`, `line X1 Y1 X2 Y2`, `path "svg path data"`, `text "…"`, `image NAME`, each followed by `[at T] [for D]` and, when it has properties, a colon. An element inside a scene lasts the whole scene by default; a top-level element lasts the whole piece. `bg` at the top level lasts the whole piece; inside a scene it lasts for the scene and draws over the global one. Only a `group` can contain other elements.
- **Element properties** (indented under the element):

  | Property | Value | Default | Animates |
  |---|---|---|---|
  | `pos` | `X Y [Z]`; X and Y in px or % of the frame, Z in px | `50% 50% 0px`; `0px 0px 0px` inside a group | yes |
  | `scale` | `S` or `SX SY` | `100%` | yes |
  | `rotate` | degrees, clockwise | `0deg` | yes |
  | `tilt` | `X Y` degrees about the horizontal and vertical axes | `0deg 0deg` | yes |
  | `opacity` | percent | `100%` | yes |
  | `anchor` | `X Y` percent of the element's box | `50% 50%` | no |
  | `blend` | `normal`, `add`, `screen`, `multiply` | `normal` | no |
  | `blur` | `on`, `off` (motion blur) | `on` | no |
  | `fill` | paint; shapes only | `white` | solid to solid only |
  | `stroke` | `COLOR WIDTH`; shapes and text | none | no |
  | `dash` | `ON OFF` in px; shapes | none | no |
  | `trim` | `START END` percent of the outline; shapes | `0% 100%` | yes |
  | `size` | `W H`; rect, ellipse, image | from the header, or the image's own size | yes |
  | `radius` | px; rect | from the header, else `0px` | yes |
  | `shadow` | `COLOR BLUR X Y`; shapes, text, images | none | no |
  | `font`, `size`, `weight`, `color`, `align`, `tracking` | text only; `size` is % of frame height or px; `tracking` is px | `"Inter"`, `8%`, `700`, `white`, `center`, `0px` | no |

  Inside a group, `pos` is an offset from the group's own position; a percent is still a percent of the frame. A group takes `pos`, `scale`, `rotate`, `tilt` and `opacity` only.
- **Camera properties** (scene or top level): `look X Y [Z]` (default: the centre of the frame, shifted by the scene's `origin`), `zoom` (default `100%`), `orbit YAW PITCH` (default `0deg 0deg`), `roll` (default `0deg`). All animate.
- **Finish properties** (scene or top level): `exposure` (stops, default `0`), `contrast` (default `100%`), `saturation` (default `100%`), `temperature` (−1 to 1, default `0`), `vignette` (default `0%`), `grain` (default `0%`), `rgbsplit` (default `0px`). All animate. `flash COLOR DUR [at T]` is a one-shot from full to none with ease `arrive`.
- **Animation.** `PROP V0 -> V1 [ease NAME] [over DUR] [-> V2 …] [at T]`. A value is one number or a tuple (`tilt 0deg 28deg -> 0deg 0deg`). Default ease is `pro`. `over` defaults to the time left in the block; in a chain every `over` but the last is required. A static value set inside a scene applies for that scene only and then reverts to the default.

**Diagnostic codes.** `E101` unexpected character · `E102` bad indentation · `E103` unterminated string · `E110` unexpected token · `E111` unknown statement · `E201` unknown name (image, palette colour, `let`) · `E202` unknown property · `E203` unknown easing · `E204` wrong unit · `E205` unknown mark or scene · `E206` duplicate name or ID · `E208` unknown font · `E209` value out of range · `E210` beats used without `tempo` · `E211` project needs a size and a frame rate · `E212` property does not apply to this element · `E301` scene needs a duration · `E302` element extends past its scene · `E303` zero or negative duration · `E304` time before the start · `E305` overlapping animations of one property · `W401` unused `let`, `image` or palette colour · `W404` no scenes · `W405` file not found (an image draws as a placeholder; music is silent).

---

### Task 1: Capability and benchmark spike

De-risks the browser path before anything is built on it. The harness stays in the repo as the performance regression check.

**Files:**
- Create: `bench/index.html`, `bench/capability.ts`, `bench/raster.ts`, `bench/composite.ts`, `bench/encode.ts`, `bench/readback.ts`, `bench/run.mjs`, `bench/vite.config.ts`
- Create: `scripts/gen-test-media.mjs`, `docs/perf.md`
- Modify: `plugin/scripts/setup.mjs` (add component `playwright`), `package.json` (scripts `bench`, `media:test`; dev deps `vite`, `@playwright/test`, `mediabunny`)

**Interfaces:**
- Produces: `node scripts/gen-test-media.mjs [--out tests/media]` writing `still.png` (1920x1080, `testsrc2`), `odd name ünï.png` (1081x607, name with a space and non-ASCII), `huge_8000x6000.png` (8000x6000), and `click_120bpm.wav` (8 s, a click every beat at 120 BPM, first click at 0 s). It reads the FFmpeg path from the data directory's `toolchain.json`.
- Produces: `setup.mjs --only playwright` installs `playwright-core` into the data directory and records `{ ok, module }` in `toolchain.json`.
- Produces: `docs/perf.md` with one results table per browser mode and the two gate decisions below.

- [ ] **Step 1: Add the `playwright` component to `setup.mjs`** and run `node plugin/scripts/setup.mjs --data .vsdata`. Expected: `ok    playwright` and `toolchain.json` has a `playwright` entry.
- [ ] **Step 2: Write `scripts/gen-test-media.mjs`** and run it. Expected: the four files exist; `ffprobe` reports the sizes listed above and a WAV duration of 8 s.
- [ ] **Step 3: Write the bench pages.** Each exposes one async function on `window` returning a plain object:
  - `capability()`: WebGL2 `UNMASKED_RENDERER_WEBGL` and `UNMASKED_VENDOR_WEBGL`; `EXT_color_buffer_float`; Mediabunny `canEncodeVideo('avc', { width: 1080, height: 1920, bitrate: 12e6 })` for `prefer-hardware` and `prefer-software`; whether `new VideoFrame(offscreenCanvas, { timestamp: 0 })` works inside a Worker; whether a Worker can register a `FontFace` and draw text on an `OffscreenCanvas` 2D context.
  - `raster()`: milliseconds to rasterize 100 mixed layers (rounded rects with gradients and shadows, ellipses, stroked paths, text lines) with a 2D `OffscreenCanvas` in a Worker and upload each with `texImage2D`, at average sizes of 256 px and 1024 px.
  - `composite()`: milliseconds per frame at 1080x1920 for 10, 40 and 100 textured quads with alpha blending, and for 1, 4 and 8 full-screen passes.
  - `encode()`: frames per second for 240 frames at 1080x1920 through `CanvasSource` into `Mp4OutputFormat` + `BufferTarget`, inside a Worker, for `prefer-hardware` and `no-preference`. Also encode three 2-second segments at 60 fps separately and return their bytes.
  - `readback()`: frames per second for `readPixels` through a `PIXEL_PACK_BUFFER` with `fenceSync`.
- [ ] **Step 4: Write `bench/run.mjs`.** It serves `bench/` with Vite, runs every function in Edge through Playwright in three modes (headed, `headless: true` with `channel: "msedge"`, and headless with `--use-angle=d3d11 --ignore-gpu-blocklist`), saves the three encoded segments, joins them with `ffmpeg -f concat -c copy`, and checks with `ffprobe -count_frames` that the result has exactly 360 frames. It prints a JSON report.
- [ ] **Step 5: Run `npm run bench` and write `docs/perf.md`** from the report: the tables, the machine description, the date, and these decisions.
  - **Gate A (export path).** If hardware or software AVC encode works in a Worker and the concat check passes, Task 18's in-browser path is primary. If not, Task 19's raw-frame path becomes primary and Task 18 shrinks to the server half.
  - **Gate B (headless GPU).** If a headless mode reports a non-software renderer, `vs render` uses that mode by default. If not, `vs render` defaults to a headed window.
- [ ] **Step 6: Commit** `bench/`, the script, `setup.mjs`, `docs/perf.md`.

### Task 2: Timeline types, easings, track evaluation

**Files:**
- Create: `packages/lang/src/timeline/ir.ts`, `packages/lang/src/timeline/easing.ts`, `packages/lang/src/timeline/tracks.ts`, `packages/lang/src/timeline/fonts.ts`
- Test: `packages/lang/src/timeline/easing.test.ts`, `packages/lang/src/timeline/tracks.test.ts`

**Interfaces:**
- Produces (`ir.ts`):

```ts
export type RGBA = [number, number, number, number];            // 0..1
export type Mat4 = number[];                                     // 16 numbers, column-major
export type EaseSpec =
  | { kind: "bezier"; p: [number, number, number, number] }
  | { kind: "spring"; mass: number; stiffness: number; damping: number }
  | { kind: "fn"; name: "bounce" | "shakeDecay" }
  | { kind: "hold" };
export interface Key { f: number; v: number; ease?: EaseSpec }   // ease shapes the segment that ends at this key
export interface Track { keys: Key[] }                           // sorted by f
export type Tracks = Record<string, Track>;
export type BlendMode = "normal" | "add" | "screen" | "multiply";
export type Stop = { at: number; color: RGBA };
export type Paint =
  | { kind: "solid"; color: RGBA }
  | { kind: "linear"; stops: Stop[]; angle: number }             // degrees; 0 left to right, 90 top to bottom
  | { kind: "radial"; stops: Stop[] };
export type ShapeSpec =
  | { kind: "rect"; w: number; h: number; radius: number }
  | { kind: "ellipse"; w: number; h: number }
  | { kind: "poly"; sides: number; r: number }
  | { kind: "star"; points: number; r: number; inner: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
  | { kind: "path"; d: string };
export interface Shadow { color: RGBA; blur: number; x: number; y: number }
export interface TextSpec { text: string; font: string; size: number; weight: number; color: RGBA;
  align: "left" | "center" | "right"; tracking: number; stroke: { color: RGBA; width: number } | null }   // size, tracking, width in output px
export interface Source { id: string; kind: "image" | "audio"; path: string; duration: number; width: number; height: number }
export interface Layer { id: string; kind: "shape" | "text" | "image" | "group" | "backdrop";
  parent: string | null; scene: string | null;
  start: number; end: number;                                    // frames, [start, end)
  shape: ShapeSpec | null; text: TextSpec | null; source: string | null;
  fill: Paint | null; stroke: { color: RGBA; width: number; dash: number[] | null } | null; shadow: Shadow | null;
  tracks: Tracks;      // posX posY posZ scaleX scaleY rotate tiltX tiltY opacity; shapes and images also w h; shapes also radius trimStart trimEnd fillR fillG fillB fillA
  anchorX: number; anchorY: number; blend: BlendMode; motionBlur: boolean }
export interface AudioClip { source: string; start: number; sourceIn: number; gainDb: number }
export interface SceneInfo { name: string; start: number; end: number; intent: string | null; notes: string[]; origin: [number, number, number] }
export interface StatementInfo { file: string; line: number; start: number; end: number }
export interface Timeline { version: 2; name: string; width: number; height: number; fps: number;
  duration: number; tempo: { bpm: number; offset: number } | null; palette: Record<string, RGBA>;
  sources: Record<string, Source>; layers: Layer[];              // source order
  camera: { lens: number; tracks: Tracks };                      // lookX lookY lookZ zoom yaw pitch roll
  finish: Tracks;        // exposure contrast saturation temperature vignette grain rgbsplit flash flashR flashG flashB
  audio: AudioClip[]; marks: Record<string, number>; scenes: SceneInfo[];
  statements: Record<string, StatementInfo> }
```

- Produces (`easing.ts`): `EASINGS: Record<string, EaseSpec>`, `DEFAULT_EASE = "pro"`, `evalEase(spec: EaseSpec, u: number): number`.
- Produces (`tracks.ts`): `evalTrack(track: Track | undefined, f: number, fallback: number): number`.
- Produces (`fonts.ts`): `BUNDLED_FONTS = ["Inter", "Anton", "Instrument Serif", "JetBrains Mono"] as const`.

The 22 presets:

| Name | Spec |
|---|---|
| `linear` | bezier 0, 0, 1, 1 |
| `soft` | bezier 0.37, 0, 0.63, 1 |
| `smooth` | bezier 0.65, 0, 0.35, 1 |
| `pro` | bezier 0.76, 0, 0.24, 1 |
| `snap` | bezier 0.87, 0, 0.13, 1 |
| `slam` | bezier 0.85, 0, 0.15, 1 |
| `arrive` | bezier 0.16, 1, 0.3, 1 |
| `arriveSoft` | bezier 0.22, 1, 0.36, 1 |
| `depart` | bezier 0.7, 0, 0.84, 0 |
| `departSoft` | bezier 0.64, 0, 0.78, 0 |
| `pop` | bezier 0.34, 1.56, 0.64, 1 |
| `anticipate` | bezier 0.36, 0, 0.66, −0.56 |
| `swing` | bezier 0.68, −0.6, 0.32, 1.6 |
| `m3Emph` | bezier 0.05, 0.7, 0.1, 1 |
| `m3Exit` | bezier 0.3, 0, 0.8, 0.15 |
| `velRamp` | bezier 0.9, 0, 0.1, 1 |
| `spring.default` | spring mass 1, stiffness 170, damping 26 |
| `spring.wobbly` | spring 1, 180, 12 |
| `spring.stiff` | spring 1, 210, 20 |
| `spring.remotion` | spring 1, 100, 10 |
| `bounce` | fn `bounce` |
| `shakeDecay` | fn `shakeDecay` |

- [ ] **Step 1: Write the failing tests.**

```ts
test("every preset starts at 0 and ends at 1", () => {
  for (const [name, spec] of Object.entries(EASINGS)) {
    expect(evalEase(spec, 0), name).toBeCloseTo(0, 6);
    expect(evalEase(spec, 1), name).toBeCloseTo(1, 2);
  }
  expect(Object.keys(EASINGS)).toHaveLength(22);
});
test("known values", () => {
  expect(evalEase(EASINGS.linear, 0.25)).toBeCloseTo(0.25, 6);
  expect(evalEase(EASINGS.pro, 0.5)).toBeCloseTo(0.5, 4);
  expect(evalEase(EASINGS.arrive, 0.5)).toBeGreaterThan(0.9);
  expect(evalEase(EASINGS.depart, 0.5)).toBeLessThan(0.1);
  expect(evalEase(EASINGS.bounce, 0.5)).toBeCloseTo(0.765625, 6);
  expect(evalEase(EASINGS.shakeDecay, 0.5)).toBeCloseTo(0.92414, 4);
});
test("overshoot", () => {
  const peak = (s: EaseSpec) => Math.max(...Array.from({ length: 201 }, (_, i) => evalEase(s, i / 200)));
  expect(peak(EASINGS.pop)).toBeGreaterThan(1.05);
  expect(peak(EASINGS.pop)).toBeLessThan(1.15);
  expect(peak(EASINGS["spring.wobbly"])).toBeGreaterThan(1.1);
  expect(peak(EASINGS["spring.default"])).toBeLessThan(1.02);
});
test("evalTrack", () => {
  const t = { keys: [{ f: 10, v: 1 }, { f: 20, v: 3, ease: EASINGS.linear }, { f: 30, v: 5, ease: { kind: "hold" as const } }] };
  expect(evalTrack(undefined, 5, 7)).toBe(7);
  expect(evalTrack(t, 0, 7)).toBe(1);
  expect(evalTrack(t, 15, 7)).toBeCloseTo(2, 6);
  expect(evalTrack(t, 29.9, 7)).toBe(3);
  expect(evalTrack(t, 30, 7)).toBe(5);
  expect(evalTrack(t, 99, 7)).toBe(5);
});
```

- [ ] **Step 2: Run** `npx vitest run packages/lang/src/timeline`. Expected: FAIL, modules missing.
- [ ] **Step 3: Implement.** A key with no `ease` is linear. Details the tests do not fix:
  - Bezier: solve `x(t) = u` by Newton's method with a bisection fallback, then return `y(t)`.
  - Spring: unit step response of a damped spring with `ω0 = sqrt(k/m)`, `ζ = c / (2·sqrt(k·m))`. Time is scaled so `u = 1` is the settle time `T = ln(1000) / (ζ·ω0)`. Underdamped: `1 − e^(−ζω0t)·(cos(ωd·t) + (ζω0/ωd)·sin(ωd·t))` with `ωd = ω0·sqrt(1 − ζ²)`. For `ζ ≥ 1` use the critically damped form `1 − e^(−ω0t)·(1 + ω0t)` with `T = 9.23 / ω0`. Return exactly 1 at `u = 1`.
  - `bounce`: the easings.net `easeOutBounce` with `n1 = 7.5625`, `d1 = 2.75`.
  - `shakeDecay`: `(1 − e^(−5u)) / (1 − e^(−5))`.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 3: Matrices, camera, frame recipes, canonical JSON, segments

**Files:**
- Create: `packages/lang/src/timeline/mat.ts`, `packages/lang/src/timeline/path.ts`, `packages/lang/src/timeline/recipe.ts`, `packages/lang/src/timeline/canonical.ts`, `packages/lang/src/timeline/segments.ts`, `packages/lang/src/node/hash.ts`, `packages/lang/src/node/index.ts`
- Test: `packages/lang/src/timeline/mat.test.ts`, `packages/lang/src/timeline/path.test.ts`, `packages/lang/src/timeline/recipe.test.ts`, `packages/lang/src/timeline/segments.test.ts`

**Interfaces:**
- Consumes: Task 2 types and `evalTrack`.
- Produces:

```ts
// mat.ts
export type Vec3 = [number, number, number];
export function identity(): Mat4;
export function multiply(a: Mat4, b: Mat4): Mat4;                 // a · b
export function translation(x: number, y: number, z: number): Mat4;
export function rotationX(deg: number): Mat4;
export function rotationY(deg: number): Mat4;
export function rotationZ(deg: number): Mat4;                     // positive is clockwise on screen (Y runs down)
export function scaling(x: number, y: number, z: number): Mat4;
export function perspective(f: number, width: number, height: number, near: number, far: number): Mat4;   // focal length in px
export function lookAt(eye: Vec3, target: Vec3, up: Vec3): Mat4;
export function transformPoint(m: Mat4, p: Vec3): Vec3;
export function project(m: Mat4, p: Vec3): { x: number; y: number; w: number };   // NDC after the divide; w is the view depth
// path.ts
export interface Polyline { points: [number, number][]; closed: boolean }
export function flattenPath(d: string, tolerance?: number): Polyline[];           // M L H V C S Q T A Z, absolute and relative; default tolerance 0.25 px
export function pathBounds(d: string): { x: number; y: number; w: number; h: number };
export function polylineLength(line: Polyline): number;
// recipe.ts
export const SHUTTER = 0.25;                 // frames each side of the frame time: a 180° shutter, centred
export function shapeBox(shape: ShapeSpec): { w: number; h: number };
export interface DrawLayer { id: string; kind: "shape" | "text" | "image" | "backdrop"; opacity: number; blend: BlendMode;
  shape: ShapeSpec | null;                    // numbers resolved at the frame
  fill: Paint | null; stroke: Layer["stroke"]; shadow: Shadow | null; trim: [number, number] | null;   // null means the whole outline
  text: TextSpec | null; source: string | null;
  width: number; height: number;              // content box in px; 0 0 for text, whose box only the rasterizer knows
  ax: number; ay: number; model: Mat4; open: Mat4; close: Mat4; depth: number }
export interface FinishDraw { exposure: number; contrast: number; saturation: number; temperature: number;
  vignette: number; grain: number; rgbsplit: number; flash: number; flashColor: [number, number, number]; seed: number }
export interface FrameRecipe { frame: number; width: number; height: number; layers: DrawLayer[];
  camera: { viewProj: Mat4; open: Mat4; close: Mat4 }; finish: FinishDraw }
export function cameraAt(tl: Timeline, frame: number): { eye: Vec3; viewProj: Mat4 };
export function frameRecipe(tl: Timeline, frame: number): FrameRecipe;
// canonical.ts, segments.ts, node/hash.ts
export function canonicalJson(value: unknown): string;          // sorted keys, numbers rounded to 6 decimals, -0 as 0
export const SEGMENT_SECONDS = 2;
export interface ExportSettings { codec: "avc"; bitrate: number; engine: string }
export interface Segment { index: number; start: number; end: number; hash: string }
export function segmentRanges(tl: Timeline): { index: number; start: number; end: number }[];
export function segmentKey(tl: Timeline, start: number, end: number, settings: ExportSettings): string;
export function dirtySegments(prev: Segment[], next: Segment[]): number[];
export function sha256(text: string): string;                   // hex
```

- [ ] **Step 1: Write the failing tests.** Build a `Timeline` literal `tl` by hand: 30 fps, 1080x1920, duration 90, lens 50, one scene `s1` on frames 0–60 with origin `[0, 0, 0]`. Layers in source order: `bg` (backdrop, solid black, frames 0–90); `card` (rect 400x300, scene `s1`, frames 0–60, `posX` keys `0 → 600` linear over frames 0–30); `far` (ellipse 100x100, frames 0–90, `posZ` 1500); `g` (group, frames 0–90, `rotate` 90, `opacity` 0.5); `kid` (rect 50x50, parent `g`, frames 0–90, `posX` 100, `opacity` 0.5).

```ts
test("path geometry", () => {
  expect(pathBounds("M 10 20 L 110 20 L 110 70 Z")).toEqual({ x: 10, y: 20, w: 100, h: 50 });
  const b = pathBounds("M0 0 C 0 100 100 100 100 0");
  expect(b.w).toBeCloseTo(100, 0); expect(b.h).toBeCloseTo(75, 0);
  const c = pathBounds("M 0 50 A 50 50 0 1 1 100 50 A 50 50 0 1 1 0 50");
  expect(c.w).toBeCloseTo(100, 0); expect(c.h).toBeCloseTo(100, 0);
  const [line] = flattenPath("M0 0 H 100 V 100");
  expect(line.points).toEqual([[0, 0], [100, 0], [100, 100]]);
  expect(polylineLength(line)).toBe(200);
});
test("the default camera maps the frame one to one", () => {
  const vp = frameRecipe(tl, 0).camera.viewProj;                 // f = 50 × 1080 / 36 = 1500
  expect(project(vp, [0, 0, 0])).toMatchObject({ x: expect.closeTo(-1, 6), y: expect.closeTo(1, 6), w: expect.closeTo(1500, 6) });
  expect(project(vp, [1080, 1920, 0])).toMatchObject({ x: expect.closeTo(1, 6), y: expect.closeTo(-1, 6) });
});
test("a layer at depth f appears at half size", () => {
  expect(project(frameRecipe(tl, 0).camera.viewProj, [1080, 960, 1500]).x).toBeCloseTo(0.5, 6);
});
test("zoom 200% doubles a depth-0 layer", () => {
  expect(project(frameRecipe(withCamera({ zoom: 2 }), 0).camera.viewProj, [810, 960, 0]).x).toBeCloseTo(1, 6);
});
test("yaw 90 puts the eye on the side; pitch raises it; roll turns the picture clockwise", () => {
  expect(cameraAt(withCamera({ yaw: 90 }), 0).eye).toEqual([expect.closeTo(2040, 4), expect.closeTo(960, 4), expect.closeTo(0, 4)]);
  expect(cameraAt(withCamera({ pitch: 30 }), 0).eye[1]).toBeCloseTo(960 - 750, 4);
  const p = project(frameRecipe(withCamera({ roll: 90 }), 0).camera.viewProj, [1080, 960, 0]);
  expect(p.x).toBeCloseTo(0, 6); expect(p.y).toBeCloseTo(-0.5625, 6);
});
test("layers active at the frame, far to near, source order on ties", () => {
  const r = frameRecipe(tl, 15);
  expect(r.layers.map((l) => l.id)).toEqual(["bg", "far", "card", "kid"]);
  expect(r.layers[0]).toMatchObject({ kind: "backdrop", width: 1080, height: 1920, model: identity() });
});
test("model, shutter open and shutter close", () => {
  const card = frameRecipe(tl, 15).layers.find((l) => l.id === "card")!;
  expect(transformPoint(card.model, [200, 150, 0])).toEqual([expect.closeTo(300, 6), expect.closeTo(960, 6), expect.closeTo(0, 6)]);
  expect(transformPoint(card.model, [0, 0, 0])[0]).toBeCloseTo(100, 6);
  expect(transformPoint(card.open, [200, 150, 0])[0]).toBeCloseTo(295, 6);     // frame 14.75
  expect(transformPoint(card.close, [200, 150, 0])[0]).toBeCloseTo(305, 6);    // frame 15.25
  expect(card.depth).toBeCloseTo(1500, 6);
});
test("groups move and fade their children and are not drawn", () => {
  const kid = frameRecipe(tl, 15).layers.find((l) => l.id === "kid")!;
  expect(transformPoint(kid.model, [25, 25, 0])).toEqual([expect.closeTo(540, 6), expect.closeTo(1060, 6), expect.closeTo(0, 6)]);
  expect(kid.opacity).toBeCloseTo(0.25, 6);
});
test("a scene origin shifts its elements", () => { /* origin [2000, 0, 0]: the box centre of a default-positioned rect is [2540, 960, 0] */ });
test("motionBlur off pins open and close to the frame", () => { /* open and close deep-equal model */ });
test("animated shape numbers and fill are resolved in the recipe", () => { /* w track 100 → 200 linear: shape.w is 150 and width is 150 at the midpoint; fillR track gives a solid fill */ });
test("defaults", () => {
  expect(frameRecipe(tl, 0).finish).toMatchObject({ exposure: 0, contrast: 1, saturation: 1, flash: 0, flashColor: [1, 1, 1], seed: 0 });
});
test("out of range frames give an empty recipe instead of throwing", () => {
  expect(frameRecipe(tl, -5).layers).toEqual([]);
  expect(frameRecipe(tl, 100000).layers).toEqual([]);
});
test("degenerate values never produce NaN or Infinity", () => {
  for (const cam of [{ zoom: 0 }, { zoom: 1e9 }]) for (const scale of [0, 1]) {
    const r = frameRecipe(withCamera(cam, { cardScale: scale }), 15);
    const nums = [...r.camera.viewProj, ...r.layers.flatMap((l) => [...l.model, ...l.open, ...l.close, l.depth])];
    expect(nums.every(Number.isFinite)).toBe(true);
  }
});
test("canonicalJson is stable", () => {
  expect(canonicalJson({ b: 1.00000004, a: -0 })).toBe('{"a":0,"b":1}');
});
test("segments", () => {
  expect(segmentRanges(tl).map((s) => [s.start, s.end])).toEqual([[0, 60], [60, 90]]);
  expect(segmentKey(tl, 0, 60, settings)).not.toBe(segmentKey(tl, 60, 90, settings));
  expect(dirtySegments([{ index: 0, start: 0, end: 60, hash: "a" }], [{ index: 0, start: 0, end: 60, hash: "a" }, { index: 1, start: 60, end: 90, hash: "b" }])).toEqual([1]);
});
test("a change outside a segment leaves its key unchanged", () => { /* move a key of `far` at frame 80: key of [0,60) equal, key of [60,90) differs */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Decisions the tests do not fix:
  - **World.** Units are output pixels; X right, Y down, Z away from the viewer.
  - **Local matrix.** `T(pos) · Rz(rotate) · Ry(tiltY) · Rx(tiltX) · S(scale) · T(−anchorX × width, −anchorY × height)`. World is the parent's world times the local matrix. A scene's `origin` is a translation applied to its root elements. Root elements default to the frame centre; children of a group default to `0 0 0`. Groups multiply their opacity into their children and are not drawn. For text, `width` and `height` are 0, so the last factor is the identity; the engine applies the anchor shift once it has measured the text (Task 12).
  - **Camera.** Focal length `f = lens × width / 36` px. Eye distance `d = f / zoom`, with `zoom` clamped to `[0.001, 1000]`. `eye = look + d × (sin(yaw)·cos(pitch), −sin(pitch), −cos(yaw)·cos(pitch))`. `pitch` is clamped to ±89°. Up is `(0, −1, 0)` turned about the view axis by `roll`; positive `roll` turns the picture clockwise. Projection uses `perspective(f, width, height, 1, 1e6)` and flips Y so the top of the frame is NDC `+1`. Track fallbacks: `lookX = width / 2`, `lookY = height / 2`, `lookZ = 0`, `zoom = 1`, `yaw = pitch = roll = 0`.
  - **Order.** Backdrops first in source order, with the identity as model and the frame as box. Everything else far to near, where layers that lie in one plane keep source order (`timeline/order.ts`, changed 2026-12-21 after the first real renders: sorting by `depth` alone hid the content of a tilted card behind the card). Pair by pair: a layer whose box corners are all on the far side of another's plane is drawn first; layers in one plane, and a layer whose `pos` point sits on another's plane, keep source order; pairs whose screen bounds do not overlap put no order on each other. Whatever that leaves open goes by `depth` (the view-space distance of the layer's `pos` point), largest first, with depths within `1e-6` in source order.
  - `open` and `close` are the world matrices at `frame − SHUTTER` and `frame + SHUTTER`; the camera's `open` and `close` likewise. A cut is not crossed (`evalTrackFrom`, added 2026-12-21): when a track steps (a `hold` key that changes the value, or two keys on one frame) between the frame and a shutter end, that end is read from the frame's side of the step, so the first frame after a scene cut is not blurred between two shots.
  - `shapeBox`: rect and ellipse `w × h`; poly and star `2r × 2r`; line `|x2 − x1| × |y2 − y1|`; path, the size of `pathBounds`. An image's box is its `w`/`h` tracks, else its source size.
  - `finish.seed` is the frame number. `segmentKey` is the canonical JSON of the settings, the width, height and fps, and the `frameRecipe` of every frame in the range.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 4: Lexer and parser

**Files:**
- Create: `packages/lang/src/diagnostics.ts`, `packages/lang/src/syntax/lexer.ts`, `packages/lang/src/syntax/ast.ts`, `packages/lang/src/syntax/parser.ts`
- Test: `packages/lang/src/syntax/parser.test.ts`, `packages/lang/src/diagnostics.test.ts`

**Interfaces:**
- Produces:

```ts
export interface Diagnostic { code: string; severity: "error" | "warning" | "info"; file: string;
  line: number; col: number; endLine: number; endCol: number; message: string;
  suggestion?: string; fix?: { line: number; col: number; endLine: number; endCol: number; text: string } }
export const ALL_CODES: string[];
export function formatDiagnostic(d: Diagnostic): string;
export function parse(text: string, file: string): { ast: File; diagnostics: Diagnostic[] };
```

- `ast.ts` defines a typed tree the parser, compiler and formatter share: a `File` of statements; each statement has `kind`, a source `span`, an optional `id`, an optional trailing `comment`, and for block statements a `body`. Statement kinds: `project`, `palette`, `tempo`, `music`, `imageDecl`, `let`, `mark`, `lens`, `bg`, `scene`, `note`, `element` (with an `element` field: `group`, `rect`, `ellipse`, `poly`, `star`, `line`, `path`, `text`, `image`), `prop`, `flash`, `blank`, `comment`. Comments and blank lines are kept as nodes so the formatter can reproduce them. Values are tagged (`num` with a unit, `color`, `str`, `ident`, `size`, `fps`, `mpos`, `paint`). Lines and columns are 1-based; end columns are exclusive.

- [ ] **Step 1: Write the failing tests.** `EXAMPLE` is the code block in "Language subset", verbatim.

```ts
test("parses the example in the plan without diagnostics", () => {
  const { ast, diagnostics } = parse(EXAMPLE, "halo.vs");
  expect(diagnostics).toEqual([]);
  expect(ast.body.map((s) => s.kind)).toEqual(["project", "palette", "tempo", "music", "imageDecl", "let", "mark", "lens", "bg", "blank", "scene", "blank", "scene"]);
  const card = (ast.body[12] as SceneStmt).body[0] as ElementStmt;
  expect(card.element).toBe("group");
  expect(card.body.map((s) => (s as ElementStmt | PropStmt).kind)).toEqual(["prop", "prop", "element", "element", "element"]);
});
test("statement ids and comments", () => {
  const { ast } = parse('scene s for 2s:\n  rect 100 100:  #box\n    scale 100% -> 110%  # push\n', "t.vs");
  const box = (ast.body[0] as SceneStmt).body[0] as ElementStmt;
  expect(box.id).toBe("box");
  expect((box.body[0] as PropStmt).comment).toBe("push");
});
test("a color at the end of a line is a color, not an id", () => {
  const { ast } = parse("bg #fff\n", "t.vs");
  expect(ast.body[0].id).toBeUndefined();
});
test("animation chains", () => {
  const { ast } = parse("zoom 100% -> 120% ease snap over 6f -> 100% ease arrive at 2s\n", "t.vs");
  const p = ast.body[0] as PropStmt;
  expect(p.chain.steps).toHaveLength(2);
  expect(p.chain.steps[0].ease).toBe("snap");
});
test("tuple values in a chain", () => {
  const p = parse("tilt 0deg 28deg -> 0deg 0deg ease spring.default over 36f\n", "t.vs").ast.body[0] as PropStmt;
  expect(p.chain.start).toHaveLength(2);
  expect(p.chain.steps[0].values).toHaveLength(2);
  expect(p.chain.steps[0].ease).toBe("spring.default");
});
test("paint functions", () => {
  const p = parse("fill linear(#fff, signal, 45deg)\n", "t.vs").ast.body[0] as PropStmt;
  expect(p.chain.start[0]).toMatchObject({ kind: "paint", paint: "linear", angle: 45 });
  expect((p.chain.start[0] as PaintValue).stops).toHaveLength(2);
});
test("element headers", () => {
  const e = parse('scene s for 2s:\n  text "Hi" at 12f for 1s\n', "t.vs").ast.body[0] as SceneStmt;
  expect(e.body[0]).toMatchObject({ kind: "element", element: "text" });
  expect((e.body[0] as ElementStmt).at).toBeDefined();
});
test("errors carry positions and keep going", () => {
  const { diagnostics } = parse('image a = "a.png\n\tzoom 1\nwibble 3\n', "t.vs");
  expect(diagnostics.map((d) => d.code)).toEqual(["E103", "E102", "E111"]);
  expect(diagnostics[0]).toMatchObject({ line: 1, col: 11 });
});
test("formatDiagnostic", () => {
  expect(formatDiagnostic({ code: "E203", severity: "error", file: "drop.vs", line: 14, col: 9, endLine: 14, endCol: 14,
    message: 'unknown easing "snapp"', suggestion: "snap", fix: { line: 14, col: 9, endLine: 14, endCol: 14, text: "snap" } }))
    .toBe('E203 drop.vs:14:9 unknown easing "snapp" → did you mean "snap"? fix: 14:9-14:14="snap"');
});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** a hand-written lexer (indent and dedent tokens, tabs are `E102`) and a recursive-descent parser. The parser never throws: on an error it records a diagnostic, skips to the end of the line, and continues. `E111` suggests the nearest statement keyword by edit distance. A property keyword is any identifier at the start of a line inside a block; whether it exists is the compiler's question (`E202`).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 5: Compiler

**Files:**
- Create: `packages/lang/src/compile/units.ts`, `packages/lang/src/compile/names.ts`, `packages/lang/src/compile/compile.ts`
- Test: `packages/lang/src/compile/compile.test.ts`, `packages/lang/src/compile/units.test.ts`

**Interfaces:**
- Consumes: `parse`, the AST, Task 2 types, `EASINGS`, `BUNDLED_FONTS`, `shapeBox`.
- Produces:

```ts
export interface SourceMeta { id: string; path: string; kind: "image" | "audio"; duration: number; width: number; height: number }
export interface Refs { sources: string[]; fonts: string[] }                 // paths and font names exactly as written
export function collectRefs(ast: File): Refs;
export interface CompileInput { file: string; text: string;
  sources: Record<string, SourceMeta | null>;     // key: path as written; null = file not found
  fonts: string[] }                               // font family names that can be used
export interface CompileResult { timeline: Timeline | null; diagnostics: Diagnostic[] }
export function compile(input: CompileInput): CompileResult;
export function nearest(word: string, candidates: string[]): string | undefined;   // names.ts, edit distance ≤ 2
```

- [ ] **Step 1: Write the failing tests.** `input(src)` builds a `CompileInput` with a fake `sources` map: `a.png` 1920x1080 id `aaaaaaaaaaaaaaaa`, `bed.wav` audio 8 s id `bbbbbbbbbbbbbbbb`, `missing.png` null; fonts are `BUNDLED_FONTS`. `P30` is the line `project "t" 1080x1920 @30`.

```ts
test("scenes in sequence, frames, and tempo units", () => {
  const { timeline: tl, diagnostics } = compile(input(`
project "t" 1080x1920 @60
tempo 120
scene one for 1bar:
  rect 200 100
scene two for 2b:
  ellipse 50 50 at 1b for 1b
`));
  expect(diagnostics).toEqual([]);
  expect(tl!.scenes).toEqual([
    { name: "one", start: 0, end: 120, intent: null, notes: [], origin: [0, 0, 0] },
    { name: "two", start: 120, end: 180, intent: null, notes: [], origin: [0, 0, 0] }]);
  expect(tl!.duration).toBe(180);
  expect(tl!.layers.map((l) => [l.id, l.scene, l.start, l.end])).toEqual([["one/1", "one", 0, 120], ["two/1", "two", 150, 180]]);
  expect(tl!.layers[0]).toMatchObject({ kind: "shape", parent: null, shape: { kind: "rect", w: 200, h: 100, radius: 0 },
    fill: { kind: "solid", color: [1, 1, 1, 1] }, anchorX: 0.5, anchorY: 0.5, blend: "normal", motionBlur: true, tracks: {} });
});
test("animation becomes keys in output pixels with the default ease", () => {
  // P30, scene s for 2s, rect 100 100:  pos 0% 50% -> 100% 50% over 1s   and   scale 1.05
  expect(layer.tracks.posX.keys).toEqual([{ f: 0, v: 0 }, { f: 30, v: 1080, ease: EASINGS.pro }]);
  expect(layer.tracks.scaleX.keys).toEqual([{ f: 0, v: 1.05 }]);
  expect(layer.tracks.scaleY.keys).toEqual([{ f: 0, v: 1.05 }]);
});
test("local time: `at end-6f` inside an element", () => {
  // opacity 100% -> 0% over 6f at end-6f on an element that spans frames 0..60
  expect(layer.tracks.opacity.keys).toEqual([{ f: 54, v: 1 }, { f: 60, v: 0, ease: EASINGS.pro }]);
});
test("a scene-level static value reverts at the scene end", () => {
  // scene one for 2s (0..60): saturation 80%   then scene two
  expect(tl.finish.saturation.keys).toEqual([{ f: 0, v: 0.8, ease: { kind: "hold" } }, { f: 60, v: 1, ease: { kind: "hold" } }]);
});
test("flash", () => { /* flash red 2f at 1s @30fps: flash keys [{f:30,v:1,hold},{f:32,v:0,ease:arrive}], flashR/G/B hold keys 1,0,0 */ });
test("groups, ids and parents", () => {
  // scene s for 1s:  group:  #card  /  pos 50% 50%  /  rect 100 100:  #face  /  pos 10px 20px
  expect(tl.layers.map((l) => [l.id, l.kind, l.parent])).toEqual([["card", "group", null], ["face", "shape", "card"]]);
  expect(tl.layers[1].tracks.posX.keys).toEqual([{ f: 0, v: 10 }]);
});
test("palette, paints and backdrops", () => {
  // palette ink #0d0d0e ; bg linear(#ffffff, #000000, 90deg) ; scene s for 1s: rect 10 10: fill ink
  expect(tl.palette.ink).toEqual([13 / 255, 13 / 255, 14 / 255, 1]);
  expect(tl.layers[0]).toMatchObject({ kind: "backdrop", start: 0, end: 30,
    fill: { kind: "linear", angle: 90, stops: [{ at: 0, color: [1, 1, 1, 1] }, { at: 1, color: [0, 0, 0, 1] }] } });
  expect(tl.layers[1].fill).toEqual({ kind: "solid", color: [13 / 255, 13 / 255, 14 / 255, 1] });
});
test("a solid fill animates as four tracks", () => {
  // fill #ff0000 -> #0000ff over 10f
  expect(layer.tracks.fillR.keys).toEqual([{ f: 0, v: 1 }, { f: 10, v: 0, ease: EASINGS.pro }]);
  expect(layer.tracks.fillB.keys).toEqual([{ f: 0, v: 0 }, { f: 10, v: 1, ease: EASINGS.pro }]);
});
test("size, radius and trim animate; header values are the static shape", () => { /* rect 100 50 radius 8 with size 100 50 -> 200 50: tracks w, h; shape stays {w:100,h:50,radius:8} */ });
test("camera: a static look reverts, lens is static", () => {
  // lens 35 ; scene one for 2s: look 25% 50% ; scene two for 2s   (P30)
  expect(tl.camera.lens).toBe(35);
  expect(tl.camera.tracks.lookX.keys).toEqual([{ f: 0, v: 270, ease: { kind: "hold" } }, { f: 60, v: 540, ease: { kind: "hold" } }]);
});
test("a scene origin moves the default look", () => {
  // scene one for 2s ; scene two for 2s origin 2000px 0px 0px   (P30)
  expect(tl.scenes[1].origin).toEqual([2000, 0, 0]);
  expect(tl.camera.tracks.lookX.keys).toEqual([{ f: 0, v: 540, ease: { kind: "hold" } }, { f: 60, v: 2540, ease: { kind: "hold" } }]);
});
test("no look keys when no scene has an origin or a look", () => { expect(tl.camera.tracks.lookX).toBeUndefined(); });
test("top-level elements last the whole piece", () => { /* a rect before the scenes: scene null, start 0, end duration, id "top/1" */ });
test("text sizes resolve to pixels", () => { /* size 10% in a 1920-high frame is 192; font "Anton"; default weight 700, align center */ });
test("music becomes one audio clip", () => { /* music "bed.wav" from 1s gain -6db: audio [{ source: "bbbbbbbbbbbbbbbb", start: 0, sourceIn: 1, gainDb: -6 }] */ });
test("a missing image compiles to a placeholder with a warning", () => {
  const r = compile(input(`${P30}\nimage m = "missing.png"\nscene s for 1s:\n  image m\n`));
  expect(r.diagnostics.map((d) => d.code)).toEqual(["W405"]);
  expect(r.timeline!.sources["missing:m"]).toMatchObject({ kind: "image", width: 400, height: 400 });
  expect(r.timeline!.layers[0].source).toBe("missing:m");
});
test("errors", () => {
  expect(codes(`${P30}\nscene s for 1s:\n  image nope\n`)).toContain("E201");
  expect(codes(`${P30}\nscene s for 1s:\n  rect 10 10:\n    scael 2\n`)).toContain("E202");
  expect(codes(`${P30}\nscene s for 1bar:\n  rect 10 10\n`)).toContain("E210");
  expect(codes(`${P30}\nscene s:\n  rect 10 10\n`)).toContain("E301");
  expect(codes(`${P30}\nscene s for 1s:\n  rect 10 10 at 0.5s for 1s\n`)).toContain("E302");
  expect(codes(`project "t"\nscene s for 1s:\n  rect 10 10\n`)).toContain("E211");
  expect(codes(`${P30}\nscene s for 1s:\n  ellipse 10 10:\n    radius 4\n`)).toContain("E212");
  expect(codes(`${P30}\nscene s for 1s:\n  text "x":\n    font "Nope Sans"\n`)).toContain("E208");
  expect(codes(`${P30}\nlet x = 3\nscene s for 1s:\n  rect 10 10\n`)).toContain("W401");
  expect(codes(`${P30}\n`)).toEqual(["W404"]);
});
test("no scenes is an empty timeline, not an error", () => { expect(compile(input(`${P30}\n`)).timeline!.duration).toBe(0); });
test("did-you-mean carries a fix", () => {
  const d = diag(`${P30}\nscene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n`, "E203");
  expect(d.suggestion).toBe("snap");
  expect(d.fix).toEqual({ line: 4, col: 23, endLine: 4, endCol: 28, text: "snap" });
});
test("an unknown palette colour suggests the nearest one", () => { /* palette ink …; fill inky → E201 with suggestion "ink" */ });
test("auto ids count elements in source order within their scene", () => { /* group then its rect in scene s: "s/1", "s/2" */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Decisions the tests do not fix:
  - Seconds for a beat position: `offset + beats · 60 / bpm`. A duration in beats has no offset. Scene and element bounds are rounded to whole frames from absolute seconds, so beat grids do not drift. Key frames may be fractional.
  - Key frames in every track are absolute timeline frames, including keys written with element-local times. A static property writes one key at the block's start; a property never written has no track.
  - Percent of the frame: X against the width, Y against the height. Z takes px only (`E204` otherwise).
  - A chain on a tuple property writes keys on every component track.
  - Camera `look` written inside a scene is relative to the scene's `origin`. When any scene has an `origin` or a `look`, every scene start gets a hold key on `lookX`, `lookY` and `lookZ` (its own value, else `origin + frame centre`). Other scene-level statics revert to the property default at the scene end.
  - Top-level camera and finish statements write keys from frame 0 with no revert.
  - `timeline` is `null` only when there is an error diagnostic.
  - Source IDs are the `SourceMeta.id` values; a file that is `null` in `sources` gets the id `missing:NAME`, `W405`, and a 400x400 box unless `size` is given. Missing music adds no audio clip.
  - A `bg` inside a scene is a backdrop layer with that scene's bounds.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 6: Formatter, fixes, explain

**Files:**
- Create: `packages/lang/src/fmt.ts`, `packages/lang/src/fix.ts`, `packages/lang/src/explain.ts`
- Modify: `packages/lang/src/index.ts` (export the public API of Tasks 2–6)
- Test: `packages/lang/src/fmt.test.ts`, `packages/lang/src/fix.test.ts`, `packages/lang/src/explain.test.ts`

**Interfaces:**
- Produces:

```ts
export function format(text: string, file: string): string;                 // returns text unchanged if it has syntax errors
export function applyFixes(text: string, diagnostics: Diagnostic[]): string; // applies every `fix`, last position first
export function explainCode(code: string): string | null;                    // one paragraph per code in the plan's list
export function explainAt(tl: Timeline, frame: number): string;              // scene, layers and values at that frame, with statement ids
```

- [ ] **Step 1: Write the failing tests.**

```ts
test("canonical form", () => {
  expect(format('project "t" 1080x1920 @30\nscene  s  for 2s :\n    rect 10 10:\n        scale 1.05->1.2   ease snap   #k1\n        pos 5 6\n#note\n', "t.vs"))
    .toBe('project "t" 1080x1920 @30\nscene s for 2s:\n  rect 10 10:\n    scale 105% -> 120% ease snap  #k1\n    pos 5px 6px\n# note\n');
});
test("format is idempotent and keeps comments and single blank lines", () => {
  expect(format(format(EXAMPLE, "d.vs"), "d.vs")).toBe(format(EXAMPLE, "d.vs"));
  expect(format(EXAMPLE, "d.vs")).toBe(EXAMPLE);
});
test("format leaves a file with syntax errors untouched", () => { /* text with E103 comes back identical */ });
test("applyFixes", () => {
  const text = 'project "t" 1080x1920 @30\nscene s for 1s:\n  rect 10 10:\n    scale 1 -> 2 ease snapp\n';
  const fixed = applyFixes(text, compile(input(text)).diagnostics);
  expect(fixed).toContain("ease snap\n");
  expect(compile(input(fixed)).diagnostics.filter((d) => d.severity === "error")).toEqual([]);
});
test("every diagnostic code has an explanation", () => {
  for (const code of ALL_CODES) expect(explainCode(code), code).toMatch(/\w{20,}/);
});
test("explainAt names the scene and the statement behind each value", () => {
  expect(explainAt(tl, 15)).toMatch(/scene one/);
  expect(explainAt(tl, 15)).toMatch(/one\/1 .*rect/);
});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The formatter prints from the AST: two-space indent, single spaces between tokens, `->` with spaces, percent properties in `%`, lengths in `px` (except sizes in element headers, which stay bare), IDs after two spaces, comments as `# text`, at most one blank line in a row, one newline at the end.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 7: Loader and incremental project pipeline

**Files:**
- Create: `packages/lang/src/pipeline.ts`, `packages/lang/src/node/load.ts`
- Test: `packages/lang/src/pipeline.test.ts`, `packages/lang/src/node/load.test.ts`

**Interfaces:**
- Produces:

```ts
export interface ProjectState { revision: number; timeline: Timeline | null;      // last good timeline; null before the first good compile
  diagnostics: Diagnostic[]; segments: Segment[]; dirty: number[]; dirtyRanges: [number, number][] }
export class Project {
  constructor(settings: ExportSettings, hash: (text: string) => string);
  update(input: CompileInput): ProjectState;
}
// node/load.ts
export interface LoaderIO { readFile(path: string): Promise<string>; probe(path: string): Promise<SourceMeta | null>; fonts: string[] }
export function loadProject(entry: string, io: LoaderIO): Promise<CompileInput>;
```

- [ ] **Step 1: Write the failing tests.** `SRC` is 6 s at 30 fps: three scenes of 2 s, one rect each.

```ts
test("a comment-only edit changes nothing downstream", () => {
  const a = project.update(input(SRC));
  const b = project.update(input(SRC + "# just a note\n"));
  expect(b.timeline).toBe(a.timeline);          // same object: early cutoff
  expect(b.dirty).toEqual([]);
  expect(b.revision).toBe(a.revision);
});
test("an edit dirties only the segments it touches", () => {
  // change the fill of the rect in the third scene
  expect(next.dirty).toEqual([2]);
  expect(next.dirtyRanges).toEqual([[120, 180]]);
});
test("a broken save keeps the last good timeline", () => {
  const good = project.update(input(SRC));
  const bad = project.update(input(SRC + "wibble\n"));
  expect(bad.timeline).toBe(good.timeline);
  expect(bad.diagnostics.some((d) => d.code === "E111")).toBe(true);
});
test("an empty file is a state with no timeline and no throw", () => { expect(project.update(input("")).segments).toEqual([]); });
test("loadProject resolves refs relative to the entry file", async () => { /* fake LoaderIO; sources keyed by path as written; a path the probe cannot find maps to null */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** each stage as a pure function memoized on the hash of its input (text → AST → timeline → segments). A stage whose output hash is unchanged returns the previous object, so later stages hit their memo. `revision` increases only when the timeline changes.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 8: Media core: toolchain, probe, hashes

**Files:**
- Create: `packages/media/src/toolchain.ts`, `packages/media/src/probe.ts`, `packages/media/src/hashes.ts`
- Test: `packages/media/src/media.test.ts` (uses `tests/media`, generated by Task 1's script in a `beforeAll`)

**Interfaces:**
- Produces:

```ts
export interface Toolchain { dataDir: string; ffmpeg: string; ffprobe: string; encoders: Record<string, boolean>; playwright: string | null }
export function resolveDataDir(flag?: string): string;
export function findToolchain(dataDir: string): Toolchain;        // throws VsError("X001", "toolchain missing: run setup …")
export class VsError extends Error { code: string }
export function probe(tc: Toolchain, path: string): Promise<Omit<SourceMeta, "id"> | null>;   // null when the file is missing or is not an image or audio
export class HashCache { constructor(cacheDir: string); hashFile(path: string): Promise<string>; }   // sha256 hex; cached by path, size, mtime
export function sourceId(hash: string): string;                   // first 16 hex characters
```

- [ ] **Step 1: Write the failing tests.**

```ts
test("probe reads images and audio", async () => {
  expect(await probe(tc, m("still.png"))).toMatchObject({ kind: "image", width: 1920, height: 1080, duration: 0 });
  const wav = (await probe(tc, m("click_120bpm.wav")))!;
  expect(wav.kind).toBe("audio"); expect(wav.duration).toBeCloseTo(8, 1);
});
test("awkward names and sizes", async () => {
  expect(await probe(tc, m("odd name ünï.png"))).toMatchObject({ kind: "image", width: 1081, height: 607 });
  expect(await probe(tc, m("huge_8000x6000.png"))).toMatchObject({ width: 8000, height: 6000 });
});
test("missing and non-media files give null", async () => {
  expect(await probe(tc, m("nope.png"))).toBeNull();
  expect(await probe(tc, textFile)).toBeNull();
});
test("hashes are stable and cached", async () => {
  const cache = new HashCache(dir);
  const a = await cache.hashFile(m("still.png"));
  expect(a).toMatch(/^[0-9a-f]{64}$/);
  expect(await cache.hashFile(m("still.png"))).toBe(a);           // second call reads hashes.json, not the file
  expect(sourceId(a)).toBe(a.slice(0, 16));
});
test("a changed file gets a new hash", async () => { /* rewrite a temp file: hash differs */ });
test("a missing toolchain gives X001", () => { expect(() => findToolchain(emptyDir)).toThrow(/X001/); });
```

- [ ] **Step 2: Run** `npx vitest run packages/media`. Expected: FAIL.
- [ ] **Step 3: Implement.** ffprobe is spawned with an argument array, never through a shell. An image is any file whose first stream is video with one frame and no duration.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 9: CLI: check, fmt, explain, compile

**Files:**
- Create: `packages/media/src/session.ts`, `packages/media/src/cli.ts`, `tests/fixtures/mini.vs`, `tests/helpers/project.ts`
- Modify: `packages/media/package.json` (`bin: { "vs": "dist/cli.js" }`, dep `@videoscript/lang`)
- Test: `packages/media/src/cli.test.ts`

**Interfaces:**
- Consumes: `loadProject`, `Project`, `sha256`, Task 8.
- Produces:

```ts
export class Session {                                           // one open project
  static open(entry: string, tc: Toolchain, settings?: Partial<ExportSettings>): Promise<Session>;
  readonly entry: string; readonly cacheDir: string;
  refresh(): Promise<ProjectState>;                              // re-reads the file, probes and hashes new sources
  state(): ProjectState;
  sourcePath(id: string): string | null;                         // only ids in the current timeline
}
export function main(argv: string[], out?: (line: string) => void): Promise<number>;   // returns the exit code
// tests/helpers/project.ts
export function tempProject(): Promise<{ dir: string; entry: string }>;   // copies mini.vs into a fresh temp folder and tests/media/* into its media/ subfolder
```

- Commands: `vs check FILE [--fix] [--json]` (exit 1 if any error), `vs fmt FILE [--write] [--check]`, `vs explain CODE`, `vs explain FILE @TIME`, `vs compile FILE [-o PATH]`. All accept `--data DIR`. `board`, `serve` and `render` arrive in Tasks 16, 15 and 19.
- `tests/fixtures/mini.vs`, used by every later task that needs a project:

```
project "mini" 1080x1920 @30
palette ink #0d0d0e, paper #f4f1ea, signal #ff5b2e
image still = "media/still.png"
music "media/click_120bpm.wav" gain -6db
bg paper

scene one for 2s intent "a square slides in":
  rect 300 300:  #sq
    fill signal
    pos 20% 50% -> 50% 50% ease arrive over 20f

scene two for 2s intent "the picture and a title":
  image still:
    size 960px 540px
  text "MINI":
    font "Anton"
    size 10%
    color ink
    pos 50% 75%

scene three for 2s intent "a slow push":
  ellipse 400 400:  #dot
    fill ink
  zoom 100% -> 120% ease soft
```

- [ ] **Step 1: Write the failing tests** against `main` with `tempProject()`.

```ts
test("check passes on the fixture", async () => { expect(await main(["check", entry])).toBe(0); });
test("check prints diagnostics and exits 1 on errors", async () => {
  const lines: string[] = [];
  expect(await main(["check", bad], (l) => lines.push(l))).toBe(1);
  expect(lines[0]).toMatch(/^E203 bad\.vs:\d+:\d+ unknown easing "snapp" → did you mean "snap"\? fix: /);
});
test("check --fix rewrites the file and then passes", async () => { /* exit 0 on the second run */ });
test("fmt --check exits 1 when the file is not canonical; --write fixes it", async () => {});
test("explain code and explain at a time", async () => { /* "E203" paragraph; `explain FILE @1s` names scene one and #sq */ });
test("compile writes a timeline with real source ids and metadata", async () => { /* 180 frames, a 16-hex image source 1920 wide, one audio clip */ });
test("an unknown command prints usage and exits 2", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** `--json` prints one JSON array of diagnostics. Bundled fonts plus any font file paths the script names are the usable fonts.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 10: Renderer core and the browser test harness

**Files:**
- Create: `packages/engine/src/gl/context.ts`, `packages/engine/src/gl/program.ts`, `packages/engine/src/gl/targets.ts`, `packages/engine/src/math.ts`, `packages/engine/src/shaders/quad.vert.ts`, `packages/engine/src/shaders/layer.frag.ts`, `packages/engine/src/shaders/finish.frag.ts`, `packages/engine/src/renderer.ts`
- Create: `packages/engine/harness/index.html`, `packages/engine/harness/harness.ts`, `packages/engine/vite.config.ts`, `playwright.config.ts`, `tests/browser/helpers.ts`
- Test: `packages/engine/src/math.test.ts` (Vitest), `tests/browser/renderer.spec.ts` (Playwright)

**Interfaces:**
- Consumes: `FrameRecipe`, `DrawLayer`, `Mat4`, `multiply` from `@videoscript/lang`.
- Produces:

```ts
export const ENGINE_VERSION: string;
export interface Quality { scale: number; blurTaps: number; grain: boolean; look: "normal" | "sketch" }
export const QUALITY_FINAL: Quality;   // { scale: 1, blurTaps: 12, grain: true, look: "normal" }
export const QUALITY_PLAY: Quality;    // { scale: 0.5, blurTaps: 1, grain: false, look: "normal" }
export const QUALITY_BOARD: Quality;   // { scale: 0.5, blurTaps: 1, grain: false, look: "sketch" }
export interface LayerTexture { tex: WebGLTexture; width: number; height: number;   // texture size in texels
  scale: number; pad: number }         // texels per layer px, and the transparent margin in texels on every side
export type TextureLookup = (layer: DrawLayer) => LayerTexture | null;      // null: the layer is skipped
export class Renderer {
  constructor(canvas: OffscreenCanvas | HTMLCanvasElement);
  readonly gl: WebGL2RenderingContext;
  info(): { vendor: string; renderer: string; software: boolean };          // software: SwiftShader, llvmpipe, or "Software"
  render(recipe: FrameRecipe, textures: TextureLookup, quality: Quality): void;
  readPixels(): Uint8Array;                                                 // RGBA, top row first
  dispose(): void;
}
// math.ts
export function layerHomography(viewProj: Mat4, model: Mat4, frameW: number, frameH: number): number[] | null;   // 3x3 row-major: layer px (x, y, 1) -> output px (X·w, Y·w, w); null when singular
export function invert3(m: number[]): number[] | null;
export function quadBounds(h: number[], w: number, hgt: number, frameW: number, frameH: number, pad: number):
  { x0: number; y0: number; x1: number; y1: number } | "full" | null;       // "full": some corner is behind the camera; null: nothing to draw
export function onScreenScale(h: number[], w: number, hgt: number): number; // output px per layer px at the box centre, the larger axis
```

- The harness page exposes `window.vsRender(recipe, quality?) → Promise<number[]>` (RGBA bytes) and `window.vsInfo()`. In this task it gives every layer a flat texture of its solid fill colour, one texel per layer px, no pad; Task 11 replaces that with the rasterizer. `playwright.config.ts` starts the harness with Vite and runs tests in Edge (`channel: "msedge"`), headed or headless according to Gate B in `docs/perf.md`. `tests/browser/helpers.ts` exports `tlOf(width, height, layers, extra?)` (a `Timeline` literal builder), `render(page, tl, frame, quality?)` and `px(bytes, width, x, y)`.

- [ ] **Step 1: Write the failing tests.** `math.test.ts`, with `vp` the default camera's `viewProj` for a 1080x1920 frame (Task 3):

```ts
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
test("degenerate layers", () => {
  expect(layerHomography(vp, multiply(translation(540, 960, 0), scaling(0, 0, 1)), 1080, 1920)).toBeNull();
  const behind = layerHomography(vp, translation(540, 960, -3000), 1080, 1920)!;
  expect(quadBounds(behind, 100, 100, 1080, 1920, 0)).toBeNull();
  expect(quadBounds(layerHomography(vp, translation(5000, 960, 0), 1080, 1920)!, 100, 100, 1080, 1920, 0)).toBeNull();
});
test("a layer crossing the camera plane asks for the full frame", () => {
  // a 4000x4000 layer lying along the view axis, centred on the eye: two corners in front, two behind
  const model = multiply(multiply(translation(540, 960, -1500), rotationX(90)), translation(-2000, -2000, 0));
  expect(quadBounds(layerHomography(vp, model, 1080, 1920)!, 4000, 4000, 1080, 1920, 0)).toBe("full");
});
```

`renderer.spec.ts`, on a 200x200 frame (focal length 277.78 px) with a black backdrop unless stated:

```ts
test("a full-frame rect fills every pixel", async () => { /* red 200x200: px(0,0) and px(199,199) are [255,0,0,255] */ });
test("opacity and draw order", async () => { /* white at 50% over black: about 128 (±2) */ });
test("scale and position", async () => { /* a 100x100 white rect centred: px(100,100) white, px(10,10) black */ });
test("rotation", async () => { /* a 160x20 bar rotated 90deg: px(100,30) white, px(30,100) black */ });
test("tilt foreshortens", async () => { /* a 100x100 square with tilt 0deg 60deg: px(100,100) and px(115,100) white, px(60,100) and px(140,100) black */ });
test("depth shrinks", async () => { /* a 100x100 square at z 277.78: px(120,100) white, px(130,100) black */ });
test("nearer layers cover farther ones whatever the source order", async () => {
  /* red at z 0 first in source, blue at z 100 second, same place: px(100,100) is red */
});
test("camera zoom 200% doubles", async () => { /* a 50x50 square: px(145,100) white, px(155,100) black */ });
test("camera orbit shows parallax", async () => { /* two small squares at z 0 and z 300 on the centre line: with yaw 20deg their screen x differ by more than 20 px */ });
test("blend modes", async () => { /* add: [128,0,0] + [0,128,0] gives [128,128,0]; multiply and screen against known values */ });
test("a backdrop ignores the camera", async () => { /* green backdrop, yaw 40deg, zoom 300%: px(5,5) is green */ });
test("finish", async () => {
  // exposure +1 doubles mid grey (64 -> 128 ±2); saturation 0 makes [200,50,50] grey; flash 1 with flashColor [1,0,0] is pure red;
  // rgbsplit 4 shifts the red and blue edges of a white bar apart; vignette 0.5 darkens corners and leaves the centre
});
test("grain is deterministic per seed and absent when quality.grain is false", async () => {});
test("degenerate geometry draws nothing", async () => {
  // each of: a layer with scale 0; a layer at z -3000 (behind the eye); a camera zoom track of 0; of 1e9
  // renders without throwing, and the layer adds no pixel that differs from the backdrop-only render (zoom 1e9 excepted: no NaN, alpha 255 everywhere)
});
test("the renderer reports its GPU", async () => { expect((await info()).renderer).toMatch(/\w/); });
```

- [ ] **Step 2: Run** `npx vitest run packages/engine` and `npx playwright test tests/browser/renderer.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Two passes: layers into a scene target (RGBA8, premultiplied alpha, cleared to opaque black), then one finish pass to the canvas. Output space is pixels with the origin at the top left. For each layer in recipe order: build its homography from `camera.viewProj × model`; skip it when that is `null` or `quadBounds` is `null`; draw the bounds as a quad (the whole frame for `"full"`); in the fragment shader map the pixel back through the inverse homography, discard it when the mapped point is behind the camera or outside the texture, sample, multiply by opacity, and blend. A backdrop skips the camera and fills the frame. Finish order: rgbsplit, exposure (`× 2^stops`), temperature, contrast around 0.5, saturation with Rec.709 luma, vignette, flash, grain. The canvas is sized to the recipe size times `quality.scale`. Raw WebGL calls stay inside `gl/` and `renderer.ts`; shader sources and pass order are plain data, so a WebGPU backend can be added later. `look: "sketch"` is implemented in Task 16.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 11: Rasterizer and raster cache

**Files:**
- Create: `packages/lang/src/timeline/outline.ts`, `packages/engine/src/raster.ts`, `packages/engine/src/raster-cache.ts`, `packages/engine/src/lru.ts`
- Modify: `packages/engine/harness/harness.ts` (use the rasterizer)
- Test: `packages/lang/src/timeline/outline.test.ts`, `packages/engine/src/lru.test.ts`, `packages/engine/src/raster.test.ts` (Vitest, pure parts), `tests/browser/raster.spec.ts`

**Interfaces:**
- Consumes: `DrawLayer`, `flattenPath`, `polylineLength`, `canonicalJson`, `LayerTexture`, `onScreenScale`.
- Produces:

```ts
// lang: outline.ts
export function shapeOutline(shape: ShapeSpec, tolerance?: number): Polyline[];           // in the layer's box, origin at its top left
export function trimPolylines(lines: Polyline[], start: number, end: number): Polyline[]; // 0..1 of the total length
// engine
export function contentKey(layer: DrawLayer): string;       // canonical JSON of kind, shape, fill, stroke, shadow, trim, text, source, width, height
export function scaleStep(onScreen: number, boxW: number, boxH: number): number;          // the smallest power of √2 at or above onScreen, capped so no side exceeds 4096 px
export function rasterizeLayer(layer: DrawLayer, scale: number, images: (id: string) => ImageBitmap | null): { canvas: OffscreenCanvas; pad: number };
export class Lru<K, V> { constructor(maxBytes: number, onEvict: (v: V) => void); get(k: K): V | undefined;
  set(k: K, v: V, bytes: number): void; readonly bytes: number }
export class RasterCache {
  constructor(gl: WebGL2RenderingContext, maxBytes?: number);                             // default 512 MB
  lookupFor(recipe: FrameRecipe, quality: Quality, images: (id: string) => ImageBitmap | null): TextureLookup;
  stats(): { bytes: number; textures: number; rasters: number };
  dispose(): void;
}
```

- [ ] **Step 1: Write the failing tests.** Vitest:

```ts
test("outlines", () => {
  const [r] = shapeOutline({ kind: "rect", w: 100, h: 50, radius: 0 });
  expect(r).toEqual({ points: [[0, 0], [100, 0], [100, 50], [0, 50]], closed: true });
  const [c] = shapeOutline({ kind: "ellipse", w: 100, h: 100 });
  expect(polylineLength(c)).toBeCloseTo(Math.PI * 100, 0);
  expect(shapeOutline({ kind: "star", points: 5, r: 50, inner: 20 })[0].points).toHaveLength(10);
  expect(shapeOutline({ kind: "poly", sides: 6, r: 50 })[0].points).toHaveLength(6);
});
test("trim cuts by length", () => {
  const line = [{ points: [[0, 0], [100, 0]] as [number, number][], closed: false }];
  expect(trimPolylines(line, 0.25, 0.75)).toEqual([{ points: [[25, 0], [75, 0]], closed: false }]);
  const half = trimPolylines(shapeOutline({ kind: "rect", w: 100, h: 50, radius: 0 }), 0, 0.5);
  expect(half).toEqual([{ points: [[0, 0], [100, 0], [100, 50]], closed: false }]);
  expect(trimPolylines(line, 0.5, 0.5)).toEqual([]);
});
test("scale steps", () => {
  expect(scaleStep(1, 100, 100)).toBeCloseTo(1, 6);
  expect(scaleStep(1.2, 100, 100)).toBeCloseTo(Math.SQRT2, 6);
  expect(scaleStep(0.3, 100, 100)).toBeCloseTo(0.353553, 5);
  expect(scaleStep(8, 1000, 1000)).toBeCloseTo(4, 6);          // 8000 px would pass the 4096 cap
});
test("Lru evicts least recently used past the byte limit and calls onEvict", () => {});
test("contentKey ignores placement", () => { /* two DrawLayers differing only in model, opacity and depth share a key */ });
```

`raster.spec.ts`, on a 200x200 frame with a black backdrop unless stated:

```ts
test("rounded rect", async () => { /* 100x100 radius 30, white: px(100,100) and px(58,100) white, px(52,52) black */ });
test("ellipse", async () => { /* 100x100: px(100,100) white, px(52,52) black */ });
test("poly, star and path", async () => { /* triangle path "M 0 0 L 100 0 L 50 100 Z": px(100,90) white, px(55,145) black; star centre white, a notch between two points black */ });
test("linear and radial paints", async () => {
  // 200x200 rect, linear(white, black, 90deg): px(100,10) > 230, px(100,190) < 25, px(10,100) within 3 of px(190,100)
  // radial(white, black): centre > 230, px(100,5) < 40
});
test("fill none with a stroke", async () => { /* 100x100 rect, stroke red 10: px(50,100) and px(47,100) red, px(100,100) and px(57,100) black */ });
test("dash", async () => { /* a 160 px line, width 10, dash 20 20: px(30,100) white, px(50,100) black */ });
test("trim", async () => { /* the same line, trim 0% 50%: px(60,100) white, px(140,100) black */ });
test("shadow", async () => { /* white backdrop, white 80x80 rect, shadow #000000cc 20 0 20: px(100,155) below 235, px(100,20) is 255 */ });
test("a solid fill animates without a new raster for unchanged content", async () => { /* stats().rasters grows by 1 per distinct fill colour, by 0 for a repeated frame */ });
test("a scaled-up layer is rasterized at its on-screen size", async () => { /* a 20x20 white rect at scale 800%: px(23,100) at least 250 and px(17,100) at most 5 */ });
test("the cache evicts past its byte budget and keeps drawing", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** with an `OffscreenCanvas` 2D context. The canvas covers the layer's box times `scale` plus `pad` texels on every side; `pad` covers half the stroke width and the shadow's blur and offset. Shapes without trim use canvas path primitives; with trim, stroke the polylines from `trimPolylines`. `lookupFor` computes each layer's `onScreenScale` from the recipe, multiplies by `quality.scale`, picks the `scaleStep`, and caches the uploaded texture under `contentKey + step`. Textures use linear filtering and premultiplied alpha.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 12: Text, fonts, images

**Files:**
- Create: `packages/engine/assets/fonts/` (`Inter-Variable.ttf`, `Anton-Regular.ttf`, `InstrumentSerif-Regular.ttf`, `JetBrainsMono-Variable.ttf`, and each family's `OFL.txt`), `packages/engine/src/fonts.ts`, `packages/engine/src/text.ts`, `packages/engine/src/assets.ts`
- Modify: `packages/engine/src/raster.ts` (text and image kinds), `packages/engine/src/renderer.ts` (anchor shift for text), `packages/engine/harness/harness.ts`
- Test: `tests/browser/text.spec.ts`, `tests/browser/images.spec.ts`, goldens in `tests/golden/`

**Interfaces:**
- Produces:

```ts
export const FONT_FILES: Record<string, string>;                       // family -> file name, one entry per name in BUNDLED_FONTS
export function loadFonts(baseUrl: string, target?: FontFaceSet): Promise<void>;   // registers all bundled fonts; works in a Worker
export function textBox(spec: TextSpec): { width: number; height: number };        // in layer px, before scale
export function drawText(ctx: OffscreenCanvasRenderingContext2D, spec: TextSpec, scale: number, x: number, y: number): void;
export class AssetPool {
  constructor(opts: { urlFor(sourceId: string): string });
  prepare(recipe: FrameRecipe): Promise<void>;                         // resolves when every image the recipe needs is loaded or known missing
  image(id: string): ImageBitmap | null;
  dispose(): void;
}
```

- Font files come from the `google/fonts` repository (`ofl/inter`, `ofl/anton`, `ofl/instrumentserif`, `ofl/jetbrainsmono`). Each `OFL.txt` is committed beside its font. The harness gains `window.vsRenderWithAssets(recipe, assets: Record<string, string>, quality?)`.

- [ ] **Step 1: Write the failing tests.** `expectGolden(name, bytes, w, h)` in `tests/browser/helpers.ts` compares with `pixelmatch` (threshold 0.1) and fails above 0.5% differing pixels; `UPDATE_GOLDENS=1` rewrites the file.

```ts
// text.spec.ts
test("each bundled font draws", async () => { /* goldens text-inter.png, text-anton.png, text-serif.png, text-mono.png: "Halo One", 12% of 1920, white on black */ });
test("stroke and shadow", async () => { /* golden text-stroke.png: white fill, black 6px stroke, soft shadow, on mid grey */ });
test("the anchor centres the measured box on pos", async () => { /* the bounding box of lit pixels is centred on (540, 960) within 3 px */ });
test("alignment moves lines inside the box", async () => { /* two lines of different length: left, center, right golden text-align.png */ });
test("tracking widens the box", async () => { /* tracking 20px makes the lit box wider than tracking 0px by at least 100 px for 8 letters */ });
test("a weight a font does not have is not faked", async () => { /* Anton at weight 700 renders byte-equal to weight 400 */ });
test("text stays sharp under camera zoom", async () => { /* zoom 400%: an edge transition of a letter stem spans at most 3 px */ });
// images.spec.ts
test("an image draws at its own size and stretches with size", async () => { /* still.png at 1920x1080 in a 1920x1080 frame equals the file within 2 of 255 mean; size 960 540 covers the centre quarter */ });
test("a file with an awkward name loads", async () => { /* "odd name ünï.png" */ });
test("a very large image draws from a capped texture", async () => { /* huge_8000x6000.png: no throw; stats().bytes below 4096×4096×4 for that layer */ });
test("a missing image draws a crossed box with its name", async () => {
  // source "missing:badge", size 400x400, white backdrop: the centre pixel is the stroke colour, the corners of the box are the stroke colour,
  // a point halfway between centre and an edge midpoint is the placeholder fill
});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Text is drawn with the canvas 2D text API, the stroke under the fill with round joins, `\n` breaking lines, line height 1.2. Each font is registered with the weight range it really has (a static font as `1 1000`, so nothing is synthesized). The renderer shifts a text layer by `(−ax × box.width, −ay × box.height)` before applying `model`, using `(texture size − 2 × pad) / scale` as the box. Images load once with `createImageBitmap`; a load that fails marks the id missing. A layer whose image is missing is drawn as a pale box with a 2 px outline, both diagonals, and the name after `missing:` (else the source id) in JetBrains Mono. Read the goldens back yourself before accepting them: the text must be legible, uncropped, and in the right face.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 13: Motion blur

**Files:**
- Modify: `packages/engine/src/shaders/layer.frag.ts`, `packages/engine/src/renderer.ts`, `packages/engine/src/math.ts`
- Test: `tests/browser/blur.spec.ts`

**Interfaces:**
- Consumes: `DrawLayer.open`, `.close`, `FrameRecipe.camera.open`, `.close`, `Quality.blurTaps`.
- Produces: `tapHomographies(recipe: FrameRecipe, layer: DrawLayer, taps: number): number[][] | null` in `math.ts` (one inverse-ready homography per tap; `null` when any is singular).

- [ ] **Step 1: Write the failing tests.**

```ts
test("a still layer is identical with blur on and off", async () => { /* byte-equal renders for taps 12 and taps 1 */ });
test("a moving edge becomes a ramp", async () => {
  // 40x40 white square in 200x200, open 10 px left of model, close 10 px right, taps 12
  // centre pixel is 255; a pixel 5 px outside the leading edge is strictly between 0 and 255; 15 px outside is 0
});
test("taps 1 gives a hard edge", async () => { /* the same pixel is 0 */ });
test("a camera push smears away from the centre", async () => { /* camera open zoom 1, close zoom 1.2: an off-centre dot becomes a streak along the line through the centre */ });
test("a spinning layer smears along its arc", async () => { /* a bar with open and close 10deg apart: its tip region has partial values, its centre stays 255 */ });
test("blur never draws outside the union of the tap bounds", async () => { /* pixels 30 px beyond the travel are exactly the backdrop */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** For tap `i` of `N`, blend `open` and `close` element by element at `(i + 0.5) / N` for both the layer and the camera, build that tap's homography, and pass the inverses as a uniform array of `N` 3x3 matrices; the fragment shader averages the `N` samples. The quad drawn is the union of the bounds of every tap. Use one tap when `open` and `close` are equal within `1e-4` for both layer and camera, or when `blurTaps` is 1.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 14: Worker and player

**Files:**
- Create: `packages/engine/src/protocol.ts`, `packages/engine/src/worker.ts`, `packages/engine/src/player.ts`, `packages/engine/src/index.ts`
- Test: `tests/browser/player.spec.ts`

**Interfaces:**
- Produces (`protocol.ts`):

```ts
export type ToWorker =
  | { t: "init"; canvas: OffscreenCanvas; mediaBase: string; fontsBase: string }
  | { t: "timeline"; timeline: Timeline }
  | { t: "seek"; frame: number; quality: "play" | "final" }       // the newest seek wins; older ones are dropped
  | { t: "export"; job: ExportJob } | { t: "cancelExport" };
export type FromWorker =
  | { t: "ready"; info: { vendor: string; renderer: string; software: boolean } }
  | { t: "frame"; frame: number; ms: number }
  | { t: "error"; message: string }
  | { t: "exportProgress"; index: number; done: number; total: number }
  | { t: "exportSegment"; index: number; hash: string; data: ArrayBuffer }
  | { t: "exportDone" };
export interface ExportJob { timeline: Timeline; segments: Segment[]; bitrate: number; mode: "encode" | "raw" }
```

- Produces (`player.ts`):

```ts
export class Player {
  constructor(canvas: HTMLCanvasElement, opts: { mediaBase: string; fontsBase: string; workerUrl: URL });
  ready(): Promise<{ vendor: string; renderer: string; software: boolean }>;
  setTimeline(tl: Timeline): void;                 // keeps the current frame, clamped to the new duration
  play(): void; pause(): void; seek(frame: number): void;
  readonly frame: number; readonly playing: boolean;
  on(event: "frame" | "state" | "error", cb: (data: unknown) => void): () => void;
  worker: Worker;                                  // the exporter and the storyboard post through this
  dispose(): void;
}
```

- [ ] **Step 1: Write the failing tests** against a harness page that mounts a `Player` on a compiled copy of `tests/fixtures/mini.vs`.

```ts
test("ready reports a renderer", async () => {});
test("seek draws that frame at final quality", async () => { /* canvas is full size; pixels match vsRender of the same recipe */ });
test("play advances in real time and uses play quality", async () => { /* after 1 s the frame is within 3 of fps; canvas width is half */ });
test("pause re-renders the current frame at final quality", async () => {});
test("with music, audio drives the clock", async () => { /* frame tracks AudioContext time within 2 frames */ });
test("a new timeline keeps the playhead and redraws", async () => {});
test("seeking past the end clamps to the last frame; an empty timeline draws black and does not throw", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The worker owns a `Renderer`, a `RasterCache` and an `AssetPool` on the transferred canvas; for each seek it awaits `prepare(recipe)` and then renders. The player owns the clock: an `AudioContext` when the timeline has audio, `performance.now()` otherwise. On each animation frame it posts a `seek` for the frame the clock points at. Music is fetched from `mediaBase`, decoded once, and started from the matching offset with its gain.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 15: Media server and `vs serve`

**Files:**
- Create: `packages/media/src/server.ts`
- Modify: `packages/media/src/cli.ts` (`serve`), `packages/media/package.json` (dep `ws`)
- Test: `packages/media/src/server.test.ts`

**Interfaces:**
- Consumes: `Session`.
- Produces:

```ts
export interface ServerOptions { session: Session; port?: number; editorDir: string; fontsDir: string; watch?: boolean }
export interface ServerHandle { url: string; port: number; close(): Promise<void> }
export function startServer(opts: ServerOptions): Promise<ServerHandle>;      // default port 4717, next free port if taken
export interface StatePayload { revision: number; file: string; timeline: Timeline | null; diagnostics: Diagnostic[];
  segments: (Segment & { cached: boolean })[]; dirtyRanges: [number, number][] }
```

- Routes: `GET /api/state` → `StatePayload`. `WS /api/live` sends `{ type: "state", ...StatePayload }` on connect and after every change, and `{ type: "export", … }` during exports. `GET /media/source/:id` serves a source file with `Range` support. `GET /fonts/:file`. Everything else serves `editorDir`.
- `vs serve FILE [--port N] [--no-watch]` prints the URL and keeps running.

- [ ] **Step 1: Write the failing tests** with `fetch` and `ws` against a server on `tempProject()`.

```ts
test("state returns the compiled timeline and segment list", async () => { /* 180 frames, 3 segments, none cached */ });
test("saving the file pushes a new state over the socket", async () => { /* revision increases within 2 s */ });
test("a broken save keeps the last timeline and reports diagnostics", async () => {
  // write "wibble" into the file: the pushed state has the same revision and timeline, and an E111 diagnostic
});
test("a half-written file does not crash the watcher", async () => { /* truncate to 0 bytes, then restore: server still answers */ });
test("sources honour Range", async () => { /* 206 with Content-Range for bytes=0-99 */ });
test("only sources of the current timeline are served", async () => {
  expect((await fetch(url + "/media/source/0000000000000000")).status).toBe(404);
  expect((await fetch(url + "/media/source/..%2F..%2Fsecret")).status).toBe(404);
  expect((await fetch(url + "/media/source/missing:badge")).status).toBe(404);
});
test("requests for another host or from another origin are refused", async () => {
  expect((await fetch(url + "/api/state", { headers: { Host: "evil.example" } })).status).toBe(403);
  expect((await fetch(url + "/api/state", { headers: { Origin: "https://evil.example" } })).status).toBe(403);
});
test("the server listens on 127.0.0.1 only", async () => { /* address().address === "127.0.0.1" */ });
test("a taken port falls through to the next one", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** with `node:http`, `ws`, and `fs.watch` debounced by 80 ms. Accept only `Host` values `127.0.0.1:PORT` and `localhost:PORT`. Refuse any request, and any socket upgrade, whose `Origin` header is present and is not the server's own origin. IDs must match `^[0-9a-f]{16}$`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 16: Storyboard: panels, sketch look, sheets, `vs board`

> **Built, then replaced on 2026-12-21** after two trials of the plugin. What is below describes the first version. Since then the panels of a scene stand together under one heading, `Panel.camera` holds words (`pushes in`, `pans left`) instead of `cameraMove`, arrows show only what a thing does itself, and names appear only where the script gives them. `packages/lang/src/board.ts` has the types as they are; the reasons are in `docs/decisions/milestone-0-1.md`.

**Files:**
- Create: `packages/lang/src/board.ts`, `packages/engine/src/board-sheet.ts`, `packages/editor/vite.config.ts` (multi-page), `packages/editor/board.html`, `packages/editor/src/board-runner.ts`, `packages/media/src/browser.ts`, `packages/media/src/board.ts`
- Modify: `packages/engine/src/shaders/finish.frag.ts` and `renderer.ts` (the sketch look), `packages/engine/src/protocol.ts` (add `{ t: "board"; panels: Panel[] }` to `ToWorker` and `{ t: "boardPanel"; index: number; bitmap: ImageBitmap }` to `FromWorker`), `packages/engine/src/worker.ts`, `packages/engine/src/player.ts` (add `renderBoard(panels: Panel[]): Promise<ImageBitmap[]>`), `packages/media/src/cli.ts` (`board`), `packages/lang/src/index.ts`
- Test: `packages/lang/src/board.test.ts`, `tests/browser/board.spec.ts`, `packages/media/src/board.test.ts`

**Interfaces:**
- Consumes: `frameRecipe`, `canonicalJson`, `project`, `Renderer`, `QUALITY_BOARD`, `startServer`, `Toolchain.playwright`.
- Produces:

```ts
// lang: board.ts
export interface Panel { scene: string; index: number; frame: number; label: "pose" | "start" | "end";
  caption: { title: string; time: string; intent: string | null; notes: string[]; texts: string[] };
  arrows: { id: string; from: [number, number]; to: [number, number] }[];     // output px
  cameraMove: boolean }
export function boardPanels(tl: Timeline): Panel[];
export function hasMotion(tl: Timeline): boolean;            // some track has two keys with different values
// engine: board-sheet.ts
export interface Sheet { canvas: OffscreenCanvas; rects: { index: number; x: number; y: number; w: number; h: number }[] }
export function composeSheets(panels: Panel[], bitmaps: ImageBitmap[], frame: { width: number; height: number }): Sheet[];
// media
export function openPage(tc: Toolchain, url: string, opts?: { headed?: boolean; browser?: "msedge" | "chrome"; extraArgs?: string[] }):
  Promise<{ page: import("playwright-core").Page; close(): Promise<void> }>;   // throws VsError X202 when the browser is not found
export function boardFile(entry: string, tc: Toolchain, opts?: { outDir?: string; headed?: boolean; browser?: "msedge" | "chrome" }): Promise<string[]>;
```

- `vs board FILE [-o DIR] [--headed] [--browser NAME]` writes `board-01.png`, `board-02.png`, … into `.videoscript/out/` (or `DIR`), prints each path, and prints `no scenes: nothing to board` with exit code 0 for an empty project.
- `board.html?auto=1` renders every panel through the worker, composes the sheets, posts each PNG to `PUT /api/board/sheet/:n`, and reports through the page title: `vs:running`, `vs:done`, `vs:error <message>`.

- [ ] **Step 1: Write the failing tests.** `board.test.ts` uses a `Timeline` literal at 30 fps, 1080x1920, with three 60-frame scenes: `a` (intent "a still card", one note "nothing moves yet") holds a still rect and a text layer "Halo"; `b` holds rect `mover` whose `posX` runs 200 → 800 linear across the scene; `c` holds a still rect while the camera `zoom` runs 1 → 1.5.

```ts
test("one panel for a still scene, three for a moving one", () => {
  const p = boardPanels(tl);
  expect(p.map((x) => [x.scene, x.label, x.frame])).toEqual([
    ["a", "pose", 36],
    ["b", "start", 60], ["b", "pose", 96], ["b", "end", 119],
    ["c", "start", 120], ["c", "pose", 156], ["c", "end", 179]]);
  expect(p.map((x) => x.index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
});
test("arrows sit on the scene's first panel", () => {
  const p = boardPanels(tl);
  expect(p[1].arrows).toEqual([{ id: "mover", from: [expect.closeTo(200, 3), expect.closeTo(960, 3)], to: [expect.closeTo(790, 3), expect.closeTo(960, 3)] }]);
  expect(p[2].arrows).toEqual([]);
  expect(p[0].arrows).toEqual([]);
});
test("a small move draws no arrow", () => { /* a 50 px move is under 4% of the 2202.9 px diagonal: no arrow, but still three panels */ });
test("camera moves are flagged", () => {
  const p = boardPanels(tl);
  expect(p.filter((x) => x.scene === "c").every((x) => x.cameraMove)).toBe(true);
  expect(p[0].cameraMove).toBe(false);
});
test("captions", () => {
  expect(boardPanels(tl)[0].caption).toEqual({ title: "a", time: "0.00s – 2.00s", intent: "a still card", notes: ["nothing moves yet"], texts: ["Halo"] });
});
test("an empty timeline has no panels and no motion", () => {
  expect(boardPanels(emptyTl)).toEqual([]);
  expect(hasMotion(emptyTl)).toBe(false);
  expect(hasMotion(tl)).toBe(true);
});
```

`board.spec.ts`:

```ts
test("the sketch look is paper, grey fills and dark outlines", async () => {
  // a red 100x100 rect on a blue backdrop at QUALITY_BOARD in a 200x200 frame: the canvas is 100x100;
  // every pixel has R, G and B within 14 of each other; a backdrop pixel is lighter than 180; a pixel on the rect's edge is darker than 90
});
test("sheets: four columns for portrait, three for landscape, twelve panels at most", async () => {
  // 7 portrait panels: 1 sheet, rects in rows of 4; 13 panels: 2 sheets (12 + 1); 5 landscape panels: rows of 3
});
test("each panel carries its number, caption and arrows", async () => { /* golden board-sheet.png for the three-scene timeline */ });
```

`packages/media/src/board.test.ts`:

```ts
test("vs board writes numbered sheets and prints them", async () => {
  const lines: string[] = [];
  expect(await main(["board", entry], (l) => lines.push(l))).toBe(0);
  expect(lines[0]).toMatch(/board-01\.png$/);
  expect(await pngSize(lines[0])).toMatchObject({ width: expect.any(Number) });
});
test("an empty project says so and writes nothing", async () => {});
test("a missing browser gives X202 and names the --browser flag", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Decisions the tests do not fix:
  - The pose frame is `scene.start + round(0.6 × length)`. The start panel is the scene's first frame and the end panel its last frame; each is added only when its recipe differs from the pose recipe, comparing canonical JSON with `frame` and `finish.seed` removed. Order within a scene: start, pose, end.
  - An arrow is added for every drawn layer of the scene whose `pos` point, projected to output pixels, moves more than 4% of the frame diagonal between the scene's first and last frame. `cameraMove` is true when the camera `viewProj` differs between those two frames.
  - `caption.time` is `"S.SSs – E.EEs"`; `texts` are the `text` of the scene's text layers in source order.
  - Sketch look, in the finish pass: luma only; fills flattened to four grey levels between 0.62 and 0.9; Sobel edges on luma drawn in `#2a2a2a`; the result multiplied onto paper `#f3efe6`. No grain, flash or rgbsplit.
  - A sheet is at most 12 panels: 4 columns when the frame is taller than wide, else 3. Each panel is drawn 320 px wide with a 1 px outline, its number in a corner tab, arrows as dashed lines with a head and the layer ID, a small frame-with-arrow mark when `cameraMove`, and under it the title, time, intent and notes in JetBrains Mono on the paper colour.
  - `openPage` loads `playwright-core` from the data directory, falling back to the repository's `node_modules`. `boardFile` starts a server without the watcher, opens `board.html?auto=1`, waits for the title, and returns the written paths. The board may run on a software renderer.
- [ ] **Step 4: Run.** Expected: PASS. Open the golden sheet and look at it: panels, numbers, captions and arrows must be readable.
- [ ] **Step 5: Commit.**

### Task 17: Editor v0 with Storyboard and Timeline views

**Files:**
- Create: `packages/editor/index.html`, `packages/editor/src/main.ts`, `packages/editor/src/api.ts`, `packages/editor/src/state.ts`, `packages/editor/src/styles.css`, `packages/editor/src/ui/shell.ts`, `packages/editor/src/ui/transport.ts`, `packages/editor/src/ui/timeline.ts`, `packages/editor/src/ui/board.ts`, `packages/editor/src/ui/diagnostics.ts`, `packages/editor/src/ui/icons.ts`, `packages/editor/assets/fonts/` (Instrument Sans and JetBrains Mono with their `OFL.txt`)
- Modify: `packages/editor/vite.config.ts` (add `index.html`)
- Test: `tests/browser/editor.spec.ts`

**Interfaces:**
- Consumes: `Player`, `boardPanels`, `hasMotion`, the server routes and `StatePayload`.
- Produces: the editor page at `/`, built to `packages/editor/dist`. `connect(onState): () => void` in `api.ts`. Elements carry stable `data-vs` attributes for tests: `player`, `timecode`, `play`, `timeline`, `playhead`, `diagnostics`, `status`, `export`, `empty`, `tab-board`, `tab-timeline`, `board`, `panel`.

**Design brief.** A dark editing desk, quiet enough that the picture is the brightest thing on screen.
- Colors: background `#0D0D0E`, panels `#151517`, lines `#26262A`, text `#E9E6E1`, muted text `#8B8882`, one accent `#FF5B2E` for the playhead and the live state, ok `#7BD88F`, warning `#F2B84B`, error `#FF5D5D`.
- Type: `Instrument Sans` for the interface and `JetBrains Mono` for timecode and IDs, both OFL, bundled under `packages/editor/assets/fonts` with their licences.
- Layout: a top bar (project name, the two view tabs, compile status, export), and a diagnostics column on the right in both views.
  - **Timeline view:** the player centred and letterboxed; along the bottom a ruler (seconds, and bars when the project has a tempo), scene bands with their names, one row per layer labelled with its ID and indented under its group, marks, a strip showing which export segments are cached, and a draggable playhead.
  - **Storyboard view:** the panels in reading order on the paper colour, grouped under their scene name and time, each with its number, intent, notes and arrows. Clicking a panel opens the Timeline view at that panel's frame.
- The Storyboard view is the default while `hasMotion` is false; otherwise the Timeline view is.
- Keys: space plays and pauses, left and right step one frame, Home goes to the start, `B` and `T` switch views.
- Icons (play, pause, step back, step forward, export, status dot, board, timeline) are inline SVGs in `icons.ts`. No emoji, no icon font.
- Load the `impeccable` or `frontend-design` skill before styling, and check the result in the browser at 1280x800 and 1920x1080.

- [ ] **Step 1: Write the failing tests.** Playwright starts `startServer` on `tempProject()`.

```ts
test("the player shows the first frame", async () => { /* the canvas is not uniformly one colour within 5 s */ });
test("space plays and the timecode advances", async () => {});
test("clicking the timeline seeks", async () => { /* timecode matches the clicked position within one frame */ });
test("saving the file hot-reloads the picture", async () => {
  // add `saturation 0%` to the first scene and save: the status shows the new revision and the orange square turns grey
});
test("a broken save lists the diagnostic and keeps the picture", async () => {
  await expect(page.locator('[data-vs="diagnostics"]')).toContainText("E111");
});
test("the storyboard shows at least one panel per scene with its caption", async () => {
  await page.locator('[data-vs="tab-board"]').click();
  await expect(page.locator('[data-vs="panel"]')).toHaveCount(6);          // one: start, pose (the move has settled by the pose); two: pose; three: start, pose, end
  await expect(page.locator('[data-vs="board"]')).toContainText("a square slides in");
});
test("clicking a panel opens the timeline at its frame", async () => { /* the pose panel of scene two: timecode reads frame 96 */ });
test("a project with no motion opens on the storyboard", async () => { /* strip the two animations from the fixture: the board is visible on load */ });
test("an empty project shows the empty state", async () => { await expect(page.locator('[data-vs="empty"]')).toBeVisible(); });
test("a browser without a hardware or software H.264 encoder still previews, and export explains itself", async () => { /* stub VideoEncoder away: the player works; the export button's message names Chrome or Edge */ });
test("no emoji or icon fonts", async () => { /* page text has no characters in emoji ranges; every icon is an svg element */ });
```

- [ ] **Step 2: Run** `npx playwright test tests/browser/editor.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** in plain TypeScript modules with no UI framework. The timeline is drawn on a 2D canvas and redrawn on state or frame changes. The storyboard asks the player for panel bitmaps with `renderBoard` whenever the timeline's revision changes.
- [ ] **Step 4: Run.** Expected: PASS. Take screenshots of both views at both sizes and look at them.
- [ ] **Step 5: Commit.**

### Task 18: Export: segments in the browser, assembly on the server

**Files:**
- Create: `packages/engine/src/exporter.ts`, `packages/media/src/export.ts`
- Modify: `packages/engine/src/worker.ts` (handle `export`), `packages/media/src/server.ts` (export routes), `packages/editor/src/ui/shell.ts` and `packages/editor/src/api.ts` (export button and progress)
- Test: `packages/media/src/export.test.ts`, `tests/browser/export.spec.ts`

**Interfaces:**
- Consumes: `ExportJob`, `Renderer`, `RasterCache`, `AssetPool`, Mediabunny (`Output`, `Mp4OutputFormat`, `BufferTarget`, `CanvasSource`), `Session`.
- Produces:

```ts
// engine/exporter.ts (runs in the worker)
export function runExport(job: ExportJob, env: { mediaBase: string; fontsBase: string },
  post: (m: FromWorker, transfer?: Transferable[]) => void, cancelled: () => boolean): Promise<void>;
// media/export.ts
export class ExportStore {
  constructor(session: Session, tc: Toolchain);
  begin(bitrate: number): { jobId: string; all: Segment[]; missing: Segment[] };
  putSegment(hash: string, data: Buffer): Promise<void>;          // validates, writes to a temp name, renames
  finish(jobId: string, out?: string): Promise<{ output: string; frames: number; seconds: number }>;
}
```

- Routes: `POST /api/export/begin` `{ bitrate }`, `PUT /api/export/segment/:hash`, `POST /api/export/finish` `{ jobId, out? }`. Default bitrate 12 Mbps. Default output `.videoscript/out/<project name>.mp4`.

- [ ] **Step 1: Write the failing tests.**

```ts
// export.test.ts (Node): segments here are made with FFmpeg to stand in for the browser
test("finish joins segments in order and muxes the music", async () => {
  const r = await store.finish(jobId);
  expect(r.frames).toBe(180);
  expect(await streams(tc, r.output)).toEqual(["h264", "aac"]);
});
test("finish refuses while segments are missing", async () => { await expect(store.finish(jobId)).rejects.toThrow(/X101/); });
test("a truncated upload is rejected and never cached", async () => {
  await expect(store.putSegment(hash, good.subarray(0, 500))).rejects.toThrow(/X102/);
  expect(store.begin(12e6).missing.map((s) => s.hash)).toContain(hash);
});
test("a segment with the wrong frame count is rejected", async () => {});
test("an empty timeline cannot be exported", async () => { expect(() => emptyStore.begin(12e6)).toThrow(/X103/); });
test("a second begin reports only uncached segments", async () => {});

// export.spec.ts (browser), on tempProject()
test("export from the editor produces a playable file", async () => {
  // click export, wait for done: ffprobe says 1080x1920, 30 fps, 180 frames, with an audio stream
});
test("the exported frame matches the preview frame", async () => {
  // decode frame 45 of the export with ffmpeg; compare with vsRender of frameRecipe(45): mean absolute difference below 4 of 255
});
test("after a one-line edit only the dirty segments are rendered", async () => {
  // change the fill of #dot in scene three, export again: begin().missing has length 1; unchanged segment files keep their mtime
});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The worker creates a second `OffscreenCanvas`, `Renderer`, `RasterCache` and `AssetPool` for export so the preview is untouched. For each missing segment it starts a new `Output`, adds every frame through `CanvasSource.add(time, 1 / fps)` with `QUALITY_FINAL`, forces a key frame on the first frame, finalizes, and posts the bytes. Encoder options come from Gate A in `docs/perf.md`. `putSegment` checks with ffprobe that the file parses and has `end − start` frames. `finish` writes an FFmpeg concat list, copies video, encodes the music to AAC 192 kbps from its `sourceIn` with its gain, tags BT.709, and adds `+faststart`. Errors: `X101` missing segments, `X102` invalid segment, `X103` nothing to export.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 19: Headless render, GPU guard, raw-frame fallback

**Files:**
- Create: `packages/editor/export.html`, `packages/editor/src/export-runner.ts`, `packages/media/src/render.ts`, `packages/media/src/rawpipe.ts`
- Modify: `packages/media/src/browser.ts` (launch flags and the Gate B mode), `packages/engine/src/exporter.ts` (mode `raw`), `packages/engine/src/protocol.ts` (add `{ t: "exportRaw"; index: number; frame: number; width: number; height: number; data: ArrayBuffer }` to `FromWorker`), `packages/media/src/server.ts` (`WS /api/export/raw`), `packages/media/src/cli.ts` (`render`), `packages/editor/vite.config.ts` (add `export.html`)
- Test: `packages/media/src/render.test.ts`, `tests/browser/raw.spec.ts`

**Interfaces:**
- Consumes: `openPage`, `ExportStore`, `startServer`.
- Produces:

```ts
export interface RenderOptions { out?: string; headed?: boolean; allowSoftware?: boolean; browser?: "msedge" | "chrome"; mode?: "encode" | "raw"; bitrate?: number; extraArgs?: string[] }
export function renderFile(entry: string, tc: Toolchain, opts?: RenderOptions): Promise<{ output: string; seconds: number; renderer: string; rendered: number; reused: number }>;
```

- `vs render FILE [-o OUT] [--headed] [--allow-software] [--browser NAME] [--raw]`. Exit codes: 0 done, 1 diagnostics with errors, 3 no usable browser or GPU.
- `export.html?auto=1&mode=…` runs an export with no interface and reports through the page title: `vs:running`, `vs:done`, `vs:error <message>`.
- Raw mode: the worker reads each frame through a pixel pack buffer and posts it; the page forwards frames over `WS /api/export/raw`; the server pipes each segment into FFmpeg (`h264_qsv` when listed, else `libx264`) with the same segment store as Task 18.

- [ ] **Step 1: Write the failing tests** on `tempProject()`.

```ts
test("render produces the same file shape as the editor export", async () => { /* 180 frames, 1080x1920, audio */ });
test("a second render with no changes reuses every segment", async () => { expect(second.rendered).toBe(0); expect(second.reused).toBe(3); });
test("a software renderer is refused unless allowed", async () => {
  await expect(renderFile(entry, tc, { extraArgs: ["--disable-gpu"] })).rejects.toThrow(/X201/);
});
test("a missing browser gives X202 and names the --browser flag", async () => {});
test("raw mode produces a matching file", async () => { /* same frame count; frame 45 within 6 of 255 of the encode-mode frame */ });
test("the CLI exits 1 on a file with errors without launching a browser", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** `renderFile` starts a server without the watcher, opens `export.html` through `openPage`, and waits for the title. Launch arguments: `--ignore-gpu-blocklist --enable-gpu-rasterization --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows`, plus the mode Gate B chose; `vs board` gets the same arguments. The guard reads the `ready` message's `software` flag. Errors: `X201` software renderer, `X202` browser not found.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 20: Demo project, end-to-end check, plugin bundle, docs

**Files:**
- Create: `examples/m1-cards/cards.vs`, `examples/m1-cards/README.md`, `scripts/bundle-plugin.mjs`, `tests/e2e/m1.test.ts`
- Modify: `plugin/skills/videoscript/SKILL.md`, `plugin/.claude-plugin/plugin.json` (version `0.0.2`), `README.md` (roadmap row, usage), `docs/perf.md` (final numbers), `docs/STATUS.md`, `package.json` (scripts `bundle`, `demo`)
- Create (built, committed): `plugin/dist/vs.mjs`, `plugin/dist/editor/**`, `plugin/dist/fonts/**`

**Interfaces:**
- Produces: `node plugin/dist/vs.mjs <command>` working with only the data directory beside it. `npm run demo` generates the click track into `examples/m1-cards/assets` and opens `vs serve`.

- [ ] **Step 1: Write `cards.vs`:** an original 10-second 1080x1920 60 fps product-card piece in the spirit of reference R5, for an invented product called "Halo One". Everything is drawn from shapes and text in the script: no image files, no real brand, logo or product photo. `tempo 120`, with `music` set to a generated 120 BPM click track. Five scenes of 2 s each, every scene with an `intent` and at least one `note`:
  1. `mark`: twelve dots placed on a ring spin in and resolve into a simple mark built from two shapes.
  2. `word`: the wordmark "Halo One" rises in under the mark; the camera eases in 6%.
  3. `card`: a rounded white card with a soft shadow tilts in from 28° and settles with `spring.default`; the product, drawn from ellipses and rounded rects, sits inside with a caption.
  4. `colors`: the card grows to a tall portrait and cycles through three colour variants; the card fill and a row of five swatch dots change together.
  5. `layout`: the card widens into a layout with grey placeholder text bars and a rounded button, then scales down to a dot and off.
  Use at most five palette colours, two font families, and no linear easing.
- [ ] **Step 2: Write the failing end-to-end test.**

```ts
test("check, board, render, edit, render again", async () => {
  expect(await main(["check", demo])).toBe(0);
  const sheets = await boardFile(demo, tc);
  expect(sheets.length).toBeGreaterThanOrEqual(1);
  const panels = boardPanels((await Session.open(demo, tc)).state().timeline!);
  for (const scene of ["mark", "word", "card", "colors", "layout"]) expect(panels.some((p) => p.scene === scene)).toBe(true);
  const first = await renderFile(demo, tc);
  expect(await frameCount(tc, first.output)).toBe(600);
  expect(first.rendered).toBe(5);
  insertAfter(demo, /^scene mark for 2s/, "  saturation 80%");            // one new line in the first scene
  const second = await renderFile(demo, tc);
  expect(second.rendered).toBeLessThan(5);
  expect(second.rendered + second.reused).toBe(5);
});
test("the bundled CLI runs without the workspace", async () => { /* spawn node plugin/dist/vs.mjs check cards.vs from a temp cwd: exit 0 */ });
```

- [ ] **Step 3: Run.** Expected: FAIL until the bundle exists.
- [ ] **Step 4: Write `scripts/bundle-plugin.mjs`:** esbuild bundles the CLI to `plugin/dist/vs.mjs` (ESM, Node 22, `playwright-core` external), builds the editor with Vite, and copies the editor build and the engine fonts into `plugin/dist`. `vs` finds `editor` and `fonts` beside itself.
- [ ] **Step 5: Rewrite the skill** so it describes what works now: the storyboard-first workflow (write scenes with layout and notes, run `vs board`, read the sheet, fix it, then animate), the commands, how to pass `--data "${CLAUDE_PLUGIN_DATA}"`, the language subset with one complete example, the diagnostics loop (`check`, `--fix`, `explain`), and what is not built yet. Run `claude plugin validate ./plugin`. Expected: passes.
- [ ] **Step 6: Run everything:** `npm run build`, `npx vitest run`, `npx playwright test`, `npm run bench`. Read the demo's storyboard sheet and three exported frames yourself and fix what looks wrong. Record the bench numbers in `docs/perf.md` next to Task 1's and note any figure more than 20% worse. Update `docs/STATUS.md`.
- [ ] **Step 7: Commit and push.**

---

## Order and parallel work

- Task 1 first; its gates steer Tasks 18 and 19.
- Then three tracks can run side by side: **language** (2 → 3 → 4 → 5 → 6 → 7), **media** (8, then 9 after 7), **engine** (10 → 11 → 12 and 13 → 14, starting once Task 3 exists).
- Then 15, then 16, then 17 and 18 side by side, then 19, then 20.
- Each task is reviewed before the next task on its track starts. The whole branch is reviewed after Task 20.
