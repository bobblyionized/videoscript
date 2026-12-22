# Performance and capability record

Measured with `npm run bench` (`bench/run.mjs`), which drives the installed Microsoft Edge through Playwright and runs every test inside a Web Worker, the way the engine will.

## Machine

- Windows 11 laptop, Intel Iris Xe Graphics (integrated, shared memory)
- Microsoft Edge 159 (Chromium), ANGLE on Direct3D 11
- FFmpeg 6.0 from the toolchain installer
- Measured 2026-12-20

## Capability

The same in all three modes (headless, headless with D3D11 flags, headed):

| Check | Result |
|---|---|
| WebGL2 renderer | `ANGLE (Intel, Intel(R) Iris(R) Xe Graphics … Direct3D11)`, not software |
| WebGL2 and 2D canvas inside a Worker | yes |
| Float render targets (`EXT_color_buffer_float`) | yes |
| H.264 decode (WebCodecs) | yes |
| H.264 encode, hardware and software (WebCodecs) | yes |
| `VideoFrame` from an `OffscreenCanvas` in a Worker | yes |
| Font loading in a Worker (`self.fonts`) | yes |

## Numbers

All at 1080x1920.

| Test | Headless | Headless + D3D11 flags | Headed |
|---|---|---|---|
| Rasterize one 512x512 layer with a 2D canvas | 0.35 ms | 0.36 ms | 0.31 ms |
| Upload one 512x512 layer as a texture | 0.03 ms | 0.04 ms | 0.04 ms |
| Rasterize and upload one 2048x2048 text layer | 2.8 ms | 3.8 ms | 2.4 ms |
| One generated frame plus 1 full-screen pass | 1.8 ms | 2.0 ms | 1.8 ms |
| … plus 4 passes | 3.1 ms | 3.2 ms | 3.0 ms |
| … plus 8 passes | 4.8 ms | 5.1 ms | 4.9 ms |
| … plus one 12-sample pass (the motion blur cost) | 1.9 ms | 2.0 ms | 2.0 ms |
| Encode 60 fps H.264 at 12 Mbps, prefer hardware | 79 fps | 94 fps | 97 fps |
| Encode, no preference | 86 fps | 94 fps | 85 fps |
| Encode, prefer software | 78 fps | 80 fps | 80 fps |
| Read a frame back, synchronous | 241 fps | 254 fps | 235 fps |
| Read a frame back, pixel pack buffer | 92 fps | 89 fps | 86 fps |

Notes:
- One extra full-screen pass costs about 0.45 ms. A 12-sample pass costs about the same as a single pass.
- `gl.finish()` returns early on ANGLE. Timings force completion by reading one pixel back.
- The pixel pack buffer path is slower here only because the test polls with a timer. The synchronous read is fast enough for the fallback.
- Three separately encoded two-second segments joined with `ffmpeg -f concat -c copy` into a file with exactly 360 frames, H.264, 1080x1920, 60 fps.
- Measured again on 2026-12-21, headless and with other programs open: everything within 20%, but for the large text layer, which is a single measurement and came out between 2.4 and 8.5 ms. These figures are about the browser and the GPU, not about the engine.

## Decisions

**Gate A, the export path: encode in the browser.** Hardware H.264 encoding from an OffscreenCanvas in a Worker works and runs at 79 to 97 fps for a 60 fps piece, faster than real time before any rendering cost. Segments join without re-encoding. The raw-frame path through FFmpeg stays as the fallback only.

**Gate B, headless rendering: plain headless Edge.** Headless mode gets the real GPU with no extra flags. `vs render` and `vs board` run headless by default. The guard against a software renderer stays, because another machine may differ.

## What this means for the design

- A frame with 30 layers, each redrawn and uploaded, costs about 12 ms of rasterizing. Static layers are cached, so typical frames cost far less.
- The earlier estimate of 60 to 120 fps for export was for encoding alone and holds. Real export speed will be set by how many layers are redrawn per frame.
- Preview at half scale has ample headroom.

## The engine at the end of Milestone 1

