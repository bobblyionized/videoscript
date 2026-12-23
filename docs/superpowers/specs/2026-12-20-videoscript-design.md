# Videoscript Beta 1 design (version 2: motion graphics first)

Supersedes `2026-12-20-videoscript-design-v1-music-edits.md`. That file stays as the detailed reference for clip-based music edits (beat sync, draft solver, cutouts), which are now a later milestone.

## Context

Videoscript is a Claude Code plugin that lets Claude make videos by writing a small readable language (`.vs`). A GPU engine renders it, a sound environment designs the audio, and a localhost editor lets the owner watch and steer.

The owner changed the focus on 2026-12-20: the first target is **motion graphics**, not phonk or AMV edits. Five reference posts set the bar. Their breakdown is in `docs/research/references/README.md`: graphic collage scenes with a block-scramble transition (R1), editorial type staged in 3D space (R2, R3), silhouette-and-lyrics pop art (R4), and product cards (R5). Claude must be able to break a reference like these down into techniques and build an original piece at the same level.

The owner also added a step: **before any draft, Claude makes a sketched storyboard**, looks at it, adjusts it, and only then animates.

## Decisions the owner made

- **Focus:** motion graphics first. Clip-based music edits come later in Beta 1.
- **Baseline:** the five references. Order of attack: R5, R2, R1, R4.
- **Workflow:** brief, then storyboard, then draft, then notes, then final. Claude drafts; the owner oversees.
- **Material:** the owner's files and links plus what Claude generates in code. No stock libraries and no paid APIs. The owner's own sound files and open-licence (OFL) fonts are allowed.
- **Sound:** a synthesis environment built for this project, so sound effects are designed, not pasted.
- **Style input:** words or reference videos (file or link).
- **3D:** flat layers in 3D space with a camera in Beta 1. Full 3D scenes come later; a single supplied 3D model is in scope.
- **Cutouts (later milestone):** people, anime characters, cars and objects.
- **Platform:** Windows first, on an Intel Iris Xe laptop. Works with the Claude desktop app and the `claude` CLI.
- **Editor:** a localhost browser tab, oversight only in Beta 1: watch, scrub, storyboard, lock, pause, notes, revert.
- **Engine:** one GPU engine for preview and export.
- **Quality over speed.** Export format is chosen per project. No photosensitivity checks.
- **Name:** Videoscript. First release: Videoscript Beta 1 (`v0.1.0-beta.1`).
- **Build mode:** Claude works through the milestones without pausing for approval, records its decisions in `docs/STATUS.md`, and stops when the owner says pause.

## Goals, non-goals, anti-goals

- **Goals**
  - A brief becomes a storyboard, then a finished motion graphics piece with designed sound.
  - Claude can reproduce the techniques of each reference style.
  - The owner can watch and steer at any moment.
  - Every draft passes a self-review before the owner sees it.
  - An edit after a note re-renders in seconds.
- **Non-goals for Beta 1:** stock libraries, cloud rendering, Mac and Linux support, hands-on editing in the editor, export to other editors, full 3D scene building.
- **Anti-goals.** The piece fails, even if it renders, when it has any of these:
  - motion with linear easing, or elements that pop in with no entrance
  - everything moving at once with no hierarchy
  - more than two type families or an undisciplined palette
  - text that leaves before it can be read
  - effects or sounds with no motivation
  - a preview that differs from the export
  - emoji or glyph icons in the editor (custom SVG only)

## Workflow

1. **Brief.** The owner describes the piece, or gives a reference. Claude writes a one-paragraph concept, a palette, and a type choice.
2. **Storyboard.** Claude writes the scenes with their layout and a note on what moves, then renders a storyboard sheet and looks at it. Claude fixes what reads badly. The owner sees the same panels in the editor and can ask for changes. By default Claude waits for the owner's go before animating; a project setting can turn the wait off.
3. **Draft.** Claude adds motion, camera work and sound to the same file, checks it against the review rubric, and shows the draft.
4. **Notes.** The owner comments on a time range, a scene, or a line. Claude revises; only the changed parts re-render.
5. **Final.** Full-quality export with the mastered mix.

## Architecture

One repository holds the plugin and its marketplace: a TypeScript workspace plus a Python sidecar.

