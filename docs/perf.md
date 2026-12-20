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

## Decisions

**Gate A, the export path: encode in the browser.** Hardware H.264 encoding from an OffscreenCanvas in a Worker works and runs at 79 to 97 fps for a 60 fps piece, faster than real time before any rendering cost. Segments join without re-encoding. The raw-frame path through FFmpeg stays as the fallback only.

**Gate B, headless rendering: plain headless Edge.** Headless mode gets the real GPU with no extra flags. `vs render` and `vs board` run headless by default. The guard against a software renderer stays, because another machine may differ.

## What this means for the design

- A frame with 30 layers, each redrawn and uploaded, costs about 12 ms of rasterizing. Static layers are cached, so typical frames cost far less.
- The earlier estimate of 60 to 120 fps for export was for encoding alone and holds. Real export speed will be set by how many layers are redrawn per frame.
- Preview at half scale has ample headroom.

## Regression rule

After Milestone 1, a benchmark figure more than 20% worse than the one recorded here is treated as a failure to investigate.
