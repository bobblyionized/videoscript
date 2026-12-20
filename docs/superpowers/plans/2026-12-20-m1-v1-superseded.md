# Milestone 1: Language Core and Engine Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `.vs` file with clips, text, eased transforms, a camera and a grade compiles to a timeline, plays in a localhost editor that hot-reloads on save, and exports to an MP4 that matches the preview, re-rendering only the segments an edit touched.

**Architecture:** `@videoscript/lang` is pure TypeScript: it parses `.vs` text, compiles it to a `Timeline`, and turns any frame into a `FrameRecipe` (a plain description of what to draw). `@videoscript/engine` draws a `FrameRecipe` with WebGL2 inside a Worker; the editor preview and the exporter both call the same `Renderer`. `@videoscript/media` is the Node side: toolchain, probing, proxies, the localhost server, export assembly, and the `vs` CLI.

**Tech Stack:** TypeScript 5, Node 22+, Vitest, Vite, WebGL2, WebCodecs, Mediabunny (MPL-2.0, npm), `ws`, `tinyglobby`, Playwright (`@playwright/test` in dev, `playwright-core` at runtime, driving the installed Microsoft Edge), FFmpeg 6 from the toolchain installer.

**Spec:** `docs/superpowers/specs/2026-12-20-videoscript-design.md` (sections 1, 2, 3, 7 and Milestone 1). Corrections from `docs/research/verification/README.md` apply.

## Global Constraints

- Windows 11 is the supported platform. Node `>=22`. No Python in this milestone.
- The repository is MIT. No GPL code or binaries are committed. FFmpeg comes from `plugin/scripts/setup.mjs` into the data directory. Mediabunny is used unmodified from npm.
- No media files are committed. Tests generate their media with FFmpeg (`scripts/gen-test-media.mjs`).
- Compile and render outputs are deterministic: no wall clock, no unseeded randomness, stable key order.
- The house default easing is `pro` = `cubic-bezier(0.76, 0, 0.24, 1)`.
- Preview and export go through the same `Renderer` class and the same shaders.
- The server listens on `127.0.0.1` only.
- The data directory is resolved in this order: `--data`, `VIDEOSCRIPT_DATA`, `CLAUDE_PLUGIN_DATA`, then `./.vsdata`.
- Project caches live in `.videoscript/` next to the `.vs` file: `cache/proxies`, `cache/segments`, `cache/hashes.json`, `out/`.
- Diagnostics print as `CODE file:line:col message`, then optionally ` → did you mean "x"?` and ` fix: L:C-L:C="text"`.
- The editor UI uses no emoji and no icon fonts. Every icon is an inline SVG drawn for this project.
- Packages import each other by name (`@videoscript/lang`). Vitest and Vite alias `@videoscript/*` to `packages/*/src`.
- Every commit message ends with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. **Awkward source files.** A clip path with spaces or non-ASCII characters, a phone clip with rotation metadata, or odd pixel dimensions must probe, proxy and draw correctly. Test in Task 8.
2. **A bad save.** When the `.vs` file is saved with a syntax error (or half-written), the editor keeps showing the last good timeline and lists the diagnostics; it never goes blank. Test in Task 15.
3. **Interrupted export.** A segment upload that is truncated, or a tab closed mid-export, must never leave a file that a later export trusts. Test in Task 17.
4. **Empty and out-of-range.** A project with no clips, a zero-length timeline, or a seek past the end must not throw: the editor shows an empty state and export refuses with a clear message. Tests in Tasks 3 and 16.
5. **Other websites.** A page on another origin must not be able to read project files or drive an export through the localhost server. Test in Task 15.

## Scope decisions for Milestone 1

- **In:** the statements in "Language subset" below; seconds, frames, and beats/bars from a manual `tempo` line; `check`, `fmt`, `explain`, `compile`, `serve`, `render` in the CLI.
- **Deferred to Milestone 2:** pattern strings, selectors, macros, conditionals, audio bindings, `include`, packs, impulses (`decay`), `vs metrics`, `vs thumbs`, `vs q`, the MCP server, LUT grades, speed ramps.
- **Deferred to Milestone 5:** notes, locks, pause, the automatic quality governor, the "render this range at final quality" button.
- **Audio in this milestone:** the `song` file plays in the editor and is muxed into the export. Clip audio is ignored.

## Language subset

Blocks are indented with spaces (any consistent width; `vs fmt` rewrites it to two; a tab is `E102`). One statement per line. A line starting with `#`, or `# ` after a statement, is a comment. A trailing `#name` (no space after `#`) on a statement line is that statement's ID, unless the statement's grammar expects a color there.

```
project "night drift" 1080x1920 @60
tempo 140 offset 0.12s
song "assets/song.mp3" from 12s gain -3db
clip a = "assets/a.mp4"
clips "assets/clips/*"                 # names are file stems
let punch = 110%
mark impact at 12.5s

section intro at 0s for 8bar intent "slow menace":
  zoom 100% -> 108% ease soft
  saturation 80%
  clip a from 2.1s for 4bar:           #s1
    scale 100% -> 110% ease pro
  clip b for 4bar speed 50%
  text "NO LIMITS" at 4bar for 2bar:
    font "Anton"
    size 12%
    pos 50% 40%
    scale 0% -> 100% ease pop over 8f
    opacity 100% -> 0% ease depart over 6f at end-6f
  flash white 2f at impact
```

- **Values.** Time and duration: `1.5s`, `250ms`, `12f`, `2b`, `1bar` (4 beats), and positions `@17:3` or `@17:3.2` (bar:beat.sixteenth, 1-based). Others: `108%`, `1.2`, `40px`, `15deg`, `-3db`, `"text"`, `1080x1920`, `@60`, colors `#rgb`, `#rrggbb`, `#rrggbbaa`, and `white black red green blue yellow cyan magenta`.
- **Lenient numbers.** A bare number given to a percent property is a ratio (`scale 1.05` is `105%`). `vs fmt` rewrites it.
- **Time expressions.** `TIME`, a mark name, `section.start`, `section.end`, or `end` (inside a layer), each optionally followed by `+DUR` or `-DUR`. A bare time is relative to the start of the enclosing block (layer, else section, else the timeline). Marks, `section.start/.end` and `@bar:beat` are absolute.
- **Layers.** `clip NAME [from T] [for D] [speed P] [at T]`, `text "…" [at T] [for D]`, `solid COLOR [at T] [for D]`. A `clip` without `at` joins the section's spine, end to end. Anything with `at` is an overlay, drawn above the spine in source order. Defaults: `from 0s`; `for` is the rest of the source (clips) or the rest of the section (text, solid); `at` is the section start.
- **Layer properties** (indented under the layer):

  | Property | Value | Default | Animates |
  |---|---|---|---|
  | `pos` | `X Y` in px or % of frame | `50% 50%` | yes |
  | `scale` | `S` or `SX SY` | `100%` | yes |
  | `rotate` | degrees | `0deg` | yes |
  | `opacity` | percent | `100%` | yes |
  | `anchor` | `X Y` percent of the layer | `50% 50%` | no |
  | `fit` | `cover`, `contain`, `fill` | `cover` | no |
  | `blend` | `normal`, `add`, `screen`, `multiply` | `normal` | no |
  | `blur` | `on`, `off` (motion blur) | `on` | no |
  | `font`, `size`, `weight`, `color`, `align`, `stroke` | text only; `size` is % of frame height or px; `stroke COLOR WIDTH` | `"Inter"`, `8%`, `700`, `white`, `center`, none | no |