```
.claude-plugin/marketplace.json
plugin/      manifest, skills, agents, hooks, bundled CLI and editor
packages/
  lang/      parser, compiler, timeline types, frame recipes, formatter, diagnostics, storyboard panels
  engine/    WebGL2 engine: rasterizer, compositor, camera, effects, worker, exporter
  media/     Node side: toolchain, probing, server, export assembly, CLI
  editor/    localhost editor: player, timeline, storyboard, diagnostics
  mcp/       tools for Claude and the editor bridge (from Milestone 2)
  sound/     sound synthesis, rooms, mix and meters (from Milestone 3)
py/          analysis, ML, review (from Milestone 4)
docs/        this spec, plans, research, STATUS.md
```

Heavy tools install into the plugin data directory, never into the repository.

### 1. The language

**Rules.** Notation Claude already knows: Python-style indentation, CSS-like colours and units, After Effects expression names, GSAP-style relative times. One statement per line. Every optional value has a default, so the shortest line is the idiomatic one. `vs fmt` rewrites any accepted spelling to one canonical form.

**Shape of a file.**

```
project "pods" 1080x1920 @60
palette ink #0d0d0e, paper #f4f1ea, signal #ff5b2e
image pods = "assets/pods.png"
music "assets/bed.mp3" gain -6db
bg linear(#ffffff, #8fa8ff, 90deg)

scene logo for 2s intent "a ring of dots resolves into the mark":
  note "dots orbit in, snap to centre, mark pops"
  ellipse 28 28:  #dot
    fill ink
    pos 50% 42%
    scale 0% -> 100% ease pop over 10f

scene card for 3s intent "product lands in a card, card settles":
  group:  #card
    pos 50% 50%
    tilt 0deg 28deg -> 0deg 0deg ease spring.default over 36f
    rect 760 940 radius 72:
      fill #ffffff
      shadow #00000033 60px 0px 24px
    image pods:
      pos 0px -90px
    text "Pods Max":
      font "Inter"
      size 3.4%
      color ink
      pos 0px 300px
  zoom 100% -> 106% ease soft
```

**World and camera.**
- World units are output pixels. The origin is the top left of the frame at depth 0. X runs right, Y runs down, Z runs away from the viewer.
- Every element has `pos X Y [Z]`, `scale`, `rotate` (in the plane), `tilt X Y` (around the horizontal and vertical axes), `opacity`, and `anchor`.
- The camera is described by what it looks at: `look X Y [Z]`, `zoom`, `orbit YAW PITCH`, `roll`, and a static `lens` (default 50, the After Effects default). With the default camera, a layer at depth 0 draws exactly as in 2D. Zoom moves the camera closer; it does not change the lens.
- `bg` paints a backdrop that ignores the camera. Elements declared outside any scene last for the whole piece.
- A `group` moves its children as one. Children are positioned relative to the group.
- Scenes play in sequence. A scene can carry an `origin X Y Z`, which places its elements elsewhere in the world so the camera can travel there.

**Elements.**
- Shapes: `rect W H [radius R]`, `ellipse W H`, `poly SIDES R`, `star POINTS R INNER`, `line X1 Y1 X2 Y2`, `path "svg path data"`. Properties: `fill`, `stroke COLOR WIDTH`, `dash`, `trim START END`, `size`, `radius`, `shadow COLOR BLUR X Y`.
- `text "…"` with `font`, `size`, `weight`, `color`, `align`, `tracking`, `stroke`, `shadow`.
- `image NAME`, and later `clip NAME` (video) and `model NAME` (3D model).
- Paints: a colour, a palette name, `linear(C1, C2, …, ANGLE)` or `radial(C1, C2, …)`.

**Time.** Seconds, milliseconds, frames, and beats or bars when the project has a tempo. Marks (`mark hit at 2.5s`). A bare time is relative to the enclosing block. Expressions such as `hit-6f`, `card.start+1s`, `end-6f`.

**Animation.** `PROP A -> B [ease NAME] [over DUR] [-> C …] [at TIME]`. The default ease is `pro`, `cubic-bezier(0.76, 0, 0.24, 1)`. There are 22 named easings, including springs, `pop`, `arrive`, `depart`, `anticipate` and `bounce`. A static value set at scene level applies for that scene.

