# Procedural SFX research: synth recipes, pro techniques, engine choice, sound DSL

**How sure each number is.** Values marked **†** come from the sources listed at the end. Unmarked values are engineering defaults I filled in from general DSP knowledge, meant to be tuned. The shared web-search budget ran out partway through. Three things therefore have no web source: the recipes for zap, glitch, sparkle, crowd and metallic ring, the shutter DSP values, and the SFX-versus-music level offsets.

---

## 1. Synth recipes by effect family

Shared notation:
- **Noise colours:** W = white, P = pink, Br = brown.
- **Filters:** BP, LP and HP are band-pass, low-pass and high-pass. Use a TPT/SVF filter so sweeps are smooth.
- **Envelopes:** "exp" means an exponential curve. Linear sweeps sound cheap.
- **Level** is relative to the music's short-term loudness at that point.

| Effect | Recipe |
|---|---|
| **Whoosh / swoosh** | **Duration:** 0.25–0.5 s for fast cuts†, 1 s or more for big reveals†.<br>**L1 air:** P noise (smoother than W; if using W, roll off the top end)† → BP, Q 1.5–3. The centre rises then falls† (300 Hz → 3–5 kHz at the peak → 800 Hz).<br>**L2 body:** Br noise → LP 150 → 600 Hz, −8 dB.<br>**L3 (optional):** Doppler tone, a saw at 80–160 Hz bent +3 st on approach and −3 st after the peak†.<br>**Amp:** asymmetric swell. Attack is 60–70% of the length (exp), the release a fast 30–40%.<br>**Peak:** the loudest point lands on the cut†.<br>**Pan:** equal-power −0.8 → +0.8, centred at the peak†. Use independent L/R noise at 30% for width.<br>**Processing:** tanh saturation at 1–3 dB drive†. Reverb 0.3–0.6 s at 15% wet (trailer: 1.5–2.5 s)†. HP at 40 Hz.<br>**Level:** −6 to −10 dB. |
| **Riser / uplifter** | **Duration:** 1–2 beats for short risers, 4–8 bars for big builds†.<br>**L1:** W/P noise → HP/BP, cutoff 200 Hz → 10 kHz on an exp curve that speeds up into the last beat†.<br>**L2:** 5-voice saw stack (±15 ct), pitch +24 st (2 octaves)† on an exp curve.<br>**L3 (optional):** Shepard–Risset glissando (see the code note below this table).<br>**Amp:** exp swell that peaks just below the impact level†, then a hard cut at the drop frame. Trim the tail so it doesn't overlap the drop†.<br>**Width:** opens from 0 to 100% as it peaks†.<br>**Optional:** tempo-synced tremolo that speeds up from 1/8 to 1/32. A sidechain pump from the kick†.<br>**Processing:** reverb 2–4 s at 30%, plus a tempo-synced delay†. HP at 100–150 Hz to stay out of the bass, since full-range noise piles up below 100 Hz†.<br>**Layers:** 3–4 good layers, not 10†. |
| **Downlifter** | Mirror of the riser. Starts on beat 1 of the new section†.<br>**Cutoff:** 8 kHz → 200 Hz.<br>**Pitch:** −12 to −24 st over 1–2 s.<br>**Amp:** exp decay.<br>**Width:** narrows as it falls.<br>**Reverb:** long, 3 s. |
| **Impact / hit / boom** | All layers start on the same sample†.<br>**Transient:** a 2–8 ms noise burst plus an impulse, kept above 1 kHz†. HP at 1.5 kHz, decay 5–20 ms. Trim its tail so only the crack remains†.<br>**Body:** tom-like sine/triangle at 180 → 70 Hz plus BP noise at 400 Hz–1.2 kHz. Decay 150–400 ms, saturated†.<br>**Sub:** sine falling to a 30–60 Hz end pitch over 200–400 ms†, with a quick amp decay. Trailer version: 800 ms or more†. Tune the end pitch to the song's root†.<br>**Tail:** long dark reverb, 2–4 s, damped at 4 kHz, 25% wet. Apply it to the body only and keep the sub dry†.<br>**Bus:** compression at 2–4:1 with a 10–30 ms attack so the transient survives†. Optional OTT-style multiband compression†.<br>**HP:** at 25 Hz†. |
| **Sub drop / 808 drop** | **Source:** sine†.<br>**Pitch:** exp fall from +24 st (2 octaves)† to the key root over 0.3–1.5 s.<br>**Amp:** decay 1–2 s.<br>**Saturation:** soft, adding a 2nd/3rd harmonic so the drop reads on phones†.<br>**Stereo:** mono.<br>**Mix:** duck the song's own 808, or skip the drop if the song already drops. |
| **Phonk bass boom** | **Source:** sine at the root (30–60 Hz).<br>**Pitch:** starts +2–4 st above the root and settles in 20–50 ms. A deeper or slower drop becomes an audible "pew"†.<br>**Amp:** 0 attack, 50 ms hold, 0.6–1.5 s decay.<br>**Drive:** a parallel duplicate pushed hard (tanh at +18 dB or foldback) → LP 4 kHz, mixed under the clean sub†. Alternative: split at 120 Hz and drive only the top†.<br>**Glide:** 30–80 ms between notes†.<br>**Stereo:** mono below 120 Hz. |
| **Cowbell (808 / phonk)** | **Oscillators:** two square/pulse oscillators†.<br>– 587 / 845 Hz, ratio 1:1.44† (measured by Sound On Sound on the CR-8000).<br>– The 540 / 800 Hz pair from the brief: I recall these as the TR-808's nominal values. That fits the article's "two of the machine's six oscillators"†, but I did not verify the figures this session. Treat it as a valid, darker variant.<br>**Mix:** sum → BP. Use either ~850 Hz at Q ≈ 4.25 (hardware rebuild)† or 2.64 kHz at 12 dB/oct with slight resonance (emulation)†.<br>**Amp:** two stages: an abrupt initial drop† (~10 ms to 30%), then a tail of 200–600 ms.<br>**Phonk treatment:** transpose both oscillators together to play the melody. Add slight detune, distortion or saturation, and optional bitcrush†. Short plate reverb, 0.8 s at 15%. |
| **Reverse cymbal** | **Source:** six square oscillators at inharmonic 808-bank frequencies (~205, 304, 370, 523, 540, 800 Hz; from memory) → BP 3–10 kHz, + W noise → HP 6 kHz.<br>**Amp:** decay 1.5–3 s.<br>**Processing:** add reverb (2 s), then reverse the whole thing so it becomes a reversed reverb tail†.<br>**Placement:** the end lands hard on the cut. Duration about 1 bar. |
| **Glitch / stutter** | Works on the music buffer, synced to tempo.<br>**Stutter:** repeat 1/16 → 1/64 slices, accelerating, with 2–5 ms crossfades.<br>**Degrade:** per-slice random pitch ±12 st, bitcrush to 8–10 bits, sample-rate reduction to 8–11 kHz.<br>**Chirps:** 5–30 ms square bursts at random 1–8 kHz.<br>**Duration:** 100–500 ms. |
| **Tape stop / vinyl stop** | **Rate ramp:** playback rate 1 → 0 on the music (linear is the classic shape; exp also works)†. Pitch falls with the speed†.<br>**Filter:** LP sweep 18 kHz → 500 Hz as it slows†.<br>**Wobble:** 5 Hz at ±0.5%†.<br>**Duration:** 0.3–1.5 s. Vinyl stop is faster, 0.2–0.5 s, with crackle added.<br>**Tape start:** ramp 0 → 1, then crossfade back to the true playhead†. |
| **Record scratch** | **Playhead:** driven by a back-and-forth rate curve, cubic-interpolated: ±2–3× strokes of 60–150 ms each†.<br>**Timbre:** brightness rises with speed (RIAA EQ shift)†.<br>**Needle noise:** BP 1–4 kHz noise scaled by \|velocity\|.<br>**Gag version ("record scratch"):** one 150–250 ms backward stroke, then silence. |
| **Camera shutter** | **Anatomy:** click attack, mechanical body, tail length, room. Keep it dry and short; too much room is the classic failure†.<br>**Clicks:** two clicks 40–100 ms apart.<br>**Each click:** 1–3 ms impulse/noise → BP 3 kHz, Q 2, plus damped modes at 1.2, 2.7 and 4.5 kHz (decays 10–30 ms).<br>**Mirror slap:** 200 Hz thump of 20 ms.<br>**Total:** 120–200 ms. |
| **UI pop / tick** | **Pop:** sine chirp 400 → 1200 Hz in 20–40 ms, exp decay 60 ms, plus a 1 ms HP click.<br>**Tick:** 3 ms impulse → BP 4.5 kHz, Q 5, decay 15 ms.<br>**Variation:** randomise pitch ±1–2 st (game audio uses a 0.9–1.1 rate)†.<br>**Level:** −12 to −18 dB. |
| **Text swish** | **Source:** P noise → BP sweep 1 → 6 kHz, Q 2, HP at 500 Hz.<br>**Duration:** 120–250 ms.<br>**Pan:** follows the text's direction of motion.<br>**Typewriter:** per-letter ticks with ±10% variation. |
| **Braam** | **Core:** a low-brass stack† of 4–6 saw/pulse voices on root + octave + fifth (C1–C2), detuned ±8–15 ct. Give every layer a slightly different intonation†.<br>**Filter:** LP opens with amplitude, 300 Hz → 2 kHz, for the brass "blat".<br>**Amp:** attack 80–200 ms, sustain 2–4 s, release 1–2 s.<br>**Pitch:** a −1 st scoop into the note.<br>**Distortion:** drive automated upward across the sustain, then EQ and compress†. EQ each layer to avoid 100–300 Hz mud†.<br>**Extras:** sub sine. A timpani hit at the onset (impact recipe)†. Reverb 4–6 s at 30%. |
| **Heartbeat** | **Lub-dub pair**†:<br>– Lub: sine 80 → 50 Hz, attack 0–3 ms, decay 100 ms.<br>– Dub: ~20% higher, −5 dB, decay 70 ms, placed 150 ms after the lub.<br>**Filter:** LP at 150–200 Hz†.<br>**Tempo:** 60–100 BPM calm†, 140+ for tension.<br>**Variation:** timing jitter ±3%†.<br>**Space:** a little "inside the body" low resonance or reverb†. |
| **Electric zap** | **Source:** saw/square at 60–120 Hz. Pitch jittered by sample-and-hold noise at 30–80 Hz, ±50%.<br>**Crackle:** Poisson impulses at 200–800/s → HP 2 kHz.<br>**Processing:** ring-mod at 1–3 kHz, then hard clip/bitcrush.<br>**Amp:** gated bursts of 20–80 ms.<br>**Total:** 0.2–0.8 s. Farnell's book has an electricity practical (hum + sparks)†. |
| **Wind / air** | **Source:** Br+P noise → two BPs (300–800 Hz and 1.5–3 kHz), Q 3–8 for whistle.<br>**Motion:** cutoff and amp follow a random walk at 0.05–0.3 Hz (gusts). Independent L/R.<br>**Level:** −25 dB. |
| **Metallic ring** | **Modal synthesis:** 6–10 sine partials excited by a 2 ms noise burst.<br>**Ratios:** free bar 1, 2.756, 5.404, 8.933. For bells, use bell ratios.<br>**Decay:** higher partials die faster, T60 from 3 s down to 0.3 s.<br>**Beating:** detuned pairs at 1–3 Hz. |
| **Punch / snap** | **Punch:** sine 150 → 60 Hz over 40 ms, decay 120 ms, + noise LP 3 kHz decay 15 ms. Saturate and compress hard.<br>**Snap:** noise → BP 2.5 kHz, Q 3, decay 15–40 ms, + 1 ms impulse. Room 0.4 s. |
| **Zoom transition** | **Base:** the whoosh recipe, with BP rising 200 Hz → 6 kHz over the zoom (250–600 ms).<br>**Doppler:** +7 to +12 st into the cut, falling after it.<br>**Jet texture:** flanger/comb with delay swept 1 → 10 ms.<br>**Peak:** on the cut frame. |
| **Slow-mo "time slow"** | **On the music:** rate ramp 1 → 0.6 over 300 ms (or a pitch shift of −6 to −12 st).<br>**Filter:** LP 18 kHz → 1.5 kHz.<br>**Reverb:** swells to 3 s at 30%.<br>**Sub whomp:** sine 200 → 40 Hz.<br>**Exit:** a reverse "speed-up" whoosh. |
| **Sparkle / shimmer** | **Pings:** sine pings at 3–10 kHz, pitched to the song key's pentatonic (high octaves).<br>**Envelope:** decay 50–300 ms. Density 20–60/s, random pan ±0.9.<br>**Shimmer reverb:** octave-up pitch shift inside the feedback loop.<br>**Filter / level:** HP at 2 kHz. −15 to −20 dB. |
| **Crowd-ish ambience** | **Voices:** 30–100 "voices", each noise → two formant BPs (F1 300–800 Hz, F2 0.9–2.5 kHz), AM'd by random 3–6 Hz syllable envelopes.<br>**Bed:** P noise → LP 4 kHz.<br>**Cheer swell:** raise density and formant frequencies.<br>**Distance:** LP + reverb 2 s.<br>**Caveat:** this is the weakest family to synthesize. Keep it at −20 dB or lower. |
| **Rumble** | **Source:** Br noise → LP 100 Hz, + a 30–45 Hz sine with random AM at 0.5–3 Hz.<br>**Saturation:** light, so 80–200 Hz harmonics carry it on phones†.<br>**Amp:** swell over 1–4 s.<br>**Stereo:** mono below 100 Hz. Farnell has an explosions practical†. |

