# Videoscript sound environment, round 2: research brief

Three gaps in coverage:
- **Search ran out early.** The shared WebSearch budget hit its limit after 5 searches, so I couldn't search old.reddit threads in r/sounddesign, r/edmproduction or r/AfterEffects. The rest comes from pages I fetched directly, plus standard DSP and production practice.
- **Labels.** **[src]** means a source I fetched says it. **[practice]** means common producer or editor convention, or a default I designed, and has no citation.
- **The SFX recipes in section 2 are designs, not sourced.** They are in the style of Farnell's *Designing Sound*. That book's page returned 403, so its chapter list is unconfirmed.

---

## 1. Mix conventions and edit-audio culture

### Levels for music edits, where the song leads and there is no dialogue

Published guides are written for videos with dialogue:
- Music sits 18–22 dB under dialogue **[src: Storyblocks/Descript roundup]**.
- SFX sit around −10 to −20 dB, with peaks up to −8 dB (WeVideo) **[src]**.
- Music and footsteps sit near −20 dB; hits and cracks sit between −20 and −10 dB, with peaks going higher (Krotos) **[src]**.
- Platform delivery is about −14 LUFS integrated **[src]**.
- On VOD, keep bus limiting to about 2 dB of gain reduction **[src: iZotope]**.

In a phonk or AMV edit the song takes dialogue's place. Recommended defaults for the mixer **[practice/derived]**:

| Layer | Target (momentary or short-term, against the song) | Notes |
|---|---|---|
| Song bed | about −14 LUFS short-term at the drop | Loudest element. Never duck it more than 4 dB. |
| Drop or hero impact (boom, vine boom) | 0 to −2 LU against the song, peak ≤ −1 dBTP | Duck the song 3–4 dB: attack 1–3 ms, release 150–250 ms. |
| Accent hits (flash, punch, glass) | −4 to −8 LU | Duck the song 1–2 dB, or carve it with EQ. |
| Whooshes, swooshes | −8 to −12 LU | High-pass at 150–250 Hz so they don't fight the 808. |
| Texture (sparkle, UI, risers under music) | −12 to −18 LU | Low-pass the riser in the last beat so the drop hits clean. |

- **Carve, don't just duck.** Give the SFX its own band in the song: a dynamic EQ cut of 2–4 dB at 1–4 kHz for crack and whoosh layers (iZotope cuts music at 1–4 kHz for voiceover) **[src]**, and at 50–80 Hz for sub booms.
- **Peaks.** Final pass is two-pass loudnorm to −14 LUFS with a −1 dBTP true-peak ceiling. 808-heavy phonk already sits hot (−8 to −6 LUFS masters), so normalizing pulls it down. Give SFX their headroom before the final limiter.

### The gap before the drop [practice]