**Finish.** Scene-level or global `exposure`, `contrast`, `saturation`, `temperature`, `vignette`, `grain`, `rgbsplit`, `flash`.

**Notes.** `note "…"` inside a scene describes intended motion or sound. Notes feed the storyboard and the review.

**Statement IDs.** A trailing `#name` names a statement. Notes, locks, groups and parent references use it, and Claude patches one line by its ID.

**Milestone 1 subset.** Everything above, with these limits: text is one block with one style; fills animate only between solid colours; groups only move their children; no video, no effects beyond `shadow` and the finish pass.

**Arriving in Milestone 2.** Ranked by how much the references need them:
1. Text animators: per letter, word or line, with stagger; type-on with a cursor; scramble.
2. Sequencing: `stagger`, relative times (`<`, `>`), macros (`def`), constants, `every`, patterns, selectors, includes, packs.
3. Effects on any layer or group: blur, glow, gradient map, threshold, duotone, halftone, displacement, slice scramble, RGB split, echo.
4. Clipping and mattes: a panel that clips its contents, text behind a subject.
5. Layout helpers: `ring`, `grid`, `stack`, `align`, `distribute`, and a repeater.
6. Generators: concentric rings, bursts, dot fields, grids, paper and noise textures.
7. Camera depth of field, scene transitions, and continuity between scenes (overlap, carried elements).
8. Stroke wobble and boil, SVG import, pixel-art blocks written as text.
9. In-script checks: `expect text readable`, `expect palette <= 5`.

**Authoring loop.** `vs check` answers in milliseconds with one line per problem: a code, a position, a "did you mean", and a machine-applicable fix. `vs check --fix` applies the fixes. `vs explain` describes a code, or what is on screen at a given time and which line put it there.

### 2. Compiler

- A hand-written parser turns text into a tree in well under a millisecond.
- Pure stages, each memoized on the hash of its input: parse, compile to a timeline, frame recipes, segment hashes. An unchanged output stops the work downstream.
- A **frame recipe** is a plain description of one frame: every visible layer with its resolved shape, paint and world matrix, the camera matrix, and the finish values. The engine only draws recipes.
- The export is split into two-second segments. A segment's key is the hash of its frame recipes, its source files and the engine version. After an edit, only segments whose key changed are rendered again; the editor shows them as dirty ranges.
- Output is deterministic: seeded randomness only, no wall clock, pinned fonts.

### 3. Engine

- **Runs** in a Worker on an OffscreenCanvas with WebGL2. Raw GL calls stay behind a small seam so a WebGPU backend can follow.
- **Rasterizer.** Shapes, text and images are drawn with a 2D canvas into textures. Each texture is rasterized at the scale it will appear on screen, in steps, so a close camera stays sharp. A cache keyed by content and scale avoids redrawing; an animated shape redraws each frame.
- **Compositor.** Each layer is a quad placed by its world matrix and the camera. Layers are drawn far to near, with source order breaking ties. Blend modes: normal, add, screen, multiply.
- **Motion blur.** A 180-degree shutter centred on the frame, which opens evenly until the moment of the frame and closes evenly after it. So a thing is strongest where it is at the frame, and its smear fades out at both ends. Each layer is sampled as often as its way in that time needs, once for every 1.25 px, inside its on-screen bounds. A still layer costs one sample.
- **Finish pass.** One shader: colour controls, vignette, grain, RGB split, flash. A second mode draws the storyboard's sketch look.
- **Preview** plays at half scale with one blur sample and re-renders at full quality when paused.
- **Export** renders each dirty segment at full quality, encodes it in the browser with hardware H.264 through Mediabunny, and sends only compressed data to the Node side, which joins segments without re-encoding and muxes the audio. A raw-frame path through FFmpeg is the fallback. Headless export drives the installed Microsoft Edge and refuses to run on a software renderer unless told to.
- **Later:** an effects stack with a blur pyramid, glow in linear light, per-layer depth of field, clip groups, video layers through 540p all-intra proxies, and a 3D model layer.

### 4. Storyboard

