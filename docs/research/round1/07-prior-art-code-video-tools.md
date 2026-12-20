# Prior art for an AI-driven video editing plugin on Windows with Iris Xe

**Bottom line:** I recommend a declarative timeline DSL that compiles to two backends. **FFmpeg** handles cutting, effects, audio and encoding; **headless Chrome running HTML/GSAP** handles motion graphics, either through HyperFrames or a small renderer of our own. Avoid making Remotion a hard dependency because of its license. The strongest prior art is HyperFrames, browser-use/video-use, CutAgent and OpenMontage. A full argument is under "Recommendation" at the end.

I wrote no files. Claims marked † come from my background knowledge and were not re-checked against a source this session.

## 1. Code-to-video frameworks

| Tool | Language | How the timeline is written | Speed / headless on Windows | GPU | License | For an AI agent |
|---|---|---|---|---|---|---|
| **Remotion** | React/TSX | Components that read `useCurrentFrame()`; `<Sequence from durationInFrames>` | Headless Chrome on Windows x64. The headless shell turns the GPU off, and `--gl=angle` is optional. Memory is heavy, and one user reported being limited to `--concurrency 2`. | Not needed (SwiftShader/ANGLE); a GPU helps WebGL | **Proprietary "Remotion License"**, not OSI. Free for individuals and teams of 3 or fewer, otherwise $25/seat/month or $0.01/render with a $100/month minimum. Version 5.0 makes telemetry mandatory for Automators. | Huge ecosystem plus official agent skills (`remotion-dev/skills`). The license drags on a public plugin because every company user of 4+ people inherits the obligation. React boilerplate is verbose. |
| **HyperFrames** (HeyGen, April 2026) | Plain HTML/CSS/JS plus GSAP | `data-start`, `data-duration`, `data-track-index` attributes; a paused GSAP timeline on `window.__timelines` | Puppeteer Chrome seeks frame by frame and FFmpeg encodes. FFmpeg is **not bundled** (needs PATH or Docker). Output is deterministic: `time = floor(frame)/fps`. Has a draft-quality preview flag. | No | **Apache-2.0**, no render fees | Built for agents: ships skills, a Claude Code plugin, and a non-interactive CLI (init/preview/lint/render). LLMs already know HTML well. About 32k stars. No published Windows benchmarks. |
| **Motion Canvas** | TypeScript generators | `yield* tween(...)` imperative scene graph | Renders from the editor UI; no proper headless service | No | MIT | Good for explainer motion. Without headless rendering it is a poor fit for an agent loop. 2026 maintenance status unclear. |
| **Revideo** | TypeScript (fork of Motion Canvas) | Same as Motion Canvas plus variables; `renderVideo()` API | Headless browser plus encoder | No | MIT | Headless is solved, but activity looks stalled (last push seen Feb 2025; possible move to `midrender/revideo`). Risky to depend on. |
| **Manim CE** | Python | Imperative `self.play(Transform(...))` | Cairo on CPU, works on Windows. Since v0.19 it uses PyAV, so no system ffmpeg. v0.21 claims Cairo is 2.2× faster. Slow for long videos. | No | MIT | Best for math and diagram animation. Too narrow for general editing. |
| **MoviePy v2** | Python | Clips composed with `with_*` methods (v2 broke the v1 API) | Works on Windows. ffmpeg comes through `imageio-ffmpeg`. Slower than raw ffmpeg because every frame passes through numpy. | No | MIT | Easy to write, but slow. Models trained on v1 snippets often produce broken v2 code. |
| **editly** | JSON5 spec in Node | `clips[]` with `layers[]` and `transition: {name}` (any gl-transitions name, about 90) | Needs ffmpeg on PATH and headless-gl, a native module that is painful on Windows. Maintenance unclear. | Uses GL | MIT | A nice declarative JSON5 shape to borrow ideas from; risky as a runtime. |
| **FFmpeg filtergraphs** | ffmpeg's own filter syntax | `-filter_complex` graph of streams; time via `enable='between(t,a,b)'` | Fastest option. Bundled builds exist (`ffmpeg-static` npm uses gyan.dev Windows builds; avoid `@ffmpeg-installer`, stuck at 4.1). Iris Xe has hardware encoding via `h264_qsv`/`hevc_qsv` †. | Optional (QSV) | LGPL/GPL binaries | LLMs write filtergraphs badly (escaping, stream labels), so it works best as a **compile target**, not as the language the agent writes. |
| **MLT / melt XML** † | XML (Kdenlive/Shotcut engine) | Producers, playlists, tractors, transitions | CLI renders headless; Windows binaries ship with Shotcut | Optional | LGPL | A mature timeline model, but XML is verbose and the install is heavy. |
| **OpenTimelineIO** † | Python/C++ library, `.otio` JSON | Timeline → Stack → Track → Clip/Gap/Transition, with RationalTime | Doesn't render (interchange only) | No | Apache-2.0 | Useful as a **reference data model** and for export to Resolve, Premiere or FCP. |
| **Shotstack** | JSON (cloud) | `timeline.tracks[]` (first = top layer) → `clips[]` with `asset`, `start`, `length`, transitions and filters | Cloud only | No | Commercial SaaS | Publishes an OpenAPI schema and tells agents to "validate locally". A good template for our schema shape. |
| **Creatomate** | JSON "RenderScript" (cloud) | Template-first elements with timing; full-JSON escape hatch | Cloud only | No | Commercial | Template-plus-fields model. Little public schema detail found. |
| **json2video** † | JSON (cloud) | Scenes → elements | Cloud | No | Commercial | Scene-based; simpler than tracks. |
| **VapourSynth / AviSynth** † | Python / AVS script | Frame-server clip algebra | Windows-native and fast; filter plugins (RIFE-ncnn) available | Optional | LGPL | Excellent for frame processing; not a compositing or title engine. |
| **Blender VSE + bpy** | Python | `scene.sequence_editor.sequences.new_movie(...)` strips; full 3D available | `blender -b` works on Windows. The `bpy` pip wheels target **CPython 3.11**, not 3.12. Eevee on Iris Xe is slow but works †. | Eevee/Cycles want a GPU | GPL | The only real 3D path. Heavy (about 300 MB), and VSE scripting is clunky. Keep it as an optional "3D shot" backend. |
| **Natron** † | Python / node graph | Node compositing | Effectively unmaintained | — | GPL | Skip. |
| **Three.js / WebGL → video** † | JS | Your own render loop seeked per frame | Headless Chrome, with WebGL through SwiftShader or ANGLE | Helps a lot | MIT | Usable inside an HTML renderer (HyperFrames supports Three.js) for 3D text and particles. |
| **gl-transitions** † | GLSL | Single `transition(uv)` fragment shaders | Run in WebGL or ffmpeg | GL | MIT (mostly) | About 90 ready-made transitions to vendor in as presets. |
| **theatre.js** † | JS | Keyframe sequence JSON plus studio UI | Browser | No | Apache-2.0 core | Its keyframe JSON is a useful model; the UI is not needed. |
| **Lottie** † | JSON (from After Effects) | Layers with keyframes | `lottie-web` in Chrome | No | MIT | Good for importing pre-made animated assets, such as stickers and lower thirds. |