- **Gap length.** Use ½ beat, 1 beat or 2 beats of near-silence. At 140 BPM a beat is 429 ms; at 160 BPM it is 375 ms. One beat is the default. A 2-beat gap is a stronger "breath." Use a full bar only for a big reveal.
- **What the gap contains.**
  - Hard mute, or a reverb or delay tail only (the song's own reverb, frozen).
  - Optionally a vocal tag or "sniff," or one whoosh that ends exactly on the downbeat.
  - A reverse cymbal or reverse reverb whose peak lands within ±5 ms of the drop.
- **Filtering into the gap, over the last 4–8 bars.**
  - High-pass sweep from 20 Hz to 300–800 Hz.
  - Or an "underwater" low-pass from 20 kHz down to 400–800 Hz.
  - Restore the filter instantly on the drop, never on a ramp.
- **Other build elements.**
  - Snare roll: ¼ → ⅛ → 1/16 → 1/32 notes over the last 4 bars.
  - Riser pitch: +12 semitones across the build.
  - Overall level: dip 1–3 dB before the drop so it feels louder.
- **The visual mirror.** Go to black or freeze-frame for the gap, then flash or cut on the downbeat frame.

### Edit audios: how editors cut and remix songs

- **Sped-up and nightcore.** Speed up 25–35%. Pitch rises with speed: at +35%, C4 at 261.63 Hz becomes 353.19 Hz, about +5.2 semitones **[src: Wikipedia]**. Edit-audio TikToks usually run 1.15–1.30×.
  - Implement with ffmpeg `asetrate=SR*k,aresample=SR`, which shifts pitch and tempo together.
  - `atempo` changes tempo only.
  - `rubberband` gives pitch-preserving changes with formant control and is better on vocals.
- **Slowed + reverb.** Speed 0.80–0.88× with pitch following. Reverb: large hall, 25–50% wet, 20–40 ms pre-delay, 3–6 s decay, high-cut at 6–8 kHz. Optional low-pass at 10–12 kHz and a few dB of extra bass **[practice]**.
- **Cutting to length.**
  - Cut on bar lines only, with 5–20 ms crossfades on zero crossings.
  - Typical cuts are 15 s, 30 s and 60 s. Start on the hook or the last 2–4 bars of the build so the drop lands at 3–6 s.
  - At 140 BPM, 8 bars is 13.7 s and 16 bars is 27.4 s. Snap to the nearest bar count rather than forcing an exact 15.000 s.
- **Remix moves.**
  - Loop the drop: repeat 4 or 8 bars, sometimes with the second pass an octave up or filtered.
  - Extend the intro: loop the first 2–4 bars, then add a riser.
  - Stutter the last beat before the drop: 1/8 → 1/16 repeats, with a pitch ramp of +1 to +12 semitones.
  - Tape-stop for endings: pitch and speed fall to 0 over 300–800 ms.
  - "Bass boosted": low shelf +4–8 dB at 60 Hz, plus soft clip.
- **Phonk specifics.** Drift-phonk signatures are distorted 808s, TR-808 cowbell melodies and Memphis vocal samples **[src: Wikipedia]**. Tempos usually sit around 120–160 BPM, sometimes counted in half time **[practice]**.

### Mapping audio to visuals [practice, plus the ITU sync threshold]

- **Split the signal into bands**, each with its own envelope follower (attack 5–10 ms, release 80–200 ms):
  - kick/sub, 40–120 Hz → scale pulse (1.00 → 1.04–1.08) and camera shake
  - snare/clap, 150–250 Hz body plus 2–5 kHz crack → flash, exposure or RGB split
  - hats/air, 6–12 kHz → grain, glow shimmer, small jitter
  - full-band RMS → slow global parameters such as zoom drift or blur
- **Detection.** Use spectral-flux onset detection with peak picking, snapped to the beat grid with ±30 ms tolerance. Keep the grid for structural cuts; use raw onsets for micro-accents.
- **Sync rule.** Visuals must never lag the audio. ITU-R BT.1359 puts detectability at about 45 ms with sound leading and about 125 ms with sound lagging. Put the visual hit on the frame that contains the onset, or one frame early. At 30 fps one frame is 33 ms.
- **Keep it legible.** Clamp mapped values and add hysteresis so a busy hat line doesn't strobe everything. Map at most 2–3 parameters per band.

---

## 2. New SFX families: synthesis recipes [designed, not sourced]

General rules:
- Units are ms, Hz and semitones (st).
- "Env" means attack/decay. Use exponential decays unless noted.
- Seed every random generator.
- To avoid an "AI" sameness, vary each instance by ±1–2 st in pitch, ±15% in decay and ±1 dB in level. Pick from 3–4 seeds in rotation.

| SFX | Layers and recipe | Processing |
|---|---|---|
| **Camera flash** | (1) Click: 1 sample impulse into a 3 kHz band-pass (Q 2), 2 ms. (2) Charge whine: sine 2→9 kHz exponential over 400–800 ms at −24 dB, played *before* the flash (optional). (3) Shutter: two noise bursts 25 ms apart, band-pass 2.5 kHz, env 1/15 ms. | Short room IR, 0.3 s, 10% wet |
| **Glass shatter** | (1) Impact: noise, high-pass 1 kHz, env 0/30 ms. (2) Shards: 40–120 grains over 600–1200 ms with Poisson-decaying density. Each grain is a sum of 3–5 sines at random 2.5–9 kHz with inharmonic ratios, env 0/20–80 ms, randomly panned. (3) Body: low thump at 150 Hz, 60 ms. | High-shelf +3 dB at 8 kHz; bright plate, 1.2 s |
| **Sword slash / anime cut** | (1) Swish: noise through a band-pass sweeping 600 → 4 kHz → 1.5 kHz over 150–250 ms, Q 4–8, env 30/150 ms, panned L→R. (2) Ring ("shing"): 3 inharmonic sines (≈2.1, 3.4 and 5.6 kHz) with 1–3 Hz vibrato, env 1/400–900 ms, starting at the slash midpoint. (3) Optional flesh hit: low-passed noise at 1.2 kHz, 40 ms. | Saturation on the ring; reverb 1.5 s, 20% |
| **Gunshot-style edit impact** | (1) Crack: noise plus 1-sample click, high-pass 1.5 kHz, env 0/8 ms, +6 dB. (2) Body: noise low-passed at 3 kHz, env 0/60 ms. (3) Thump: sine 120→45 Hz over 80 ms, env 0/150 ms. (4) Tail: low-passed noise at 800 Hz, env 0/600–1500 ms ("outdoor slap"), with an early echo at 80–200 ms, −10 dB. | Hard clip ×2; 2× oversample |
| **Anime swoosh** | Noise through a band-pass whose centre follows a ∩ curve, 400 → 2.5 kHz → 600 Hz over 200–350 ms, Q 3. Doppler: sine-pitch layer 1.2 kHz → 700 Hz at −18 dB. Pan sweep plus a Haas delay of 10–20 ms. | Ping-pong delay, 1/16 note, 15% |
| **Sparkle / twinkle** | 6–12 short sine pings (env 0/80–200 ms) on random pentatonic notes at 2–6 kHz, spaced 30–60 ms apart. Add FM shimmer (ratio 3.5, index 1 → 0). Optional high-passed noise "glitter" at 7 kHz, −20 dB. | Long shimmer reverb, 3–4 s, 35% wet, +12 st shimmer |
| **Impact frame (anime freeze-hit)** | (1) Sub boom: sine 90→35 Hz over 250 ms, env 0/900 ms. (2) Crack: noise high-passed at 2 kHz, 5 ms. (3) Reverse swell *into* the frame: reversed noise-plate tail, 300–500 ms. (4) Optional bitcrush stutter: 3 repeats of 25 ms. | Duck the song 3–4 dB; tape-stop the song if the visual freezes |
| **Notification / phone** | "Tri-tone": 3 sines with a soft triangle (marimba-like) tone, notes on a major triad, 90 ms each, env 2/150 ms. Vibrate: 170 Hz square into a 400 Hz low-pass, 400 ms on / 200 ms off, amplitude-modulated at 25 Hz. | Small "phone speaker" EQ: band-pass 600 Hz–7 kHz |
| **Magic / power-up** | (1) Rising chord: 3–5 detuned saws, ±12 cents, gliding up +12 st over 1–2 s. (2) Filter sweep 300 → 6 kHz, resonance 0.6. (3) Shimmer grains (as in sparkle). (4) Release hit: noise-plate burst at the end. | Chorus; 4 s reverb, 30% wet |
| **Footsteps** | Heel then toe, 40–70 ms apart. Heel: noise low-passed at 900 Hz, env 0/50 ms, plus a 90 Hz sine thump, 40 ms. Toe: noise band-passed at 2 kHz, env 0/30 ms. Surface sets the filter centres: concrete is brighter, grass is noise high-passed at 3 kHz with crackle. Step interval matches the beat or the visual walk rate. | Space IR matched to the scene |
| **Crowd cheer** | 30–80 "voices": each is pink noise into 2 formant band-passes (≈700 Hz and 1.2 kHz, for an "ahh"), randomly pitch-modulated, with staggered onsets over 300 ms. Hold, then decay over 2–3 s. Add whistles (sine 2–3 kHz with vibrato) and claps (noise bursts band-passed at 1.5 kHz, Poisson at 15–30/s). | Big hall IR; stereo-widen |
| **Engine rev** (car edits) | Firing rate = rpm/60 × cylinders/2 (4-stroke V8 at 6000 rpm = 400 Hz). Pulse train at the firing rate → resonators at 200, 600 and 1.5 kHz → waveshaper. Add 2nd and 4th harmonics plus intake noise (band-passed at 1 kHz, modulated by throttle). Rev curve: rpm 1000 → 7000 over 0.8–1.5 s, overshoot 5%, then fall. Gear shift: 80 ms dip, then rpm drops 30%. | Tube saturation; exhaust "pop" = noise burst + 60 Hz thump on lift-off |
| **Tire screech** | Noise into 2–3 narrow band-passes (Q 15–30) at 1.8, 2.6 and 3.4 kHz, with centres wobbling ±5% at 6–12 Hz (stick-slip), plus amplitude modulation at 30–60 Hz. Env 50/hold/300 ms. Rough-asphalt layer: noise high-passed at 4 kHz, −15 dB. | Light distortion; outdoor slap echo |
| **Bass "womp"** | Saw plus sub sine, with a low-pass swept by an LFO at a 1/8 or 1/16 synced rate from 150 Hz → 1.8 kHz → 150 Hz. Resonance 0.5. Pitch follows the song's root note (detect the key). | Over-drive into a 30 Hz high-pass; sidechain from the kick |
| **Vine boom / "bruh" stinger** | Boom: sine 80→40 Hz over 300 ms, env 2/1200 ms, saturated, plus noise-thump transient (low-passed at 400 Hz, 30 ms). Large reverb, 2.5 s, 30% wet. The joke comes from silence: mute the song for 0.5–1 beat underneath. "Bruh": formant-filtered buzz (100 Hz pulse into 600/1000 Hz formants, glide −2 st), 350 ms. Better still, use the user's own sample. | Peak ≤ −1 dBTP; it may be the loudest moment |
| **Laser** | Sine or square sweeping 3 kHz → 200 Hz exponentially over 120–300 ms, with ring modulation at 30–80 Hz. Optional FM at ratio 1.5. Repeat 3× with −6 dB echoes for "pew pew." | Ping-pong delay; high-pass at 150 Hz |
| **Coin / pickup** | Square wave (12.5% pulse), note B5 for 80 ms then E6 for 400 ms, env 1/350 ms. Classic arcade feel; optionally bitcrush to 8-bit at 22 kHz. | Tiny room |
| **Explosion** | (1) Crack: noise, 10 ms. (2) Fireball: brown noise low-passed at 1.2 kHz → 300 Hz over 1 s, env 5/2500 ms, with random 4–8 Hz amplitude "rumble." (3) Sub: sine 60→28 Hz, env 0/1800 ms. (4) Debris: Poisson grains (gravel = band-passed noise at 2–5 kHz, 20 ms), density decaying over 2 s. Optional pre-suck: reversed low-passed noise, 200 ms. | Multiband soft-clip; IR 4 s; mono sub below 100 Hz |

---

## 3. Synthesis performance and live audition

### Making the Python DSP kernel fast

- **Numba.**
  - nopython (`@njit`) is the default from Numba 0.59. Explicit loops under `@njit` run about as fast as vectorized NumPy **[src]**.
  - `fastmath=True` roughly halved runtime in the docs example (35.2 → 17.8 ms). `parallel=True` with `prange` plus fastmath went from 9.81 → 5.37 ms **[src]**. SVML intrinsics are used if `intel-cmplr-lib-rt` is installed **[src]**.
  - Use `cache=True` so compiled kernels persist across runs; first-call JIT otherwise costs about 0.2–2 s per function **[practice]**.
  - Use `prange` across voices or grains, **not** across samples, because recursive filters are serial.
- **Filters with changing parameters** (sweeps, wobbles): a per-sample state-variable filter (Cytomic/Zavalishin "TPT" form) in numba is stable under fast modulation. Compute coefficients once per 16–32-sample sub-block when that is accurate enough.
- **Fixed filters:** design with `scipy.signal.butter(..., output='sos')` and apply with `sosfilt`, a compiled cascade of biquad sections. For blockwise or streamed work, carry `zi` between blocks.
- **Convolution reverb.** A 2–4 s IR at 48 kHz is 96k–192k taps, so always use FFT convolution.
  - `oaconvolve` is "generally much faster than fftconvolve when one array is much larger than the other," and can be slower when the two are similar in size **[src]**.
  - Rule of thumb: short SFX with a long IR → `fftconvolve` padded to `scipy.fft.next_fast_len`; a full song with an IR → `oaconvolve`.
  - Cache the FFT of each synthesized IR.
- **Numerics.**
  - Work in float32 throughout; use float64 only inside recursive filter state.
  - Oversample saturation and waveshaping 2–4× with `resample_poly` to avoid aliasing, which is a major source of the "cheap" sound.
  - Use `np.random.default_rng(seed)` for determinism.
- **Render cache.**
  - Key: `sha256(canonical_json(recipe) + seed + sr + KERNEL_VERSION)`.
  - Store as `.npy` or 32-bit float `.wav`/`.flac` in `.videoscript/cache/sfx/`.
  - Bump `KERNEL_VERSION` whenever DSP code changes.
  - Re-renders of unchanged SFX then cost nothing; only edited nodes re-synthesize.
- **Expected speed [estimate].** Numba per-sample loops do tens of millions of samples per second per core. A 2 s stereo SFX (192k samples) costs about 1–10 ms per stage, so a 6–10-stage recipe renders in under 100 ms.

### Live audition in the browser editor

1. **v1, recommended: Python is the only DSP.** The localhost server renders on demand (cached, under 100 ms) and the editor plays the returned buffer through Web Audio. With no second implementation, the two versions can't drift apart.
2. **Instant parameter scrubbing, if needed later.** Port *selected* primitives (oscillators, SVF, envelopes) to an AudioWorklet. `process()` runs per 128-frame render quantum; read `channel.length` rather than hardcoding 128. a-rate parameters give 128 values per block, k-rate give 1 **[src: MDN]**. Load WASM DSP into the worklet and preallocate buffers. Use the worklet only for rough previews; the final render always comes from Python.
3. **Single source for both: Faust.** `@grame/faustwasm` compiles Faust to WebAssembly Web Audio nodes, runs in **both Node and browsers**, and supports offline rendering **[src]**. On the Python side, Faust can run through DawDreamer (Python package with a Faust processor; Windows wheels unverified) or be compiled to C++ with a cffi wrapper. Rust is the other option: one crate compiled to WASM for the browser and to PyO3 for Python.
4. **Consistency gate (any route).** Keep a golden set of about 30 recipes and seeds. In CI, render each through both paths and compare: sample-level max-abs difference under 1e-4 where possible, otherwise log-mel spectral distance under a threshold plus loudness within 0.5 LU.

### Package checks (verified)

- **node-web-audio-api**
  - The README lists **prebuilt binaries for Windows x64 and Windows arm64**, plus macOS and Linux.
  - Built on the Rust crate `orottier/web-audio-api-rs` via napi-rs; license BSD-3-Clause.
  - One search summary said the npm page marks Windows x64 as having binaries but not as tested; the README I fetched has no tested column, so this is unconfirmed.
  - Its pages don't mention AudioWorklet or OfflineAudioContext, so check those in its tests before relying on them.
- **pyo**
  - pyo 1.1.0 (released Oct 9, 2026) ships **`cp312-cp312-win_amd64`**, along with cp311, cp313, cp314 and cp315 Windows x86-64 wheels.
  - pyo is LGPL-3 to my knowledge; I didn't confirm this on the page I fetched.
  - pyo is a real-time engine and isn't needed for offline numba rendering.

---

## 4. Automated "listening" with CPU-friendly audio models

| Model | Text↔audio? | Input | License | CPU notes |
|---|---|---|---|---|
| **LAION CLAP** (`laion/clap-htsat-unfused`, `larger_clap_general`) via HF `transformers` `ClapModel` | Yes, 512-dim joint space | 48 kHz, 10 s max; "fusion" checkpoints handle variable length | Repo CC0-1.0; HF weights Apache-2.0 | HF card has a CPU example. HTSAT-tiny audio encoder, est. about 0.1–0.5 s per clip on a modern CPU. Best default for scoring against text such as "deep cinematic impact." |
| **LAION music checkpoints** (`music_speech_audioset_…`) | Yes | 48 kHz | Same | Larger HTSAT-base, slower. Use for music or reference-edit similarity. |
| **MS CLAP** (`pip install msclap`, version `2023`, `use_cuda=False`) | Yes, plus captioning (`clapcap`) | not stated (verify) | MIT | Captioning lets the agent "hear" an SFX described in words. |
| **PANNs Cnn14** (`panns_inference`) | No; 527 AudioSet tags plus embedding | 32 kHz mono | Code MIT; weights CC-BY-4.0 per the LiteRT port | 80.8M params, 42.2 G multiply-adds per 10 s clip. A LiteRT phone port runs a 10 s clip in 0.22 s. Gives per-class probabilities such as Explosion, Gunshot, Glass, Whoosh and Cowbell, useful as a sanity check. |
| **BEATs** (`unilm/beats`) | No; audio-only, AS2M fine-tuned classifier | 16 kHz | Repo-root LICENSE (unilm is generally MIT; verify) | Strong tagger and embedding model; use as an alternative to PANNs. |

### Recommended scoring loop [practice]

1. Render K = 4–8 variants of a recipe with different parameters or seeds (cache-backed).
2. Score each variant on:
   - **CLAP** cosine against 3–5 paraphrased prompts ("a deep cinematic boom," "a heavy trailer impact"…). Use it only to rank within the batch; absolute cosines cluster around 0.2–0.5 and aren't reliable thresholds.
   - **PANNs** probability for the target AudioSet class, as a gate: reject if it lands under its expected class.
   - **Reference match** when the user gives an example: cosine on CLAP or PANNs embeddings, plus interpretable descriptors (attack time, T60 decay, spectral centroid, LUFS, low/high energy ratio, log-mel DTW distance).
3. Keep the top 1–2 variants. Report the numbers to Claude as a compact table, which the agent can act on directly ("centroid 2.1 kHz vs reference 3.4 kHz → brighten").

These models only approximate taste. Use them to filter out bad renders, and leave final selection to the user's notes.

---

## Sources
- [node-web-audio-api README v2.1.0](https://cdn.jsdelivr.net/npm/node-web-audio-api@2.1.0/README.md) · [npm page](https://www.npmjs.com/package/node-web-audio-api) · [GitHub ircam-ismm/node-web-audio-api](https://github.com/ircam-ismm/node-web-audio-api)
- [pyo on PyPI](https://pypi.org/project/pyo/)
- [LAION-AI/CLAP](https://github.com/LAION-AI/CLAP) · [laion/clap-htsat-unfused](https://huggingface.co/laion/clap-htsat-unfused) · [laion/clap-htsat-fused](https://huggingface.co/laion/clap-htsat-fused) · [laion/larger_clap_general](https://huggingface.co/laion/larger_clap_general) · [HF Transformers CLAP docs](https://huggingface.co/docs/transformers/model_doc/clap)
- [microsoft/CLAP (msclap)](https://github.com/microsoft/CLAP) · [microsoft/unilm BEATs](https://github.com/microsoft/unilm/tree/master/beats)
- [panns_inference](https://github.com/qiuqiangkong/panns_inference) · [PANNs paper](https://arxiv.org/pdf/1912.10211) · [PANNs CNN14 LiteRT](https://huggingface.co/litert-community/PANNs-CNN14-AudioSet-LiteRT) · [CNN audio tagging on constrained devices](https://arxiv.org/pdf/2509.14049)
- [Numba performance tips](https://numba.readthedocs.io/en/stable/user/performance-tips.html) · [scipy.signal.oaconvolve](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.oaconvolve.html)
- [MDN AudioWorkletProcessor.process](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor/process) · [Faust deploying (faustwasm)](https://faustdoc.grame.fr/manual/deploying/)
- [Krotos: balancing music and SFX](https://krotos.studio/blog/how-to-balance-music-and-sound-effects) · [iZotope: mixing audio for video pt. 4](https://www.izotope.com/en/learn/mixing-audio-for-video-part-4-mixing-techniques) · [Descript: audio levels for video](https://www.descript.com/blog/article/how-to-set-the-perfect-audio-levels-for-video) · [WeVideo: audio levels](https://wevideo.com/blog/how-to-set-audio-levels) · [Adorama: audio levels](https://www.adorama.com/alc/mastering-audio-levels/) · [Storyblocks: balancing audio](https://www.storyblocks.com/resources/tutorials/how-to-balance-audio-premiere-pro)
- [Wikipedia: Sped-up song / nightcore](https://en.wikipedia.org/wiki/Sped-up_song) · [Wikipedia: Phonk](https://en.wikipedia.org/wiki/Phonk)
- Cited from memory, not fetched this session: ITU-R BT.1359 (audio/video sync thresholds), and ffmpeg `asetrate`/`atempo`/`rubberband` (the filter-doc page was too long to reach those sections).
