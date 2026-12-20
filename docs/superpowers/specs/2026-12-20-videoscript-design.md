# Videoscript Beta 1: a Claude Code plugin for supreme video editing

## Context

You want Claude to make real edits from scratch, from your own clips and songs (or links you give it). The range runs from calm explainers to full phonk/AMV edits with 3D moves. Today Claude has no environment for that: it can't see footage, sync to music, cut out characters, or design sound. Its sound effects in particular come out as "AI slop".

The plugin gives Claude four things:
1. **Videoscript**, a readable language made for editing, which is fast for Claude to write and fast to compile.
2. A GPU engine that renders it.
3. A sound-design environment where every effect is synthesized or built from your own samples.
4. A localhost editor (the "watch me work" view) where you watch Claude work, lock sections, pause it, and leave notes.

It ships open source as `bobblyionized/videoscript`. The first release is **Videoscript Beta 1** (tag `v0.1.0-beta.1`).

**Research behind this plan.** Two swarms of agents (20 reports) cataloged about 1,000 editing patterns, slop tells, synth recipes, plugin algorithms, genre recipes, 2025–26 trends, easing curves, and performance and language-design findings. The reports become the plugin's pattern library, presets, and lint rules.

## Decisions you made

- **First target:** music edits (phonk, AMV, sports, car, velocity). The engine stays general enough for shorts, explainers and trailers later.
- **Material:** your files and links plus whatever Claude generates in code. No stock libraries, no paid APIs. Links can be media sources (`song "<link>"`) and style references.
- **Sound:** a new synthesis environment, with your own sound files allowed as layers.
- **Style input:** words or reference edits (file or link). Claude extracts a style profile and applies it.
- **3D:** 2.5D in Beta 1. Real Blender 3D comes later.
- **Cutouts:** people, anime characters, and cars/objects. Fast drafts, quality finals, cached.
- **Platform:** Windows first, on your Iris Xe laptop. Works with both the Claude desktop app and the `claude` CLI.
- **Workflow:** Claude drafts, you give notes, Claude revises.
  - The editor is a localhost browser tab and is oversight only in Beta 1: watch, scrub, lock, pause, notes, revert, mark subject.
  - The language must be readable by you.
- **Engine:** option A, one GPU engine for both the live preview and the export.
- **Name:** Videoscript. Release: Videoscript Beta 1.
- **Speed vs quality:** quality over speed. Speed work exists to buy more revision cycles.
- **Other choices:**
  - The repo may ship open-license (OFL) fonts.
  - Export format is chosen per project.
  - No photosensitivity checks.

## Goals, non-goals, anti-goals

- **Goals**
  - Clips plus a song become a finished, beat-synced edit with zero manual steps.
  - You can watch and steer at any moment.
  - Sound effects are designed, not pasted.
  - Every draft passes the anti-slop review before you see it.
  - Edits after a note re-render in seconds, not minutes.
- **Non-goals for Beta 1:** real 3D scenes, stock libraries, cloud rendering, Mac/Linux, direct manipulation in the editor, exporting to Premiere or Resolve.
- **Anti-goals.** The edit fails even if it works technically when it has any of these:
  - random or unmotivated effects
  - a transition or whoosh on every cut
  - uniform cut lengths or linear easing
  - a preview that looks different from the export
  - emoji or glyph icons in the UI (custom SVG only)
  - no way for you to interrupt Claude

## Architecture

One repo holds both the plugin and its marketplace. It is a TypeScript monorepo with a Python sidecar:

```
videoscript/
  .claude-plugin/marketplace.json
  plugin/  .claude-plugin/plugin.json · skills/ · agents/ · hooks/hooks.json · .mcp.json (bundled single-file MCP server)
  packages/
    lang/    parser, query-graph compiler, JSON AST + schema, validator/autofix, fmt, explain/query CLI
    engine/  WebGL2 render graph (backend-agnostic seam for WebGPU v2), effect + transition library, 2.5D camera
    media/   Node media server: proxies, Mediabunny demux, segment cache, export driver
    editor/  localhost editor (Vite + TS): player, timeline, notes, locks, pause, history, scorecard
    mcp/     vs_* tools + hooks bridge + channel
  py/videoscript_py/
    analyze/  beats/downbeats (beat_this), onsets/bands (librosa), sections, key, words (faster-whisper), shots (TransNetV2), motion/visual beats, clip tags
    ml/       cutouts (BiRefNet people; SAM2 + BiRefNet anime/objects), depth (Depth-Anything-V2-Small), RIFE, flow (RAFT/DIS), landmarks (MediaPipe), clean plates (median + LaMa)
    draft/    the draft solver (bar-level beam search, described below)
    sound/    DSP kernel (numpy/scipy/numba), ~45 SFX recipe families, mixer/ducking/master, CLAP/PANNs scoring
    review/   anti-slop rubric, critique-phrase linters, contact sheets, timeline PNGs
    style/    reference-edit style extraction -> .vstyle; yt-dlp ingest (no cookies)
  docs/   spec, language reference, research/round1 + research/round2 (all 20 reports)
  examples/  demo projects from generated media only
```