- **What it is.** A sheet of panels, one or more per scene, drawn by the real engine from the real file in a sketch look: paper background, pencil-dark outlines, flat grey fills. Missing assets show as crossed boxes with their names.
- **Panels.** One panel at the scene's settled pose by default. Once a scene has motion, panels are added for its start and end when they differ. At most three panels per scene.
- **Annotations.** Arrows from where a layer starts to where it ends, labelled with its ID. A camera move is drawn as a frame outline with an arrow.
- **Captions.** Scene name, time range, intent, notes, and on-screen text.
- **Outputs.** `vs board` writes numbered PNG sheets (at most 12 panels each) that Claude reads to see its own layout, and the editor shows the same panels in a Storyboard view.
- **Approval.** The editor's approve action and per-panel notes arrive with the oversight milestone. Until then the owner replies in chat.

### 5. Sound environment (Milestone 3)

Designed in full in `2026-12-22-sound-design.md`, which replaces this section. The kernel is TypeScript now, not Python, so that the preview and the export run the same code.

- **Kernel.** Python with numpy, scipy and numba, MIT-clean: band-limited oscillators, a modulatable filter, envelopes, oversampled saturation, reverb from synthesized impulse responses. Python is the only sound engine; the editor plays what it renders.
- **Recipes.** About 45 families, each layered (transient, body, tail) with seeded variation. Motion graphics uses these most: whoosh, swish, pop, click, tick, type keys, riser, impact, sub drop, shimmer, sparkle, UI tones.
- **Sound follows motion.** A cue can anchor to a motion event (an entrance, a landing, a camera move's peak speed) so it lands on the right frame without a hand-typed time.
- **Music.** The owner's track as a bed, cut on bar lines when a tempo is known, ducked under effects.
- **Mix and master.** Effects sit under the music by family-specific offsets, with space carved by EQ. The master targets −14 LUFS and −1 dBTP by convention.
- **Checks.** Every sound gets a numeric report and spectrogram images. Variants are ranked with CLAP and gated with PANNs. Linters cap how often a sound repeats.
- The owner's own samples can be layers. Details are in the v1 spec, section 5, and research reports `round1/08` and `round2/08`.

### 6. Media and ML (Milestone 4)

- Video layers through proxies; treatments on footage (threshold, duotone, halftone, gradient map).
- Subject cutouts: a BiRefNet matting model for people; SAM2 with BiRefNet refinement for anime characters and objects. Fast drafts, quality finals, cached.
- Music analysis: beats, downbeats, sections, key, lyric word timing. Beat and word anchors in the language.
- The draft solver for clip edits, depth maps, smooth slow motion, and a 3D model layer with a floor reflection.
- Details are in the v1 spec, sections 4 and 6.

### 7. Editor

- Two views: **Storyboard** (panels with captions) and **Timeline** (player, transport, ruler, scene bands, one row per layer, marks, dirty and cached segments).
- Hot-reloads when Claude saves. A broken save keeps the last good picture and lists the diagnostics.
- Oversight (Milestone 5): notes on a range, a panel or a line; locks; pause and resume; history with revert; storyboard approval; render a range at final quality.
- Dark, custom-styled, custom SVG icons only.

### 8. Claude integration

- **Milestone 1:** the `vs` command line (`check`, `fmt`, `explain`, `compile`, `board`, `serve`, `render`) and a skill that teaches the language and the storyboard-first workflow.
- **Milestone 2:** an MCP server with compound tools (`vs_apply` patches lines by ID, checks, and returns a small contact sheet), text-first perception, and image budgets.
- **Milestone 5:** the editor bridge. Hooks deliver notes while Claude works, hold it while paused, and enforce locks. A channel wakes an idle session in the CLI.
- **Review loop:** deterministic checks first, then a low-cost critic model on contact sheets, then Claude on taste. It stops after three passes or when the score stops improving.
- Checkers and graders run on the cheapest model. Writing runs on the main model.

### 9. Review for motion graphics

Scored before every showing. The exact thresholds are set in Milestone 7 from the round-3 research.

- **Design:** one focal point per scene; elements on a grid with consistent margins; a palette of five colours or fewer; two type families or fewer on a consistent scale; text contrast high enough to read.
- **Motion:** no linear easing on visible moves; entrances staggered, not simultaneous, unless intended; consistent overshoot and settle; motion blur on fast moves; eased camera moves; something carries from one scene into the next; no dead stretches.
- **Timing:** every line of text stays long enough to read; pacing varies; accents land on the music when there is a tempo.
- **Sound:** cues land within one frame of their motion; no sound repeats unvaried; the mix meets its targets.
- **Fidelity:** the draft still matches the approved storyboard.
- **Technical:** no clipping, no stray single frames, platform safe zones respected.

### 10. Styles

- A style pack bundles a palette, type choices, easing defaults, a motion vocabulary, a sound palette and scene templates.
- Beta 1 ships four packs named after what they do, built from the references: `product_cards` (R5), `editorial_type` (R2), `collage_scramble` (R1), `silhouette_pop` (R4), plus `clean`.
- **Reference breakdown.** Given a video file or link, Claude samples contact sheets, lists scenes, palette, type, layout, motion and transitions, and writes a breakdown like `docs/research/references/README.md`. A later tool measures cut rate, palette and motion curves into a `.vstyle` file. Links are fetched without login cookies; if a site refuses, Claude asks for the file.
- A style copies technique and feel. It never copies a creator's footage, text or artwork.

## Milestones

Each ends in something the owner can watch.

0. **Scaffold and research.** Done.
1. **Language core, graphics engine core, storyboard, editor v0, export.** Shapes, text, images, groups, 3D placement, camera, easing, motion blur, finish pass, storyboard sheets, hot-reload preview, segment export, benchmark on the owner's laptop. Demo: a product-card piece in the spirit of R5, boarded and rendered.
2. **Motion toolkit.** Section 1's Milestone 2 list, the MCP server. Demo: R5 at full finish and the type-in-3D journey of R2.
3. **Sound environment.** Section 5. Demo: both pieces with designed sound.
4. **Media and ML.** Section 6. Demo: a collage scene with the scramble transition (R1) and a silhouette lyric piece (R4).
5. **Oversight.** Notes, locks, pause, history, storyboard approval, the bridge.
6. **Styles and references.** The packs, the breakdown tool, templates.
7. **Review and release.** The rubric with critics, skills with worked examples, docs, tag `v0.1.0-beta.1`.

Each milestone gets a task-level plan in `docs/superpowers/plans/`, is built task by task with tests, and is reviewed before the next one starts. Progress and decisions are tracked in `docs/STATUS.md`.

## Calls Claude made (for the owner to check)

- **3D from the first milestone.** R2 and R5 are built as flat layers in 3D space, so the engine places every layer with a 3D matrix from the start instead of adding depth later.
- **A 2D canvas rasterizes shapes and text into textures**; WebGL composites them. This gives high-quality vectors and text with little code. Per-letter text layout is revisited in Milestone 2.
- **Storyboard panels come from the real file and the real engine** in a sketch look, so the board always matches what will be animated. Claude waits for the owner's go after the board by default.
- **Video layers moved to Milestone 4.** The first three milestones need only shapes, text and images.
- **No third-party 3D library in Milestone 1.** The engine has its own small matrix code.
- **The reference breakdown is committed** to the public repository with the creators' handles as credit.
- Earlier calls still stand: own engine (not Remotion or HyperFrames), in-browser hardware encode with an FFmpeg fallback, MIT-clean dependencies, OFL fonts only, links fetched without cookies.

## Verification

- **Unit tests:** parser, compiler and diagnostics; easing values; matrix and camera math; frame recipes; segment hashing and dirty ranges; storyboard panel selection and arrows.
- **Browser tests:** pixel assertions and golden images for shapes, paints, strokes, text, groups, camera, depth order, blur and the sketch look; the preview frame equals the export frame at equal quality; the software-renderer guard trips.
- **End to end:** a generated demo project runs check, board, render; a one-line edit re-renders only dirty segments; the bundled CLI runs outside the workspace.
- **Performance:** benchmark numbers are recorded in `docs/perf.md`; a figure more than 20% worse than recorded fails the check.
- **Acceptance for Beta 1:** an original piece in each reference style, boarded, reviewed by the owner in the editor, revised from at least one note, and exported with designed sound.