Measured 2026-12-21 on the same laptop, at 1080x1920. These are the figures to hold later work against.

**Drawing a layer.** Every layer goes through a sampler that filters along the direction in which it is squeezed, so that what is tilted stays sharp. Median time for a frame with the motion blur of an export (12 samples) and without:

| One frame with | 12 samples | 1 sample |
|---|---|---|
| a layer over the whole frame | 3.4 ms | 3.2 ms |
| the same, tilted by 45 degrees | 3.8 ms | 3.7 ms |
| the same as a floor, 82 degrees | 4.4 ms | 4.1 ms |
| a tilted card | 3.4 ms | 3.4 ms |
| three tilted cards | 4.1 ms | 4.5 ms |
| a layer over the whole frame, moving camera | 4.7 ms | 3.3 ms |
| a tilted card, moving camera | 8.0 ms | 3.3 ms |
| a floor, moving camera | 15.1 ms | 3.8 ms |

Three layers that each fill the frame and move take 6.8 ms. A floor seen by a moving camera is the dearest thing there is, because each of its 12 samples is filtered by itself.

**The preview.** 180 of 180 frames shown, none skipped. A frame takes 1.3 to 2.1 ms while it plays, and 2.5 to 2.9 ms at final quality (mean 3.1, longest 11.8).

**From a save to a picture.** About 0.2 s in the editor. Most of it is compiling the script and hashing every frame, to know which ones changed: 0.14 s for the ten-second example, 0.84 s for 60 seconds at 60 fps with 16 layers a scene. A save that changes no picture, a comment for example, takes 17 ms there. What is drawn on one frame is worked out in 0.07 ms.

**An export.** 81 to 106 frames a second for a plain piece, 45 to 51 for one with 24 blurred cards, shadows, grain and a moving camera. A piece of 3 to 4 seconds is done in 5 to 15 s, the browser's start included, and the ten-second example in 12 to 14 s, or in 21 s by way of FFmpeg's encoder. The first real piece of a trial, 1080x1350 with moving cameras throughout, took 40 to 63 s.

**A storyboard.** 2 to 3 s, and 3.8 s for 40 scenes.

**Reading a track** (nanoseconds): 10 to 13 for one that stands still, 17 to 24 for one that moves, 58 to 120 with 64 keys. The second figure is for the ends of a frame's shutter, which must not look across a cut.

## The engine at the end of Part 1 of Milestone 2

Measured 2026-12-22 on the same laptop with nothing else running, at 1080x1920 and in the quality of an export. Each time is the median of a frame. The third column is the same frame with one sample, so the difference is what motion blur costs.

| One frame with | Milestone 1 | Now | Without motion blur |
|---|---|---|---|
| a layer over the whole frame | 3.4 ms | 3.3 ms | 3.4 ms |
| the same, tilted by 45 degrees | 3.8 ms | 4.0 ms | 4.1 ms |
| the same as a floor, 82 degrees | 4.4 ms | 4.6 ms | 4.7 ms |
| a tilted card | 3.4 ms | 2.8 ms | 2.9 ms |
| three tilted cards | 4.1 ms | 3.1 ms | 3.1 ms |
| a layer over the whole frame, moving camera | 4.7 ms | 3.2 ms | 3.3 ms |
| a tilted card, moving camera | 8.0 ms | 3.0 ms | 2.9 ms |
| a floor, moving camera | 15.1 ms | 8.9 ms | 4.3 ms |
| three layers over the whole frame that move | 6.8 ms | 4.3 ms | 4.4 ms |

What is new since then:

| One frame with | Median | One in ten is slower than |
|---|---|---|
| a panel with a shadow and two things in it, moving | 3.3 ms | 4.4 ms |
| a blur of 12 px over the whole frame | 3.3 ms | 4.7 ms |
| a blur over the whole frame that grows from 20 to 100 px | 6.2 ms | 9.9 ms |
| three cards with a depth of field of 24 px, moving camera | 4.4 ms | 5.2 ms |
| a flat see-through group, moving | 3.1 ms | 4.2 ms |