- **Camera properties** (section or top level): `zoom` (default `100%`), `pan X Y` (default `0px 0px`), `roll` (default `0deg`). All animate.
- **Finish properties** (section or top level): `exposure` (stops, default `0`), `contrast` (default `100%`), `saturation` (default `100%`), `temperature` (−1 to 1, default `0`), `vignette` (default `0%`), `grain` (default `0%`), `rgbsplit` (default `0px`). All animate. `flash COLOR DUR [at T]` is a one-shot from full to none with ease `arrive`.
- **Animation.** `PROP V0 -> V1 [ease NAME] [over DUR] [-> V2 …] [at T]`. Default ease is `pro`. `over` defaults to the time left in the block; in a chain every `over` but the last is required. A static value set inside a section applies for that section only and then reverts.
- **Project format.** If `project` leaves out the size or frame rate, they come from the first video source, with info diagnostic `W403`. With no video source that is error `E211`.

**Diagnostic codes.** `E101` unexpected character · `E102` bad indentation · `E103` unterminated string · `E110` unexpected token · `E111` unknown statement · `E201` unknown clip · `E202` unknown property · `E203` unknown easing · `E204` wrong unit · `E205` unknown mark or section · `E206` duplicate name or ID · `E207` file not found · `E208` unknown font · `E209` value out of range · `E210` beats used without `tempo` · `E211` project format unknown · `E301` clip too short · `E302` section overflow · `E303` zero or negative duration · `E304` time before the start · `E305` overlapping animations of one property · `W401` unused `let` or `clip` · `W402` gap in a section · `W403` inferred project format.

---

### Task 1: Capability and benchmark spike

De-risks the browser path before anything is built on it. The harness stays in the repo as the performance regression check.

**Files:**
- Create: `bench/index.html`, `bench/capability.ts`, `bench/decode.ts`, `bench/composite.ts`, `bench/encode.ts`, `bench/readback.ts`, `bench/run.mjs`, `bench/vite.config.ts`
- Create: `scripts/gen-test-media.mjs`, `docs/perf.md`
- Modify: `plugin/scripts/setup.mjs` (add component `playwright`), `package.json` (scripts `bench`, `media:test`; dev deps `vite`, `@playwright/test`, `mediabunny`)

**Interfaces:**
- Produces: `node scripts/gen-test-media.mjs [--out tests/media]` writing `bars_1080p30.mp4` (1920x1080, 30 fps, 4 s, `testsrc2`), `vert_1080x1920_60.mp4` (60 fps, 4 s), `rot90_phone.mp4` (1920x1080 stored with a 90° display matrix), `odd 1081 ünï.mp4` (1081x607, name with space and non-ASCII), `still.png` (1920x1080), `click_140bpm.wav` (8 s, a click every beat at 140 BPM, first click at 0.12 s). It reads the FFmpeg path from the data directory's `toolchain.json`.
- Produces: `setup.mjs --only playwright` installs `playwright-core` into the data directory and records `{ ok, module }` in `toolchain.json`.
- Produces: `docs/perf.md` with one results table per browser mode and the two gate decisions below.

- [ ] **Step 1: Add the `playwright` component to `setup.mjs`** and run `node plugin/scripts/setup.mjs --data .vsdata`. Expected: `ok    playwright` and `toolchain.json` has a `playwright` entry.
- [ ] **Step 2: Write `scripts/gen-test-media.mjs`** and run it. Expected: the six files exist; `ffprobe` reports the sizes and rates listed above.
- [ ] **Step 3: Write the bench pages.** Each exposes one async function on `window` returning a plain object:
  - `capability()`: WebGL2 `UNMASKED_RENDERER_WEBGL` and `UNMASKED_VENDOR_WEBGL`; `EXT_color_buffer_float`; `VideoDecoder.isConfigSupported` for `avc1.640028`; Mediabunny `canEncodeVideo('avc', { width: 1080, height: 1920, bitrate: 12e6 })` for `prefer-hardware` and `prefer-software`; whether `new VideoFrame(new OffscreenCanvas(64, 64).…)` works inside a Worker.
  - `decode(url)`: frames per second for sequential `VideoSampleSink.samples()` and median milliseconds for 50 random `getSample(t)` calls, each uploaded with `texImage2D` and closed. Run on a 540p all-intra proxy and on the 1080p original.
  - `composite()`: milliseconds per frame at 1080x1920 for 1, 4 and 8 full-screen passes.
  - `encode()`: frames per second for 240 frames at 1080x1920 through `CanvasSource` into `Mp4OutputFormat` + `BufferTarget`, inside a Worker, for `prefer-hardware` and `no-preference`. Also encode three 2-second segments separately and return their bytes.
  - `readback()`: frames per second for `readPixels` through a `PIXEL_PACK_BUFFER` with `fenceSync`.
- [ ] **Step 4: Write `bench/run.mjs`.** It serves `bench/` with Vite, runs every function in Edge through Playwright in three modes (headed, `headless: true` with `channel: "msedge"`, and headless with `--use-angle=d3d11 --ignore-gpu-blocklist`), saves the three encoded segments, joins them with `ffmpeg -f concat -c copy`, and checks with `ffprobe -count_frames` that the result has exactly 360 frames. It prints a JSON report.
- [ ] **Step 5: Run `npm run bench` and write `docs/perf.md`** from the report: the tables, the machine description, the date, and these decisions.
  - **Gate A (export path).** If hardware or software AVC encode works in a Worker and the concat check passes, Task 17's in-browser path is primary. If not, Task 18's raw-frame path becomes primary and Task 17 shrinks to the server half.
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
export type EaseSpec =
  | { kind: "bezier"; p: [number, number, number, number] }
  | { kind: "spring"; mass: number; stiffness: number; damping: number }
  | { kind: "fn"; name: "bounce" | "shakeDecay" }
  | { kind: "hold" };
export interface Key { f: number; v: number; ease?: EaseSpec }   // ease shapes the segment that ends at this key
export interface Track { keys: Key[] }                           // sorted by f
export type Tracks = Record<string, Track>;
export type Fit = "cover" | "contain" | "fill";
export type BlendMode = "normal" | "add" | "screen" | "multiply";
export interface TextSpec { text: string; font: string; size: number; weight: number; color: RGBA;
  align: "left" | "center" | "right"; stroke: { color: RGBA; width: number } | null }   // size, width in output px
export interface Source { id: string; kind: "video" | "image" | "audio"; path: string;
  duration: number; width: number; height: number; fps: number }
export interface Layer { id: string; kind: "video" | "image" | "text" | "solid";
  start: number; end: number;                                    // frames, [start, end)
  source: string | null; sourceIn: number; speed: number;        // sourceIn in seconds
  text: TextSpec | null; color: RGBA | null;
  tracks: Tracks;                                                // posX posY scaleX scaleY rotate opacity
  anchorX: number; anchorY: number; fit: Fit; blend: BlendMode; motionBlur: boolean }
export interface AudioClip { source: string; start: number; sourceIn: number; gainDb: number }
export interface SectionInfo { name: string; start: number; end: number; intent: string | null }
export interface StatementInfo { file: string; line: number; start: number; end: number }
export interface Timeline { version: 1; name: string; width: number; height: number; fps: number;
  duration: number; tempo: { bpm: number; offset: number } | null;
  sources: Record<string, Source>; layers: Layer[];              // bottom to top
  camera: Tracks;                                                // zoom panX panY roll
  finish: Tracks;        // exposure contrast saturation temperature vignette grain rgbsplit flash flashR flashG flashB
  audio: AudioClip[]; marks: Record<string, number>; sections: SectionInfo[];
  statements: Record<string, StatementInfo> }
