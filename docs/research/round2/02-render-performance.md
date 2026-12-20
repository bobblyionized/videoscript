# Videoscript render and preview performance on Iris Xe (Windows 11, Chromium 2026)

**How solid this is.** The shared search budget ran out partway through, so a few areas rest on primary docs plus engineering estimates. Every estimate is marked **(est.)**. None of it was measured on this machine. The plan should include a one-day benchmark spike to confirm the numbers.

---

## 1. WebGL2 vs WebGPU on Iris Xe

- **Availability.** WebGPU has shipped in Chrome on Windows since v113, on top of Direct3D 12. Iris Xe (Gen12) supports D3D12, so it is covered. On laptops Chrome always uses the adapter it already runs on, and `powerPreference` "doesn't have any impact" on Windows. On this machine that adapter is the iGPU anyway.
- **Performance.** I found no published WebGPU-vs-WebGL2 benchmark on Iris Xe. Vendors claim about 3x for ML inference, but that is compute work, not compositing. For full-screen fragment passes (blur, bloom, grading), both APIs hit the same limit: **memory bandwidth on shared LPDDR**. WebGPU mostly saves CPU time per draw call, and a compositor issues only around 20–40 draws per frame.
- **Where WebGPU actually helps:**
  - `importExternalTexture(VideoFrame)` is designed so the browser can skip copying video into a texture and does the YUV→RGB conversion for you. Whether a copy really happens is up to the browser. The texture lasts until the `VideoFrame` is closed.
  - Compute shaders, useful for large-kernel blurs and optical flow.
- **Recommendation:** use **WebGL2 as the v1 backend**. gl-transitions, the shader libraries and three.js effects are all GLSL, and headless WebGL on Windows is the better-understood path. Design the render graph so it doesn't depend on the backend (passes, render targets, uniforms) so a WebGPU backend can be added later. Optical flow and RIFE belong in the Python sidecar anyway, which removes the strongest reason to need WebGPU in v1.

## 2. Frame-accurate decode

- **Seek cost depends on GOP length.** To seek you go to the previous keyframe and decode forward. Hardware decoders also hold frames back, so a seek needs `flush()`, and flushing tears down the decode pipeline. A W3C sample issue measured a >2x difference at 4K just from the `optimizeForLatency` setting on a long-GOP file.
- **Proxy recommendation:**
  - Make 540p H.264 proxies with **all-intra or a very short GOP (keyint 1–10)**. At 540p all-intra stays small (about 1 MB RGBA per decoded frame), and any frame costs one decode.
  - Generate them on QSV: `-hwaccel qsv … -vf scale_qsv=-2:540 -c:v h264_qsv -g 1` (or `-g 8`).
  - For export, decode the **originals sequentially**. Export always moves forward, so long GOPs cost nothing there.
- **Demux.** Use **Mediabunny** rather than hand-written mp4box.js code. Its `VideoSampleSink.getSample(t)` returns the last frame at or before `t`. `samplesAtTimestamps([...])` avoids decoding the same packet twice, and `samples(a, b)` iterates a range. Remotion's new in-browser renderer is built on it.
- **Memory rules:**
  - Close every `VideoFrame` immediately. If decoder output frames stay unclosed, the decoder stops producing output (it has a fixed hardware surface pool).
  - So copy each frame into **your own texture ring cache** right away. In WebGL2 that is `texImage2D(gl.TEXTURE_2D, …, videoFrame)`, which works because `VideoFrame` is a `CanvasImageSource`.
  - Do uploads before the frame's draw sequence starts. MDN warns that DOM/video uploads run an internal pass that flushes the pipeline.
- **Cache sizing (est.):** a 540p RGBA8 texture is about 1.04 MB, so 300 frames ≈ 310 MB. 1080p is 8.3 MB per frame. Iris Xe takes its VRAM from system RAM, so cap the cache at roughly 512 MB and evict least-recently-used frames.

## 3. Readback and export (the biggest win)