**Motion blur takes as many samples as the way it covers needs.** Milestone 1 took 12 for everything that moved. Now a layer gets one for every 1.25 px that its fastest point goes while the shutter is open, up to 64, so what creeps costs almost nothing and what flies has no steps in it. On real pieces, before and after: the ten-second example 7.6 and 6.0 ms a frame, a floor of lines under a moving camera 24.4 and 13.3 ms. The distance from a blur of 192 exact pictures fell from 1.3 to 3.3 levels (of 255, root mean square) to 0.6 to 1.8 for everything fast. What moves slowly is off by slightly more than before, below what can be seen.

**The benchmark of the browser and the GPU**, run again: everything is within 20% of the table at the top.

**An export.** The ten-second example takes 14.5 s, as long as in Milestone 1, and looks the same but for hairlines at the edges of letters, which are drawn from their outlines now.

**Compiling.** The ten-second example, 58 layers in five scenes, takes 1.9 ms, and what is drawn on one of its frames 0.08 ms. A frame on which 74 layers stand in space at once takes 0.5 ms: half of that is finding out which of them is in front of which. `vs check` of a file with one text takes 0.30 s, more than half of it for loading the font code, and 0.57 s with 60 texts.

## The motion toolkit, Part 2 of Milestone 2

Measured 2026-12-22 on the same laptop, stream by stream while Part 2 was built, at 1080x1920.

**Effects**, one pass over a picture as large as the frame. A plain copy of it takes 0.69 ms.

| Effect | | Effect | |
|---|---|---|---|
| `gradientmap` | 0.71 ms | `pixelate` | 0.97 to 1.25 ms |
| `duotone` | 0.72 ms | `scramble` | 0.69 ms |
| `threshold` | 0.83 ms | `rgbsplit` | 0.72 ms |
| `posterize` | 1.02 ms | `zoomblur` | 2.9 to 3.0 ms |
| `invert`, `tint` | 0.68 ms | `displace` | 1.25 ms |
| `halftone`, 6 to 120 px | 1.42 to 1.49 ms | `grit` | 0.66 ms |
| `halftone`, 3 px | 1.82 ms | `reflect` | 0.68 ms |

**Patterns** over the whole frame: `rings`, `burst`, `stripes`, `grid` and `checker` 0.71 to 0.78 ms, `dots` 1.42 ms, `paper` 1.96 ms (drawn once), `noise` 2.32 ms with cells of 40 px and 1.52 ms with cells of 90 px.

**Whole frames**, median in the preview and in a video:

| One frame with | Preview | Video |
|---|---|---|
| nothing done to it | 2.1 ms | 3.3 ms |
| `gradientmap`, `halftone` and grain | 2.5 ms | 5.5 ms |
| `zoomblur` | 2.7 ms | 7.1 ms |
| a background of `noise` | 2.5 ms | 5.0 ms |
| a panel with `echo 8` | 3.1 ms | 6.5 ms |
| a panel with `echo 30` | 5.5 ms | 14.7 ms |

**Texts that move letter by letter**, a typical frame of a video, with the wait until the GPU is done:

| The text | 60 letters | 400 letters |
|---|---|---|
| moves as a whole | 2.8 ms | 2.9 ms |
| `in scatter` | 4.7 ms | 9.8 ms |
| `in rise` | 4.1 ms | 10.1 ms |
| `in flip` | 3.9 ms | 10.5 ms |
| `decode` | 3.7 ms | 7.4 ms |
| `in draw` | 2.5 ms | 2.9 ms |
| `in focus`, all letters at once | 7.1 ms | 38.5 ms |

Before that, a frame of 60 moving letters took about 6 ms and one of 400 about 20. The first frame of a text of 400 letters takes 255 ms with `in flip`, 172 ms with `decode` and under 52 ms with the others, the later ones what the table says. Texts take 10 to 63 MB of graphics memory.

**Transitions**, the pass that joins two finished pictures: `blocks` 0.43 ms, `glow` 0.61, `fade` and `wipe` 0.86, `scramble` 1.01, `blur` 2.23, `zoom` 3.98.

