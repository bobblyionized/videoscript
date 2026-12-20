I've written the research brief below, but it rests on fewer sources than planned: the shared web-search budget ran out after the first 4 searches. I fetched the remaining sources directly from URLs I already knew.

Several things could not be checked in that time:
- **Audeosynth** (Liao et al., SIGGRAPH 2015), **V2Meow**, **VidMuse**, **MuseChat** and **LAVE**: I didn't read the first four at all. For LAVE I only saw a search-result summary (an 8-person user study, no quality numbers).
- **CPU speed of the tagging models**: every timing marked "estimate" is my own guess. None of the model pages I read gave CPU timings.

---

# Faster agent, better first drafts: research brief

## 1. Beat-sync and music-video algorithms

### A. Elastic bar/beat-to-shot assignment (BEAT, arXiv 2605.27067)
This is the best published template for a draft solver. It is a beam search over musical bars.

- **State:** (score, assignments, used shots, last shot). There is one beam per "next unassigned bar j". Beam width W=50.
- **Each step:** for each state, take the top M=20 candidate shots that haven't been used. Try spans of k=1..5 bars. Each choice moves the state from beam j to beam j+k.
- **Step score:** `score(i,j,k) = mean_{j'∈span} S[j',i] + 0.3·cos(v_last, v_i) + 0.5·(meanEnergy(span) − 0.15)`
  - The first term is how well shot i fits those bars.
  - The second is smoothness between neighbouring shots.
  - The third is the energy-adaptive cut bonus: loud passages favour short spans (fast cuts), quiet passages favour long holds.
- **Constraints:**
  - After a shot is used, every shot with embedding cosine > 0.80 to it is banned (stops near-duplicates).
  - A shot can span several bars only if its length ≥ 0.9 × the span's duration. That allows up to about 1.11× slow motion.
- **Result:** take the best complete path. It runs in under 1 s on one CPU core for about 60 bars × 1,500 shots.
- **Ablation:** compared with greedy one-to-one selection, Bar-DP improved aesthetic quality (4.26→4.35) and the overall LLM-judge score (5.94→6.23).

### B. Matching visual beats to music beats (MV-Crafter, after Davis & Agrawala's "Visual Rhythm and Beat")
Use this to choose the window inside a clip so that its motion hit lands on the musical accent.

1. **Optical flow:** Farnebäck flow per frame, run at low resolution.
2. **Directogram:** `D(i,θ) = Σ|F|`, the flow magnitude summed into 12 direction bins.
3. **Visual impact envelope:** `D_F = D(i) − D(i−1)`, then `u_v(i) = Σ_k max(D_F,0)`. This captures sudden changes in motion.
4. **Visual beats:** local maxima of u_v within a 0.125 s window that exceed the local mean by at least 10% of the global maximum.
5. **Match to music beats:** monotonic DP, `γ(i,j) = d(i,j) + min_{j'<j} γ(i−1,j')`, where `d = |normalised music onset − normalised visual impact| + |relative time difference|`.
6. **Optional time-warp:** stretch the clip between matched beat pairs. Their code is at abedavis/visbeat.

### C. Music analysis (CutClaw's structural audio parsing)
- **Keypoints:** the union of downbeats, pitch changes and spectral-energy changes, with duplicate peaks removed.
- **Sections:** an audio model splits the track into verse, chorus, drop and so on.
- **Ranking:** within each section, keypoints are scored by a weighted sum of cue strengths and only the strongest are kept.
- **Ablation:** replacing beat-aware segmentation with fixed-length segments dropped AV-harmony from 86.5 to 77.2.
- **Beat tracker:** use beat_this (MIT licence, ISMIR 2024, small models about 8 MB, outputs beats and downbeats).

### D. Classic DP formulation
The sports music-video paper (ICME 2006) and the FX Palo Alto patent US20030160944 both use DP that requires shot boundaries to sit on beat boundaries.

**Hungarian assignment** (scipy `linear_sum_assignment`, slots × windows) is useful only when order is free (a pure montage). It can't express smoothness or anti-repeat rules, so use it as a fallback.