**Toolchain.** All of it installs into `${CLAUDE_PLUGIN_DATA}` on first run:
- ffmpeg-static (imageio-ffmpeg as fallback)
- a Python 3.12 virtual environment
- ONNX models
- rife-ncnn-vulkan
- yt-dlp
- Playwright Chromium

### 1. The Videoscript language (`.vs`)

**Design rules** (from the language research):
- Use notation LLMs already know: Python-style indentation, Strudel/Tidal mini-notation, CSS selectors, After Effects expression names, and GSAP position strings.
- The custom syntax is the authoring layer; JSON exists only as the compile target.
- Every optional parameter defaults from the active style pack, so the shortest line is the idiomatic one.
- Input is lenient (`1.05`, `105%`, `zoomblur` all work). `vs fmt` rewrites everything to one canonical form.

**Time.** Positions are written as seconds/frames, as musical time (`@ 17:3.2` for bar:beat.sixteenth), or relative to something else (`at impact-2b`, `at drop.start+1bar`, `<`, `>`, `<+=1f`). You can also use marks and labels (`mark impact at 1:42.10`), word anchors, and events.

**Beta 1 feature set**, ranked:
1. **Pattern strings.** `on "x ~ x [x x]" per bar: flash 70% 2f`, plus `"<zoom shake> ~ glitch ~"` and Euclidean `"x(3,8)"`. Supports `?0.3` and `|` choice.
2. **Selectors.** `select clips[motion>0.7][tag=car] in drop: shake 6px`, `events[kick]:nth(4n)`.
3. **Style rules with a cascade:** pack < global < section < selector < inline, with `!lock` on top.
4. **Macros and constants.** `def hit(amt=108%, d=6f): …`, `let punch = 110%`. Values carry units, so `6px` passed as a duration is caught.
5. **Conditional modifiers:** `every 4 bars:`, `last of 8:`, `sometimes(0.3):`, `when section.energy > 0.7:`.
6. **Seeded randomness:** `seed 42`, `choose(…)`, `wchoose(…)`, `rand(2px,8px)`. Output is deterministic, which keeps the cache valid.
7. **Expressions** using After Effects names: `wiggle` (frequency integrated as phase, so ramps don't jump), `ease/linear(t,…)`, `loopOut`, `valueAtTime`, `posterize(12fps)`. Physics: `overshoot(f,decay)`, `bounce(e,g)`.
8. **Audio-reactive bindings:** `scale: 100% + 6% * env(kick)`, `glow: band(2) smooth 0.6`. Each band has its own envelope follower, and visuals land on or before the onset frame, never late.
9. **Keyframe curves.** Inline keys with named easings, `bezier(…)`, or `spring(…)`, drawn from 22 built-in easing presets: `linear soft smooth pro snap slam arrive arriveSoft depart departSoft pop anticipate swing m3Emph m3Exit velRamp spring.default/.wobbly/.stiff/.remotion bounce shakeDecay`. The house default is `pro` (0.76,0,0.24,1), not the Easy Ease look (0.33,0,0.67,1).
10. **Precomps with local time:** `comp card(2bar): …` then `place card at drop-2b speed 50% reverse`.
11. **Pipe chains**, using the same `|` as sound blocks: `clip a | crop face | grade cold | dir_blur 0deg 12px`.
12. **Mattes and cutout layering:** `behind subject(a): text "AURA"`, `matte cutout(car) of b`.
13. **Flow combinators:** `seq gap 1f over words: pop 115%`, `all { shake; flash }`.
14. **Word and lyric anchors:** `each word in line 3 stagger 1f: slam`, `on word "never": freeze 4f`.
15. **Stable statement IDs** (`#k7`), so notes and locks can target one line and Claude can patch that line instead of rewriting the file.
16. **In-script expectations:** `expect cuts_on_beat >= 90%`, `expect text in safe_area`.
17. **Sound patterns and ducking:** `sfx "x ~ ~ x" per bar: boom(pitch=rand(-2st,2st))`, `duck music -3db under sfx 200ms`.
18. **Packs and includes:** `use pack phonk@1 (hit, shake_heavy)`, `include sections/drop.vs`. Per-section files keep diffs and invalidation small.
19. **Holes.** Write `zoom ?` and the compiler fills the value from the pack, reporting what it chose.
20. **Variants for A/B review:** `variant b for drop: trans glitch`.
21. **Derived tags:** `tag clips[faces>0][motion<0.2] as calm_face`.
22. **Intent line per section:** `intent "hardest hits, red grade"`. This feeds the review and the editor.

**Authoring loop for Claude:**
- The always-loaded skill is a grammar card (about 1.5–2k tokens) plus the 20 most common forms. The rest of the reference is loaded by topic.
- `vs check` runs in milliseconds. It returns one-line diagnostics with a code, span, "did you mean", and a machine fix, for example `E203 drop.vs:14:9 unknown effect "zoomblur" → "zoom_blur"`. `vs check --fix` applies the fixes, and `vs explain E203` explains a code.
- Semantic lints catch:
  - off-grid cuts and overlapping transitions
  - clips shorter than their slot
  - unused `def`s
  - selectors that match zero clips
  - text outside the safe area
- Cheap checks that need no render:
  - `vs explain @t` shows the computed styles and which rule applied
  - `vs q 'events[kick] | count'`
  - `vs metrics` reports cut rate, on-beat %, and flash count
  - `vs thumbs` produces low-res contact sheets

**Example**, showing the new features:

```
project "night drift" @60          # format picked per project
song  "assets/song.mp3"
clips "assets/clips/*"
use pack phonk@1
seed 7
def hit(amt=108%, d=6f): zoom amt decay d ease arrive; rgbsplit 3px decay 4f

section intro bars 1-8 intent "slow menace, cold grade":
  cut every bar   pick by aesthetic high
  push 100%->108% ease soft
  text "NO LIMITS" font blackletter behind subject at bar 5 pop spring.wobbly

section build until drop:
  cut every 2 beats
  on "~ x ~ x" per bar: rgbsplit 2px decay 3f
  riser.big end at drop
  gap 1 beat before drop: mute music, freeze

section drop at drop for 8 bars intent "hardest hits, red flashes":
  cut every beat   pick by motion high   hero at drop
  on kick: hit()                                    #k1
  every 4 bars: invert 2f
  at drop: flash white 1f, shake 40px decay 12f ease shakeDecay, impact.drop
  select clips[tag=car]: velocity 2x->0.3x on hit interpolate rife
  cutout subject outline white 6px glow
  expect cuts_on_beat >= 90%
```

### 2. Compiler: incremental and cached

- **Parser.** A hand-written indentation/recursive-descent parser that reparses a whole file in under 1 ms. A tree-sitter grammar is added only for editor highlighting.
- **Query graph** (Salsa/comemo-style pure functions): `parse → resolve (imports/let/def/packs) → expand (patterns/selectors/conditions/seeded random) → schedule (layer instances [t0,t1)) → frameRecipe(t)`.
  - Early cutoff: an unchanged result stops downstream work.
  - Media analysis is marked durable, so a script edit never re-runs it.
  - Dependency tracking records which analysis facts each selector actually read.
- **Content-addressed caches.**
  - Analysis and ML results: key is sha256(media) + model version + parameters. Survives across sessions.
  - Frames and segments: key is the hash of the canonical render recipe plus the input hashes plus the engine version. Temporal effects include their whole window in the key.
- **Dirty ranges.** After each edit, the compiler sends the changed time ranges to the editor, which renders the ones nearest the playhead first.
- **Locks.** A lock pins the recipe hashes of its range. Any change to a locked hash fails with an `E9xx locked range` error.
- **Determinism.** Seeded RNG only, no wall clock, pinned font and pack versions.

### 3. Engine (one render graph for preview and export)

- **Graph.** WebGL2 runs in a Worker with an OffscreenCanvas. The graph's passes, targets and uniforms are backend-agnostic so WebGPU can be added in v2.
- **Per-frame pipeline:** layers (video, image, text, solid, cutout, precomp) → effect chain → compositor (blend modes, mattes, mirror-edge wrap by default) → 2.5D camera (three.js planes) → finish uber-shader (LUT grade, vignette, grain, RGB offset, flash, exposure in one pass).
- **Buffers.** RGBA8 everywhere, except RGBA16F for the bloom/HDR chain.
- **Blur and bloom.** Dual-Kawase for glow and bloom; separable linear-sampled Gaussian only for small radii.
- **Motion blur.** The default is analytic per-layer velocity blur with 12–16 directional or radial taps. True 4–8 sample accumulation is used only for flagged segments in the final render.
- **Decode.**
  - Preview: 540p all-intra H.264 proxies made with QSV (`-g 1`), demuxed with Mediabunny `VideoSampleSink`, uploaded via `texImage2D(VideoFrame)`. The frame is closed immediately and kept in an LRU texture cache of about 512 MB.
  - Export: originals are decoded sequentially.
- **Preview quality ladder.**
  - While scrubbing or playing: 540p proxies at 0.5 scale, 1-sample blur, reduced bloom, no grain.
  - When paused: the frame re-renders at full quality.
  - Quality drops automatically when a frame takes more than 14 ms.
  - A "render this range at final quality" button lets you approve exact pixels.
- **Export.**
  - Frames go through the in-browser hardware path: `VideoFrame(canvas)` → `VideoEncoder` (D3D12/MF QSV, `prefer-hardware`) → Mediabunny MP4. Only compressed chunks travel to Node.
  - The timeline is rendered as 2-second closed-GOP segments keyed by hash. Only dirty segments re-render, and the result is joined with `concat -c copy`.
  - The export runs inside the open editor tab when possible. Otherwise it uses Playwright new headless (`channel:'chromium'`, ANGLE D3D11, anti-throttling flags), with a hard guard that refuses to run on the SwiftShader software renderer.
  - Fallback: raw frames piped to FFmpeg with async PBO readback, for ProRes/alpha output or unsupported configurations.
- **Expected speed** (estimates, confirmed by the M1 benchmark spike):
  - 540p preview: 60 fps.
  - 1080p60 export: about 60–120 fps.
  - Final render with accumulation blur: 10–20 fps.
  - Re-render after a note: proportional to the dirty segments, usually seconds.
- **Effect library**, built on 13 shared primitives: threshold/key, blur pyramid, radial/directional sampler, per-channel offset sampler, seeded noise/fBm/domain-warp, flow field, segmentation matte, clean plate, landmarks, planar tracker (homography), SDF from mask (jump-flood), deterministic particle emitter (transform feedback), and frame ring buffer.
  - **Plugin-equivalent effects, phonk/AMV first:**
    - shake (S_Shake model: noise plus wave per axis, RGB variant, reflect wrap)
    - transform motion blur (BlurMoCurves)
    - WarpChroma spectral smear
    - Deep Glow (long-tail pyramid bloom in linear light, per-channel radius, lens dirt, tonemap)
    - Starglow (8-direction streaks)
    - Shine and Rays
    - radial blur in "brightest" mode
    - Saber (SDF core plus exponential glows plus noise)
    - lens flare/Optical Flares engine
    - rack defocus with bokeh kernel
    - film effect (grain curve, print LUT)
    - echo, Wide Time, Time Displacement
    - Turbulent Displace and Displacement Map
    - fractal noise
    - RSMB (flow-vector blur)
    - Twixtor (RIFE)
    - Glitch and Holomatrix
  - **Advanced techniques:** clone, invisibility cloak, glitch teleport, portal, sky replacement, day-to-night, screen replacement, hologram, 2D bullet time, echo trails, light trails, dolly-zoom fake, hyperlapse, VHS rewind, CRT off, lightning, fire, smoke, Thanos snap, shatter, liquid morph, eye glow, sticker/censor/caption tracking, tracked 3D text, faux-3D card rotate, zoom-into-eye, toon outline, manga panels, paper cutout, scribbles, thermal/night-vision/X-ray, tilt-shift, kaleidoscope, infinite zoom, 2D-to-3D photo, visualizers, aura, ink reveal, shake transition.
  - **App parity:** body-tracked outline, echo clones, deformation transitions (inhale, squeeze, rubber band), repeaters, prism blur, halation, Analog/Film/JPEG damage, mirrors, replicate grid, stop motion, auto reframe, 100+ gl-transitions (MIT, two under BSD), plus Film-Impact-style transitions.

### 4. Draft solver (`vs draft`): fast, good first cuts

- **Analyze once (cached).**
  - Music: beats and downbeats (beat_this, MIT), onset bands for kick, snare, hats and cowbell (librosa), sections (novelty plus RMS jumps), key, and per-beat energy.
  - Clips:
    - shots (TransNetV2, with PySceneDetect as fallback)
    - Farnebäck motion at 160 px and a visual-impact "directogram" curve with visual beats
    - blur, brightness, color
    - CLIP/SigLIP2 ONNX-INT8 embeddings for 3 keyframes, plus zero-shot tags
    - LAION aesthetic score
    - Florence-2-base caption and subject box for one keyframe per shot, run in the background
  - Cheap captioning alternative: one 4×4 contact sheet sent to a Haiku subagent costs about 1.2k tokens for 16 shots.
- **Solve.**
  1. The style preset maps section energy to cut density. For phonk: drop = 1 beat, build = 2 beats, intro = 1–2 bars.
  2. Window choice: in each shot, slide a window so its strongest visual-impact peak lands on the slot's accent beat, within ±2 frames.
  3. A global beam search over bars (BEAT/Bar-DP: beam 50, top-20 candidates, spans of 1–5 bars) scores fit + 0.3·smoothness + 0.5·(energy − 0.15). It bans near-duplicates (cosine > 0.8) and overlapping source ranges, and allows a 0.9–1.11× speed fit.
  4. The hero shot goes on drop beat 1.
  5. Effect rules from the preset are placed on top.
  - The solve takes about 1 second; analysis dominates the total time.
- **Output.**
  - A readable `.vs` with stable slot IDs and reason comments.
  - `alts.json` with the top 3 alternatives per slot, so Claude can say "s14 → alt 2" without re-solving.
  - A scorecard.
- Claude then spends its effort on taste: story arc, hero moments, restraint, sound. That is about 5–15 targeted edits instead of placing around 80 cuts by hand.

### 5. Sound environment

- **DSP kernel.** Python numpy/scipy plus numba (`@njit(cache=True, fastmath=True)`) and MIT-clean.
  - Includes PolyBLEP oscillators, a TPT SVF filter for modulated sweeps, `sosfilt` for static filters, 2–4× oversampled saturation, and FFT reverb with synthesized IRs (`fftconvolve` for short effects, `oaconvolve` for long ones).
  - Works in float32.
  - Render cache key: sha256(recipe + seed + sample rate + kernel version).
  - A single effect renders in under 100 ms.
  - Python is the only DSP engine. The editor plays buffers that Python renders, so preview and export audio match. A WASM/Faust port for instant knob scrubbing is optional later and gated by golden-parity tests.
- **About 45 recipe families**, each a layered transient/body/tail design with seeded variation (±1–2 st pitch, ±15% decay, ±1 dB):
  - Round 1: whoosh, riser, downlifter, impact, sub drop, phonk boom, cowbell, reverse cymbal, glitch, tape/vinyl stop, scratch, shutter, UI pop, text swish, braam, heartbeat, zap, wind, metal ring, punch/snap, zoom sweep, time-slow, sparkle, crowd, rumble.
  - Round 2: camera flash, glass shatter, sword slash, gunshot-style impact, anime swoosh, impact-frame hit, notification, power-up, footsteps, crowd cheer, engine rev (rpm-driven firing rate), tire screech, bass womp, boom stinger, laser, coin, explosion.
  - Trailer taxonomy: hit, suckback, whoosh, riser, drone, braam, stinger.
  - Your own sample files work as a `sample(...)` layer.
- **Mix targets for music edits.**
  - The song is the loudest element and is never ducked more than 4 dB.
  - Hero impact: 0 to −2 LU against the song, with the song ducked 3–4 dB.
  - Accents: −4 to −8 LU.
  - Whooshes: −8 to −12 LU, high-passed at 150–250 Hz.
  - Textures: −12 to −18 LU.
  - Carve space with dynamic EQ (1–4 kHz for crack layers, 50–80 Hz for sub booms).
  - Master: two-pass loudnorm to −14 LUFS and −1 dBTP.
- **Edit-audio operations:**
  - sped-up (1.15–1.3×)
  - slowed+reverb (0.80–0.88×, 3–6 s hall)
  - cut to 15/30/60 s on bar lines with 5–20 ms crossfades
  - loop the drop, extend the intro, stutter the last beat before the drop
  - tape-stop endings
  - pre-drop gap of 1 beat by default (½–2 beats) with a filter sweep that snaps back on the drop
- **Listening checks.**
  - Each effect gets a JSON report: LUFS, true peak, crest factor, centroid trajectory, band energies, f0, anchor timing.
  - Each effect also gets spectrogram images.
  - **CLAP + PANNs scoring loop:** render 4–8 variants, rank them by CLAP similarity to the text description, gate them with PANNs class probability, keep the top 1–2, and report a compact table.
- **Mix linters:**
  - effects on no more than 25% of cuts
  - each sample used at most 3 times per minute
  - no effect where the song already hits
  - risers that hit the downbeat

### 6. Analysis and ML (Python sidecar, cached)

- **People cutouts:** a BiRefNet portrait/matting model (MIT), at reduced resolution for drafts and full resolution for finals. RobustVideoMatting is GPL-3.0, so it is not shipped; the M4 plan re-checks licences before picking the exact model.
- **Anime and object cutouts:** SAM2-tiny/small, prompted by a box or point, then refined with BiRefNet. Drafts use keyframes every 4–8 frames at 512 px; finals use every frame.
- **Prompts.** Claude places them from frames. You can also click "mark subject" in the editor.
- **Other models:**
  - Depth-Anything-V2-Small, used only with its Apache-licensed weights
  - RIFE (ncnn-vulkan)
  - RAFT/DIS optical flow (for vector motion blur, datamosh and the Twixtor fallback)
  - MediaPipe face and pose landmarks with 1€ smoothing (eye glow, tracked stickers, captions)
  - clean plates from a temporal median plus LaMa
  - OpenCV homography planar tracking
  - faster-whisper int8 word timestamps
  - Real-ESRGAN / AnimeVideo-v3 upscaling, for "4K edits"

### 7. Editor (the localhost "watch me work" tab)

- **Player and timeline.** The player runs the real engine. The timeline shows clip, text, effect and sound tracks, plus the beat grid, the song waveform, section bands and lock overlays.
- **Live updates.**
  - Hot-reloads over WebSocket whenever Claude saves.
  - Dirty ranges re-render nearest the playhead first.
  - An activity feed shows what Claude is doing.
  - Scorecard panel and version history (snapshot, diff, revert).
- **Notes** attach to a time range or a statement ID and can carry a text note, a file, or a link. You can also lock a range, pause/resume Claude, mark a subject, render a range at final quality, and listen to sound variants.
- **Look.** Dark, custom-styled UI. Every icon is a hand-made SVG; no emoji.

### 8. Claude integration

- **MCP tools.**
  - **Compound tool `vs_apply`:** patches lines by ID, then validates, solves, renders the affected contact sheet, and returns a concise scorecard.
  - **Other tools:** `vs_new`, `vs_analyze`, `vs_draft`, `vs_check`, `vs_frames` (budgeted grids), `vs_render` (draft/final), `vs_sound`, `vs_review`, `vs_style`, `vs_notes`, `vs_editor`.
  - **Output size.** Every tool takes a `concise|detailed` response format and stays under 25k tokens.
- **Perception budget.**
  - Text-first: a shot table plus a music table, invalidated by hash.
  - Images: at most 6 per review pass, as 4×4 cut-boundary grids of about 1.2k tokens each. Never full-resolution frames.
- **Review loop.**
  1. Deterministic scorecard first.
  2. Then `vs-critic` on Haiku reads the grids.
  3. Opus decides only the taste questions.
  - The loop stops after 3 passes or when the score stops improving.
- **Other efficiency rules.**
  - The skills ship 3–5 worked example edits.
  - Prompts are ordered to stay cache-friendly.
  - Parallel subagents are used only for independent work (per-section effect passes, titles, cutout jobs).
- **Editor-to-Claude bridge** (checked against the code.claude.com docs):
  - **While Claude works:** a PostToolUse hook passes your notes into Claude's context.
  - **When Claude stops:** a Stop hook (exit 2) delivers notes that arrived late.
  - **Pause:** a PreToolUse gate holds for about 60 seconds. If still paused, it denies the action with "Paused by the user: end your turn now and wait".
  - **Locks:** the PreToolUse lock guard enforces them, and `vs_check` checks them too.
  - **While Claude is idle:** in the CLI, a `claude/channel` push (dev-channels flag) starts a turn. In the desktop app, an `asyncRewake` fallback is tested; otherwise notes queue until the next turn.
- **Packaging.**
  - `marketplace.json` sits at the repo root, with the plugin in `./plugin`.
  - The MCP server is a committed esbuild bundle.
  - Hooks are PowerShell-safe and normalize backslash paths.
- **Skills.**
  - `videoscript-language` (the grammar card and diagnostics)
  - `edit-patterns` (the research catalogs, condensed)
  - style skills: `phonk`, `amv`, `velocity`, `aura`, `sports`, `car`, `trailer`, `gaming`, `commentary`, `meme`
  - `sound-design`
  - `edit-loop` (workflow: analyze → concept → draft → refine → self-review → show → notes)
- **Agents:** `vs-critic` and `vs-sound-critic`, both on Haiku.

### 9. Anti-slop review

- **Rubric.** 18 items, 100 points. A draft ships at 80 or above with no hard fails.
  - Sync and structure: beat sync ≥85% within ±1 frame, cut CV ≥0.35, internal sync, section mapping, energy arc r ≥0.6 with a valley before each drop.
  - Effects: every effect has a motivation; stacks are no deeper than 2, or 3 on peaks.
  - Transitions: on no more than 15% of cuts, using no more than 3 types.
  - Motion: easing and blur, flow across cuts, clip energy matched to music energy with ρ ≥0.5.
  - Look and framing: colour difference ΔE ≤8 within a section, framing kept clear of the subject, text kept off faces.
  - Sound: effect restraint; mix at −14 ±1 LUFS; music edits on downbeats.
  - Hook and payoff.
  - Hard fails: clipping, stretched aspect ratio, flash frames, judder.
- **Critique-phrase linters.** About 24 rules taken from the editor communities, each mapping a phrase to a measurable meaning and a fix. Examples: "bad sync", "scene shifting", "too much shake", "no flow", "random transitions", "effect spam", "overcolored", "oversharpened", "banding", "bad velocity", "clips don't match the song", "boring intro", "template-y", "SFX spam", "abrupt ending".
- **Upload presets.**
  - YouTube: H.264 High, BT.709 tags, 1080p60 at 12 Mbps or 4K at 53–68 Mbps, AAC 384 kbps.
  - Shorts, TikTok, Reels: 1080×1920 at 15–25 Mbps, constant frame rate.
  - All: light grain or deband before encode, gentle sharpening.

### 10. Style system

- **`.vstyle` profiles** store:
  - the cut-density curve
  - the effect vocabulary and its triggers
  - grade, text, sound and transition palettes
  - easing defaults
  - an optional structure template (trailer 3-act, rise-and-fall, hook-loop, problem-solution, montage)
- **Built-in presets:**
  - phonk_dark, phonk_redblue, velocity, aura, amv_flow, sports_hype, car_night, jersey_club, br_funk, qcc_4k, literally_me, y2k_aero, digicam, kpop_flash, brainrot, trailer, gaming_montage, commentary, clean
- **Pack equivalents.** Built as named presets instead of stock files: CC/QCC, shake, transition, procedural overlay, text, flash/strobe and sound packs.
- **Reference extraction.** Works from a file or a link (no cookies; if the site blocks the download, it asks you to save the file). It measures:
  - cut rate against BPM and the on-beat ratio
  - flashes, shake, zoom pulses and RGB split
  - palette and grade
  - text presence and sound-effect density
- It copies the feel of the reference, never its footage.

## Milestones (each ends in a demo you can watch in the editor)

0. **Scaffold and research.**
   - Repo, plugin, marketplace, toolchain installer.
   - Commit the spec plus all 20 research reports to `docs/research/`.
   - **Verification sweep:** cheap Haiku agents re-source the defaults marked unverified (search budget permitting) before they become preset values.
   - Create the public repo `bobblyionized/videoscript` (MIT license).
1. **Language core and engine core.**
   - Parser, query graph, check/fix/explain, fmt.
   - WebGL2 graph with cuts, transforms, the 22 easings, text, the uber-shader, analytic motion blur.
   - Proxies and Mediabunny preview.
   - In-browser export in segments.
   - Editor v0 with hot reload.
   - **Benchmark spike on your laptop**: decode, composite, encode, PBO fallback, and SwiftShader guard, confirming the estimates.
2. **Music sync and draft solver.**
   - Analysis sidecar.
   - Pattern strings, selectors, macros, conditionals, audio bindings.
   - `vs draft` with alts and scorecard.
   - Phonk/AMV effect kit and transitions.
3. **Sound environment.** DSP kernel, about 45 recipes, sound patterns, mix, duck, master, edit-audio operations, CLAP/PANNs scoring, `vs-sound-critic`.
4. **ML and 2.5D.** All three cutout types, behind-subject, outline and aura, RIFE, flow blur, depth parallax, 2.5D camera, landmarks effects, clean plates.
5. **Oversight.** Notes, locks, pause, feed, history, bridge and channel, scorecard, final-quality range render.
6. **Style system and effect expansion.** Presets and trend packs, reference extraction, link ingest, the advanced-technique and plugin-parity effect batches.
7. **Review and release.**
   - Rubric plus critique linters plus `vs-critic`.
   - Skills with worked examples.
   - Upload presets.
   - Docs.
   - `claude plugin validate`.
   - Tag `v0.1.0-beta.1` "Videoscript Beta 1".
   - Install test via `/plugin marketplace add bobblyionized/videoscript`.

**How the work is run.**
- Each milestone gets a task-level plan from the writing-plans skill, then parallel subagents per independent package, then review, test, and a demo.
- Model use: Haiku for checkers and graders, Opus for writing.

## Calls I made (check these)

- **Engine and backends.**
  - The engine is our own WebGL2 graph, built so WebGPU can slot in later. It does not use Remotion (licence) or HyperFrames.
  - Export uses in-browser hardware encoding, with an FFmpeg pipe kept only as a fallback.
- **Sound.** Python is the only sound engine; the browser plays the buffers it renders. The DSP kernel is MIT-clean; GPL tools are left out.
- **Analysis models.**
  - Beat tracking uses beat_this (downbeats, MIT); librosa handles onsets and bands; madmom is skipped.
  - Shot detection uses TransNetV2.
  - Clip tagging is CLIP or SigLIP2 plus Florence-2, with Haiku contact-sheet captions as a cheap alternative.
- **Cutouts.** SAM2 + BiRefNet for anime and objects, and a BiRefNet matting model for people (RobustVideoMatting turned out to be GPL-3.0).
- **Editor rules.**
  - Locks freeze decisions, not pixels.
  - Pause holds for about 60 seconds, then ends the turn.
  - Links are fetched without cookies.
- **Assets.** OFL fonts only; textures and LUTs are procedural.
- **Defaults and versioning.**
  - The house easing default is `pro`, not Easy Ease.
  - Unverified research defaults are re-sourced before they are locked in as presets.

## Verification

- **Unit and golden tests.**
  - `lang`: parser, pattern expansion and diagnostics golden tests.
  - Query graph: an edit invalidates only the expected nodes and segments.
  - `sound`: per-recipe feature checks, cache hits, CLAP ranking stability.
  - `analyze`: beat tests on synthesized click tracks.
  - `draft`: the solver on synthetic clips with known motion peaks hits ≥90% on-beat.
- **Golden-frame tests.**
  - Every shader and effect.
  - Preview path vs export path at equal fidelity.
  - The SwiftShader guard trips when no GPU is present.
- **Performance.** The M1 benchmark numbers are recorded in `docs/perf.md`. Regressions over 20% fail CI locally.
- **End-to-end.** A generated-media phonk project runs analyze → draft → refine → review → export. Pass criteria: duration and fps correct, hardware encode used, −14 ±1 LUFS, scorecard ≥80, and re-render after a one-line edit touches only the dirty segments.
- **Editor tests** (driven through the built-in browser): hot reload, note delivery, lock rejection, pause hold, final-range render.
- **Acceptance demo.** A 15–25 second phonk edit from your own clips and song, watched live by you, with at least one note → revision cycle.