## 2. Existing AI-agent video editing

**browser-use/video-use** (MIT, about 16k stars, mid-2026). This is the most relevant prior art.
- Its core rule is "the LLM never watches the video". The agent reads a roughly 12 KB packed transcript with word timestamps and speaker labels, e.g. `[002.52-005.36] S0 ...`.
- `timeline_view` makes a PNG for any time range: filmstrip, waveform, speaker track, word labels and candidate silence gaps. The agent calls it only at decision points.
- After rendering, it checks every cut boundary for visual jumps, audio pops and hidden subtitles, with at most 3 fix-and-rerender attempts.
- It applies 30 ms audio fades at cuts and burns in two-word uppercase captions.
- Overlays come from HyperFrames, Remotion, Manim or PIL, with one sub-agent per animation.
- Weakness: it depends on ElevenLabs Scribe, a paid cloud API, for transcription. Its EDL format is undocumented.

**CutAgent** (PyPI). An agent-first JSON EDL.
- A document is `version`, `inputs`, `operations[]` and `output`. Operations are `trim`, `split`, `concat`, `reorder`, `extract` and `fade`; `$N` refers to the output of operation N.
- Agent-facing commands: `capabilities` (returns a machine-readable schema), `validate` (dry run), and `probe`, `scenes` and `summarize`.
- Errors are structured, for example `TRIM_BEYOND_DURATION` comes with the valid maximum and a suggested next command. Exit codes are 0 success, 1 validation, 2 ffmpeg, 3 system.
- The error and validation design is worth copying directly.