**Shepard–Risset code note.** Place oscillators at f0·2^(k + R·t) for each octave layer k. Weight each with a Gaussian over log-frequency distance from a fixed centre, with σ ≈ (number of octaves)/4†. Wrap layers at the edges† and regenerate them periodically to avoid tuning drift†.

---

## 2. Cheap versus pro

**Tells that make synthesized SFX sound cheap:**
- **Bare sources:** pure sine beeps; static unfiltered white noise with only a volume fade ("not a whoosh"†).
- **Bad curves:** linear sweeps and envelopes.
- **No structure:** no transient/body/tail split; a single layer.
- **Robotic repetition:** identical copies of the same sound.
- **Digital artifacts:** aliasing from naive oscillators or saturation; clicks from missing fades; DC offset; clipping.
- **No shared space:** dry SFX sitting over wet music.
- **Wrong level:** SFX at the wrong level against the music, or everything at the same level.
- **Conflicting pitch:** SFX in the wrong key, or a sub that fights the song's 808.
- **Timing:** a riser that peaks after the cut.
- **Overuse:** too many whooshes, one on every cut, and SFX longer than the shot.

**What pro sound design does instead:**
1. **Layer by role and frequency band.** Transient, body, sub and tail, split roughly at sub 20–80 Hz and body 80–500 Hz†. High-pass every layer that doesn't need low end†.
2. **Vary each instance from a seed.** Pitch ±0.5–2 st (a 0.9–1.1 rate)†, gain ±1.5 dB, start time ±5 ms, filter cutoff ±8%. Randomise timing, pitch and HP per layer†. Pitch-only variation can sound "chipmunk"†, so vary filter and envelope too. Keep a signature sound consistent where it should be recognisable†.
3. **Saturate for small speakers.** tanh or soft-clip with 4× oversampling, so bass reads on phones†.
4. **Glue with a shared reverb.** Put all SFX on one reverb bus using an IR synthesized from exponentially decaying filtered noise†. Get a frequency-dependent decay by giving each band its own T60. Velvet noise makes the convolution cheaper†. A bus compressor ties the layers together†.
5. **Duck the music under the SFX.** Use a sidechain: −2 to −4 dB for 100–250 ms under impacts, and duck the song's sub while the SFX sub plays†.
6. **Match key and tempo.** Detect the song's key (chroma analysis) and tune sub end pitches, cowbells, sparkles and braams to the root or scale†. Express durations in beats or bars and sync delays to tempo†.
7. **Align sound to picture.** Each SFX has an anchor: transient, peak or end.
   - Impacts: the transient sits on the cut sample (optionally ~1 frame early).
   - Risers: start = cut − duration, so the brightest point lands on beat 1†.
   - Whooshes: the peak lands on the cut†.
   - Swells use exp curves that speed up into the last beat†.
