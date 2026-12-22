# Videoscript build status

This file is the single place that says where the build is. Claude reads it at the start of every work session and updates it at the end.

## Mode

**Running since the owner said "continue" on 2026-12-20** (after a short pause the same day). The owner is away; the instruction is to follow the plan exactly and not stop until told to.

A usage limit stopped the build from about 22:28 on 2026-12-20 until the owner returned on 2026-12-21. Since then a recurring timer in the session (every 30 minutes) restarts the work after any limit reset: it resumes a stopped agent or starts the next task. It does nothing while this section says paused.

The Fable model's own limit stopped both running agents on 2026-12-21 at about 13:27 (it resets on 2026-12-27). The owner switched the session to Opus 5.6 the same afternoon and said to continue.

**Agents:** since 2026-12-21, by the owner's instruction, every build agent runs on Opus 5.6 at extra effort (`xhigh`). This replaces the earlier plan to use Haiku for checkers and graders. A resumed agent keeps the model it was started with, so an agent started on another model is replaced by a new one, not resumed.

The mode is continuous: Claude builds milestone after milestone without pausing for approval. Decisions that would normally be questions are made, written under "Decisions" below, and can be reversed later. To pause, the owner says "pause".

**In progress (uncommitted in the working tree until reviewed):**
- Task 20: everything is written and pushed. Left before it is ticked: what the two trials of the packed plugin say about the skill (two fresh agents, each with only the plugin and a brief), the full run on an idle machine, and the final numbers in `docs/perf.md`.
- The review of Milestone 1: three reviewers (language; engine and editor; media, command line and plugin). Their findings are fixed before Milestone 2 starts.

## Where things are

- **Spec:** `docs/superpowers/specs/2026-12-20-videoscript-design.md` (version 2, motion graphics first)
- **Baseline references:** `docs/research/references/README.md`
- **Current milestone:** 1, language core, graphics engine core, storyboard, editor v0, export
- **Current plan:** `docs/superpowers/plans/2026-12-20-m1-graphics-engine-core.md`
- **Next task:** the rest of Task 20, then the review of Milestone 1 and the plan for Milestone 2

## Milestones

| # | Milestone | State |
|---|---|---|
| 0 | Scaffold and research | done 2026-12-20 |
| 1 | Language core, graphics engine core, storyboard, editor v0, export | in progress |
| 2 | Motion toolkit | not started |
| 3 | Sound environment | not started |
| 4 | Media and ML | not started |
| 5 | Oversight | not started |
| 6 | Styles and references | not started |
| 7 | Review and release | not started |

## Milestone 1 tasks

- [x] 1 Capability and benchmark spike (2026-12-20, results in `docs/perf.md`)
- [x] 2 Timeline types, easings, tracks (2026-12-20)
- [x] 3 Matrices, camera, frame recipes, canonical JSON, segments (2026-12-20)
- [x] 4 Lexer and parser (2026-12-20)
- [x] 5 Compiler (2026-12-21)
- [x] 6 Formatter, fixes, explain (2026-12-21)
- [x] 7 Loader and incremental pipeline (2026-12-21)
- [x] 8 Media core (2026-12-20)
- [x] 9 CLI: check, fmt, explain, compile (2026-12-21)
- [x] 10 Renderer core and browser harness (2026-12-20)
- [x] 11 Rasterizer and raster cache (2026-12-21)
- [x] 12 Text, fonts, images (2026-12-21)
- [x] 13 Motion blur (2026-12-21)
- [x] 14 Worker and player (2026-12-21)
- [x] 15 Media server and `vs serve` (2026-12-21)
- [x] 16 Storyboard (2026-12-21)
- [x] 17 Editor v0 (2026-12-21)
- [x] 18 Export (2026-12-21)
- [x] 19 Headless render and board driver, GPU guard, raw fallback (2026-12-21)
- [ ] 20 Demo project, end-to-end, plugin bundle, docs

## How each session works

1. Read this file and the current plan's next unchecked task.
2. Do that task the way the plan says: failing test, implementation, passing test. Independent tasks may go to parallel subagents; each task's result is reviewed (tests re-run, diff read) before it is checked off.
3. Commit with a message ending in the `Co-Authored-By` line of the model doing the work, and push.
4. Tick the task here, set "Next task", and add any decision or finding.
5. When a milestone's tasks are all ticked: run its whole test suite, review the branch, record the demo, run `npm run bundle` and commit `plugin/dist`, then write the next milestone's plan (writing-plans skill) and continue.
6. Never weaken a test to make it pass, and never claim a result that was not observed. A blocked task is written up under "Blocked" and work moves to the next task that does not depend on it.