### E. Scoring a candidate window (CutClaw editor + common practice)
`window_score = w1·aesthetic + w2·subject_presence + w3·concept_sim + w4·motion_match + w5·hit_alignment − w6·blur`

- CutClaw's editor slides a window of exactly the target length across the assigned scene and maximises aesthetic + protagonist-presence.
- Its reviewer rejects clips for:
  - overlapping a range already on the timeline;
  - cuts that are off the beat grid (aligned means within ≤ 0.1 s);
  - poor perceptual quality;
  - the protagonist covering too small a share of the frame.

### F. Highlight detection
UniVTG (MIT licence, CLIP-B/16 features) produces a per-clip saliency curve from a text query, in under 1 s for a 10-minute video on a GPU with less than 4 GB. Use it as an optional extra "highlight" term when a reference style is given. CPU support isn't documented, so it shouldn't be a hard dependency.

---

## 2. Proposed draft solver (`vs draft`)

**Input:** music, clips and style preset. **Output:** a complete DSL file, plus a sidecar listing alternatives for each slot.

1. **Analyse music once (cached by content hash).**
   - Beats and downbeats from beat_this.
   - Onset envelope and RMS energy per beat.
   - Sections, using a novelty curve plus labels.
   - Accent strength per beat (kick or snare from band-limited onsets).
2. **Analyse clips once (cached).** For each shot, sampled at 2–4 fps and 160–360p:
   - Shot boundaries (TransNetV2: F1 96.2 on BBC Planet Earth, MIT licence; PySceneDetect as fallback).
   - Motion energy from Farnebäck flow, and the visual-impact curve and peaks.
   - Blur (Laplacian variance), brightness, dominant colours.
   - CLIP embeddings for 3 keyframes, aesthetic score, and zero-shot tags.
   - Subject box (Florence-2 object detection), which also seeds the cutout step.
3. **Build the slot grid from the style preset.** A preset maps section energy to cut density. For phonk:

   | Section | Cut density |
   |---|---|
   | Drop | 1 beat, or ½ beat on accents |
   | Build | 2 beats |
   | Intro / quiet | 1–2 bars |

   The span length stays elastic: the BEAT-style energy bonus decides it rather than a fixed grid.
4. **Choose windows per slot.** For each slot and shot, slide a window of the slot's length and pick the offset whose strongest visual-impact peak lands on the slot's accent beat (± 2 frames). Keep the top-K per shot.
5. **Run the global beam search (Bar-DP).** Add these terms:
   - smoothness or deliberate contrast (style-dependent sign);
   - repeat ban (cosine > 0.8, and no overlapping source ranges);
   - minimum shot length ≥ 6 frames;
   - "hero shot" placement: the shot with the best aesthetic + subject score gets the first beat of the drop;
   - speed-ramp option when a shot is short of the span (0.9–1.11× automatic; slow motion only in quiet sections).