8. **Keep levels and the master under control.** Use a limiter on the SFX bus. Master at about −14 LUFS integrated and ≤ −1 dBTP (a common streaming reference; not sourced this session). Starting offsets: whooshes −6 to −10 dB, impacts on drops 0 to +2 LU momentary, ambience −20 dB or lower.
9. **Ration effects.** Set a density budget per bar, rotate families, and skip SFX where the song already has a hit.
10. **Render cleanly.** Print each SFX as a one-shot† with 1–2 ms edge fades, a DC blocker, and 48 kHz float32 output.

---

## 3. Engine options for offline, scriptable rendering

| Option | Windows install | Quality ceiling | Speed | How reliably an LLM writes it | License | Notes |
|---|---|---|---|---|---|---|
| **Python + numpy/scipy (+ numba)** | trivial (pip) | high, if we own vetted building blocks | fast with numba for per-sample filter sweeps | excellent | BSD | Same language as the analysis tools (librosa, pyloudnorm, matplotlib). `scipy.signal.fftconvolve` handles reverb. |
| **pedalboard (Spotify)** | pip wheels, Python 3.10–3.15† | high (JUCE-based) | very fast | excellent | **GPLv3**† | Has Convolution (takes a numpy IR)†, LadderFilter, Distortion (tanh), Compressor, Limiter, Delay, Chorus, Bitcrush and more†. No native parameter automation; process in chunks. |
| **DawDreamer (Faust inside)** | pip, x64 Python 3.11–3.14† | very high (Faust libraries) | fast | medium (Faust syntax is error-prone) | **GPLv3**† | Audio-rate automation†. Strong optional backend for advanced patches. |
| **@grame/faustwasm (Node)** | npm, Node 16+†, no native toolchain | very high | good (WASM) | medium | check (Faust libraries are mostly LGPL/STK) | Offline processor plus WavEncoder†. |
| **SuperCollider NRT** | installer; `scsynth -N score.osc _ out.wav …`†; Windows path quoting is a pain | very high | fast | medium-good | GPLv3 | SynthDefs must be embedded in the score†. Heavy dependency. |
| **Csound (ctcsound7)** | the Windows installer gives Csound 6; Csound 7 is harder† | very high | fast | medium (old syntax) | LGPL | Offline via `-o out.wav`†. |
| **pyo** | Python 3.12 wheels unverified | high | fast | medium | LGPL | Offline server mode; not verified this session. |
| **node-web-audio-api** (Rust Web Audio for Node, napi-rs)† | npm (prebuilt binaries likely; unverified) | medium-high (Biquad, Convolver, WaveShaper) | fast | excellent (Web Audio API) | BSD-3 | OfflineAudioContext is in the Rust crate†. Limited node set. |
| **Tone.js in headless Chromium** | heavy (Playwright plus a browser) | medium | ok | excellent | MIT | Too heavy for this use. |
| **Elementary offline-renderer** | npm, WASM, Node 18+† | high | good | low-medium (niche functional API) | MIT | No file I/O of its own; you write the WAV yourself†. |
| **glicol** | Rust/WASM | medium | good | poor (niche) | MIT | Skip. |
| **Custom Rust/C** | a toolchain on every install | highest | fastest | ok | ours | Premature for v1. |