**OpenMontage** (AGPL-3.0, trended in June 2026).
- The coding agent is the orchestrator. Workflow lives in YAML pipeline manifests plus Markdown "director" skills per stage: research → script → scene plan → assets → edit → compose.
- The render runtime (Remotion or HyperFrames) is locked into `edit_decisions`, and silently switching runtimes is not allowed.
- A pre-render check blocks rendering on high "slideshow risk", scored on 6 dimensions to catch "animated PowerPoint" output.
- The post-render review runs ffprobe, samples 4 frames, checks audio levels and subtitles, and hides the video if any check fails.
- Weaknesses: AGPL, so code can't be copied into an MIT plugin; heavy setup; noted Windows npm friction; needs a cloud LLM.

**digitalsamba/claude-code-video-toolkit** (MIT).
- Built on Remotion, with optional Blender driven by a JSON spec.
- Commands include `/video`, `/scene-review` (critiques a contact sheet), `/design` and `/brand`. `qc.py` checks loudness and checks that sound effects line up with movement.
- Uses cloud GPUs (Modal, RunPod) for TTS, images and music.
- The author's own caveat: the human stays "director, editor, and designer".

**Remotion's official skills** (`remotion-dev/skills`, installable as `/remotion-best-practices` and siblings). These show that a vendor-maintained skill pack is now the norm. HyperFrames ships one as well.

**claude-video-vision** (a "perception" plugin).
- ffmpeg pulls frames as base64 JPEGs with timestamps; defaults are `max_frames` 100 at 512 px, with fps chosen to fit the question.
- Audio is transcribed in parallel with whisper.cpp, openai-whisper or the Gemini/OpenAI APIs.
- Useful pattern for the plugin's "look at the source" tool.

**FFmpeg MCP servers** (`mcp-video` with 26 to 90 tools depending on version, `Kush36Agrawal/Video_Editor_MCP`, `wmeints/media-editor`).
- All are imperative one-operation-per-tool wrappers that need ffmpeg on PATH.
- The lesson: dozens of tiny tools leave no single editable source of truth, and an edit can't be diffed or re-rendered. A document plus a compiler is better.

**auto-editor**.
- Silence and motion cutting via `--edit audio:-19dB`.
- Exports to Premiere, Resolve, FCP, Shotcut and Kdenlive, plus its own JSON `.v3` multitrack timeline.
- Good as a dependency or reference for "jump-cut" mode; flags change often between versions.