**Compiling**: 34 bars in a row 4.4 ms, 27 dots in a grid 2.1 ms, ten cards with texts on a ring 2.5 ms, a text of 400 letters at most 42 ms. The six checks of `expect` take under 0.5 s for a piece of 60 s with 180 texts.

**Claude's tools**, a piece of a minute with 855 layers, on a busy machine: one word changed with `vs_apply`, saved, and 12 frames of it back in 0.4 to 0.7 s from the second time on, 3.2 s the first time; a colour of the palette 1.2 s; a sheet of the whole piece 0.2 s.

## Scene transitions

Measured 2026-12-22 on the same laptop, at 1080x1920: the median of all frames of a transition, and beside it what each of its two scenes takes when it is drawn alone on the same frames. The full scenes are a printed card each, with a word, a picture in dots and some sixty small marks, which stand still in the old one and are coming in in the new one; the plain ones are a colour with a word that moves.

| Transition | Full scenes, alone | Together | Plain scenes, alone | Together |
|---|---|---|---|---|
| `fade` | 3.8 and 8.3 ms | 10.5 ms | 3.4 and 3.6 ms | 5.3 ms |
| `blur` | 4.1 and 7.8 ms | 11.8 ms | 3.4 and 3.4 ms | 7.3 ms |
| `wipe` | 3.8 and 7.7 ms | 10.8 ms | 3.3 and 3.3 ms | 5.4 ms |
| `zoom` | 3.9 and 7.4 ms | 10.9 ms | 3.4 and 3.3 ms | 7.8 ms |
| `glow` | 3.8 and 6.8 ms | 7.0 ms | 3.0 and 3.2 ms | 4.4 ms |
| `scramble` | 4.0 and 6.4 ms | 7.9 ms | 3.2 and 3.3 ms | 5.0 ms |
| `blocks` | 3.9 and 7.8 ms | 6.8 ms | 3.4 and 3.4 ms | 4.0 ms |

At play quality the full scenes take 2.0 to 3.0 ms alone and 2.8 to 4.0 ms together, one frame in ten more than 5.3 ms at the most, so the preview goes on playing.

**The target**, at most twice the longer of the two scenes, holds for the full scenes and everywhere at play quality. It does not hold in an export for `blur` (2.2 times) and `zoom` (2.3 times) between two plain scenes: they read the whole frame many times over, which counts for more the less there is in it. Such a frame still takes less than 14 ms at the slowest.

**A scene of which nothing is seen is not drawn.** Under a `glow` or `blocks` that is one of the two on every frame, and under `zoom`, `blur` and `scramble` on half of them or more.

## Measured ahead for Milestone 2

**Soft focus**, a blur worked out while the layer is drawn, with samples on a disc from a smaller copy of the picture. For a whole frame, best and median time:

| Samples, radius | Best | Median |
|---|---|---|
| 1, none | 1.2 ms | 1.7 ms |
| 16, 12 px | 2.3 ms | 2.7 ms |
| 24, 12 px | 3.1 ms | 3.5 ms |
| 32, 12 px | 3.7 ms | 3.9 ms |
| 24, 60 px | 2.8 ms | 3.1 ms |
| 48, 60 px | 5.1 ms | 5.7 ms |
| 32, 200 px | 3.7 ms | 4.0 ms |
| 32, 30 px, with a move of 200 px | 3.6 ms | 4.2 ms |

The smaller copies take 1.4 ms to make. For `n` samples in a radius of `r` pixels the copy to read is `max(0, log2(r * 1.7725 / sqrt(n)))`, sample `i` lies at a distance of `sqrt((i + 0.5) / n) * r` and at an angle of `2.39996323 * i`.

**Text from outlines.** Loading the font code 165 ms, opening the four fonts 15 ms, 60 texts the first time 520 ms and again 2 to 6 ms, all 60 changed 81 to 126 ms. Merging the overlaps inside a letter takes 0.2 to 0.5 ms, once for a letter of a font.

## Regression rule

After Milestone 1, a benchmark figure more than 20% worse than the one recorded here is treated as a failure to investigate.