**Recommendation:**
- **Core:** our own DSP kernel in Python. Use numpy/scipy, plus numba for the time-varying SVF filter, PolyBLEP oscillators, oversampled waveshapers, envelopes and delay-line Doppler. Convolution reverb runs on synthesized IRs via `fftconvolve`.
- **Licensing:** this keeps the plugin MIT/BSD-clean. pedalboard and DawDreamer stay optional accelerators that would pull in GPLv3.
- **One language:** synthesis and verification share Python, so the agent gets one-call render → analyze loops.

---

## 4. Mini-language sketch and verifying sound without ears

The DSL compiles to a graph that only uses vetted building blocks, so the LLM can't write raw DSP bugs.

```
sound whoosh.fast {
  dur 0.45s | anchor peak at 62%          # anchor = the sample that aligns to the cut
  vary pitch ±1st, gain ±1.5db, time ±5ms, cutoff ±8%   # seeded per instance
  layer air  = noise(pink)
             | bandpass(f 300hz -> 4khz@62% -> 900hz, q 2, curve exp)
             | env(swell, a 62%, r 38%) | pan(-0.8 -> 0.8) | gain -3db
  layer body = noise(brown) | lowpass(150hz -> 600hz) | env(swell) | gain -9db
  layer dopp = saw(110hz) | pitch(+3st -> -3st @anchor) | lowpass 800hz | gain -14db
  bus  = sum | saturate(tanh, drive 2db, os 4x) | reverb(ir room(0.5s, damp 6khz), mix 15%) | hpf 40hz
}

sound impact.drop {
  key auto                                  # resolved from music analysis
  layer click = impulse + noise(white, 4ms) | hpf 1.5khz | env(a 0, d 12ms)
  layer body  = sine(180hz -> 70hz, 60ms, exp) | env(a 1ms, d 300ms) | saturate(drive 6db)
  layer sub   = sine(key.root*4 -> key.root, 300ms, exp) | env(a 0, d 900ms) | mono | dry
  bus = sum | comp(3:1, atk 20ms) | send(sfx_verb, 25%, only body) | hpf 25hz
}

# timeline usage
at cut(14)  play whoosh.fast  align anchor
at drop(1)  play riser.big    dur 2bars align end
at drop(1)  play impact.drop  align onset  duck music -3db 200ms
```

