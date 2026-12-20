# Audio, sound design and calm-format editing patterns

**How to read the provenance tags.** **[S]** means a fetched or searched source gave that number. **[RoT]** means a practitioner rule of thumb, or my own knowledge, that I did not check against a source this session. The parent should treat every [RoT] value as a sensible default, not a standard. Most published numbers come from vendor blogs and disagree with each other. TikTok, Instagram and Facebook publish no loudness spec.

## A. Loudness and levels (8)

| # | Pattern | What / when | Parameters | Implementation | Tags |
|---|---|---|---|---|---|
| 1 | YouTube master | YouTube turns loud audio down and never boosts quiet audio, so a quiet master stays quiet. | −14 LUFS integrated, −1 dBTP. The figure is observed; there is no official spec. [S] | Two-pass `loudnorm=I=-14:TP=-1:LRA=11`. Pass 1 uses `print_format=json`. Pass 2 feeds `measured_I/LRA/TP/thresh` and sets `linear=true`. Add `aresample=48000` afterwards, because loudnorm resamples internally to 192 kHz. | all |
| 2 | TikTok, Instagram and Facebook master | Adaptive xHE-AAC playback; no published target. | Treat about −14 LUFS and −1 dBTP as an estimate. [S] | Same as #1. | short-form |
| 3 | Podcast or audio-first master | Video podcasts and calm talk. | −16 LUFS stereo, −19 LUFS mono, −1 dBTP. [S] | `loudnorm=I=-16:TP=-1` | podcast, interview |
| 4 | Broadcast master | EBU R128 and ATSC A/85 delivery. | EBU: −23 LUFS ±0.5, −1 dBTP, LRA ≤20 LU. ATSC: −24 LKFS, −2 dBTP. Netflix: −27 LKFS measured on dialogue only, −2 dBTP. [S] | `loudnorm=I=-23:TP=-1` | doc, broadcast |
| 5 | Dialogue level | Voice is the anchor of the mix. | Peaks −6 to −12 dBFS, or −18 to −9 dB. [S] | Measure with the `ebur128` filter. Use `volume` to adjust. | all |
| 6 | Music level | Music sits behind the voice. | Under dialogue: −30 to −35 dB (Epidemic). Music-only sections: −18 to −22 dB. [S] | Gain envelope or ducking (#9). | all |
| 7 | SFX level | Effects add emphasis without clipping. | −10 to −20 dB, peaks up to −8 dB. [S] | Per-clip `volume`. | all |
| 8 | Ambience and room-tone bed | A constant floor so cuts never fall into digital silence. | About −45 to −55 dBFS. [RoT] Record at least 30 s of room tone per location. [S] | `aloop` plus `afade` at the edges. | doc, vlog, interview |

## B. Dynamics, cleanup and EQ (14)

| # | Pattern | What / when | Parameters | Implementation | Tags |
|---|---|---|---|---|---|
| 9 | Music ducking under voice (sidechain) | Music dips automatically while someone speaks. | 6–15 dB of reduction [S]. Attack 10–50 ms; too slow masks the first word [S]. Release 250–800 ms [S]. | `[vo]asplit[v1][sc];[music][sc]sidechaincompress=threshold=-30dB:ratio=8:attack=15:release=400[d];[v1][d]amix=inputs=2:normalize=0`. The `dB` suffix parses in ffmpeg double options. | all |
| 10 | Envelope ducking from VAD (preferred for an AI editor) | Deterministic and free of pumping, unlike #9. | Duck −12 dB. Ramp down 150–300 ms before speech starts and back up 400–800 ms after it ends. [RoT] | Get speech segments from silero-vad or Whisper, build a keyframed gain curve, then apply `volume='…':eval=frame` or render the curve in the engine. | all |
| 11 | Voice high-pass | Removes rumble and plosive energy. | 80 Hz; 80–120 Hz for higher voices. [S] | `highpass=f=80` (the default is 3000, so always set f). | VO |
| 12 | Mud cut | Removes boxy low-mids. | −2 to −3 dB at 200–300 Hz, Q about 1. Sources disagree on cut versus boost here. [S] | `equalizer=f=250:t=q:w=1:g=-2` | VO |
| 13 | Presence boost | Adds clarity and intelligibility. | +2 to +3 dB, somewhere in 2–6 kHz, typically 3–5 kHz. [S] | `equalizer=f=3500:t=q:w=1.2:g=2.5` | VO |
| 14 | Air shelf | Adds sheen to a dull microphone. | +1 to +2 dB above 10 kHz. [RoT] | `treble=g=1.5:f=10000` | VO |
| 15 | Voice compression | Evens out loud and quiet words. | Ratio 2–4:1, threshold for 3–6 dB of gain reduction, attack 5–15 ms, release 80–200 ms. [RoT] Sources gave no ratio. | `acompressor=threshold=-20dB:ratio=3:attack=10:release=120:makeup=3dB` (defaults are 20 ms / 250 ms / 2:1). | VO |
| 16 | De-esser | Tames harsh "s" sounds. Put it after the presence boost. [S] | Intensity 0.3–0.5. | `deesser=i=0.4:f=0.5` | VO |
| 17 | Noise reduction | Removes hiss and HVAC hum. | 10–15 dB of reduction, noise floor −40 to −50 dB. Overdoing it sounds "underwater". [RoT] | `afftdn=nr=12:nf=-45` or `anlmdn`. For stronger results use `arnndn` with an RNNoise model, or DeepFilterNet. | VO |
| 18 | Gate / expander | Drops room noise between phrases. | Threshold −45 dB, range −15 to −20 dB rather than a full mute. [RoT] | `agate=threshold=-45dB:range=-18dB:attack=5:release=150` | VO, interview |
| 19 | Breath attenuation | Keeps breathing natural without making it loud. | Turn breaths down 6–12 dB instead of cutting them. [RoT] | Detect breaths with VAD or low-energy gaps, then apply `volume`. | VO, essay |
| 20 | Stem separation | Isolates dialogue from music, or strips music out of a clip. | — | Demucs (`htdemucs`). | essay, doc |
| 21 | Speech leveler | Quick evening-out for rough sources. | — | `speechnorm=e=6:r=0.0001:l=1`, or `dynaudnorm=f=250:g=15` | tutorial, vlog |
| 22 | Final limiter | Catches stray peaks. | −1 dBTP. alimiter limits sample peak, so leave margin. | `alimiter=limit=-1.5dB`, with loudnorm last. | all |

## C. Cuts, fades and transitions (10)

| # | Pattern | What / when | Parameters | Implementation | Tags |
|---|---|---|---|---|---|
| 23 | Micro-fades | Every audio edit gets one, so cuts never click. | 5–10 ms. [RoT] | `afade=t=in:d=0.008` and `afade=t=out:st=...:d=0.008` | all |
| 24 | Dialogue crossfade | Joins two takes of speech. | 10–30 ms. [RoT] | `acrossfade=d=0.02:c1=tri:c2=tri` | VO, interview |
| 25 | Music crossfade | Moves between two cues. | 1–3 s, equal-power, landing on a downbeat. [RoT] | `acrossfade=d=2:c1=qsin:c2=qsin` | all |
| 26 | J-cut | The next scene's audio starts before its picture. | 3–12 frames for a quick line [S]; 6–12 frames at 30 fps [S]; 0.5–1 s for slow, cinematic pacing [S]. | Shift the audio in-point earlier than the video in-point. | doc, interview, vlog |
| 27 | L-cut | The current audio carries on over the next shot, often into B-roll. | 3–12 frames, up to several seconds over B-roll. [S] | Shift the audio out-point later than the video. | interview, doc |
| 28 | Ambience prelap / sound bridge | The next location's ambience fades in before the cut. | 0.5–1.5 s fade-in. [RoT] | `afade=t=in` | doc, vlog |
| 29 | Exponential fade over a breath cut | Smooths a jump where a breath was removed. [S] | Short, matched to the cut speed. | `afade=curve=exp` | VO |
| 30 | Fade to silence before a beat | A brief drop to quiet before something important. | 200–500 ms. [RoT] | `afade=t=out:curve=qsin` | essay, doc |
| 31 | End-of-video fade | Resolves the ending. | Music fade 2–4 s, or a hard "button" on the final downbeat (#46). [RoT] | `afade=t=out:st=T-3:d=3` | all |
| 32 | Silence and dead-air tightening | Removes pauses in a talking head or voiceover. | Keep 0.15–0.3 s of pause. Detect gaps over 0.4 s at about −35 to −40 dB. [RoT] auto-editor defaults: threshold 4%, margin 0.2 s. [RoT] | `silencedetect=n=-38dB:d=0.4` to get cut lists, or `silenceremove=stop_periods=-1:stop_duration=0.4:stop_threshold=-40dB:stop_silence=0.2`, or auto-editor. | talking head, tutorial |

## D. Sound-effects vocabulary (16)

| # | Pattern | What / when | Parameters | Implementation | Tags |
|---|---|---|---|---|---|
| 33 | Whoosh on a transition | Sells camera moves, pushes and slides. Layer two or three whooshes rather than relying on one. [S] | The peak lands on the cut frame and the tail starts 5–15 frames earlier. [RoT] | Place it at `cut_t - peak_offset`. Get the peak offset with `argmax(rms)`. | all |
| 34 | Riser before a reveal | Builds anticipation. [S] | 2–8 s, ending exactly on the reveal frame. [RoT] A reversed impact works as a riser. [S] | Align the clip end to the reveal; `areverse` turns an impact into a riser. | doc, hype |
| 35 | Impact / boom / sub-drop on a hit | Title cards, reveals, key stats. | A sub layer at 30–60 Hz plus a transient layer. EQ each layer separately to avoid clashes. [S] | Sum the layers. Can be preceded by #39. | all |
| 36 | Trailer trifecta | A transition built as riser, then whoosh, then impact, over an ambience bed. [S] | — | A macro that sequences the three clips. | doc intro, hype |
| 37 | Pop / swish on text | Text or a graphic appearing. | 50–150 ms, synced to the frame the text appears. [RoT] | Trigger on the element's in-time. | explainer, short |
| 38 | Click / tap on UI | Cursor clicks in a screen recording. | 30–80 ms, low level, about −20 dB. [RoT] | Trigger on click events from the cursor log. | tutorial |
| 39 | Silence before an impact ("suck-out") | Cut the ambience right before a big hit so the hit lands bigger. [S] | 100–500 ms gap. [RoT] | Mute or duck the bed just before the hit. | doc, hype |
| 40 | Record scratch plus freeze frame | A sudden stop, twist, or "yep, that's me" moment. [S] | 0.3–0.8 s. Music cuts hard on the scratch. | SFX plus freeze-frame plus a music hard-stop. | vlog, comedy, essay |
| 41 | Vinyl stop / tape stop | Interruption or a big twist. [S] | 0.5–1.5 s pitch-and-speed ramp down to zero. [RoT] | No single filter does it. Resample with a decaying playback rate in numpy, or use a stock SFX. | comedy, essay |
| 42 | Reverse cymbal | Swell into a downbeat or section change. | 1–2 s, ending on the downbeat. [RoT] | `areverse` on a cymbal hit. | music edits |
| 43 | Meme stingers (vine boom, "bruh") | Ironic shock or a reaction punchline. Keep the tail short so it doesn't mask the next line. [S] | — | One-shot SFX. | comedy, short |
| 44 | Muffle / low-pass | Underwater feel, a flashback, or "the music fades into the background" as the narrator cuts in. | Low-pass at 400–800 Hz, swept over 0.3–1 s. [RoT] | `lowpass=f=600`. Sweep it via an envelope, or crossfade dry into filtered. | essay, vlog, edits |
| 45 | Telephone / radio / archive voice | Quoted audio or historical clips. | Band-pass 300–3400 Hz, plus light distortion and crackle. [RoT] | `highpass=f=300,lowpass=f=3400` | doc, essay |
| 46 | Echo tail / reverb throw | The last word rings out before a cut or the end. | — | `aecho=0.8:0.6:350\|700:0.4\|0.2` (escape the `\|` appropriately for the shell). | essay, edits |
| 47 | Thematic foley for graphics | Paper rustle on collage pieces, pen scribble on highlights, camera shutter on photos, typewriter on quote text, map pin-drop. | Low level, synced to the element's in-time. [RoT] | An SFX library keyed by element type. | explainer, doc, Johnny Harris |
| 48 | Pan SFX to screen position | Spatial sense for on-screen motion. | Pan follows the object's x-position. Keep the voice mono and centred. [RoT] | `stereotools=balance_out=...` or a `pan` expression. | all |

## E. Music editing (10)

| # | Pattern | What / when | Parameters | Implementation | Tags |
|---|---|---|---|---|---|
| 49 | Cut on bar lines | Shortening or lengthening a song. | Cut on the "1" of a bar after a full phrase; loop 4- or 8-bar phrases. [S] | Get downbeats from madmom `DBNDownBeatTrackingProcessor` or beat_this (librosa has no downbeats). Join with a 10–30 ms crossfade. | all |
| 50 | Keep the sting / ending | Remove music from the middle and keep the true ending. [S] | — | Backtime it: put the song's end on the video's end and remove a middle phrase. | all |
| 51 | Double-beat check at seams | A loop point slightly off the bar makes the groove stumble. [S] | — | Assert the onset spacing across the seam is about one beat. | all |
| 52 | Last downbeat after the dialogue | The music resolves after the last line is spoken. [S] | — | A solver constraint in the edit. | all |
| 53 | Loop a bed | Extend an underscore. | Whole phrases only. | `aloop=loop=N:size=phrase_samples:start=...` | explainer, tutorial |
| 54 | Music drop-out for emphasis | Cut all music for a confrontational or important line. [S] | 0.2–0.5 s fade, or a hard cut on a beat. | Gain envelope. | doc, essay |
| 55 | Swell into the climax | The emotional peak. | Raise the music +3 to +6 dB over 2–4 s. [RoT] | Gain envelope. | doc, explainer |
| 56 | Section-change music switch | New chapter or new mood. | Change cues on a chapter card. [RoT] | Crossfade (#25) or hard cut plus impact. | essay, doc |
| 57 | Mood-per-scene selection | Calm explainer: light piano or ambient, about 70–100 BPM. Doc tension: drones and pulses. Vlog: upbeat indie or hip-hop, about 90–120 BPM. Lofi: 70–90 BPM. Tutorial: unobtrusive electronic. Reveal: risers into a drop. [RoT] | Sources gave no BPM numbers. | Tag the music library by mood, energy and BPM; select from the scene's tags. | all |
| 58 | Cut picture slightly before the beat | Cuts feel "on" the beat. | 1–2 frames early. This is a heuristic. [RoT] | Snap cut times to `beat_t - 1/fps`. | montage, vlog |

## F. Analysis tools (6)

| # | Pattern | Implementation |
|---|---|---|
| 59 | Beat and tempo | `librosa.beat.beat_track(y=y, sr=sr, units="time")` returns tempo and beat times; with no onsets it returns 0 BPM and an empty list [S]. Use `librosa.beat.plp` when tempo varies [S]. Alternatives: aubio (`aubio tempo`), essentia `RhythmExtractor2013`. |
| 60 | Onsets (hits and transients) | `librosa.onset.onset_detect(units="time")`, for SFX sync and cut points. |
| 61 | Song structure / the drop | `librosa.segment` or msaf; also look for jumps in the RMS envelope. |
| 62 | Word timestamps | faster-whisper `transcribe(word_timestamps=True, vad_filter=True)`. Whisper's native timestamps are unreliable [S], so use WhisperX forced alignment or stable-ts for accuracy [S]. |
| 63 | Filler-word removal | Find "um" and "uh" spans in the word timestamps, pad them, then cut. Review before cutting: "like" and "so" are often real words [S]. Tools: Filler-Cut, auto-editor for silences. |
| 64 | Audio-reactive visuals | Per-frame RMS uses `hop = sr/fps`. Bass band 20–150 Hz. Fast attack and slow release; bass needs the heaviest smoothing [S]. Map to `scale = 1 + k*bass` with k 0.2–0.5 [S], RMS to glow. Visualizers: ffmpeg `showwaves`, `showspectrum`, `avectorscope`. |

## G. Voiceover and TTS (5)

| # | Pattern | Parameters | Implementation |
|---|---|---|---|
| 65 | Narration pace | Explainers 130–150 WPM, docs 135–150, tutorials 130–145, animated 150–160, ads about 170 [S]. Runtime = words ÷ WPM × 60, not counting pauses [S]. | Script-length validator. |
| 66 | Pauses | 0.25–0.4 s between sentences, 0.8–1.5 s between sections or after a reveal. [RoT] | SSML `<break>` tags or inserted gaps. |
| 67 | TTS voiceover | Generate one sentence per clip so timing is controllable. Speed changes of 0.95–1.05× sound natural; past about 1.1× artifacts appear. [RoT] | ElevenLabs or OpenAI TTS (hosted), Kokoro or Piper (local). Use `atempo` or rubberband for pitch-preserving speed changes. |
| 68 | Voice timing drives picture | Kurzgesagt records the narration first and that recording sets the animation timing [S]. | Make the timeline VO-first: visuals bind to word timestamps. |
| 69 | Captions for calm formats | Sentence-level captions, 1–2 lines at the bottom. Netflix-style limits: about 42 characters per line and 17–20 characters per second; I recalled these and did not verify them. [RoT] | Chunk the Whisper words into lines. |

## H. Calm visual formats (25)

| # | Pattern | What / when | Parameters | Implementation | Tags |
|---|---|---|---|---|---|
| 70 | Explainer structure | Hook, then problem, then solution or how it works, then call to action. The solution gets the most time. [S] | For a 60 s video: hook 0–10 s, problem 10–15 s, solution 25–30 s, CTA 5–10 s; 140–160 words. [S] | Script template, then scene list. | explainer |
| 71 | B-roll covers the VO | Show what is being said, mask jump cuts, and reset viewer attention. [S] | 2–5 s per shot. Change the visual every 3–8 s in explainers, 5–15 s in docs. [RoT] | Match B-roll to VO keywords using word timestamps; cut on phrase boundaries. | explainer, doc |
| 72 | Shot handles | Leave stable footage before and after the action for clean edits. [S] | Several seconds. | Trim rules. | all |
| 73 | Ken Burns | Slow pan and zoom on photos and archival images. | Scale 100%→110–120% (up to 200%). Classic motion amount 0.2 (imgix). Ease in and out, or linear. [S] 5–10 s per photo. [RoT] | `scale=8000:-1,zoompan=z='min(zoom+0.0006,1.2)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=250:s=1920x1080`. Upscale first or the motion jitters. | doc, essay |
| 74 | 2.5D photo parallax | Archival photo with depth. | Foreground drifts 2–5% more than the background. [RoT] | Segment the subject, use Depth-Anything for depth, inpaint the background, move the layers separately. | doc, essay |
| 75 | Archival texture | Film or old-footage look. | Grain at low opacity, added last [S]. Vignette, slight desaturation, gate weave of 1–2 px. [RoT] | `noise=alls=12:allf=t+u,vignette=PI/5,curves=preset=vintage,eq=saturation=0.8`. Add projector SFX. | doc, essay, lofi |
| 76 | Archival juxtaposition | Don't use archive as "wallpaper"; pair cheerful footage against dark audio, and so on. [S] | — | Editorial rule for the AI. | doc |
| 77 | Map animation (Johnny Harris / Vox) | Zoom from globe to region, countries highlight, routes draw on, pins drop, all on paper texture. | Route draw 1–2 s; zooms 2–4 s with eased camera. [RoT] | AE + GEOlayers is the reference workflow [S]. In code: Natural Earth data with d3-geo or geopandas, line draw via stroke-dashoffset, Google Earth Studio for flights [S]. | explainer, doc |
| 78 | Shape-mask map reveal | A region is revealed by an animated shape, scaled to feel like a zoom-out. [S] | — | Animated mask path. | Johnny Harris |
| 79 | Paper collage (Vox style) | Kraft or cardboard background with torn-paper cut-outs. "Show, don't tell". [S] | Stepped, low-fps motion feels handmade. [RoT] | Texture plate plus cut-out PNGs plus drop shadow. | Vox, explainer |
| 80 | Highlighted article screenshot | Evidence for a claim. | Background dimmed or blurred. Yellow highlight at 40–60% opacity, multiply blend, sweeping across in 0.5–1 s in sync with the VO; slow push-in. [RoT] | Render in the compositor, with a pen-scribble SFX. | essay, Johnny Harris |
| 81 | Text on black | A quote, title or thesis. | White text, hold 2–4 s or reading time (about 3 words/s plus 1 s), 0.3–0.5 s fades. [RoT] | Title card primitive. | essay, doc |
| 82 | Quote card | Documentary pull-quote with attribution. | Typewriter or line-by-line reveal with typewriter SFX. [RoT] | Text animator. | doc |
| 83 | Kurzgesagt flat motion | Flat 2D vector art mixed with 3D, visual metaphors per scene, quirky characters, custom score. [S] Small limited palettes. [S, generic advice] Constant micro-motion. [RoT] | — | SVG/vector scene graph with easing; idle "breathing" loops. | explainer |
| 84 | 3Blue1Brown / Manim | Precise programmatic maths; prioritises smooth, clean style. [S] Dark background, consistent colour per variable, Write/Create/Transform morphs, one idea at a time. [RoT] | About 1 s per animation (Manim default run_time), with waits matched to narration. [RoT] | Embed Manim scenes as clips. | math, explainer |
| 85 | Screen-recording auto-zoom | Zoom toward the cursor just before a click. [S] | Zoom 1.5–2.5×, 0.5–1 s ease. [RoT] | Read the click log, animate a camera rect, record at 4K. | tutorial |
| 86 | Cursor smoothing and click highlight | Smoothed cursor path [S], ripple on click, spotlight that dims everything else. [RoT] | — | Spline the cursor positions, re-render the cursor, add click SFX (#38). | tutorial |
| 87 | Speed-ramp dead time | Typing, installs, loading screens. | 2–8× with a fast-forward badge. [RoT] | `setpts` + `atempo`, or mute and duck the audio. | tutorial |
| 88 | Talking-head punch-in | Hides jump cuts and adds emphasis. | 110–120% scale, max 1.4× on 1080p sources. Alternate wide and tight; hold back every third or fourth opportunity; land on the stressed word. [S] | `scale`/`crop` keyframes at cut points. | talking head |
| 89 | Jump-cut tightening | Remove pauses and flubs. | See #32; hide jumps with a punch-in or a 2 s B-roll insert. [S] | Cut list from silences plus word timestamps. | talking head, vlog |
| 90 | Interview lower third | Name and title when a subject first appears. Restrained styling, positioned away from the subject's eyeline. [S] | Animate in 0.3–0.5 s, hold 3–5 s. [RoT] | Graphic template. | interview, doc |
| 91 | Interview A-roll and B-roll sandwich | Soundbite, L-cut into B-roll, back to the face. Cut away to hands or detail shots to hide internal edits. [RoT] | — | Timeline rule. | interview, doc |
| 92 | Slow documentary push-in | Emotional moment in an interview. | 100→105–108% over 10–20 s; hold on the face after the answer. [RoT] | Linear scale keyframe. | doc |
| 93 | Vlog sequences | Establishing shot, then wide, medium, close and detail; five-shot method; contrasting fast-motion, locked-off and high/low angles. [S] | 2–4 s per shot. [RoT] | Shot-type tagging plus an ordering rule. | vlog |
| 94 | Timelapse as chapter break | Neistat style. [S] | ≤5 s (from one source, unverified). [S] | `setpts=PTS/N` | vlog |
| 95 | Neistat cut-off | Cut abruptly to a new scene in the middle of a sentence. [S] | — | Cut point placed inside a word span. | vlog |
| 96 | Montage for time passing | Covers missing footage and builds toward a turn without heavy foreshadowing. [S] | — | Sequence plus music. | doc, vlog |
| 97 | Lofi / ASMR calm | Little or no music; close-miked foley turned up; 1–2 s cross-dissolves; 4–10 s takes; warm grade with grain. [RoT] Audio: low-pass at 6–8 kHz, wow/flutter, vinyl crackle bed. [RoT] | — | `lowpass=f=7000,vibrato=f=0.6:d=0.05`, plus a crackle loop at −30 dB. | lofi, ASMR |
| 98 | Silence as an effect | Subverts expectation, directs focus, conveys disorientation (ringing plus silence), sets up comedy pauses. [S] Cutting to black with a sudden drop into silence. [S] | — | Mute all stems; optionally keep a ringing tone. | doc, essay |

## Rules of thumb for the AI editor

1. Voice is the anchor. Every other element is set relative to the voice and ducked under it.
2. Never leave true digital silence. Use room tone or ambience; even "silence" is a quiet bed. [S]
3. Every audio cut gets a micro-fade. Music edits happen only on downbeats, with phrase-length loops.
4. Change the visual on phrase or sentence boundaries or stressed words, not mid-word. The Neistat cut-off is a deliberate exception.
5. Each SFX's peak goes on the visual event. Leave a short gap before big hits.
6. Use fewer, layered SFX in calm formats, and keep them thematic (paper, pen, shutter).
7. Do loudness last: two-pass loudnorm, with a target per platform.
8. Work at 48 kHz, with voice in mono and centred.
9. Prefer deterministic VAD envelope ducking (#10) over a sidechain compressor; it is reproducible and doesn't pump.
10. Check the script length against the WPM target before rendering.

## Recommended default audio chain

```
VOICE:   highpass=f=80, afftdn=nr=12:nf=-45, equalizer=f=250:t=q:w=1:g=-2,
         equalizer=f=3500:t=q:w=1.2:g=2.5, deesser=i=0.4,
         acompressor=threshold=-20dB:ratio=3:attack=10:release=120:makeup=3dB
         + silence tightening (keep 0.2 s) + micro-fades 8 ms + breath -8 dB
MUSIC:   cut and loop on downbeats; bed under VO about -30 to -35 dB;
         VAD duck -12 dB (down 200 ms early, up 600 ms after); music-only -18 to -22 dB
SFX:     peaks -10 to -20 dB; peak aligned to the event; pan to screen x
AMBIENCE: -45 to -55 dBFS bed; 1 s prelap at scene changes
MASTER:  amix normalize=0 -> alimiter=limit=-1.5dB ->
         loudnorm two-pass I=-14 TP=-1 LRA=11 (YouTube/social) | I=-16 (podcast) | I=-23 (EBU)
         -> aresample=48000
```

## Gaps
- **Paper and collage texture specifics:** no primary source on how Vox or Johnny Harris build the look.
- **Highlighted-text techniques:** no primary source on the highlight-sweep timing.
- **ASMR pacing:** nothing sourced on cut lengths or dissolve timing for ASMR or calm edits.
- **Exact voice compression settings:** no source gave a ratio or attack/release for voiceover.
- **Caption reading speeds:** I recalled the Netflix figures from memory and did not verify them.
- **Reddit:** no Reddit threads came back in search, so the r/editors, r/videoessay and r/AudioPost perspective is missing.
- **Fetch failures:** the Artlist Neistat article returned 403 and the livecounts article returned 404, so the Neistat entries rest on search summaries.

## Sources
- https://www.forasoft.com/learn/audio-for-video/articles-audio/lufs-targets-per-platform-2026
- https://ffmpeg.org/ffmpeg-filters.html
- https://www.epidemicsound.com/blog/audio-editing-techniques/
- https://audio.com/blog/sidechain-compression
- https://borisfx.com/blog/davinci-resolve-audio-ducking-tutorial-in-5-steps/
- https://www.capcut.com/create/audio-ducking-for-clear-dialogue-in-video
- https://www.musicguymixing.com/voice-eq/
- https://www.musicguymixing.com/eq-for-voice-over/
- https://rode.com/en/blog/all/audio-processing-and-fx-for-podcasting
- https://audio.com/blog/how-to-eq-vocals
- https://artlist.io/blog/?p=626
- https://www.ableton.com/en/blog/learn-how-to-make-high-impact-sounds-for-movies-and-trailers/
- https://www.flexclip.com/learn/transition-sound-effects.html
- https://www.capcut.com/create/j-cuts-and-l-cuts-dialogue-edits
- https://www.epidemicsound.com/blog/j-cuts-and-l-cuts/
- https://typecast.ai/learn/words-per-minute-voice-over-script-length/
- https://typecast.ai/learn/explainer-video-script-template-voiceover-timing/
- https://www.studiobinder.com/blog/product-explainer-video/
- https://kurzgesagt.org/youtube/
- https://www.Wikipedia.org/wiki/Kurzgesagt
- https://aescripts.com/learn/how-johnny-harris-makes-maps
- https://community.adobe.com/t5/after-effects-discussions/how-does-johnny-harris-do-this-mask-reveal-animation-in-after-effects/td-p/15191636
- https://www.skillshare.com/en/classes/create-documentary-style-map-animation-with-google-earth-studio-and-adobe-after-effects/1671406834
- https://www.premiumbeat.com/blog/replicating-vox-motion-graphic/
- https://videoai.me/blog/what-is-vox-style-video-explained-2026
- https://www.fastcompany.com/40575395/voxs-netflix-ambitions-are-just-the-beginning
- https://www.3blue1brown.com/about
- https://www.3blue1brown.com/lessons/manim-demo/
- https://chatcut.io/apps/video-zoom-effect
- https://www.revid.ai/blog/jump-cuts-example
- https://firecut.ai/blog/how-to-zoom-in-on-premiere-pro-a-step-by-step-guide-for-beginners/
- https://docs.imgix.com/apis/video/assembly/video-assembly-motion-amount
- https://cloudinary.com/blog/add-motion-to-your-pictures
- https://www.adobe.com/learn/premiere-pro/web/ken-burns-effect
- https://artlist.io/blog/?p=1289
- https://www.premiumbeat.com/blog/timing-music-for-video-editing/
- https://support.apple.com/guide/final-cut-pro/ver65b55a2b7/mac
- https://helpx.adobe.com/in/audition/using/looping-clips.html
- https://librosa.org/doc/0.11.0/generated/librosa.beat.beat_track.html
- https://librosa.org/doc/dev/auto_tutorials/01-intro/06-rhythm.html
- https://screen.studio/guide/auto-zoom
- https://www.screen.studio/help
- https://nofilmschool.com/2016/08/7-storytelling-techniques-you-can-learn-filmmaker-youtube-star-casey-neistat
- https://fstoppers.com/aerial/how-casey-neistats-style-editing-made-him-so-famous-157821
- https://www.sundance.org/blogs/contemplating-the-cut-takeaways-and-tips-for-documentary-editors-3/
- https://soundstripe.com/blogs/a-documentarians-guide-to-lower-thirds
- https://www.premiumbeat.com/blog/b-roll-video-edit-guide
- https://www.techsmith.com/blog/b-roll-secret-sauce-great-video/
- https://blog.frame.io/2016/10/21/silence-over-sound/
- https://www.soundonsound.com/techniques/sound-design-visual-media-radio
- https://sfxengine.com/blog/sound-design-tips-for-video-editors
- https://lbbonline.com/news/sound-is-where-the-emotional-content-of-your-message-lives-and-breathes
- https://www.epidemicsound.com/sound-effects/playlists/meme/
- https://uppbeat.io/blog/meme-sound-effects
- https://knowyourmeme.com/memes/vine-boom-sound-effect
- https://www.media.io/audio-effects/meme-sound-effect.html
- https://www.kapwing.com/resources/how-to-do-the-record-scratch-yep-thats-me-meme/
- https://pypi.org/project/stable-ts/
- https://www.arxiv.org/pdf/2303.00747
- https://pypi.org/project/fillercut/
- https://www.github.com/WyattBlue/auto-editor/discussions/418
- https://www.capcut.com/create/film-grain-overlay-human-digital-videos
- https://voidstar-sh.pages.dev/posts/audio-reactive-visuals
- https://hive.blog/hive-196387/@femdev/learn-creative-coding-127-advanced-sound-reactive-visuals
- https://forum.shotcut.org/t/audio-light-visualization/12824
- https://www.descript.com/blog/article/how-to-set-the-perfect-audio-levels-for-video
- https://premiumbeat.com/blog/how-to-set-audio-levels-for-video