6. **Place effects by rule (the preset's rules).** These rules are my proposal, not from the papers.
   - Kick on a drop → zoom punch or shake.
   - Snare → flash or chromatic aberration.
   - Section boundary → transition.
   - Quiet-to-drop → speed ramp into the hit.
7. **Emit the result.**
   - Readable DSL with stable slot IDs, each annotated with a short reason (`# drop1 b3: hero, impact@+0.02s`).
   - `alts.json` with the top-3 alternatives per slot, so Claude can say "slot 14 → alt 2" without re-solving.
   - A scorecard: cuts on beat (%), repeats, blurry shots, shot-length histogram vs the preset.

Claude then refines taste (story arc, the choice of hero moments, effect restraint) instead of hand-placing 80 cuts. At BEAT's scale the solve takes about 1 s; analysis dominates the runtime.

---

## 3. Agent-efficiency tactics, ranked by impact

1. **Precomputed, cached analysis that Claude reads as text, never raw video.**
   - video-use packs all source material into about 12 KB of markdown and pulls a filmstrip PNG only at decision points. Their own comparison: about 45M tokens for naive frame-dumping versus about 12 KB plus a few PNGs.
   - VIVID (a harness that plugs into Claude Code and Codex) found, by ablation:

     | Component removed | Average score drop |
     |---|---|
     | On-demand inspection | −16.0 points |
     | Output review | −14.6 |
     | Evidence memory (observations keyed by media hash and timecode) | −10.8 |

     Full VIVID scored 58.6 vs 38.4 for plain Codex (+20.2). Claude Code with VIVID scored 55.1.
   - **Action:** one shot table (id, source, in/out, tags, motion, aesthetic, subject%) plus a music table (sections, bars, accents), invalidated by content hash.
2. **The draft solver produces the first cut, and Claude edits a diff.** This turns about 80 decisions into about 5–15 taste edits.
   - Edits should be slot-addressed and use stable IDs (`set s14.alt=2`, `nudge s14 +2f`, `fx s20 flash`), so Claude can use small Edit calls instead of rewriting the file.
3. **Compound tools.** One `apply` call should patch, validate, solve, render the affected contact sheet and return a concise scorecard.
   - Anthropic's tool guide: consolidate chained calls; offer a `response_format` of concise or detailed (72 vs 206 tokens in their example); return actionable errors with an example fix; keep defaults under Claude Code's 25k-token cap; paginate large outputs.
4. **Contact sheets sized to a token budget.** Claude charges ⌈w/28⌉×⌈h/28⌉ tokens per image.
   - A 4×4 grid of 320×180 thumbnails (1280×720) costs about 1,196 tokens, roughly 75 per shot.
   - One 1080p frame costs 1,560 tokens (standard tier) to 2,691 (high-resolution tier, Claude 4.7 and later).
   - Requests with more than 20 images face a stricter per-image size limit (keep each image ≤ 3,000 px).
   - **Rule:** per-slot grids at cut boundaries (last and first frame of each cut, as video-use does), at most about 6 images per review pass, and never full-resolution frames.
5. **Bounded critic loop, cheap checks first.**
   - Order: deterministic scorecard (beat offset, repeats, blur, black frames) → visual check by a Haiku subagent on grids → Opus judges only the taste questions.
   - Stop after 3 iterations (video-use's limit) or when the score improves by less than ε.
   - EditDuet: adding a critic cut the failure rate from 23.8% to 19.5%; with synthetic demonstrations it fell to 8.2%, with 89.8% coverage. Its GPT-4o judge agreed with human majority 80.6% of the time.
   - **Takeaway:** ship 3–5 worked examples (demonstrations) in the skill. They matter as much as the critic.
6. **Style presets and skeletons.** Phonk, AMV, calm-explainer and so on, each as a parameter set (cut density per energy level, effect rules, grade, typefaces). This removes most of the planning tokens.
7. **Prompt-cache-friendly ordering.** Put the stable skill, the DSL reference and the analysis tables first, and the changing timeline last.
8. **Parallel subagents only for independent work.** Use them for per-section effect passes, overlay or title generation (video-use does this), and cutout jobs. Don't split the global cut solve: Bar-DP's repeat ban and smoothness terms need the whole timeline.

**Published speed and cost data:**

| System | Speed / cost | Quality |
|---|---|---|
| EditDuet | about 2.6 min per sequence on 8×H100 | as above |
| VIVID | $3.16 per run with Claude Code + Fable 5 (non-Repurpose tasks); Claude Code token overhead +10.7%; limits of 200 iterations and 30 min | as above |
| CutClaw | no runtime reported; authors list high latency as a limitation | 77.6 visual quality, 70.0 instruction following, 86.5 AV harmony |

---

## 4. Fast clip tagging on CPU / Intel iGPU

Use a tiered pipeline. All timings below are my estimates for an 8-core desktop CPU; benchmark them in milestone 1.

| Tier | Model | Purpose | Estimated speed |
|---|---|---|---|
| 0 | OpenCV: Farnebäck at 160 px, Laplacian blur, luma/colour; TransNetV2 | motion, visual beats, quality, shot cuts | faster than real time |
| 1 | OpenCLIP ViT-B/32 or SigLIP2-base via ONNX Runtime / OpenVINO (INT8) | embeddings, zero-shot tags from a fixed vocabulary, concept similarity, repeat ban | about 15–40 ms per frame; 600 keyframes ≈ 10–25 s |
| 1b | LAION aesthetic MLP (Apache-2.0) on CLIP ViT-L/14 embeddings | aesthetic score | ViT-L is about 4× B/32 cost; run on 1 keyframe per shot |
| 2 | Florence-2-base (0.23B, MIT): `<CAPTION>`, `<OD>`, `<DENSE_REGION_CAPTION>` | captions plus subject boxes (seeds cutouts for people, anime and cars) | about 0.5–2 s per image fp32 |
| 3 | SmolVLM2-500M (81 tokens per 384² patch) or Moondream 0.5B/2B (Apache-2.0; caption, VQA, detect) | yes/no questions ("drifting left?", "night?") on ambiguous shots | about 2–6 s per query |

- **Zero-shot vocabulary for Tier 1:** subject {person, car, anime character, crowd, …} × action {drifting, running, …} × time {night, …} × light {neon, …} × camera {pan, static, …}.
- **MobileCLIP2:** fast (S2 image encoder 3.6 ms on an iPhone 12 Pro Max) and accurate, but its model weights are under Apple's research terms. Avoid it for an open-source default.
- **Recommendation:**
  - Tier 0 + 1 run on every shot automatically.
  - Florence-2-base runs on 1 keyframe per shot in the background (about 2–4 minutes for 200 shots).
  - Tier 3 runs only on demand.
  - **Cheaper high-quality alternative to Tier 2:** send one 4×4 contact sheet (about 1.2k tokens) to a Haiku subagent and get 16 shot captions back in one call. That likely beats Florence-2 on semantics for anime and phonk footage. Keep the local CLIP tier for retrieval and scoring, which needs embeddings anyway.

---

## Sources
- [BEAT / Bar-DP (arXiv 2605.27067, full text)](https://arxiv.org/html/2605.27067v2)
- [MV-Crafter (arXiv 2504.17267)](https://arxiv.org/html/2504.17267v1)
- [CutClaw (arXiv 2603.29664)](https://arxiv.org/html/2603.29664v1) · [CutClaw code](https://github.com/lyliefeng/CutClaw)
- [EditDuet (arXiv 2509.10761)](https://arxiv.org/html/2509.10761v1)
- [VIVID: A Visual Harness for Agentic Video Editing (arXiv 2611.20688)](https://arxiv.org/html/2611.20688)
- [Auto-Director (arXiv 2610.28346)](https://arxiv.org/abs/2610.28346)
- [LAVE (arXiv 2402.10294)](https://arxiv.org/abs/2402.10294v1)
- [Fully and Semi-Automatic Music Sports Video Composition (ICME 2006)](https://www.cecs.uci.edu/~papers/icme06/pdfs/0001897.pdf)
- [US20030160944A1: Method for automatically producing music videos](https://patents.google.com/patent/US20030160944A1/en)
- [Visual Rhythm and Beat (Davis & Agrawala)](https://abedavis.com/visualbeat/)
- [browser-use/video-use](https://github.com/browser-use/video-use)
- [Anthropic: Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents)
- [Claude Vision docs (image token formula and limits)](https://platform.claude.com/docs/en/build-with-claude/vision)
- [beat_this](https://github.com/CPJKU/beat_this) · [TransNetV2](https://github.com/soCzech/TransNetV2) · [UniVTG](https://github.com/showlab/UniVTG)
- [LAION improved aesthetic predictor](https://github.com/christophschuhmann/improved-aesthetic-predictor) · [MobileCLIP](https://github.com/apple/ml-mobileclip)
- [Florence-2-base](https://huggingface.co/microsoft/Florence-2-base) · [Florence-2 ONNX](https://huggingface.co/onnx-community/Florence-2-base-ft)
- [SmolVLM](https://huggingface.co/blog/smolvlm) · [SmolVLM2](https://huggingface.co/blog/smolvlm2) · [Moondream](https://github.com/vikhyat/moondream)