**Language features:**
- Units: hz, khz, st, db, ms, s, beats, bars, %.
- `->` means a sweep, with `@time` breakpoints and selectable curves.
- `key.root` and `bpm` are bound from analysis of the song.
- `vary` sets seeded per-instance randomisation.
- `anchor` / `align` tie an SFX to the timeline.
- Named shared buses: `sfx_verb`, plus ducking.
- A `preset` library holds the Section 1 recipes, each with an overridable parameter set.

**Verification without ears.** Every render emits a JSON report plus PNGs, which the agent can view directly.

**What the JSON report contains:**
- **Levels:** peak dBFS, true peak (4× oversampled or ffmpeg loudnorm†), and LUFS integrated / short-term max via pyloudnorm (BS.1770)†. Also crest factor, clip count, DC offset, and head/tail silence.
- **Timing:** onset times (librosa onset detection), the time of maximum short-term loudness (it must equal the anchor ±5 ms), and the attack rise time.
- **Spectrum:** spectral centroid trajectory (start/mid/end), rolloff, and flatness (noise versus tone). Energy share per band: sub <60 Hz, low 60–250 Hz, mid 250–2 kHz, high 2–8 kHz, air >8 kHz.
- **Pitch:** a pyin f0 track, to confirm sweeps like 120 → 40 Hz or that the end pitch matches the key root.
- **Stereo:** L/R correlation and width, and mono compatibility.