```

- Produces (`easing.ts`): `EASINGS: Record<string, EaseSpec>`, `DEFAULT_EASE = "pro"`, `evalEase(spec: EaseSpec, u: number): number`.
- Produces (`tracks.ts`): `evalTrack(track: Track | undefined, f: number, fallback: number): number`.
- Produces (`fonts.ts`): `BUNDLED_FONTS = ["Anton", "Inter", "UnifrakturCook"] as const`.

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

### Task 3: Frame recipes, canonical JSON, segments

**Files:**
- Create: `packages/lang/src/timeline/recipe.ts`, `packages/lang/src/timeline/canonical.ts`, `packages/lang/src/timeline/segments.ts`, `packages/lang/src/node/hash.ts`, `packages/lang/src/node/index.ts`
- Test: `packages/lang/src/timeline/recipe.test.ts`, `packages/lang/src/timeline/segments.test.ts`

**Interfaces:**
- Consumes: Task 2 types and `evalTrack`.
- Produces:

```ts
export const SHUTTER = 0.25;                 // frames each side of the frame time: a 180° shutter, centred
export interface Transform { x: number; y: number; sx: number; sy: number; rot: number }   // px, px, ratio, ratio, degrees
export interface LayerDraw { id: string; kind: Layer["kind"]; blend: BlendMode; fit: Fit; opacity: number;
  ax: number; ay: number; at: Transform; open: Transform; close: Transform;
  source: string | null; sourceTime: number; srcW: number; srcH: number;
  text: TextSpec | null; color: RGBA | null }
export interface CamT { zoom: number; panX: number; panY: number; roll: number }
export interface FinishDraw { exposure: number; contrast: number; saturation: number; temperature: number;
  vignette: number; grain: number; rgbsplit: number; flash: number; flashColor: [number, number, number]; seed: number }
export interface FrameRecipe { frame: number; width: number; height: number; layers: LayerDraw[];
  camera: { at: CamT; open: CamT; close: CamT }; finish: FinishDraw }