**Research papers.**
- LAVE (IUI '24): plan-and-execute agent combined with direct manipulation.
- EditDuet (arXiv 2509.10761): an Editor and a Critic agent iterate over an NLE timeline. Also proposes LLM-as-judge scoring of structure, relevance, aesthetics and pacing.
- Prompt-driven agentic editing (arXiv 2509.16811): storyboard, then script, then edit plan.
- CutClaw (arXiv 2603.29664): multi-agent editing of hours of footage into short videos synced to music.
- Common thread: the timeline is the shared artifact, and a separate critic pass improves results.

**Descript, Opus Clip, Submagic.** I did not research their APIs this session. They are closed SaaS and don't fit a local open-source plugin.

**What worked across these projects:**
- Text-first perception: transcripts plus small images rather than raw frames.
- A single declarative EDL as the source of truth.
- Validating before rendering, and self-reviewing at cut boundaries.
- Separate sub-agents for motion graphics.
- Explicit quality rules such as "slideshow risk", loudness checks and audio fades at cuts.

**What went wrong:**
- Cloud dependencies (ElevenLabs, Modal).
- Hard requirement of ffmpeg on PATH, which is the most common Windows failure.
- Licenses: Remotion's terms and OpenMontage's AGPL.
- Undocumented EDL formats.
- MCP servers exposing too many tools.

## 3. DSL design lessons

- **Small vocabulary plus a deterministic validator** (Fowler, "DSLs enable reliable use of LLMs"):
  - Generate, validate, then repair from the error without a human.
  - Errors should be in domain terms ("clip 3 starts after the source ends at 12.4 s"), not stack traces.
  - Declarative intent beats mechanics.
  - The advantage only lasts while the DSL stays small.
- **LLMs handle JSON Schema best** (ConCodeEval, arXiv 2407.03387) of JSON, YAML, XML, Python and natural language.
- **Constrained custom syntax can be learned from the prompt alone.** The Anka paper (arXiv 2512.23214) reports near-native accuracy and fewer errors on complex tasks.
- **Failures trace to design choices, not random syntax slips.** "Where LLMs Fail with Visualization DSLs" (arXiv 2610.01873) tested 10 JSON visualization DSLs on 41 tasks and argues for structures that compose reliably over terse syntax. I could only read the summary; the PDF didn't render here.
- **Why Mermaid, SQL, OpenSCAD and LilyPond succeed †:** they are line-oriented, there is one obvious way to say each thing, they are heavily present in training data, errors are local and give line numbers, and output can be previewed instantly.
  - Mermaid's lesson is that a terse custom syntax works when it resembles something familiar.
  - OpenSCAD's lesson is that a pure functional description renders deterministically.
- **How edit decision lists represent time †:**
  - CMX3600 EDL: source in/out paired with record in/out timecodes; single track; very limited.
  - FCPXML: a spine of clips with connected clips (`lane`, `offset`) and rational times like `3003/30000s`.
  - OTIO: Track → Clip with `source_range` as RationalTime.
  - Shotstack: tracks are layers (first = top) holding clips with `start` and `length` in seconds.
  - Takeaway: use rational or frame-exact time internally, but let the agent write seconds, beats, word anchors (`at: word("subscribe")`) and relative positions (`after: prev`, `on: beat(16)`).
- **Letting the agent see its output:**
  - Contact sheets: ffmpeg `select` plus `tile` filters †.
  - The video-use style timeline PNG: filmstrip, waveform, words and silence gaps.
  - Single frames at cut boundaries and at the peak of each effect.
  - Waveform or spectrogram images: ffmpeg `showwavespic` †.
  - Numeric checks: loudness via ebur128, black or frozen frame detection, ffprobe duration and fps.
  - Low-resolution draft renders (HyperFrames has a draft flag).
  - Cap images per check and favour text summaries.
- **Suggested shape for this plugin:**
  - A YAML/JSON-compatible **declarative timeline document** with a published JSON Schema.
  - Track and clip model as in Shotstack and OTIO.
  - Effects, transitions and text as named presets with typed parameters.
  - Anchors to beats, words and scenes.
  - Optional terse "sugar" syntax compiled to the same AST.
  - Escape hatches: an HTML/GSAP clip and a raw ffmpeg filter, both validated.
  - Every error carries a code, a path such as `tracks[1].clips[3].start`, the valid range and a suggested fix (the CutAgent pattern).

## 4. Supporting tools on CPU and Iris Xe

- **Speech to text with word timestamps.**
  - faster-whisper: CTranslate2, `word_timestamps=True`. int8 on CPU is about 8× faster than openai/whisper fp32; one benchmark ran the small model in about 2 minutes against about 10.5 minutes for openai/whisper, but the audio length was not stated. Pip-installable on Python 3.12 †. Best default.
  - whisper.cpp: has a Vulkan backend (`-DGGML_VULKAN=1`) that could use Iris Xe. Prebuilt Windows binaries exist †.
  - stable-ts or WhisperX can refine timestamps. On a laptop CPU, use small or medium with int8.
- **Beat detection.**
  - librosa `beat_track`: easy, pure Python, adequate for pop and phonk.
  - madmom: more accurate (beat Beat This! on the GlobalTap benchmark), but **broken or stale on Python 3.12** (PyPI 0.16.1, needs a source build).
  - Beat This!: modern, PyTorch, also does downbeats. CPU works † but brings in torch.
  - aubio: very fast, lower accuracy (about 57 F-measure on GTZAN).
  - essentia: no Python 3.12 or Windows evidence found.
  - Recommendation: librosa (onsets plus beats) by default, Beat This! as an optional extra.
- **Scene detection.**
  - PySceneDetect (`AdaptiveDetector`): CPU-only and cheap, F1 about 0.89.
  - TransNetV2: more accurate (F1 about 0.97, handles gradual transitions), slower on CPU.
  - Use PySceneDetect by default.
- **Segmentation and matting †.**
  - rembg (U²-Net or BiRefNet via onnxruntime): roughly 0.5–2 s per image on CPU, fine for stills and thumbnails, slow for video.
  - RobustVideoMatting: designed for real-time on GPU; the ONNX version on CPU should manage a few fps at 512p, so person cut-outs for short clips are feasible.
  - SAM2: heavy; the tiny model on CPU takes seconds per frame. Optional only.
  - I found no benchmarks for these; numbers are estimates.
- **Depth.** Depth-Anything-V2-Small via ONNX or OpenVINO on an Intel CPU: OpenVINO plus INT8 is about 3× faster than baseline. Expect a few hundred ms per frame at about 518 px †. Fine for 2.5D parallax on short shots.
- **Frame interpolation.** rife-ncnn-vulkan is a portable binary with no CUDA or PyTorch and runs on any Vulkan GPU, including Iris Xe. I found no Iris Xe benchmark; expect a few fps at 1080p †. Good for smooth slow-motion and velocity edits.
- **ffmpeg itself.** Bundle it via `ffmpeg-static` (npm) or `imageio-ffmpeg` (pip). Confirm `drawtext`, `libass` and QSV support with `ffmpeg -filters` on the installed build.

## 5. Claude Code plugin structure (code.claude.com docs)

- **Layout:**
  - `.claude-plugin/plugin.json` (optional; only `name` is required, in kebab-case).
  - `skills/<name>/SKILL.md` (preferred over `commands/`), `commands/*.md`, `agents/*.md`.
  - `hooks/hooks.json`, which must have a top-level `"hooks"` wrapper.
  - `.mcp.json` for MCP servers, `.lsp.json` for LSP servers, `output-styles/`, `workflows/*.js`, `monitors/monitors.json`.
  - `bin/`: files here are added to the Bash tool's PATH, but claude.ai and Cowork won't install a plugin that has a top-level `bin/`.
  - A `CLAUDE.md` at the plugin root is not loaded.
- **Manifest fields:** `version` (pins users to that version), `description`, `author`, `license`, `keywords`, `dependencies` (other plugins), `engines.claude-code`, `userConfig` (typed prompts, `sensitive` values go to the credential store), `mcpServers` (inline, file, or `.mcpb` bundle), `hooks`, `skills` (adds to the default folder), `commands` and `agents` (replace the default folders).
- **Variables:**
  - `${CLAUDE_PLUGIN_ROOT}` is the install directory and **changes on update**.
  - `${CLAUDE_PLUGIN_DATA}` (`~/.claude/plugins/data/<id>/`) persists across updates. Put `node_modules`, Python venvs, models and ffmpeg there.
  - `${CLAUDE_PROJECT_DIR}` is the project root.
  - Variables resolve in hook commands, MCP `command`/`args`/`env`, and skill/agent Markdown bodies, but **not** in the Bash tool's environment.
  - On Windows, substituted paths use forward slashes.
- **Plugin name rules:** names may not start with `claude-` or `anthropic-`; using "claude" as a whole word only gives a warning. So `claude-video` is not allowed; use something like `reel`.
- **Validation:** `claude plugin validate ./plugin [--strict]`.
- **Distribution:**
  - `.claude-plugin/marketplace.json` at the repo root with `name`, `owner`, and `plugins[]` entries each having `name`, `source` and `description`.
  - `source` can be a `./path`, or an object of type `github`, `url`, `git-subdir`, `npm`, `archive` or `command`.
  - Users run `/plugin marketplace add bobblyionized/<repo>` then `/plugin install <name>@<marketplace>`.
  - Reserved marketplace names include `claude-code-plugins` and anything that impersonates an official marketplace.
- **Implication:** a single repo can hold both the marketplace and the plugin. A `SessionStart` hook or a `/setup` skill can install Node and Python dependencies into `${CLAUDE_PLUGIN_DATA}` on first run, and an MCP server or a CLI exposes `validate`, `render`, `preview` and `inspect`.

## Recommendation

Build a **declarative timeline document** with its own JSON Schema, written by the agent as YAML/JSON with an optional terse line syntax. Model it on Shotstack and OTIO tracks and clips, but with seconds, beat and word anchors, named effect, transition and text presets, and validated escape hatches. One **compiler/CLI** (Node, since Node 24 is present) validates it with domain-level structured errors in the CutAgent style, and renders through two backends:

1. **FFmpeg** (bundled `ffmpeg-static` or `imageio-ffmpeg`, QSV encoding on Iris Xe). It does cutting, speed ramps, colour, LUTs, zooms and shakes via filtergraph, audio ducking and fades, and captions with libass. It is fast, CPU-friendly and deterministic.
2. **Headless Chrome HTML/GSAP renderer** for titles, kinetic typography, motion graphics, Three.js 3D text and particles, and gl-transitions. Either adopt **HyperFrames** (Apache-2.0, agent-native, deterministic seek) as a dependency, or write a small HyperFrames-style seek-and-capture renderer if its Windows and ffmpeg-on-PATH assumptions get in the way. Each overlay renders to a transparent clip that FFmpeg composites.

Keep Blender optional for "real 3D" shots, and Manim optional for math. Do not make Remotion a core dependency: its proprietary license would pass obligations to every company user of a public plugin.

Copy the proven agent loop:
- Text-first perception: a faster-whisper transcript plus librosa beats plus PySceneDetect scenes, packed into a compact Markdown summary.
- A video-use style `timeline_view` PNG plus contact sheets for seeing.
- A pre-render lint (a slideshow-risk check, pacing against beats).
- A post-render QC pass: ffprobe, loudness, cut-boundary frames, at most 3 auto-fix attempts.

Package it as a plugin with skills (an editing-patterns library, one per style such as calm explainer or phonk/velocity 3D edit), a critic agent, an MCP server or `bin`-free CLI, and heavy dependencies installed into `${CLAUDE_PLUGIN_DATA}`. Use the MIT license.

## Sources
- https://www.remotion.dev/docs/license/faq
- https://github.com/remotion-dev/remotion/blob/main/LICENSE.md
- https://www.remotion.dev/docs/agents/skills
- https://www.remotion.dev/docs/gpu
- https://www.remotion.dev/docs/miscellaneous/chrome-headless-shell.md
- https://www.remotion.dev/docs/performance
- https://www.pkgpulse.com/guides/remotion-vs-motion-canvas-vs-revideo-programmatic-video-2026
- https://bestofjs.org/projects/revideo
- https://github.com/redotvideo/revideo
- https://awesome.ecosyste.ms/projects/github.com%2Fredotvideo%2Frevideo
- https://github.com/heygen-com/hyperframes
- https://hyperframes.heygen.com/guides/hyperframes-vs-remotion
- https://hyperframes.heygen.com/concepts/determinism
- https://hyperframes.heygen.com/guides/troubleshooting
- https://hyperframes.heygen.com/guides/rendering
- https://www.heygen.com/research/html-to-video
- https://github.com/mifi/editly
- https://raw.githubusercontent.com/mifi/editly/master/README.md
- https://zulko.github.io/moviepy/getting_started/updating_to_v2.html
- https://github.com/Zulko/moviepy
- https://docs.manim.community/en/stable/changelog/0.19.0-changelog.html
- https://docs.manim.community/en/stable/changelog/0.21.0-changelog.html
- https://shotstack.io/docs/api/
- https://shotstack.io/docs/guide/agents/conventions/
- https://creatomate.com/compare/shotstack-alternative
- https://pypi.org/project/bpy/
- https://docs.blender.org/api/4.0/info_advanced_blender_as_bpy.html
- https://www.npmjs.com/ffmpeg-static
- https://npmjs.com/package/@ffmpeg-installer/win32-x64
- https://gyan.dev/ffmpeg/builds
- https://github.com/browser-use/video-use
- https://pypi.org/project/cutagent/0.1.0/
- https://cdn.jsdelivr.net/gh/calesthio/OpenMontage@main/README.md
- https://cdn.jsdelivr.net/gh/digitalsamba/claude-code-video-toolkit@main/README.md
- https://github.com/jordanrendric/claude-video-vision
- https://pypi.org/project/mcp-video/1.3.0/
- https://github.com/Kush36Agrawal/Video_Editor_MCP
- https://github.com/wmeints/media-editor
- https://github.com/wyattblue/auto-editor
- https://arxiv.org/abs/2509.10761
- https://arxiv.org/html/2509.16811v1
- https://arxiv.org/html/2402.10294v1
- https://arxiv.org/html/2603.29664
- https://martinfowler.com/articles/llm-and-dsls.html
- https://arxiv.org/html/2512.23214v1
- https://arxiv.org/pdf/2407.03387v2
- https://arxiv.org/pdf/2610.01873
- https://arxiv.org/pdf/2410.03981
- https://github.com/SYSTRAN/faster-whisper
- https://github.com/ggml-org/whisper.cpp
- https://dev.to/jovan_chan_9500711396d4e6/faster-whisper-vs-whispercpp-vs-whisperx-2026-o29
- https://arxiv.org/pdf/2611.11137
- https://huggingface.co/papers/2407.21658.md
- https://arxiv.org/pdf/2111.00704
- https://groups.google.com/g/madmom-users/c/uDTvNLXYHbI
- https://pypi.org/pypi/madmom/
- https://docsearch.algolia.com/mcp/docs/repo/breakthrough/pyscenedetect
- https://arxiv.org/pdf/2508.11484
- https://arxiv.org/pdf/2501.03575
- https://pypi.org/project/transnetv2-pytorch/
- https://github.com/TNTwise/rife-ncnn-vulkan
- https://www.github.com/fabio-sim/Depth-Anything-ONNX
- https://medium.com/latinxinai/unleashing-depth-anything-v2-sota-monocular-depth-estimation-on-intel-cpu-with-openvino-and-nncf-ca2ad23bfc4e
- https://code.claude.com/docs/en/plugins-reference
- https://code.claude.com/docs/en/plugins/marketplace-reference.md