## Decisions

- 2026-12-20: Focus changed to motion graphics; five references set the baseline. Video layers, cutouts and beat sync moved to Milestone 4.
- 2026-12-20: A sketched storyboard comes before every draft. Panels are rendered by the real engine from the real file.
- 2026-12-20: Every layer is placed with a 3D matrix from Milestone 1, because two of the references are built as flat layers in 3D space.
- 2026-12-20: Shapes and text are rasterized with a 2D canvas into textures; WebGL composites them.
- 2026-12-20: People cutouts will not use RobustVideoMatting (GPL-3.0).
- 2026-12-20: The demo content is original. No real brands, logos or creators' artwork.
- 2026-12-20: The rewritten Milestone 1 plan landed. Calls it made: a missing asset is a warning (`W405`) and draws a labelled placeholder, so a storyboard can be made before assets exist; `project` must state its size and frame rate (`E211`); `look` inside a scene is relative to the scene's `origin`; paint `none` exists.
- 2026-12-20: Camera convention: positive yaw moves the eye to the right of what it looks at, positive pitch raises it, positive roll turns the picture clockwise. Pitch is clamped to 89 degrees and zoom to 0.001-1000.
- 2026-12-20: TypeScript 7 no longer loads `@types/node` by default, so the base config lists it.
- 2026-12-20: Media core: an animated GIF counts as an image; a video file is not a usable source yet; music with cover art is audio; a JPEG's EXIF quarter-turn swaps its width and height to match what a browser draws; a missing toolchain or an ffprobe that cannot start is error `X001`.
- 2026-12-20: Parser: it never throws and reports at most one problem per line; `project` format and a scene's `for` are optional in the tree so the compiler reports them (`E211`, `E301`); a trailing `#word` is an ID only after a complete value; string escapes are `\\"`, `\\\\` and `\\n`; a gradient needs two stops and a literal angle.
- 2026-12-20: Renderer: temperature shifts red and blue by up to 20%; the vignette is a smoothstep from 0.3 to the corners; grain is monochrome; RGB split is horizontal; the Windows software driver (WARP) counts as a software renderer; a layer whose homography is singular or that sits behind the camera is skipped; the harness server runs with hot reload off because another process editing source files mid-test caused one flaky run.
- 2026-12-21: Compiler: a flash that starts after frame 0 gets a zero key at frame 0, so the picture is not flashed from the start (the same guard covers any camera or finish track whose first key is late); global backdrops come first in the layer list so a scene's `bg` always draws over them; a syntax error stops compilation, so only the parser's messages come back; `tempo` offset is in seconds; automatic IDs count every element (`SCENE/1`, backdrops `SCENE/bg1`, top level `top/…`) and a scene cannot be named `top`; lets, palette colours and marks share one namespace; a property set twice or a scene overriding a top-level animation is `E305`; a wrong number of values is `E110`; limits (`E209`): 32 nested groups, 1e9 frames, frame sides 1 to 16384, 240 fps, 3 or more sides or points.
- 2026-12-21: Rasterizer: shapes are drawn from flattened outlines (0.1 texel), because canvas curve primitives were up to 36% off true coverage at their worst pixel; texture scale steps are powers of the square root of two with a floor of 1/64 and a 4096 px cap; strokes use mitre joins (limit 4) and butt caps; one shadow covers fill and stroke; a linear gradient runs corner to corner as in CSS, a radial one fills the inscribed ellipse; trim also trims the fill; evicted textures are freed at the next frame, so an over-budget frame still draws whole.
- 2026-12-21: **Draw order changed from the plan.** The first real renders showed the content of a tilted or orbited card vanishing behind the card, because the plan sorted layers by distance from the camera. Now layers that lie in one plane keep source order, a layer wholly behind another's plane is drawn first, and only what the planes leave open goes far to near (`packages/lang/src/timeline/order.ts`; the plan's Task 3 text is updated).
- 2026-12-21: Formatter, fixes, explain: the plan's test asked every explanation to match `/\w{20,}/` (one unbroken 20-letter word), which no plain sentence does; it now asks for at least 20 words on one line. `vs fmt` keeps line endings and a byte order mark, prints header sizes as written, never rewrites a `let` value, also writes bare angles as `deg`, a bare gain as `db` and a scene origin as `px`, and re-parses its own output, returning the original text if the tree changed in anything but layout. `applyFixes` never throws; of two overlapping fixes the first wins. `explainAt` lists the scene, camera, finish, drawn layers back to front with their source lines, and named statements.
- 2026-12-21: A percent and the ratio it stands for now compile to the same number (`33.3%` is exactly `0.333`): the hundredth is taken in decimal. Before, about a quarter of fractional ratios could not be rewritten as percents by `vs fmt`.
- 2026-12-21: Pipeline and loader: `compile` is split so the tree-to-timeline step can be memoized (`compileParsed`, not exported); segments are keyed on the timeline without its source line numbers, so a comment or blank line in the middle of a file makes a new revision but dirties nothing; the first good update marks every segment dirty; a broken save (and an empty file after a good one) keeps the last good timeline and segments; `loadProject` uses the entry's base name as the file name in diagnostics, resolves paths against the entry's folder, probes each distinct file once, and rejects if the entry is unreadable or a probe throws. Measured: a picture-changing edit on a 60 s, 60 fps piece re-hashes every frame in about 0.85 s; a comment-only edit takes about 35 ms.
- 2026-12-21: Text, fonts, images: the four fonts' licence files are named `<Family>-OFL.txt` because they share one folder; a text's texture carries its exact measured box, so the anchor holds to 0.1 px while the camera zooms; a weight outside a variable font's range is clamped (nothing is synthesized); an unbundled font is drawn in Inter, never a system font; tracking goes between letters only; a line is 1.2 times the size; images over 4096 px on a side are scaled down when loaded; a failed image load is permanent for the pool's life and draws the placeholder (pale box, red 2 px outline, both diagonals, the name in JetBrains Mono). Known limits, not fixed: the canvas fits letters to its pixels, so text ink can sit up to half a texel off and may twitch by under a pixel when a zoom crosses a texture scale step; a line wider than 4096 px on screen is drawn blurry.
- 2026-12-21: CLI and `Session`: exit codes are 0 done, 1 the file needs work, 2 the command could not run; a clean `check` prints nothing; `vs explain FILE 1s` works without the `@`, because PowerShell drops an unquoted `@1s` (the docs must say so); new codes `X002` (entry unreadable) and `X003` (cannot write); `compile` without `-o` prints only JSON; source paths in a timeline are relative to the entry's folder with forward slashes, never absolute; `Session.sourcePath` answers only for ids in the current timeline whose file still holds those bytes; an unreadable entry on refresh keeps the last state and `problem()` says why; refreshes are serialized. To do in Task 18: pass the engine's version into the session's export settings (the default is `unversioned`), so segments cached under one engine are not trusted by the next.
- 2026-12-21: Motion blur: taps are equally weighted at `(i + 0.5) / N`, at most 32; one tap means the layer exactly at the frame, so still frames are byte-identical with blur on and off; a layer with `blur off` still blurs under a moving camera; a backdrop is never blurred; if any tap is singular or behind the camera the whole layer draws nothing for that frame; a layer whose on-screen size changes more than 64-fold across one shutter draws nothing (layers that pass through the camera plane, such as a floor, are exempt). Measured on the Iris Xe at 1080x1920: a 12-tap full-frame layer costs about 1.0 to 1.2 ms more than the same layer unblurred; three moving full-frame layers at 12 taps take 6.8 ms for the whole frame.
- 2026-12-21: **Cuts no longer smear.** The compiler writes scene changes as `hold` keys, and the shutter opened a quarter of a frame before them, so the first frame of every scene was blurred between two cameras. Shutter ends are now read from the frame's side of any step (`evalTrackFrom` in `packages/lang/src/timeline/tracks.ts`).
- 2026-12-21: Media server: beyond the plan's Host and Origin checks, a request whose `Sec-Fetch-Site` is not `same-origin` or `none` is refused unless it is a top-level page navigation (this closes another site's `<img>` or `<script>` aimed at the server), and every answer carries `Cross-Origin-Resource-Policy: same-origin`, `nosniff` and `no-store`; static paths are matched letter for letter against a real directory listing, so no request path reaches the file system and dot-names such as `.videoscript` are never served; a state is pushed only when the revision, diagnostics or cached flags change; the watcher covers the whole project folder (not `.videoscript/`), debounced 80 ms with a 500 ms cap, and retries while the entry is unreadable; a segment counts as cached when `<cacheDir>/segments/<hash>.mp4` exists (`segmentFile`); new codes `X004` (cannot listen) and `X005` (refresh failed); diagnostics may start with a synthetic `X0xx` entry at 1:1 when the picture is older than the disk; the port falls through up to 20 ports. Known limits: assets outside the project folder are not watched; a project folder renamed away on Windows gives no event.
- 2026-12-21: Storyboard panels: two recipes count as the same picture when they differ only in frame number, grain seed or the two ends of the shutter (the plan named the first two; a panel is drawn without motion blur, so a move ending exactly on the pose frame would otherwise give two identical panels); arrows follow what is seen on screen, so a camera pan gives every still layer an arrow and a layer the camera follows gets none; a caption lists every text alive at some point in the scene, also one the pose does not show; `hasMotion` does not count a step (a scene-level `zoom` or `saturation`), so a board laid out before anything is animated opens on the Storyboard view.
- 2026-12-21: Export, server half: a segment gets its trusted name only after it was flushed to disk and decoded in full (H.264, the project's frame size, 8-bit 4:2:0, exactly its frames); an export at a bitrate other than the session's gets its own hashes, so segments of two bitrates are never confused; `begin` answers with the timeline the exporter must draw from, so a save during an export cannot mix two versions; `finish` refuses to join segments of two encoders, deletes the older ones and answers `X101`, because FFmpeg joins them without complaint into a file with wrong times; the picture is tagged BT.709 and keeps its range; over HTTP the output can only be a plain `.mp4` name in `.videoscript/out/`; limits are 128 MiB a segment and 100 kbps to 200 Mbps. To do in the browser half: an image that fails to load fails the export instead of drawing a placeholder into a cached segment; an odd frame width or height needs a clear message, because 4:2:0 H.264 cannot hold it; `vs serve` must open its session with the engine's version. Not planned yet: nothing prunes old segments from the cache.
- 2026-12-21: Worker and player: the playhead runs on the wall clock and is eased toward the AudioContext's clock (which moves in 10 to 20 ms steps), and the music restarts at the playhead when the two are more than 80 ms apart, so the picture never waits for sound a browser is holding back; `play` on the last frame starts from the first; a seek while playing carries on from there; a new timeline with the same music and rate does not disturb playback; the Worker draws only the newest seek and waits for the GPU before it reports a frame; an image that failed to load is tried again with the next timeline; the Worker is its own module, `@videoscript/engine/worker`, and Node can read the version from `@videoscript/engine/version`. Measured on the Iris Xe with the fixture: 180 of 180 frames drawn in 6 s, none skipped; median 1.3 to 1.5 ms a frame at play quality and 2.5 ms at final quality.
- 2026-12-21: Known limit: the browser draws a 2D canvas on the GPU, and rasterizing the same text again can round a pixel on a letter's edge the other way (59 of 98 repeats differed, each by 1 of 255 levels). It cannot be seen. Drawing on the CPU was measured too and would cost up to 6 times more for a card with a shadow, so it stays on the GPU; tests that compare two rasters of one text allow that 1 level.
- 2026-12-21: Storyboard sheets: the board is drawn on its own canvas and context, so the preview never changes; a board that is overtaken, or whose timeline is replaced, rejects with an `AbortError`; in the sketch look a colour change counts as an edge at half weight, because two colours of equal brightness would otherwise merge, and the vignette is left out; edges are drawn on the darker side only; sheets get their names only when all have arrived, so a failed run leaves the last board alone; the plan's sketch test uses a middle blue, because pure blue cannot come out lighter than 180 in the plan's greys; new codes `X006`, `X202`, `X203`, `X204`; `npm run build` also builds the editor's pages. Two scripts in one folder share `.videoscript/out`, so a board of one replaces the other's sheets. Measured: 2 to 3 s for the fixture, 3.8 s for 40 scenes.
- 2026-12-21: Editor: a scene's intent and notes are shown once per scene, not under each of its panels; the first view follows `hasMotion` until the user picks one; the page reconnects by itself (0.25 s growing to 8 s) and compares timelines, not revisions, because a new server counts from 1 again; opening the storyboard stops playback; a clicked button does not keep the focus, so space stays the player's; an End key was added; a long piece fits the width, with no horizontal zoom yet. The build does not copy the two interface fonts' licences: the plugin bundle (Task 20) must add them.
- 2026-12-21: Export, browser half: colour is converted by the engine's own shader to NV12 in BT.709 video range instead of by the browser, because Edge's hardware encoder wrote full range and its software encoder video range (measured error after decoding: at most 1 level of 255 on every test patch); each segment is encoded with its own encoder after 12 throwaway lead-in frames, because without them a flat background began every two-second segment up to 4 levels off; `VideoEncoder` is used directly and Mediabunny only writes the MP4, so a stalled or failed encoder always ends the export; every image is fetched and checked against its hash before the first frame is drawn; a new timeline changes the preview and not the running export; one export at a time for a player. `vs serve` and `vs board` now open their session with the engine's version. Measured at 1080x1920 with the GPU possibly shared: 81 to 106 frames per second drawn and encoded for the fixture, 45 to 51 for a heavy 60 fps scene (24 blurred cards with shadows, grain, camera move).
- 2026-12-21: Three defects found by making the first real piece, fixed: motion blur smeared a layer with an animated `size` to one side (the shutter's ends now stretch the frame's picture to the size at that time, about the anchor); a text running through a tilted layer could vanish behind it (the draw order took a text for a point, and now takes an estimate of its box); `vs check --fix` turned the ID `#my-card` into a comment (it is now `E110` with the fix `#my_card`).
- 2026-12-21: Headless render: `vs render` shares its cached segments with the editor's export, joins the file in Node (a page never names a path), and starts no browser when nothing is missing; when the browser's encoder cannot do a piece or fails, it says so and lets FFmpeg encode instead, so an unattended run still ends in a video; raw frames travel as NV12, and segments FFmpeg encoded are kept under names of their own, so the two kinds are never joined; Intel's FFmpeg encoder is used only after a short trial and not below 160,000 pixels, where it drew fades in steps; exit codes are 0 done, 1 the file needs work, 2 the command could not run or was stopped, 3 no usable browser or GPU (also for `vs board`); `-o` must end in `.mp4`; a render is given up after two minutes without progress; `export.html` does nothing unless the server was started for a render; new codes `X201` and `X205`. Measured on the Iris Xe: the 600-frame demo in 12 to 14 s encoded by the browser and 21 s by FFmpeg; Node stays under 190 MB in raw mode.
- 2026-12-21: Plugin bundle: `plugin/dist` is committed and is made by `npm run bundle` at the end of a milestone, not on every commit; `npm run bundle -- --check` says whether it is of the sources as they are; the script refuses to pack a file that names a folder of this machine and packs the licence of everything that is not ours. "Run setup" messages name the script by its real path, because the plugin and the repository have it in different places. The skill's paths are only in `SKILL.md`: Claude Code fills in the plugin variables there and not in the files it links to. Every example in the skill is compiled by a test, and every technique in it was rendered and looked at.
- 2026-12-21: Looked into and left as it is: after a move, Edge's encoder leaves a flat background off by one step in the colour channels, even at a nearly lossless setting, until the next two-second segment. It is the smallest error 8-bit video can have and cannot be seen; FFmpeg's encoder clears it within a second. `bitrateMode: "quantizer"` works on this GPU at full speed, should finer control ever be needed.
- 2026-12-20: Gate A: export encodes in the browser (hardware H.264 from a Worker measured at 79-97 fps for 1080x1920 at 60 fps; segments join without re-encoding). The FFmpeg raw-frame path is the fallback only.
- 2026-12-20: Gate B: `vs render` and `vs board` run in plain headless Edge, which gets the real GPU on this machine.

## What the first real piece asks of Milestone 2

From making `examples/m1-cards` ("Halo One"), ranked by how much better the piece would have been:

1. Clipping and masks: letters that rise from behind an edge had to be faked with a plate in the background's colour, which is impossible on a coloured card.
2. Text animators and `stagger`: seven letters and twelve dots were placed and timed by hand.
3. An element that follows another (parenting across groups, or layout helpers): the card, its shadow, the picture tile and the lamp repeat the same moves with matching numbers.
4. Styles and components: the same text settings were written five times.
5. Animated shadow, stroke width, stroke colour and gradients.
6. A way to write a time in the scene's clock inside an element that starts late (bare times count from the element's own start).
7. Width and height of `size` with separate timing.
8. `blur` that can change during an element's life.
9. Custom easing curves, and a hold inside a chain without repeating the value.
10. Storyboard panels for action between start, pose and end (the twelve dots never show on the sheet).

Also: motion blur takes at most 32 samples, so a thin shape moving more than about 200 px a frame shows stripes.

## For the owner to check when convenient

- After a storyboard, Claude waits for your go before animating, by default. Say so if you would rather it never waits.
- The reference breakdown in `docs/research/references/` names the five creators as credit. Say so if you want the handles removed from the public repository.

## Blocked

Nothing.