export function frameRecipe(tl: Timeline, frame: number): FrameRecipe;
export function canonicalJson(value: unknown): string;          // sorted keys, numbers rounded to 6 decimals, -0 as 0
export const SEGMENT_SECONDS = 2;
export interface ExportSettings { codec: "avc"; bitrate: number; engine: string }
export interface Segment { index: number; start: number; end: number; hash: string }
export function segmentRanges(tl: Timeline): { index: number; start: number; end: number }[];
export function segmentKey(tl: Timeline, start: number, end: number, settings: ExportSettings): string;
export function dirtySegments(prev: Segment[], next: Segment[]): number[];
// node/hash.ts
export function sha256(text: string): string;                   // hex
```

- [ ] **Step 1: Write the failing tests.** Build a `Timeline` literal by hand (30 fps, 1080x1920, one solid layer on frames 0–60 with `posX` keys `0 → 600` linear over frames 0–30, one video layer on frames 30–90 with `sourceIn 2`, `speed 0.5`).

```ts
test("evaluates layers active at the frame, bottom to top", () => {
  const r = frameRecipe(tl, 15);
  expect(r.layers.map((l) => l.id)).toEqual(["solid1"]);
  expect(r.layers[0].at.x).toBeCloseTo(300, 6);
  expect(r.layers[0].open.x).toBeCloseTo(295, 6);     // frame 14.75
  expect(r.layers[0].close.x).toBeCloseTo(305, 6);    // frame 15.25
});
test("video source time follows speed", () => {
  const v = frameRecipe(tl, 60).layers.find((l) => l.id === "video1")!;
  expect(v.sourceTime).toBeCloseTo(2 + (30 / 30) * 0.5, 6);
});
test("motionBlur off pins open and close to the frame", () => { /* open and close deep-equal at */ });
test("defaults", () => {
  const r = frameRecipe(tl, 0);
  expect(r.camera.at).toEqual({ zoom: 1, panX: 0, panY: 0, roll: 0 });
  expect(r.finish).toMatchObject({ exposure: 0, contrast: 1, saturation: 1, flash: 0, flashColor: [1, 1, 1], seed: 0 });
});
test("out of range frames give an empty recipe instead of throwing", () => {
  expect(frameRecipe(tl, -5).layers).toEqual([]);
  expect(frameRecipe(tl, 100000).layers).toEqual([]);
});
test("canonicalJson is stable", () => {
  expect(canonicalJson({ b: 1.00000004, a: -0 })).toBe('{"a":0,"b":1}');
});
test("segments", () => {
  expect(segmentRanges(tl).map((s) => [s.start, s.end])).toEqual([[0, 60], [60, 90]]);
  expect(segmentKey(tl, 0, 60, settings)).not.toBe(segmentKey(tl, 60, 90, settings));
  expect(dirtySegments([{ index: 0, start: 0, end: 60, hash: "a" }], [{ index: 0, start: 0, end: 60, hash: "a" }, { index: 1, start: 60, end: 90, hash: "b" }])).toEqual([1]);
});
test("a change outside a segment leaves its key unchanged", () => { /* move a key at frame 80: key of [0,60) equal, key of [60,90) differs */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Layer defaults: `posX = width/2`, `posY = height/2`, scales 1, rotate 0, opacity 1. `finish.seed` is the frame number. `segmentKey` is the canonical JSON of the settings, the width, height and fps, and the `frameRecipe` of every frame in the range.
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
export function formatDiagnostic(d: Diagnostic): string;
export function parse(text: string, file: string): { ast: File; diagnostics: Diagnostic[] };
```

- `ast.ts` defines a typed tree the parser, compiler and formatter share: a `File` of statements; each statement has `kind`, a source `span`, an optional `id`, an optional trailing `comment`, and for block statements a `body`. Comments and blank lines are kept as nodes so the formatter can reproduce them. Values are tagged (`num` with a unit, `color`, `str`, `ident`, `size`, `fps`, `mpos`). Lines and columns are 1-based.

- [ ] **Step 1: Write the failing tests.**

```ts
test("parses the example in the plan without diagnostics", () => {
  const { ast, diagnostics } = parse(EXAMPLE, "demo.vs");
  expect(diagnostics).toEqual([]);
  expect(ast.body.map((s) => s.kind)).toEqual(["project", "tempo", "song", "clipDecl", "clipsDecl", "let", "mark", "blank", "section"]);
});
test("statement ids and comments", () => {
  const { ast } = parse('clip a = "a.mp4"\nsection s:\n  clip a for 2s:  #s1\n    scale 100% -> 110%  # push\n', "t.vs");
  const shot = (ast.body[1] as SectionStmt).body[0] as LayerStmt;
  expect(shot.id).toBe("s1");
  expect((shot.body[0] as PropStmt).comment).toBe("push");
});
test("a color at the end of a line is a color, not an id", () => {
  const { ast } = parse("solid #fff\n", "t.vs");
  expect((ast.body[0] as LayerStmt).id).toBeUndefined();
});
test("animation chains", () => {
  const { ast } = parse("zoom 100% -> 120% ease snap over 6f -> 100% ease arrive at 2bar\n", "t.vs");
  const p = ast.body[0] as PropStmt;
  expect(p.chain.steps).toHaveLength(2);
  expect(p.chain.steps[0].ease).toBe("snap");
});
test("errors carry positions and keep going", () => {
  const { diagnostics } = parse('clip a = "a.mp4\n\tzoom 1\nwibble 3\n', "t.vs");
  expect(diagnostics.map((d) => d.code)).toEqual(["E103", "E102", "E111"]);
  expect(diagnostics[0]).toMatchObject({ line: 1, col: 10 });
});
test("formatDiagnostic", () => {
  expect(formatDiagnostic({ code: "E203", severity: "error", file: "drop.vs", line: 14, col: 9, endLine: 14, endCol: 14,
    message: 'unknown easing "snapp"', suggestion: "snap", fix: { line: 14, col: 9, endLine: 14, endCol: 14, text: "snap" } }))
    .toBe('E203 drop.vs:14:9 unknown easing "snapp" → did you mean "snap"? fix: 14:9-14:14="snap"');
});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** a hand-written lexer (indent and dedent tokens, tabs are `E102`) and a recursive-descent parser. The parser never throws: on an error it records a diagnostic, skips to the end of the line, and continues. `E111` suggests the nearest statement keyword by edit distance.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 5: Compiler

**Files:**
- Create: `packages/lang/src/compile/units.ts`, `packages/lang/src/compile/names.ts`, `packages/lang/src/compile/compile.ts`
- Test: `packages/lang/src/compile/compile.test.ts`, `packages/lang/src/compile/units.test.ts`

**Interfaces:**
- Consumes: `parse`, the AST, Task 2 types, `EASINGS`, `BUNDLED_FONTS`.
- Produces:

```ts
export interface SourceMeta { id: string; path: string; kind: "video" | "image" | "audio";
  duration: number; width: number; height: number; fps: number }
export interface Refs { sources: string[]; globs: string[]; fonts: string[] }        // paths exactly as written
export function collectRefs(ast: File): Refs;
export interface CompileInput { file: string; text: string;
  sources: Record<string, SourceMeta | null>;     // key: path as written; null = file not found
  globs: Record<string, string[]>;                // pattern -> matched paths (also present in sources)
  fonts: string[] }                               // font family names that can be used
export interface CompileResult { timeline: Timeline | null; diagnostics: Diagnostic[] }
export function compile(input: CompileInput): CompileResult;
export function nearest(word: string, candidates: string[]): string | undefined;   // names.ts, edit distance ≤ 2
```

- [ ] **Step 1: Write the failing tests.** Use a fake `sources` map: `a.mp4` 10 s 1920x1080 30 fps id `aaaaaaaaaaaaaaaa`, `b.mp4` 3 s, `song.mp3` audio.

```ts
test("spine, frames, and tempo units", () => {
  const { timeline: tl, diagnostics } = compile(input(`
project "t" 1080x1920 @60
tempo 120
clip a = "a.mp4"
section one:
  clip a from 2s for 1bar
  clip a for 2b speed 50%
`));
  expect(diagnostics).toEqual([]);
  expect(tl!.layers.map((l) => [l.start, l.end, l.sourceIn, l.speed])).toEqual([[0, 120, 2, 1], [120, 180, 0, 0.5]]);
  expect(tl!.duration).toBe(180);
  expect(tl!.sections).toEqual([{ name: "one", start: 0, end: 180, intent: null }]);
});
test("animation becomes keys in output pixels with the default ease", () => {
  // inside `clip a for 2s:` at 30 fps:  pos 0% 50% -> 100% 50% over 1s   and   scale 1.05
  expect(layer.tracks.posX.keys).toEqual([{ f: 0, v: 0 }, { f: 30, v: 1080, ease: EASINGS.pro }]);
  expect(layer.tracks.scaleX.keys).toEqual([{ f: 0, v: 1.05 }]);
});
test("local time: `at end-6f` inside a layer", () => { /* opacity keys at layer.end-6 and layer.end */ });
test("a section-level static value reverts at the section end", () => {
  // section one (0..60): saturation 80%   then section two
  expect(tl.finish.saturation.keys).toEqual([{ f: 0, v: 0.8, ease: { kind: "hold" } }, { f: 60, v: 1, ease: { kind: "hold" } }]);
});
test("flash", () => { /* flash red 2f at 1s @30fps: flash keys [{f:30,v:1,hold},{f:32,v:0,ease:arrive}], flashR/G/B hold keys 1,0,0 */ });
test("overlay text spans the section by default", () => { /* text "HI" in a 60-frame section: start 0, end 60, drawn above the spine */ });
test("project format is inferred with W403", () => { /* no size/fps: 1920x1080 @30 from a.mp4 */ });
test("errors", () => {
  expect(codes(`clip a = "a.mp4"\nsection s:\n  clip b for 1s\n`)).toContain("E201");
  expect(codes(`clip a = "a.mp4"\nsection s:\n  clip a for 1s:\n    scael 2\n`)).toContain("E202");
  expect(codes(`clip a = "a.mp4"\nsection s:\n  clip a for 1bar\n`)).toContain("E210");
  expect(codes(`clip b = "b.mp4"\nsection s:\n  clip b from 2s for 4s\n`)).toContain("E301");
  expect(codes(`clip m = "missing.mp4"\n`)).toContain("E207");
  expect(codes(`clip a = "a.mp4"\nsection s for 1s:\n  clip a for 2s\n`)).toContain("E302");
  expect(codes(`clip a = "a.mp4"\nlet x = 3\nsection s:\n  clip a for 1s\n`)).toContain("W401");
});
test("did-you-mean carries a fix", () => {
  const d = diag(`clip a = "a.mp4"\nsection s:\n  clip a for 1s:\n    scale 1 -> 2 ease snapp\n`, "E203");
  expect(d.suggestion).toBe("snap");
  expect(d.fix).toEqual({ line: 4, col: 23, endLine: 4, endCol: 28, text: "snap" });
});
test("E301 says how much is left", () => { /* message contains "1s left" */ });
test("auto ids are stable: <section>/<n>", () => { expect(Object.keys(tl.statements)).toContain("one/1"); });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Decisions the tests do not fix:
  - Seconds for a beat position: `offset + beats · 60 / bpm`. A duration in beats has no offset. Layer bounds are rounded to whole frames from absolute seconds, so beat grids do not drift. Key frames may be fractional.
  - A section starts where the previous one ended unless it has `at`. Its length is its `for`, else the end of its last spine clip, else the end of its latest overlay.
  - Statements outside any section belong to an implicit section named `main`.
  - Key frames in every track are absolute timeline frames, including keys written with layer-local times.
  - `timeline` is `null` only when there is an error diagnostic.
  - Source IDs are the `SourceMeta.id` values. `audio` gets one clip for `song`.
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
export function explainAt(tl: Timeline, frame: number): string;              // layers and values at that frame, with statement ids
```

- [ ] **Step 1: Write the failing tests.**

```ts
test("canonical form", () => {
  expect(format('clip a="a.mp4"\nsection  s :\n    clip a   for 2s:\n        scale 1.05->1.2   ease snap   #k1\n#note\n', "t.vs"))
    .toBe('clip a = "a.mp4"\nsection s:\n  clip a for 2s:\n    scale 105% -> 120% ease snap  #k1\n# note\n');
});
test("format is idempotent and keeps comments and single blank lines", () => {
  expect(format(format(EXAMPLE, "d.vs"), "d.vs")).toBe(format(EXAMPLE, "d.vs"));
});
test("format leaves a file with syntax errors untouched", () => { /* text with E103 comes back identical */ });
test("applyFixes", () => {
  const text = 'clip a = "a.mp4"\nsection s:\n  clip a for 1s:\n    scale 1 -> 2 ease snapp\n';
  const fixed = applyFixes(text, compile(input(text)).diagnostics);
  expect(fixed).toContain("ease snap\n");
  expect(compile(input(fixed)).diagnostics.filter((d) => d.severity === "error")).toEqual([]);
});
test("every diagnostic code has an explanation", () => {
  for (const code of ALL_CODES) expect(explainCode(code), code).toMatch(/\w{20,}/);
});
test("explainAt names the statement behind each value", () => {
  expect(explainAt(tl, 15)).toMatch(/one\/1 .*clip a/);
});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The formatter prints from the AST: two-space indent, single spaces between tokens, `->` with spaces, percent properties in `%`, IDs after two spaces, comments as `# text`, at most one blank line in a row, one newline at the end. `ALL_CODES` is exported from `diagnostics.ts`.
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
export interface LoaderIO { readFile(path: string): Promise<string>; glob(pattern: string, cwd: string): Promise<string[]>;
  probe(path: string): Promise<SourceMeta | null>; fonts: string[] }
export function loadProject(entry: string, io: LoaderIO): Promise<CompileInput>;
```

- [ ] **Step 1: Write the failing tests.**

```ts
test("a comment-only edit changes nothing downstream", () => {
  const a = project.update(input(SRC));
  const b = project.update(input(SRC + "# just a note\n"));
  expect(b.timeline).toBe(a.timeline);          // same object: early cutoff
  expect(b.dirty).toEqual([]);
  expect(b.revision).toBe(a.revision);
});
test("an edit dirties only the segments it touches", () => {
  // SRC is 6 s at 30 fps (3 segments); change a property of a layer that lives in seconds 4-6
  expect(next.dirty).toEqual([2]);
  expect(next.dirtyRanges).toEqual([[120, 180]]);
});
test("a broken save keeps the last good timeline", () => {
  const good = project.update(input(SRC));
  const bad = project.update(input(SRC + "wibble\n"));
  expect(bad.timeline).toBe(good.timeline);
  expect(bad.diagnostics.some((d) => d.code === "E111")).toBe(true);
});
test("loadProject resolves refs relative to the entry file", async () => { /* fake LoaderIO; sources keyed by path as written; glob matches present */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** each stage as a pure function memoized on the hash of its input (text → AST → timeline → segments). A stage whose output hash is unchanged returns the previous object, so later stages hit their memo. `revision` increases only when the timeline changes.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 8: Media core: toolchain, probe, hashes, proxies

**Files:**
- Create: `packages/media/src/toolchain.ts`, `packages/media/src/probe.ts`, `packages/media/src/hashes.ts`, `packages/media/src/proxy.ts`
- Test: `packages/media/src/media.test.ts` (uses `tests/media`, generated by Task 1's script in a `beforeAll`)

**Interfaces:**
- Produces:

```ts
export interface Toolchain { dataDir: string; ffmpeg: string; ffprobe: string; encoders: Record<string, boolean>; playwright: string | null }
export function resolveDataDir(flag?: string): string;
export function findToolchain(dataDir: string): Toolchain;        // throws VsError("X001", "toolchain missing: run setup …")
export class VsError extends Error { code: string }
export function probe(tc: Toolchain, path: string): Promise<Omit<SourceMeta, "id"> | null>;   // null when the file is missing or unreadable
export class HashCache { constructor(cacheDir: string); hashFile(path: string): Promise<string>; }   // sha256 hex; cached by path, size, mtime
export function sourceId(hash: string): string;                   // first 16 hex characters
export function ensureProxy(tc: Toolchain, path: string, id: string, cacheDir: string): Promise<string>;  // returns the proxy path
```

- [ ] **Step 1: Write the failing tests.**

```ts
test("probe reads size, rate, duration", async () => {
  expect(await probe(tc, m("bars_1080p30.mp4"))).toMatchObject({ kind: "video", width: 1920, height: 1080, fps: 30 });
  expect((await probe(tc, m("click_140bpm.wav")))!.kind).toBe("audio");
  expect((await probe(tc, m("still.png")))!.kind).toBe("image");
  expect(await probe(tc, m("nope.mp4"))).toBeNull();
});
test("rotation metadata swaps width and height", async () => {
  expect(await probe(tc, m("rot90_phone.mp4"))).toMatchObject({ width: 1080, height: 1920 });
});
test("proxy is 540p, all keyframes, same frame count", async () => {
  const p = await ensureProxy(tc, m("bars_1080p30.mp4"), "aaaaaaaaaaaaaaaa", cache);
  const frames = await frameInfo(tc, p);                 // test helper over ffprobe -show_frames
  expect(frames.height).toBe(540);
  expect(frames.count).toBe(120);
  expect(frames.keyframes).toBe(120);
});
test("awkward names and sizes", async () => {
  const p = await ensureProxy(tc, m("odd 1081 ünï.mp4"), "bbbbbbbbbbbbbbbb", cache);
  expect((await frameInfo(tc, p)).width % 2).toBe(0);
  expect((await frameInfo(tc, await ensureProxy(tc, m("rot90_phone.mp4"), "cccccccccccccccc", cache))).height).toBe(960);   // upright 540x960
});
test("proxy and hash are reused", async () => { /* second ensureProxy does not rewrite the file (mtime equal); HashCache returns from cache */ });
test("a missing toolchain gives X001", () => { expect(() => findToolchain(emptyDir)).toThrow(/X001/); });
```

- [ ] **Step 2: Run** `npx vitest run packages/media`. Expected: FAIL.
- [ ] **Step 3: Implement.** Proxy command: scale so the short side is at most 540 with even dimensions, never upscale, apply rotation, keep the source frame rate as constant frame rate, drop audio, `-g 1`, `-movflags +faststart`. Try `h264_qsv` first when the toolchain lists it; on any failure retry with `libx264 -preset veryfast -crf 20 -pix_fmt yuv420p`. Write to a temporary name and rename when FFmpeg exits with 0. FFmpeg and ffprobe are spawned with argument arrays, never through a shell.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 9: CLI: check, fmt, explain, compile

**Files:**
- Create: `packages/media/src/session.ts`, `packages/media/src/cli.ts`
- Modify: `packages/media/package.json` (`bin: { "vs": "dist/cli.js" }`, deps `tinyglobby`, `@videoscript/lang`)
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
  proxyPath(id: string): Promise<string | null>;                 // builds the proxy on first use
}
export function main(argv: string[], out?: (line: string) => void): Promise<number>;   // returns the exit code
```

- Commands: `vs check FILE [--fix] [--json]` (exit 1 if any error), `vs fmt FILE [--write] [--check]`, `vs explain CODE`, `vs explain FILE @TIME`, `vs compile FILE [-o PATH]`. All accept `--data DIR`. `serve` and `render` arrive in Tasks 15 and 18.

- [ ] **Step 1: Write the failing tests** against `main` with a temporary project that uses `tests/media`.

```ts
test("check prints diagnostics and exits 1 on errors", async () => {
  const lines: string[] = [];
  expect(await main(["check", bad], (l) => lines.push(l))).toBe(1);
  expect(lines[0]).toMatch(/^E203 bad\.vs:\d+:\d+ unknown easing "snapp" → did you mean "snap"\? fix: /);
});
test("check --fix rewrites the file and then passes", async () => { /* exit 0 on the second run */ });
test("fmt --check exits 1 when the file is not canonical; --write fixes it", async () => {});
test("explain code and explain at a time", async () => { /* "E203" paragraph; `explain FILE @1s` lists the active clip */ });
test("compile writes a timeline with real source ids and metadata", async () => { /* width 1920, a 16-hex source id */ });
test("an unknown command prints usage and exits 2", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** `--json` prints one JSON array of diagnostics. Bundled fonts plus any font file paths the script names are the usable fonts.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 10: Renderer core and the browser test harness

**Files:**
- Create: `packages/engine/src/gl/context.ts`, `packages/engine/src/gl/program.ts`, `packages/engine/src/gl/targets.ts`, `packages/engine/src/math.ts`, `packages/engine/src/shaders/quad.vert.ts`, `packages/engine/src/shaders/layer.frag.ts`, `packages/engine/src/shaders/camera.frag.ts`, `packages/engine/src/shaders/finish.frag.ts`, `packages/engine/src/renderer.ts`
- Create: `packages/engine/harness/index.html`, `packages/engine/harness/harness.ts`, `packages/engine/vite.config.ts`, `playwright.config.ts`, `tests/browser/helpers.ts`
- Test: `packages/engine/src/math.test.ts` (Vitest), `tests/browser/renderer.spec.ts` (Playwright)

**Interfaces:**
- Consumes: `FrameRecipe`, `LayerDraw` from `@videoscript/lang`.
- Produces:

```ts
export const ENGINE_VERSION: string;
export interface Quality { scale: number; blurTaps: number; grain: boolean }
export const QUALITY_FINAL: Quality;   // { scale: 1, blurTaps: 12, grain: true }
export const QUALITY_PLAY: Quality;    // { scale: 0.5, blurTaps: 1, grain: false }
export interface LayerTexture { tex: WebGLTexture; width: number; height: number }
export type TextureLookup = (layer: LayerDraw) => LayerTexture | null;      // null: the layer is skipped
export class Renderer {
  constructor(canvas: OffscreenCanvas | HTMLCanvasElement);
  readonly gl: WebGL2RenderingContext;
  info(): { vendor: string; renderer: string; software: boolean };          // software: SwiftShader, llvmpipe, or "Software"
  render(recipe: FrameRecipe, textures: TextureLookup, quality: Quality): void;
  readPixels(): Uint8Array;                                                 // RGBA, top row first
  dispose(): void;
}
// math.ts
export function baseSize(d: LayerDraw, frameW: number, frameH: number, texW: number, texH: number): [number, number];
export function layerMatrix(t: Transform, d: LayerDraw, size: [number, number]): Float32Array;   // 3x3, layer UV -> output px
```

- The harness page exposes `window.vsRender(recipe, quality?) → Promise<number[]>` (RGBA bytes) and `window.vsInfo()`. `playwright.config.ts` starts it with Vite and runs tests in Edge (`channel: "msedge"`), headed or headless according to Gate B in `docs/perf.md`.

- [ ] **Step 1: Write the failing tests.** `math.test.ts`: `baseSize` for cover, contain and fill with a 1920x1080 source in a 1080x1920 frame gives `[3413.33, 1920]`, `[1080, 607.5]`, `[1080, 1920]`. `renderer.spec.ts`, with `px(x, y)` reading one pixel from a 64x64 or 200x200 recipe:

```ts
test("a full-frame solid fills every pixel", async () => { /* red solid: px(0,0) and px(63,63) are [255,0,0,255] */ });
test("opacity and layer order", async () => { /* white at 50% over black: about 128 (±2) */ });
test("scale and position", async () => { /* a 50% white solid centred in 200x200: px(100,100) white, px(10,10) black */ });
test("rotation", async () => { /* a wide bar rotated 90deg is tall */ });
test("blend modes", async () => { /* add: [128,0,0] + [0,128,0] gives [128,128,0]; multiply and screen against known values */ });
test("camera zoom mirrors the edges instead of showing black", async () => { /* zoom 50%: a corner pixel is not black for a non-black scene */ });
test("finish", async () => {
  // exposure +1 doubles mid grey (64 -> 128 ±2); saturation 0 makes [200,50,50] grey; flash 1 with flashColor [1,0,0] is pure red;
  // rgbsplit 4 shifts the red and blue edges of a white bar apart; vignette 0.5 darkens corners and leaves the centre
});
test("grain is deterministic per seed and absent when quality.grain is false", async () => {});
test("the renderer reports its GPU", async () => { expect((await info()).renderer).toMatch(/\w/); });
```

- [ ] **Step 2: Run** `npx vitest run packages/engine` and `npx playwright test tests/browser/renderer.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Three passes: layers into a scene target (RGBA8, premultiplied alpha, cleared to opaque black), a camera pass sampling the scene with mirrored-repeat wrapping, and one finish pass to the canvas. Output space is pixels with the origin at the top left. Each layer is drawn as a full-frame quad whose fragment shader maps the output pixel back into layer space. Finish order: rgbsplit, exposure (`× 2^stops`), temperature, contrast around 0.5, saturation with Rec.709 luma, vignette, flash, grain. Raw WebGL calls stay inside `gl/` and `renderer.ts`; shader sources and pass order are plain data, so a WebGPU backend can be added later. The canvas is sized to the recipe size times `quality.scale`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 11: Motion blur

**Files:**
- Modify: `packages/engine/src/shaders/layer.frag.ts`, `packages/engine/src/shaders/camera.frag.ts`, `packages/engine/src/renderer.ts`
- Test: `tests/browser/blur.spec.ts`

**Interfaces:**
- Consumes: `LayerDraw.open`, `.close`, `FrameRecipe.camera.open`, `.close`, `Quality.blurTaps`.

- [ ] **Step 1: Write the failing tests.**

```ts
test("a still layer is identical with blur on and off", async () => { /* byte-equal renders for taps 12 and taps 1 */ });
test("a moving edge becomes a ramp", async () => {
  // 40x40 white square in 200x200, open.x = at.x - 10, close.x = at.x + 10, taps 12
  // centre pixel is 255; a pixel 5 px outside the leading edge is strictly between 0 and 255; 15 px outside is 0
});
test("taps 1 gives a hard edge", async () => { /* the same pixel is 0 */ });
test("camera zoom blur smears radially", async () => { /* open.zoom 1, close.zoom 1.2: an off-centre dot becomes a streak pointing at the centre */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** For tap `i` of `N`, interpolate every transform field between `open` and `close` at `(i + 0.5) / N`, sample, and average. Use one tap when `open` and `close` are equal within `1e-4` or when `blurTaps` is 1.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 12: Text and fonts

**Files:**
- Create: `packages/engine/assets/fonts/` (`Anton-Regular.ttf`, `Inter-Variable.ttf`, `UnifrakturCook-Bold.ttf`, and each family's `OFL.txt`), `packages/engine/src/fonts.ts`, `packages/engine/src/text.ts`
- Test: `tests/browser/text.spec.ts`, goldens in `tests/golden/`

**Interfaces:**
- Produces:

```ts
export const FONT_FILES: Record<string, string>;                       // family -> file name
export function loadFonts(baseUrl: string, target?: FontFaceSet): Promise<void>;   // registers all bundled fonts; works in a Worker
export function rasterizeText(spec: TextSpec, scale: number): OffscreenCanvas;     // tight box plus stroke padding
```

- Font files come from the `google/fonts` repository (`ofl/anton`, `ofl/inter`, `ofl/unifrakturcook`). Each `OFL.txt` is committed beside its font.

- [ ] **Step 1: Write the failing tests.** `expectGolden(name, bytes, w, h)` in `tests/browser/helpers.ts` compares with `pixelmatch` (threshold 0.1) and fails above 0.5% differing pixels; `UPDATE_GOLDENS=1` rewrites the file.

```ts
test("text draws in the requested font, size and colour", async () => { /* golden text-anton.png: "NO LIMITS", Anton, 12% of 1920, white on black */ });
test("stroke", async () => { /* golden text-stroke.png: white fill, black 6px stroke on mid grey */ });
test("blackletter", async () => { /* golden text-blackletter.png */ });
test("alignment moves the box, not the glyphs", async () => { /* left/center/right: bounding box x differs, width equal */ });
test("size scales with quality.scale", async () => { /* at scale 0.5 the text box is half as wide (±1 px) */ });
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** with an `OffscreenCanvas` 2D context. Draw the stroke under the fill with round joins. Read the goldens back yourself before accepting them: the text must be legible, uncropped, and in the right face.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 13: Media pool: decode and texture cache

**Files:**
- Create: `packages/engine/src/media-pool.ts`, `packages/engine/src/lru.ts`
- Test: `packages/engine/src/lru.test.ts` (Vitest), `tests/browser/media-pool.spec.ts`

**Interfaces:**
- Consumes: Mediabunny (`Input`, `ALL_FORMATS`, `UrlSource`, `VideoSampleSink`), `rasterizeText`.
- Produces:

```ts
export type MediaUse = "proxy" | "source";
export interface MediaPoolOptions { urlFor(sourceId: string, use: MediaUse): string; maxBytes?: number }   // default 512 MB
export class MediaPool {
  constructor(gl: WebGL2RenderingContext, opts: MediaPoolOptions);
  prepare(recipe: FrameRecipe, use: MediaUse, scale: number): Promise<void>;   // resolves when every texture the recipe needs is ready
  readonly lookup: TextureLookup;
  prefetch(recipes: FrameRecipe[], use: MediaUse, scale: number): void;        // best effort, never throws
  stats(): { bytes: number; textures: number; decodes: number };
  dispose(): void;
}
export class Lru<K, V> { constructor(maxBytes: number, onEvict: (v: V) => void); get(k: K): V | undefined;
  set(k: K, v: V, bytes: number): void; readonly bytes: number }
```

- [ ] **Step 1: Write the failing tests.** The harness gains `window.vsRenderWithMedia(recipe, use)`, which serves `tests/media` and its proxies.

```ts
test("Lru evicts least recently used past the byte limit and calls onEvict", () => {});
test("a video layer shows the right frame", async () => {
  // testsrc2 burns a frame counter; compare frame 0 and frame 60 renders: they differ, and frame 60 twice is byte-equal
});
test("proxy and source render the same picture at equal size", async () => { /* mean absolute difference below 6 of 255 */ });
test("an image layer and a text layer resolve through the same lookup", async () => {});
test("a rotated phone clip draws upright", async () => { /* top-left quadrant colour matches the upright reference */ });
test("every decoded sample is closed", async () => { /* after 200 frames, stats().decodes is 200 and the decoder has not stalled */ });
test("a missing source skips the layer instead of throwing", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** A video frame is addressed as `round(sourceTime × sourceFps)`. Cache key: source id, use, frame index. Get the sample with `getSample`, upload with `texImage2D`, and close the sample and its `VideoFrame` immediately. Images load once with `createImageBitmap`. Text textures are keyed by the canonical JSON of the spec and the scale. One `Input` and one sink are kept per source and use.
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
  worker: Worker;                                  // the exporter posts through this
  dispose(): void;
}
```

- [ ] **Step 1: Write the failing tests** against a harness page that mounts a `Player` on `tests/media`.

```ts
test("ready reports a renderer", async () => {});
test("seek draws that frame at final quality", async () => { /* canvas is full size; pixel matches vsRender of the same recipe */ });
test("play advances in real time and uses play quality", async () => { /* after 1 s the frame is within 3 of fps; canvas width is half */ });
test("pause re-renders the current frame at final quality", async () => {});
test("with a song, audio drives the clock", async () => { /* frame tracks AudioContext time within 2 frames */ });
test("a new timeline keeps the playhead and redraws", async () => {});
test("seeking past the end clamps to the last frame", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The worker owns a `Renderer` and a `MediaPool` on the transferred canvas. The player owns the clock: an `AudioContext` when the timeline has audio, `performance.now()` otherwise. On each animation frame it posts a `seek` for the frame the clock points at. While playing the worker prefetches the next 8 frames. Song audio is fetched from `mediaBase`, decoded once, and started from the matching offset with its gain.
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

- Routes: `GET /api/state` → `StatePayload`. `WS /api/live` sends `{ type: "state", ...StatePayload }` on connect and after every change, and `{ type: "export", … }` during exports. `GET /media/proxy/:id` and `GET /media/source/:id` serve files with `Range` support. `GET /fonts/:file`. Everything else serves `editorDir`.
- `vs serve FILE [--port N] [--no-watch]` prints the URL and keeps running.

- [ ] **Step 1: Write the failing tests** with `fetch` and `ws` against a server on a temporary project.

```ts
test("state returns the compiled timeline and segment list", async () => {});
test("saving the file pushes a new state over the socket", async () => { /* revision increases within 2 s */ });
test("a broken save keeps the last timeline and reports diagnostics", async () => {
  // write "wibble" into the file: the pushed state has the same revision and timeline, and an E111 diagnostic
});
test("a half-written file does not crash the watcher", async () => { /* truncate to 0 bytes, then restore: server still answers */ });
test("proxy and source honour Range", async () => { /* 206 with Content-Range for bytes=0-99 */ });
test("only sources of the current timeline are served", async () => {
  expect((await fetch(url + "/media/source/0000000000000000")).status).toBe(404);
  expect((await fetch(url + "/media/source/..%2F..%2Fsecret")).status).toBe(404);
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

### Task 16: Editor v0

**Files:**
- Create: `packages/editor/index.html`, `packages/editor/vite.config.ts`, `packages/editor/src/main.ts`, `packages/editor/src/api.ts`, `packages/editor/src/state.ts`, `packages/editor/src/styles.css`, `packages/editor/src/ui/shell.ts`, `packages/editor/src/ui/transport.ts`, `packages/editor/src/ui/timeline.ts`, `packages/editor/src/ui/diagnostics.ts`, `packages/editor/src/ui/icons.ts`
- Test: `tests/browser/editor.spec.ts`

**Interfaces:**
- Consumes: `Player`, the server routes and `StatePayload`.
- Produces: the editor page at `/`, built to `packages/editor/dist`. `connect(onState): () => void` in `api.ts`. Elements carry stable `data-vs` attributes for tests: `player`, `timecode`, `play`, `timeline`, `playhead`, `diagnostics`, `status`, `export`, `empty`.

**Design brief.** A dark editing desk, quiet enough that the picture is the brightest thing on screen.
- Colors: background `#0D0D0E`, panels `#151517`, lines `#26262A`, text `#E9E6E1`, muted text `#8B8882`, one accent `#FF5B2E` for the playhead and the live state, ok `#7BD88F`, warning `#F2B84B`, error `#FF5D5D`.
- Type: `Instrument Sans` for the interface and `JetBrains Mono` for timecode and IDs, both OFL, bundled under `packages/editor/assets/fonts` with their licences.
- Layout: a top bar (project name, compile status, export), the player centred and letterboxed, a diagnostics column on the right, the timeline along the bottom with a ruler (seconds, and bars when the project has a tempo), section bands, one row per layer labelled with its statement ID, marks, a strip showing which export segments are cached, and a draggable playhead.
- Keys: space plays and pauses, left and right step one frame, Home goes to the start.
- Icons (play, pause, step back, step forward, export, status dot) are inline SVGs in `icons.ts`. No emoji, no icon font.
- Load the `impeccable` or `frontend-design` skill before styling, and check the result in the browser at 1280x800 and 1920x1080.

- [ ] **Step 1: Write the failing tests.** Playwright starts `startServer` on a temporary copy of the demo project.

```ts
test("the player shows the first frame", async () => { /* the canvas is not uniformly black within 5 s */ });
test("space plays and the timecode advances", async () => {});
test("clicking the timeline seeks", async () => { /* timecode matches the clicked position within one frame */ });
test("saving the file hot-reloads the picture", async () => {
  // append `saturation 0%` to the first section and save: the status shows the new revision and the canvas turns grey
});
test("a broken save lists the diagnostic and keeps the picture", async () => {
  await expect(page.locator('[data-vs="diagnostics"]')).toContainText("E111");
});
test("an empty project shows the empty state", async () => { await expect(page.locator('[data-vs="empty"]')).toBeVisible(); });
test("a browser without the needed codecs gets a plain message", async () => { /* stub VideoDecoder away: message names Chrome or Edge */ });
test("no emoji or icon fonts", async () => { /* page text has no characters in emoji ranges; every icon is an svg element */ });
```

- [ ] **Step 2: Run** `npx playwright test tests/browser/editor.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** in plain TypeScript modules with no UI framework. The timeline is drawn on a 2D canvas and redrawn on state or frame changes.
- [ ] **Step 4: Run.** Expected: PASS. Take screenshots at both sizes and look at them.
- [ ] **Step 5: Commit.**

### Task 17: Export: segments in the browser, assembly on the server

**Files:**
- Create: `packages/engine/src/exporter.ts`, `packages/media/src/export.ts`
- Modify: `packages/engine/src/worker.ts` (handle `export`), `packages/media/src/server.ts` (export routes), `packages/editor/src/ui/shell.ts` and `packages/editor/src/api.ts` (export button and progress)
- Test: `packages/media/src/export.test.ts`, `tests/browser/export.spec.ts`

**Interfaces:**
- Consumes: `ExportJob`, `Renderer`, `MediaPool` with `"source"`, Mediabunny (`Output`, `Mp4OutputFormat`, `BufferTarget`, `CanvasSource`), `Session`.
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
test("finish joins segments in order and muxes the song", async () => {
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

// export.spec.ts (browser)
test("export from the editor produces a playable file", async () => {
  // click export, wait for done: ffprobe says 1080x1920, 60 fps, frame count equals timeline.duration, has audio
});
test("the exported frame matches the preview frame", async () => {
  // decode frame 45 of the export with ffmpeg; compare with vsRender of frameRecipe(45): mean absolute difference below 4 of 255
});
test("after a one-line edit only the dirty segments are rendered", async () => {
  // edit a layer in the last 2 s, export again: begin().missing has length 1; unchanged segment files keep their mtime
});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The worker creates a second `OffscreenCanvas`, `Renderer` and `MediaPool` for export so the preview is untouched. For each missing segment it starts a new `Output`, adds every frame through `CanvasSource.add(time, 1 / fps)` with `QUALITY_FINAL`, forces a key frame on the first frame, finalizes, and posts the bytes. Encoder options come from Gate A in `docs/perf.md`. `putSegment` checks with ffprobe that the file parses and has `end − start` frames. `finish` writes an FFmpeg concat list, copies video, encodes the song to AAC 192 kbps from its `sourceIn` with its gain, tags BT.709, and adds `+faststart`. Errors: `X101` missing segments, `X102` invalid segment, `X103` nothing to export.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 18: Headless render, GPU guard, raw-frame fallback

**Files:**
- Create: `packages/editor/export.html`, `packages/editor/src/export-runner.ts`, `packages/media/src/render.ts`, `packages/media/src/rawpipe.ts`
- Modify: `packages/engine/src/exporter.ts` (mode `raw`), `packages/engine/src/protocol.ts` (add `{ t: "exportRaw"; index: number; frame: number; width: number; height: number; data: ArrayBuffer }` to `FromWorker`), `packages/media/src/server.ts` (`WS /api/export/raw`), `packages/media/src/cli.ts` (`render`)
- Test: `packages/media/src/render.test.ts`, `tests/browser/raw.spec.ts`

**Interfaces:**
- Produces:

```ts
export interface RenderOptions { out?: string; headed?: boolean; allowSoftware?: boolean; browser?: "msedge" | "chrome"; mode?: "encode" | "raw"; bitrate?: number; extraArgs?: string[] }
export function renderFile(entry: string, tc: Toolchain, opts?: RenderOptions): Promise<{ output: string; seconds: number; renderer: string; rendered: number; reused: number }>;
```

- `vs render FILE [-o OUT] [--headed] [--allow-software] [--browser NAME] [--raw]`. Exit codes: 0 done, 1 diagnostics with errors, 3 no usable browser or GPU.
- `export.html?auto=1&mode=…` runs an export with no interface and reports through the page title: `vs:running`, `vs:done`, `vs:error <message>`.
- Raw mode: the worker reads each frame through a pixel pack buffer and posts it; the page forwards frames over `WS /api/export/raw`; the server pipes each segment into FFmpeg (`h264_qsv` when listed, else `libx264`) with the same segment store as Task 17.

- [ ] **Step 1: Write the failing tests.**

```ts
test("render produces the same file shape as the editor export", async () => { /* frames, size, audio */ });
test("a second render with no changes reuses every segment", async () => { expect(second.rendered).toBe(0); });
test("a software renderer is refused unless allowed", async () => {
  await expect(renderFile(entry, tc, { extraArgs: ["--disable-gpu"] })).rejects.toThrow(/X201/);
});
test("a missing browser gives X202 and names the --browser flag", async () => {});
test("raw mode produces a matching file", async () => { /* same frame count; frame 45 within 6 of 255 of the encode-mode frame */ });
test("the CLI exits 1 on a file with errors without launching a browser", async () => {});
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** `renderFile` starts a server without the watcher, launches the browser through `playwright-core` (loaded from the data directory, falling back to the repository's `node_modules`), opens `export.html`, and waits for the title. Launch arguments: `--ignore-gpu-blocklist --enable-gpu-rasterization --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows`, plus the mode Gate B chose. The guard reads the `ready` message's `software` flag. Errors: `X201` software renderer, `X202` browser not found.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 19: Demo project, end-to-end check, plugin bundle, docs

**Files:**
- Create: `examples/m1-demo/demo.vs`, `examples/m1-demo/README.md`, `scripts/bundle-plugin.mjs`, `tests/e2e/m1.test.ts`
- Modify: `plugin/skills/videoscript/SKILL.md`, `plugin/.claude-plugin/plugin.json` (version `0.0.2`), `README.md` (roadmap row, usage), `docs/perf.md` (final numbers), `package.json` (scripts `bundle`, `demo`)
- Create (built, committed): `plugin/dist/vs.mjs`, `plugin/dist/editor/**`, `plugin/dist/fonts/**`

**Interfaces:**
- Produces: `node plugin/dist/vs.mjs <command>` working with only the data directory beside it. `npm run demo` generates the demo media into `examples/m1-demo/assets` and opens `vs serve`.

- [ ] **Step 1: Write `demo.vs`:** a 12-second 1080x1920 60 fps edit at `tempo 140 offset 0.12s` over the click track, with three sections, six clip shots cut on bars, an eased push on each, one text card in Anton with a `pop` entrance and a `depart` exit, a camera zoom, a saturation change per section, and one flash on a bar line.
- [ ] **Step 2: Write the failing end-to-end test.**

```ts
test("check, render, edit, render again", async () => {
  expect(await main(["check", demo])).toBe(0);
  const first = await renderFile(demo, tc);
  expect(await frameCount(tc, first.output)).toBe(720);
  expect(first.rendered).toBe(6);
  editLine(demo, /saturation 80%/, "saturation 60%");            // only the first section
  const second = await renderFile(demo, tc);
  expect(second.rendered).toBeLessThan(6);
  expect(second.rendered + second.reused).toBe(6);
});
test("the bundled CLI runs without the workspace", async () => { /* spawn node plugin/dist/vs.mjs check demo.vs from a temp cwd: exit 0 */ });
```

- [ ] **Step 3: Run.** Expected: FAIL until the bundle exists.
- [ ] **Step 4: Write `scripts/bundle-plugin.mjs`:** esbuild bundles the CLI to `plugin/dist/vs.mjs` (ESM, Node 22, `playwright-core` external), builds the editor with Vite, and copies the editor build and the fonts into `plugin/dist`. `vs` finds `editor` and `fonts` beside itself.
- [ ] **Step 5: Rewrite the skill** so it describes what works now: the commands, how to pass `--data "${CLAUDE_PLUGIN_DATA}"`, the language subset with one complete example, the diagnostics loop (`check`, `--fix`, `explain`), and what is not built yet. Run `claude plugin validate ./plugin`. Expected: passes.
- [ ] **Step 6: Run everything:** `npm run build`, `npx vitest run`, `npx playwright test`, `npm run bench`. Record the bench numbers in `docs/perf.md` next to Task 1's estimates and note any figure more than 20% worse than the estimate in the spec.
- [ ] **Step 7: Commit and push.**

---

## Order and parallel work

- Task 1 first; its gates steer Tasks 17 and 18.
- Then three tracks can run side by side: **language** (2 → 3 → 4 → 5 → 6 → 7), **media** (8, then 9 after 7), **engine** (10 → 11, 12, 13 → 14, starting once Task 3's types exist).
- Then 15, then 16 and 17, then 18, then 19.
- Each task is reviewed before the next task on its track starts. The whole branch is reviewed after Task 19.