**Images:** a mel spectrogram, a waveform with anchor and onset markers, and a combined view of the music and SFX around the cut.

**Per-family target checks** (pass/fail with a fix hint):
- **Whoosh:** centroid rises then falls; peak at the anchor; flatness > 0.3.
- **Riser:** centroid and loudness rise monotonically; peak in the last 5%; < 5% of energy below 100 Hz.
- **Impact:** onset < 5 ms; crest > 12 dB; the sub band dominates the first 300 ms; the sub f0 ends on the key root.
- **Cowbell:** two spectral peaks with a ratio of 1.44–1.48.

**Mix linters:**
- An SFX's short-term loudness outside the target offset from the music at that moment.
- Identical renders reused (hash check).
- More SFX per bar than the density budget.
- SFX sub energy overlapping the song's 808.
- A riser peak that misses beat 1.

**Optional reference matching:** if the user supplies a reference edit, extract the same feature vectors from its audio and compare distances.

---

## Sources
- https://violetrecording.com/how-to-make-whoosh-sounds/
- https://violetrecording.com/how-to-make-impact-sounds/
- https://violetrecording.com/how-to-make-risers-and-sweeps/
- https://violetrecording.com/how-to-design-an-808/
- https://www.musicradar.com/tuition/tech/how-to-create-a-classic-pitched-riser-effect-618058
- https://attackmagazine.com/?p=97650
- https://www.soundonsound.com/techniques/synthesizing-cowbells-claves
- https://frisnit.com/?p=919
- https://hackaday.com/2022/05/12/how-the-roland-808-cowbell-worked
- https://oramics.github.io/synth-kit/literate/cowbell
- https://www.ableton.com/en/blog/learn-how-to-make-high-impact-sounds-for-movies-and-trailers/
- https://en.wikipedia.org/wiki/BRAAAM
- https://morphic.com/resources/sounds/braam-sound-effects
- https://www.edmprod.com/how-to-make-phonk/
- https://violetrecording.com/how-to-make-phonk/
- https://unison.audio/808-drum/
- https://pixflow.net/blog/sound-effects-layering
- https://morphic.com/resources/how-to/how-to-layer-sound-effects
- https://kvraudio.com/forum/viewtopic.php?p=7642574
- https://musicradar.com/how-to/how-to-create-a-classic-turntable-stop-effect-with-vengeance-sound-vps-tapestop
- https://www.soundonsound.com/techniques/tape-effects-reaper
- https://kvraudio.com/forum/viewtopic.php?p=3517436
- https://www.image-line.com/support/FLHelp/html/plugins/Wave%20Traveller.htm
- https://morphic.com/resources/sounds/camera-shutter-sound-effect
- https://soundcy.com/article/how-to-make-a-heartbeat-sound-on-a-synth
- https://www.siliconchip.com.au/Issue/SC/2021/January/MiniHeart%3A+A+Miniature+Heartbeat+Simulator
- https://wooters.github.io/miniDSP/shepard-tone.html
- https://vmagnin.github.io/forsynth/program/shepard_risset_glissando.html
- https://chuck.cs.princeton.edu/doc/examples/deep/shepard.ck
- https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical16.html
- https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical31.html
- https://gamedeveloper.com/audio/the-power-of-pitch-shifting
- https://itch.io/t/30552/dynamic-sound-effects
- https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10453434
- https://patents.google.com/patent/US7860256
- https://acris.aalto.fi/ws/portalfiles/portal/13412521/applsci_07_00483_v2.pdf
- https://arxiv.org/pdf/1412.6853
- https://github.com/DBraun/DawDreamer
- https://pypi.org/project/dawdreamer
- https://github.com/spotify/pedalboard
- https://spotify.github.io/pedalboard/reference/pedalboard.html
- https://github.com/Fr0stbyteR/faustwasm
- https://www.github.com/ircam-ismm/node-web-audio-api
- https://docs.rs/web-audio-api
- https://www.elementary.audio/docs/packages/offline-renderer
- https://docs.supercollider.online/Guides/Non-Realtime-Synthesis.html
- https://pypi.org/project/ctcsound7/
- https://libcsound.readthedocs.io/en/latest/introduction.html
- https://www.github.com/csteinmetz1/pyloudnorm
- https://pypi.org/project/lupy/
- https://github.com/chr15m/jsfxr

**Not covered:** the search budget ran out before I could check three things:
- pyo's Windows wheels.
- Whether node-web-audio-api ships a prebuilt Windows binary (its npm page returned 403).
- Published SFX-versus-music level conventions.

A follow-up search pass can confirm these.
