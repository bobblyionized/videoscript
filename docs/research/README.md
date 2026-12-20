# Research behind Videoscript

Twenty reports from two rounds of research agents. They are the raw material for the pattern library, the presets, and the lint rules.

## How to read them

- Each report says where its numbers come from. A value with a source marker was found on a page the agent read. A value without one is a common practitioner default.
- Round 2 ran into a shared web-search limit, so more of its values are unsourced. Those reports say so at the top.
- **No unsourced value becomes a locked preset default without a check.** A verification pass re-sources them, or they are tuned by eye against real edits. Results go in `verification/`.
- The reports are kept as written. Corrections go in `verification/`, not into the reports.

## Round 1: what editing is made of

| Report | Covers |
|---|---|
| [01 Cuts, transitions, camera motion](round1/01-cuts-transitions-camera.md) | 119 patterns from hard cuts to phonk hit stacks, with rules of thumb |
| [02 Text, captions, motion graphics](round1/02-text-captions-motion-graphics.md) | 120 patterns, caption styles, safe zones, reading speeds |
| [03 Hooks, retention, pacing](round1/03-hooks-retention-pacing.md) | Hooks, structure, cut-level technique, 9 end-to-end recipes |
| [04 Music edits: phonk, AMV, velocity](round1/04-music-edits-phonk-amv.md) | 102 patterns, how music structure maps to visual intensity |
| [05 Color, VFX, compositing, 3D](round1/05-color-vfx-compositing-3d.md) | 72 patterns, 15 look presets, performance on integrated graphics |
| [06 Audio and calm formats](round1/06-audio-and-calm-formats.md) | Loudness, ducking, SFX vocabulary, explainer and documentary patterns |
| [07 Prior art](round1/07-prior-art-code-video-tools.md) | Code-to-video tools, agent video editors, DSL lessons, plugin structure |
| [08 Procedural SFX synthesis](round1/08-procedural-sfx-synthesis.md) | Synth recipes for 25 SFX families, what makes SFX sound cheap or pro |
| [09 AI-slop tells and review rubric](round1/09-ai-slop-tells-and-rubric.md) | Visual, audio and editorial tells, community judging criteria, the 18-item rubric |
| [10 Claude Code channels, hooks, packaging](round1/10-claude-code-channels-hooks-packaging.md) | How the editor can talk to Claude; plugin layout |

## Round 2: language, speed, and a deeper toolkit

| Report | Covers |
|---|---|
| [01 Language features](round2/01-language-features.md) | 30 ranked features, authoring tactics for an LLM, incremental compile design |
| [02 Render performance](round2/02-render-performance.md) | Decode, export, headless GPU, segment caching, shader cost |
| [03 Draft solver and agent efficiency](round2/03-draft-solver-agent-efficiency.md) | Beat-to-shot assignment algorithms, tool design, clip tagging |
| [04 Rebuilding paid plugins](round2/04-plugin-effects-rebuild.md) | Sapphire, Trapcode, Deep Glow, Saber, RSMB, Twixtor and more, as algorithms |
| [05 App effect lists and trends](round2/05-app-effects-and-trends.md) | CapCut, Alight Motion, Premiere, Resolve, Final Cut; 2025-26 trend formats |
| [06 Easing, keyframing, masking](round2/06-easing-keyframing-masking.md) | Curves with exact values, expressions, motion blur, the easing preset table |
| [07 Genre recipes](round2/07-genre-recipes.md) | Trailers, gaming, commentary, meme, cinematic, lyric, sports, anime, 3D, clips, ads |
| [08 Sound, round 2](round2/08-sound-round2.md) | Mix levels for music edits, 18 more SFX recipes, synth speed, audio models |
| [09 Community critiques and upload settings](round2/09-community-critiques-upload.md) | Critique phrases as measurable rules, platform export settings |
| [10 Advanced techniques](round2/10-advanced-techniques.md) | 43 VFX techniques translated to engine primitives |

## Baseline references

[The five motion graphics references](references/README.md) that set the bar, broken down scene by scene with the engine capabilities each one needs.

## Round 3: motion graphics

| Report | Covers |
|---|---|
| [01 Motion design craft and storyboards](round3/01-motion-design-craft-and-storyboards.md) | Storyboard and styleframe workflow, layout rules, timing, kinetic type, a reviewer's checklist |
| [02 Reference style techniques](round3/02-reference-style-techniques.md) | How the collage scramble, 3D type, silhouette pop-art and product card looks are built |
| [03 Motion graphics primitives](round3/03-motion-graphics-primitives.md) | What a motion graphics language needs, text layout and vector rendering choices, layout helpers |

## Verification

[A pass over unsourced claims](verification/README.md), with corrections applied to the design.