- **Bandwidth.** One 1080p RGBA frame is 8.29 MB. At 60 fps that is **≈500 MB/s**. The planned path (`readPixels` → Playwright/CDP, usually base64 → Node → FFmpeg stdin) moves that full stream twice. **(est.)** That typically limits export to roughly 10–30 fps regardless of how fast the GPU is.
- **Fixing readback itself.** Synchronous `readPixels` forces the GPU to finish all queued work, stalling the pipeline. MDN's async pattern:
  1. `readPixels` into a `PIXEL_PACK_BUFFER`
  2. `fenceSync` + `flush`
  3. poll `clientWaitSync`
  4. `getBufferSubData`

  This overlaps the GPU and CPU, but the 500 MB/s still has to cross into Node. Remotion's answer is "shared-memory capture" (raw bitmaps straight to FFmpeg, no JPEG/PNG step) plus parallel encoding while frames render, which costs only +30–80 MB at 1080p.
- **Encoding in the browser.** `new VideoFrame(canvas, {timestamp})` → `VideoEncoder` (H.264/HEVC, `hardwareAcceleration: 'prefer-hardware'`) → Mediabunny MP4 muxer.
  - Nothing large ever leaves the GPU or the browser. Only compressed chunks (about 10–200 KB per frame) go to Node, over a WebSocket or `exposeBinding`.
  - Chrome on Windows already does hardware encoding through Media Foundation (Intel QSV MFT). The Chrome blog says that **starting in Chrome 158**, encoding moves to **D3D12 video encode** for Intel Gen11–Xe3 on Win11 24H2+: H.264 High, HEVC Main/Main10/4:4:4, AV1, and zero-copy from canvas/GPU frames.
  - Throttle on `encodeQueueSize` (Chrome's example drops or pauses when it exceeds 2).
  - Check `chrome://media-internals`: `kIsPlatformVideoEncoder=true` confirms hardware encoding.
  - Remotion now offers this exact path as `@remotion/web-renderer` (WebCodecs + Mediabunny instead of FFmpeg).
- **How other tools export:**
  - **Remotion** (server): frames from headless Chrome, FFmpeg encodes in parallel. Concurrency defaults to half the CPU threads, capped at 8. `frameRange` supports partial renders and concatenating ranges.
  - **Revideo:** `settings.workers` runs parallel workers in one process; `renderPartialVideo` + `concatenateMedia` + `mergeAudioWithVideo` split work across processes. Its docs warn this is memory-heavy because each worker spawns FFmpeg.
  - **HyperFrames:** seeks each frame in headless Chrome (Puppeteer), then FFmpeg encodes; deterministic output.
  - **Motion Canvas:** exports image sequences only.
  - None of these publish fps numbers. Remotion's own advice is "run `npx remotion benchmark`".
- **Parallel tabs on this laptop.** Every tab shares one iGPU, one decode engine and one encode engine. Parallel tabs help CPU-bound DOM rendering, not GPU-bound compositing. **(est.)** Expect 1–2 tabs to be optimal; benchmark 1, 2 and 3.

## 4. Headless Chromium GPU on Windows

- New headless (since Chrome 112) shares its code with headful Chrome. The old headless ships separately as `chrome-headless-shell`.
- **Pitfall (from Playwright behaviour, not a source fetched here):** Playwright's default headless Chromium is the *headless shell*. Launch with `channel: 'chromium'` or `'chrome'` to get new headless.
- **Flags:**
  - `--headless=new`
  - `--use-angle=d3d11` (the Windows default)
  - `--ignore-gpu-blocklist`
  - `--enable-gpu-rasterization`
  - `--enable-unsafe-webgpu` (only if WebGPU is used)
  - `--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows`, so a hidden page isn't throttled
- **SwiftShader fallback.** Google's headless testing article shows silent fallback to SwiftShader, which made WebGL/WebGPU "software only". Guard against it: at startup, read `WEBGL_debug_renderer_info` and **refuse to export** unless the renderer string contains "Intel… Iris Xe… Direct3D11". Also save `chrome://gpu` to the log.
- **ANGLE memory leaks.** Remotion warns of known leaks in long `angle` renders. Splitting the render into chunks (section 5) also limits this.
- **Electron offscreen rendering.** The `useSharedTexture` GPU mode is very fast but needs a native module to consume the texture. The default bitmap mode is capped at 240 fps and is slower. Not worth it given the in-browser encode path.
- **Simplest option:** export can run **inside the preview tab the user already has open**. That tab is GPU-accelerated with no headless pitfalls. Keep Playwright headless for CLI and background runs.

## 5. Incremental re-render

- **Segments:** split the timeline into closed-GOP segments of about 2 s, each starting on an IDR frame.
- **Cache key per segment:** hash of (normalized DSL subtree overlapping that time range, plus asset content hashes, cached ML outputs, engine/shader version, and export settings). After an edit, only segments whose hash changed are re-rendered.
- **Join:** FFmpeg concat demuxer with `-c copy`. This needs identical encoder parameters across segments. Remux audio at the end.
- **Precomps:** cache them as textures (preview) or encoded intermediates (export), keyed the same way. Stable shake and particle layers can be cached frame by frame.
- **Preview quality ladder:**
  - Use the 540p proxy and 0.5 render scale while playing or scrubbing.
  - While playing, cap motion blur at 1 sample, run bloom at reduced mip depth, and skip film grain.
  - When paused, re-render that frame at full resolution with full effects.
  - Use `requestAnimationFrame` timing to drop quality automatically when a frame takes over about 14 ms.

## 6. Shader performance for effect stacks

- **Blur:**
  - Linear-sampled separable Gaussian is about 2x faster than naive separable (Intel).
  - Blurring at ½×½ resolution costs about 1/6 as much (3 ms → 0.5 ms for a 127-px kernel at 2560×1600). At ¼ it is about 0.17 ms, but it shimmers in motion.
  - Kawase is 1.5–3x faster than an optimized Gaussian.
  - **Dual-Kawase** (Bjørge, ARM SIGGRAPH 2015) is a downsample/upsample chain of about 8 taps per pass, using far less bandwidth. On mobile Mali it was roughly 2.8 ms at 1080p; the extracted chart was garbled, so that figure is uncertain.
  - **Use dual-Kawase for glow and bloom, and a separable Gaussian only for small-radius blurs.**
- **Bloom:** threshold → 5–6 level dual-filter downsample chain in RGBA16F → additive upsample. float16 blending is always supported in WebGL2 (via `EXT_color_buffer_float` for render targets). Use RGBA16F only for the HDR/bloom chain and RGBA8 everywhere else, which halves bandwidth. Always check `checkFramebufferStatus`.
- **Uber-shader.** Merge all per-pixel effects into one final pass: LUT grade, vignette, grain, RGB split / chromatic offset, flash/strobe, exposure. Each extra full-screen 1080p pass costs about 1 ms on Iris Xe **(est.)**. Keep separate passes only for effects that sample neighbouring pixels (blurs).
- **Avoid stalls:**
  - No `getError`, `checkFramebufferStatus` or `get*Parameter` calls inside the frame loop.
  - Call `invalidateFramebuffer` on targets you are done with.
  - Batch text and sprites into atlases.
- **Motion blur:**
  - Sub-frame accumulation with N samples costs N× the whole render: 8 samples is about 8x slower.
  - Cheaper and usually good enough: since layer transforms are analytic, compute per-layer velocity and apply a single 12–16-tap directional or radial blur along it. Zoom punches use radial blur; whip pans and shakes use directional.
  - Reserve true accumulation (4–8 samples) for "quality final" and only on flagged segments.

## 7. Audio

- **Preview:** build one Web Audio graph. Clip `AudioBufferSourceNode`s are scheduled on the `AudioContext` clock, and video playback follows audio. Use `audioCtx.currentTime` / `getOutputTimestamp()` as the master clock so beat-synced cuts stay locked. Custom DSP (sidechain pump, bitcrush, the synthesized SFX environment) goes in `AudioWorklet`.
- **Final mix:** run the *same graph code* in an `OfflineAudioContext`. It renders "as fast as it can" into an `AudioBuffer`, typically much faster than real time **(est.)**, and gives what-you-hear-is-what-you-get versus the preview. Encode the result to AAC with FFmpeg (or WebCodecs `AudioEncoder`), then mux. Audio is rendered once per export and cached by graph hash, separately from the video segments.

---

## Recommended performance architecture

1. **Ingest (Python/FFmpeg QSV):**
   - Make 540p all-intra (`-g 1`) H.264 proxies for preview.
   - Keep originals for export.
   - Build a keyframe index and cache ML mattes and depth as 8-bit/16-bit PNG or H.264 alpha-pair sequences.
   - Everything is content-hashed.
2. **Engine:**
   - WebGL2 render graph in a Worker with OffscreenCanvas.
   - Mediabunny `VideoSampleSink` → `texImage2D(VideoFrame)` → close the frame right away.
   - LRU texture cache of about 512 MB.
   - Dual-Kawase bloom in RGBA16F, everything else RGBA8.
   - One uber-shader for the grade/finish pass.
   - Analytic velocity motion blur.
   - Keep a backend-agnostic seam so WebGPU can be added in v2.
3. **Export:**
   - Encode in the browser with `VideoFrame(canvas)` → hardware `VideoEncoder` → Mediabunny MP4, streaming compressed chunks to Node.
   - Render in **2 s closed-GOP segments keyed by hash**; only dirty segments re-render, joined with concat `-c copy`.
   - The FFmpeg raw pipe is kept only as a fallback (ProRes/alpha, or when `isConfigSupported` fails), using async PBO readback.
   - Run in the open preview tab when possible; otherwise Playwright new headless (`channel:'chromium'`) with the flags above and a hard SwiftShader check.
   - Concurrency 1, then benchmark 2.
4. **Audio:** one Web Audio graph for both live preview and the `OfflineAudioContext` final mix.

**Expected throughput (all est., to be confirmed in the benchmark spike):**

| Scenario | Expected speed |
|---|---|
| Live preview, 540p proxies, typical phonk stack (2–3 video layers, shake, RGB split, glow, LUT, text) | 60 fps |
| Live preview at 1080p | 30–60 fps |
| Export, 1080p60, in-browser hardware encode | about 60–120 fps (1–2× real time). GPU compositing about 5–10 ms/frame; hardware decode and encode each well above 150 fps. |
| Export with 8-sample accumulation motion blur | about 10–20 fps |
| Old path (sync `readPixels` → CDP → FFmpeg) | about 10–30 fps |
| Re-render after a small note | roughly (dirty segments / total) of full export time, often a few seconds |

## Sources

- https://developer.chrome.com/docs/web-platform/webgpu/overview
- https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips
- https://developer.chrome.com/blog/supercharge-web-ai-testing
- https://developer.chrome.com/docs/chromium/headless
- https://developer.chrome.com/blog/d3d12-video-encoding
- https://developer.chrome.com/docs/web-platform/best-practices/webcodecs
- https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Video_processing_concepts
- https://github.com/w3c/webcodecs/issues/491
- https://bugs.webkit.org/show_bug.cgi?id=200949
- https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
- https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/importExternalTexture
- https://webgpufundamentals.org/webgpu/lessons/webgpu-textures-external-video.html
- https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext
- https://mediabunny.dev/guide/introduction
- https://mediabunny.dev/guide/media-sinks
- http://fenghen.me/posts/2024/07/27/webcodecs-performance-benchmark-en
- https://www.remotion.dev/docs/gpu
- https://www.remotion.dev/docs/gl-options
- https://www.remotion.dev/docs/performance
- https://www.remotion.dev/docs/renderer/render-media
- https://www.remotion.dev/docs/parallel-encoding
- https://www.remotion.dev/docs/client-side-rendering
- https://www.remotion.dev/docs/miscellaneous/cloud-gpu
- https://docs.re.video/rendering-videos
- https://github.com/heygen-com/hyperframes
- https://motioncanvas.io/docs/rendering
- https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering
- https://www.intel.com/content/www/us/en/developer/articles/technical/an-investigation-of-fast-real-time-gpu-based-image-blur-algorithms.html
- https://community.arm.com/cfs-file/__key/communityserver-blogs-components-weblogfiles/00-00-00-20-66/siggraph2015_2D00_mmg_2D00_marius_2D00_slides.pdf
- https://blog.frost.kiwi/dual-kawase/
- https://dev.to/nareshipme/how-we-moved-video-rendering-from-the-server-to-the-browser-3p3d

The FFmpeg QSV wiki page (trac.ffmpeg.org) blocked automated access, so the QSV proxy flags above come from general FFmpeg knowledge; confirm them with `ffmpeg -h encoder=h264_qsv`. The search budget ran out before I could find Iris Xe QSV encode-fps or `readPixels` throughput benchmarks, which is why those figures are estimates.
