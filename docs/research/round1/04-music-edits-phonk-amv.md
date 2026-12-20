# Music-driven high-energy edit patterns: research catalog (phonk, sports, car, AMV, velocity, gaming, 3D)

**Where the numbers come from.** Values marked `*` appear in a cited guide. Unmarked values are common community defaults that I put together from many tutorial listings and general practice, so treat them as tunable starting points. Most "edit culture" knowledge sits in YouTube and TikTok videos, which can't be fetched. The best fetchable sources were the Onset Engine guides, the Boris FX shake tutorial, the AEJuice transition recipe, the Oreate football guide, Native Instruments on phonk, Epidemic Sound on datamosh, and an AMV workflow guide. AnimeMusicVideos.org (Kalium's primer), Motion Array and Shotkit returned 403, and Recapio has shut down.

**Difficulty key:**
- **E** — easy: 2D transforms, pixel math or convolution, ffmpeg/numpy level.
- **CV** — classical computer vision: optical flow (Farneback/DIS) or tracking.
- **ML** — needs a model: segmentation (SAM2, RVM, rembg), depth (Depth Anything V2), interpolation (RIFE/FILM), beat/onset detection (madmom, librosa).
- **3D** — needs a 3D renderer: three.js, Blender, or a custom raymarcher.

**Trigger key:** K = kick/808, S = snare/clap, H = hi-hat, C = cowbell, D = drop (section start), B = bar downbeat, P = phrase start (every 8–16 bars).

---

## A. Sync and timing

| # | Pattern (aliases) | Look | Used in | Params / trigger | How it's built | Diff |
|---|---|---|---|---|---|---|
| 1 | **Beat cut** (hard cut on beat) | A new clip starts exactly on the hit | All | K or every beat; at 128 BPM a beat is ≈469 ms\*; drift phonk often cuts on every 2nd beat\* | Onset/beat tracking (librosa `beat_track`, madmom); snap cut points to beat times, quantized to frames | E (ML for beat detection) |
| 2 | **Anticipation / late cut** | Cut 1–2 frames before the beat (anticipation) or just after it (motion carries) | AMV, cinematic | Offset −2…+2 frames; "before for anticipation, on for impact, after to carry motion"\* | Per-cut frame offset relative to the beat grid | E |
| 3 | **Variable cut density** (half-time / double-time) | Cut rate changes by section | All | Intro: 1 cut per bar or slower. Build: every 2 beats. Drop: every beat plus extra cuts between beats ("Aggressive ≈3× cuts"\*) | A density curve driven by a section map | E |
| 4 | **Motion / internal sync** | The action peak (punch, kick, drift snap) lands on the beat | AMV, sports, gaming | Motion-blur or action peak within ±2 frames of K\* | Find the peak motion frame (optical-flow magnitude), then shift or retime the clip so the peak sits on the beat | CV |
| 5 | **Lyric sync** | Visual literally matches a sung word | AMV, lyric edits | Use sparingly, one memorable line at a time\* | Word timestamps from ASR (Whisper word-level); place the matching clip | ML |
| 6 | **Lip sync** | A character's mouth matches the vocal | AMV | Sync whole lines\*; for fast cuts, sync individual mouth "flaps"\* | Manual or viseme-matched; mouth-open detection plus vocal onsets | ML |
| 7 | **Cowbell sync** | Micro-cuts or pulses on the phonk cowbell melody | Drift phonk, car, gaming | C; phonk cuts "about every 4 beats on cowbell"\*; cowbell sits in a separate band from the kick\* | Band-pass onset detection (cowbell around 500 Hz–2 kHz) | E/ML |
| 8 | **Stutter** (frame repeat, "jitter cut") | Same 2–4 frames looped rapidly | Phonk, velocity, gaming | 2- or 4-frame segments\*; 2–4 repeats on a big hit | Duplicate a frame range N times | E |
| 9 | **Freeze-frame hit** | Image freezes on impact, usually with flash and outline | Sports, gaming, aura | Hold 4–12 frames on K/D; often with a zoom-in | Hold one frame; stack effects on top | E |
| 10 | **Reverse snap / rewind** | Clip plays backward briefly, then snaps forward | Velocity, sports skills | 4–10 frames reversed, then forward at 2× | Reverse the frame index | E |
| 11 | **Pre-drop hold / silence** | Visuals freeze or go dark while the music drops out, then explode on D | Phonk, gaming, sports | ~0.25–1 beat of silence or black before D | Black frames or a freeze aligned with the audio gap | E |
| 12 | **On-twos / posterize time** | Choppy 12 fps "anime" motion | AMV, anime 3D edits | 12 fps (on twos) or 8 fps (on threes) | Hold each frame N times (AE: Posterize Time) | E |
| 13 | **Echo / ghost trails** | Semi-transparent afterimages behind motion | Transitions, anime, dance | Echo time −0.03 s, 5 echoes, decay 0.6\* | Weighted sum of the previous N frames (max/min/add operator) | E |

## B. Speed and time remapping

| # | Pattern | Look | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 14 | **Velocity** (speed ramp, "vel") | Fast lead-in, then slow-mo on the hit, then fast out | Velocity edits, sports, gaming, car | Kills: 0.3× ↔ 2×\*; CapCut range 0.1×–10×\*; ease in/out on the speed curve | Time-remap curve `t_src = ∫ speed(t) dt`, with Bézier/exponential ease on speed | E (smooth slow-mo needs 15) |
| 15 | **Optical-flow slow-mo** (Twixtor, "twix", Optical Flow, RIFE) | Smooth slow motion from 24/30/60 fps footage | All | Prefer 60–120 fps sources\*; don't slow 1/48 shutter footage below ~50%\*; Twixtor: Motion Vectors = Best, Frame Interp = Motion Weighted Blend\* | Interpolate frames: Farneback/DIS flow warp-and-blend (CV) or RIFE/FILM (ML) | CV/ML |
| 16 | **Frame blending** | Cheap, ghosty slow-mo | Budget edits | 50/50 blend of neighbors | Linear blend of the two nearest source frames | E |
| 17 | **CapCut curve presets** | Montage, Hero, Bullet, Jump Cut, Flash In/Out | CapCut edits | Default custom curve has 5 beat points\* | Named speed-curve presets (a library of curves) | E |
| 18 | **Bullet time from a frame** | Time stops while the camera orbits or pushes in | Sports, anime 3D | 0.5–2 s hold plus a camera move | Freeze, then 2.5D/3D camera (see 66–67) | 3D/ML |
| 19 | **Boomerang** | Forward-back-forward loop | TikTok trend edits | 3–8 frame pingpong | Index pingpong | E |

## C. Camera and transform hits

| # | Pattern | Look | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 20 | **Impact zoom** (zoom bounce, "punch") | Frame punches in and snaps back | Phonk, sports, gaming | K: scale 100→104–106→100%\*, exponential ease-out\*; 1–2 frame attack, 4–8 frame decay | Scale around the centre or the subject: `s = 1 + A·e^{-t/τ}` | E |
| 21 | **Beat pulse** (subtle) | Small rhythmic breathing scale | Calm/aura, lyric | 1–2% on every beat or H | As 20 with a smaller amplitude | E |
| 22 | **Decaying shake** (S_Shake, "shakes") | Violent jitter that dies out | All hard edits | S_Shake: Amp 6→0 over ~20 f, Freq 15, X rand 100, Y rand 150, Tilt 5, motion blur on\*. Wiggle method: keyframe pairs 2–3 f apart; position ≈550 / rotation −3 for a subtle shake\* | `offset = A·e^{-t/τ}·noise(f·t)` on x, y and rotation; mirror-pad edges; sub-frame motion blur | E |
| 23 | **Directional shake** | Purely vertical (bass) or horizontal (impact) | Football goals, phonk | Vertical on K, horizontal on S | 1-axis version of 22 | E |
| 24 | **Rotational shake / tilt hit** | Quick ±3–8° rotation kick | Anime, phonk | Rotation 3–8° then back over 4–8 f | Rotation with an elastic ease | E |
| 25 | **Exposure shake** ("fast exposure shake"\*) | Shake plus a brightness spike | Anime edits | Exposure +1–2 stops decaying with the shake | Combine 22 with a gain spike | E |
| 26 | **Creeping zoom** | Slow push-in that builds tension | Pre-drop, intros | 100→110% over 2–8 bars | Linear or ease-in scale | E |
| 27 | **Crash zoom** | Very fast zoom into the subject | Drops | 100→150%+ in 3–6 f with radial blur | Scale plus zoom blur (40) | E |
| 28 | **Swing / dutch sway** (Alight "swing") | Pendulum rotation and position oscillation | Alight Motion anime edits | ±5–15°, 1 cycle per beat or bar | Sinusoid locked to beat phase | E |
| 29 | **3D layer tilt** | Flat clip tilts in perspective (rotation X/Y) | AE/AM edits, text | 10–30° on hits, eased | Perspective homography of a quad (no full 3D needed) | E |
| 30 | **Squash and stretch / elastic overshoot** | Scale or position overshoots, then settles | Text pops, cartoon | Overshoot 10–20%, damped-spring ease | Damped spring `x(t) = 1 − e^{-ζωt}cos(ωt)` | E |
| 31 | **Mirror-edge tiling** (Motion Tile) | Enabler: no black borders during shakes, spins and zooms | All | Output width/height 150%, Mirror Edges on\* | Reflect-pad sampling (`cv2.BORDER_REFLECT`) | E |

## D. Light, flash and pixel hits

| # | Pattern | Look | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 32 | **White flash** | Single white frame fading out | All | Drop: 1-frame flash with ~120 ms decay\*; opacity 100→0 over 3 f\* | Add white with an alpha envelope | E |
| 33 | **Black frame / blackout** | 1–4 black frames | Phonk, cinematic | Before D or between cuts | Insert black | E |
| 34 | **Color flash** | Frame flashes red, blue or purple | Phonk, gaming | 1–2 f on K | Solid colour in screen/add blend | E |
| 35 | **Strobe** | Rapid alternation of image and black/white | Drops | Keep below 3 flashes/s if over 25% of the screen (safety)\* | Alternating envelope | E |
| 36 | **Invert flash** | Colors invert for 1–2 frames | Phonk, anime | 1–3 f on K/S | `1 − rgb` | E |
| 37 | **Flicker** | Random opacity or exposure jitter | Horror phonk, VHS | 10–30% random per frame | Noise-modulated gain | E |
| 38 | **Chromatic aberration / RGB split** | R and B channels offset | Phonk, glitch, gaming | S: 2.5 px\* (2–3 px\*); drops 8–20 px with decay | Shift R/B channels (or radial scale per channel) | E |
| 39 | **Deep glow / bloom** | Highlights bleed light | Anime, car lights, aura | Threshold ~0.7, radius 20–100 px, stack 3–5 blurs | Threshold → multi-scale Gaussian → add | E |
| 40 | **Radial (zoom) blur** | Streaks outward from the centre | Crash zooms, speed | 10–40% around a focus point | Multiple scaled copies averaged, or a polar-space blur | E |
| 41 | **Directional motion blur** (CC Force Motion Blur, Pixel Motion Blur, RSMB) | Realistic smear on fast motion and shakes | All AE edits | Shutter 180–360°, 8–16 samples | Transform-driven: sub-frame accumulation. Footage-driven: flow vectors → line-integral blur | E/CV |
| 42 | **Glitch slices** | Horizontal bands shift sideways, plus colour noise | Phonk drops, gaming | Bands of 5–40 px, shift ±50 px, 2–4 f | Random row-block offsets plus channel shift | E |
| 43 | **Datamosh** | Pixels from one shot smear into the next (I-frame removal), or motion "blooms" (P-frame duplication)\* | Experimental, trap/phonk | Transitions or a 1–3 s bloom | Real: bitstream edit (FFglitch, Avidemux). Fake: warp frame A by flow vectors of B | CV |
| 44 | **Wave warp / turbulent displace** | Wobbly heat-haze distortion | Aura, dreamy, Alight | Amp 5–30 px, wavelength 50–200 px | Sine or noise displacement map | E |
| 45 | **Speed lines** | Anime radial or parallel lines | Anime/football anime edits\* | Overlay 2–6 f on action | Procedural lines (polar noise) | E |
| 46 | **Threshold / posterize hit** | Image goes pure black and white or stark ink | Phonk, manga | 1–4 f on K, or a whole section | Luminance threshold or quantize | E |
| 47 | **Halftone / comic dots** | Print-dot look | Manga/anime edits | Dot 4–12 px | Screen-space dot pattern from luminance | E |
| 48 | **Vignette pulse** | Edges darken on hits | Phonk | Darkness +20–40% on K | Radial gradient multiply | E |
| 49 | **Lens flare / light leak** | Warm leaks or anamorphic streaks | Cinematic sports and car | Screen blend, 10–30 f | Overlay asset or procedural streak | E |

## E. Transitions

| # | Pattern | Look | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 50 | **Zoom-through** | Zoom into clip A, cut, zoom out of clip B | All | 6–12 f total; scale ~100→300% plus radial blur peaking at the cut | Mirror-tiled scale curves plus blur on both sides of the cut | E |
| 51 | **Spin transition** | 180–360° rotation across the cut | Velocity, anime | 6–10 f, rotational motion blur | Rotation plus angular blur, mirror-padded | E |
| 52 | **Whip pan / swish** | Fast sideways smear across the cut | Car, sports, cinematic | ~10-frame pan starting 5 f before the cut, blur peaking mid-pan\*; directional blur\* | Translate with mirror tile plus directional blur | E |
| 53 | **Shake transition** | Wiggle plus echo around the cut | Anime, gaming | Wiggle 0→(amt 30, spd 50)→0 over ±10 f; Echo −0.03 s / 5 / 0.6 (min)\* | Combine 22, 13 and 31 | E |
| 54 | **Flash transition** (dip to white) | White blowout at the cut | Velocity\*, sports | 2–6 f; flash at the speed split\* | Envelope on both clips | E |
| 55 | **Flick** | Clip flicks off-screen with blur; next clip already moving in the same direction | TikTok edits | 3–6 f, ease-in to the cut | Directional translate plus blur, direction-matched | E |
| 56 | **Match / motion-match cut** | Movement or shape continues across clips | AMV, switch edits | Match direction and position; e.g. a live→anime switch on the contact frame\* | Match motion vectors and centroid positions | CV |
| 57 | **Mask reveal / wipe** | Next clip revealed through a shape or a subject's silhouette | AMV (common\*), sports | 4–12 f | Animated mask (shape) or segmentation mask | E/ML |
| 58 | **Luma / ink / smoke wipe** | Transition follows a grayscale pattern or smoke asset | Cinematic, aura | 10–30 f | Luma-key threshold sweep | E |
| 59 | **Glitch transition** | Slices and RGB split at the cut | Phonk, gaming | 2–6 f | Combine 42 and 38 | E |
| 60 | **3D flip / cube** | Clip rotates away in 3D | Montages | 8–15 f | Perspective quad (homography) | E |
| 61 | **Split screen / grid** | 2–9 clips in panels pop on beats | Sports stats, intros | Panel added per beat | Layout compositor | E |
| 62 | **Fade to black** (rest) | Calm breather between intense parts | AMV action\* | 6–24 f | Envelope | E |

## F. Segmentation-based (subject isolation)

| # | Pattern | Look | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 63 | **Text behind subject** | Big title sits behind the player or character | Sports\*, aura, intros | Text between background and subject layers\* | Per-frame matte (SAM2/RVM/rembg; AE Roto Brush) → composite bg, text, subject | ML |
| 64 | **Subject outline / stroke** | White or coloured outline around the subject | Edit PFP, freeze hits, aura | 4–12 px stroke, optional glow | Dilate the mask minus the mask → colour → glow | ML |
| 65 | **Aura** | Flame-like glowing halo around the subject | Aura edits, anime power-ups | Duplicate roto + turbulent displace + deep glow + drop shadow\* | Mask → blur/dilate → noise displacement → glow → behind subject | ML |
| 66 | **Freeze + outline + bg swap** ("edit PFP" / freeze edit) | Frame freezes; subject outlined; background goes black, red or B&W | TikTok aura/"freeze edit"\*, sports | Hold 8–24 f, white stroke, background colour flash | Combine 9, 64 and background replacement | ML |
| 67 | **Selective colour** | Subject in colour, background desaturated (or the reverse) | Sports, phonk | Background saturation 0–20% | Mask-weighted saturation | ML |
| 68 | **Subject glow only** | Deep glow applied only to the athlete\* | Football | As 39, masked | Masked bloom | ML |
| 69 | **Subject clone trail** | Copies of the cut-out subject trail behind it | Skills edits, dance | 3–6 copies, spaced 2–4 f, fading | Composite past masked frames | ML |
| 70 | **Shake background, keep subject steady** | Subject stable while the world shakes | Anime 3D edits | Background shake only | Matte split, then apply 22 to the background | ML |

## G. 3D

| # | Pattern | Look | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 71 | **2.5D camera orbit around a cutout** | Camera arcs around a flat cut-out subject with the background separated in depth | "3D edits", anime, football | 15–45° orbit over 1–2 bars; subject plane in front of the background plane | Planes in 3D, camera orbiting a null via Y rotation\*; or a homography-only fake | 3D (light) |
| 72 | **Depth parallax from one image** (3D photo, DepthFlow) | Still photo gains a camera push with parallax | Intros, aura, car stills | Small dolly/zoom, 5–15% displacement | Depth map (Depth Anything V2\*) → displacement map or mesh warp; blur the depth to reduce tearing\* | ML |
| 73 | **Video depth effects** | Depth-of-field rack, fog by depth, depth-keyed text | Car, cinematic | Near/far planes | Video Depth Anything / Depth Scanner\* → depth-aware composite | ML |
| 74 | **3D extruded text** | Chunky 3D titles rotating on beats | Intros, gaming | Extrude 10–50 units, rotate on B | Text mesh plus renderer (Element 3D in AE) | 3D |
| 75 | **3D clip cards in space** | Clips float in 3D and the camera flies between them | Montage intros | Card grid; camera move per bar | Textured quads plus camera | 3D (light) |
| 76 | **Camera-projected tilt** | Footage projected so the camera can drift slightly | Cinematic AMVs | Small moves only | Depth plus reprojection | ML/3D |

## H. Grade, texture and overlays

| # | Pattern | Look | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 77 | **Phonk cold grade** | Cold, desaturated, high contrast | Phonk drift | Desaturate 15–20%, contrast +30–40%, shadows to blue\* | LUT or curves | E |
| 78 | **Red/black two-tone** | B&W image with red accents | Phonk, horror phonk | B&W toggle plus red palette\* | Gradient map / tint | E |
| 79 | **Teal and orange** | Teal shadows, orange highlights, crushed blacks | Gaming\*, car\*, cinematic | Crush blacks 5–10% | Split-tone / LUT | E |
| 80 | **Neon night** | Cyan and magenta highlights, deep shadows | Car, cyberpunk | Night/neon footage works best\* | Hue-selective saturation | E |
| 81 | **"HDR" sports look** | Exaggerated detail, punchy greens and kit colours | Football\* | Local contrast and clarity, saturation +10–20% | Unsharp mask at a large radius (clarity) plus saturation | E |
| 82 | **Per-section grade shift** | Cool in the build, warm or saturated on the drop, desaturated in the breakdown\* | All | Keyed to the section map | Interpolate LUTs over time | E |
| 83 | **Grade drain on hits** | Colour drains on the heaviest beats\* | Phonk Aggressive | Saturation −50% on K, decaying | Saturation envelope | E |
| 84 | **Film grain** | Organic noise | Cinematic, AMV | 3–8% luminance noise, regenerated per frame | Noise overlay (overlay blend) | E |
| 85 | **VHS / CRT** | Scanlines, chroma bleed, tracking wobble | Retro phonk, Memphis | Scanlines every 2–4 px, chroma blur | Row offsets plus channel blur plus noise | E |
| 86 | **Letterbox** | Black bars to 2.35:1 | Cinematic, gaming\* | Bars can animate in on D | Mask | E |
| 87 | **Overlay assets** (smoke, dust, lightning, particles, light leaks) | Atmosphere composited over footage | Anime, phonk, car | Screen/add blend, 20–60% opacity; lightning on K | Black-background stock layered with screen blend; or procedural noise or particles | E |
| 88 | **Sharpen / upscale** (Topaz\*, CC Sharpen) | Crisp detail on soft sources | Football, anime | Light only; over-sharpening creates artefacts\* | Unsharp mask; ML upscale (Real-ESRGAN) | E/ML |

## I. Text

| # | Pattern | Look | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 89 | **Word-per-beat pops** | 1–2 words slam in on each beat | Phonk, lyric, quotes | 1–2 words per line, changing every beat (~2 words/s at 130 BPM)\* | Word timing (Whisper) plus scale-pop (30) | E/ML |
| 90 | **Blackletter phonk type** | Gothic or metal fonts | Phonk | UnifrakturCook, Pirata One, Metal Mania, Eater\* | Font rendering | E |
| 91 | **Text scramble** | Letters glitch into random glyphs, then resolve | Phonk drops\*, hacker | 4–10 f resolve | Per-character random substitution | E |
| 92 | **Kinetic typography** | Lyrics move, scale and rotate to the rhythm\* | Lyric videos | One clip per word for word-level timing\* | Text layout engine plus beat-driven transforms | E |
| 93 | **Player / stat cards** | Name, number and stats slide in | Sports | 0.5–1 s in, hold, out | Motion graphics templates | E |
| 94 | **Subtitle-quote intro** | Movie or anime quote in clean serif over a dark shot | Aura, sad edits | Fades 10–20 f | Text plus fade | E |

## J. Audio tricks

| # | Pattern | Effect | Used in | Params | Build | Diff |
|---|---|---|---|---|---|---|
| 95 | **Slowed + reverb** | Dreamy, heavy version of the song | Aura, sad, phonk | ≈0.85× speed, −2…−4 semitones, reverb 40–70% wet\*; vary per section\* | Resample (pitch follows speed) plus convolution or algorithmic reverb | E |
| 96 | **Sped-up** | Brighter, faster version | TikTok trend | 1.15–1.3× | Resample | E |
| 97 | **Bass boost** | Louder sub and kick | Phonk, car | +6–12 dB shelf around 50 Hz (narrow Q)\*, followed by a limiter\* | EQ plus limiter | E |
| 98 | **Drop-out / filter sweep** | Low-pass or volume dip before the drop, then full band | Gaming, phonk | LPF sweep over 1–2 bars, or 1-beat silence | Filter automation | E |
| 99 | **Reverb/echo tail ending** | Song cuts and the last hit echoes out over a freeze | All | 1–3 s tail | Reverb on the final hit plus fade | E |
| 100 | **SFX layer** | Whooshes on transitions; impacts on kicks and net hits; risers; crowd bed\* | Sports\*, gaming | SFX −6…−12 dB under music | Sample library aligned to events | E |
| 101 | **Dialogue / voice sample intro** | Movie line, commentator or Memphis vocal chop before the beat | Sports, AMV, phonk | 2–6 s; duck the music −12 dB | Ducking (sidechain gain) | E |
| 102 | **Sidechain pump** (visual tie-in) | Bass ducks on each kick, giving a "breathing" mix\* | Phonk production | Map the duck envelope to visual pulses | Envelope follower on the kick → drives effect 21 | E |

---

## Mapping music structure to visual intensity

1. **Map the song first.** Mark intro, build, drop, chorus, break and outro, and give each section a visual job. A phonk arrangement is usually intro → main loop → occasional breakdowns → outro\*, with elements switching every 8 or 16 bars\*. Use `seconds per beat = 60 / BPM`\*.
2. **Intensity is a curve.** Model it as a 0–1 envelope per section. That envelope scales:
   - cut density (1 per bar → 1 per beat → several per beat\*);
   - the amplitude of zoom, shake and RGB split;
   - flash frequency;
   - grade (cool build → warm/saturated drop → desaturated breakdown\*);
   - text density.
3. **Intro (0.1–0.3).** Restrained, mood-setting shots\*; slow creeping zoom\*; letterbox; a quote or dialogue sample; maybe slowed audio.
4. **Build (0.3–0.7).** Rising cut rate; mid-tier plays\*; shakes grow; a riser plus a filter sweep. The last beat before the drop is a blackout, freeze or silence.
5. **Drop (0.9–1.0).** Best clip on the first downbeat\*; hard cuts\*; every K gets a zoom punch; S gets RGB split; D gets a white flash plus a long shake. Velocity ramps on the action peaks. Glow and overlays come in.
6. **Breakdown (0.2–0.5).** Slow-mo, POV switches, environmental shots\*, fewer effects. This lets the eye rest\* and creates contrast so the second drop hits harder.
7. **Second drop / final chorus (1.0+).** Escalate: new effect families such as 3D orbit or aura. Add a visual callback to the intro\*.
8. **Outro.** Echo-out freeze, fade to black, title card.
9. **Restraint rules.**
   - Don't cut or effect every beat; it reads as mechanical\*.
   - Don't stack every flash, shake and zoom on high-energy footage\*.
   - Use one primary camera move per clip\*.
   - Every effect needs a musical reason\*.
10. **Safety.** Keep flashes at or below 3 per second when they cover more than 25% of the screen. Treat saturated red flashes (R/(R+G+B) ≥ 0.8) more strictly\*. Add a flash warning line\*.

## Anatomy of a phonk edit (drift, car or football)

1. **Track.** Drift phonk around 90–120 BPM\* (some guides say 120–140\*). Pick one with a clean, separated kick, a cowbell melody, distorted and sidechained 808s\*, and a sustained-bass drop\*.
2. **Clips.** Night/neon footage, 60 fps or higher\*. Pre-curate the best ~5 seconds of each\*.
3. **Analyse.** Beat grid, K/S/C onset bands, drop and section boundaries.
4. **Intro (4–8 bars).** Dark, slow shots; creeping zoom; letterbox; blackletter text, 1–2 words per beat\*; possibly B&W with red\*.
5. **Pre-drop beat.** Freeze or black frame plus audio gap.
6. **Drop.**
   - Hard cut on every beat or every 2nd beat\*.
   - K: 4–6% impact zoom with snap-back\*.
   - S: 2.5 px RGB split\*.
   - D: 1-frame white flash with 120 ms decay\*, plus a decaying shake (S_Shake-like)\*.
   - Cowbell: micro-pulses or stutters.
   - Action peaks (drift snap, goal) velocity-ramped onto K.
   - Biggest hits: 2/4-frame stutters plus motion streaks\*.
   - Text scrambles; the frame slices and doubles\*.
7. **Grade.** Desaturate 15–20%, contrast +30–40%, blue shadows\*; drain colour on the heaviest hits\*. Add grain or VHS and smoke overlays.
8. **Breakdown.** Slowed footage, glow, lighter shakes.
9. **Outro.** Freeze, echo tail, fade.
10. **Export.** 1080p60 at 20–30 Mbps\*; vertical 9:16 for Shorts, Reels and TikTok\*.

## Anatomy of an AMV

1. **Format.** Choose one: narrative, character tribute, multi-anime montage, effects/experimental, or trailer\*. Write a one-sentence concept (character changes from state A to state B)\*.
2. **Map the song.** Mark vocal entrances, downbeats, drops, bridge and final hit\*. Assign a role per section\*:
   - intro: world and mood;
   - verse 1: character and conflict;
   - pre-chorus: tension;
   - chorus: the main action or emotion;
   - verse 2: consequences;
   - bridge: change of pace or meaning;
   - final chorus: escalation plus a callback.
3. **Log footage.** Record character, timecode, shot type, emotion, movement direction, dominant colour and possible lyric match\*. Use clean, sub-free sources and a consistent frame rate\*.
4. **Rough cut with effects off\*.** Get the story and flow right first.
5. **Sync pass.**
   - Beat sync, placed before, on or after the beat\*.
   - Motion/internal sync: action peaks on hits\*.
   - Lyric sync on selected lines only\*.
   - Lip sync on whole lines\*, or per-flap in fast cuts\*.
6. **Transitions with a reason\*.** Hard cuts and match cuts dominate. Use masked reveals (common in action AMVs\*), whip pans, flashes, and dips to black to rest the eye\*.
7. **Effects.** Glow, grain, speed lines, shakes, roto/text-behind, posterize-time on-twos, and 2.5D orbits in "3D AMVs". Don't repeat one shake or glow everywhere\*.
8. **Colour.** Correct first (exposure, white balance, contrast\*), then match clips from different series, then apply a stylised look.
9. **Review passes.** Story, music, technical\*. Then export a master and an upload version.

## Notes for designing the language

- The primitives that keep recurring are:
  - **envelopes** (attack/decay curves), triggered by **beat events** (K/S/H/C/D) and scaled by a **section intensity curve**;
  - **time-remap curves**;
  - **2D transforms** with mirror-padding and sub-frame motion blur;
  - **masks** (shape, luma, segmentation);
  - **blend modes**;
  - **LUT/curve grades**;
  - **text layout**.
- Most of the catalog (~70%) is **E**. The ML dependencies that unlock the rest are:
  - beat/onset and section detection;
  - video segmentation (SAM2 / RVM);
  - frame interpolation (RIFE);
  - depth (Depth Anything V2);
  - word timing (Whisper).
- Only 3D text and full 3D scenes need a real renderer. Orbits and tilts can be faked with homographies.

## Sources
- https://onsetengine.pages.dev/guides/make-phonk-drift-edits
- https://onsetengine.pages.dev/guides/edit-gaming-esports-montages-fast
- https://hailuoai.video/knowledge/phonk-edit-camera-speed-kineticism
- https://flash-visualizer.pages.dev/drop/how-to-make-a-phonk-edit/
- https://borisfx.com/blog/shake-effect-after-effects-tutorial/
- https://aejuice.com/blog/how-to-design-dynamic-transitions-between-clips-in-adobe-after-effects
- https://resources.oreateai.com/resources/mastering-the-technical-craft-behind-viral-football-edits
- https://www.capcut.com/create/anime-football-edit-switch-cuts-blending
- https://www.capcut.com/resource/how-to-do-velocity-on-capcut
- https://www.capcut.com/resource/best-phonk-capcut-templates-for-eye-catching-video-edits
- https://www.epidemicsound.com/blog/how-to-datamosh/
- https://epidemicsound.com/blog/how-to-edit-music-videos
- https://www.native-instruments.com/blogs/blog/phonk-music
- https://www.positioniseverything.net/how-to-make-an-anime-music-video-amv-a-complete-editing-workflow/
- https://www.animemusicvideos.org/forum/viewtopic.php?p=1585442 (search snippet)
- https://www.videomaker.com/how-to/editing/visual-effects/how-to-use-twixtor-to-slow-down-your-footage/ (search snippet)
- https://creativecow.net/?p=1301043 (Twixtor settings, search snippet)
- https://photography.tutsplus.com/tutorials/after-effects-how-to-make-a-2d-photo-into-a-3d-video--cms-108838 (search snippet)
- https://www.framer.com/marketplace/components/depth-parallax/ (search snippet)
- https://www.premiumbeat.com/blog/depth-scanner-for-after-effects (search snippet)
- https://www.adobe.com/learn/after-effects/web/rotoscope-subject (search snippet)
- https://www.provideocoalition.com/after_effects_apprentice_free_video_creating_an_orbit_camera_rig/ (search snippet)
- https://pixflow.net/blog/motion-tile-effect-in-after-effects-for-seamless-tiling/ (search snippet)
- https://creativecow.net/?p=2451776 and https://photofocus.com/software/tutorials-software/easy-whip-swish-pan-in-after-effects/ (whip pan, search snippets)
- https://www.capcut.com/create/ai-video-generator/word-by-word-message-reveal (search snippet)
- https://www.adobe.com/creativecloud/video/discover/how-to-make-a-lyric-video (search snippet)
- https://reverbtown.pages.dev/blog/how-to-make-slowed-reverb.html (search snippet)
- https://slow-reverb-generator.pages.dev/posts/techniques-for-generating-slow-reverb (search snippet)
- https://www.kvraudio.com/forum/viewtopic.php?p=9270342 (search snippet)
- https://puc.sd.gov/commission/dockets/electric/2019/el19-027/prefiledexhibits/CRWII/A178.pdf (3 Hz / 25% screen area, search snippet)
- https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118 (saturated red, search snippet)
- https://en.wikipedia.org/wiki/Harding_test (search snippet)
- https://filmora.wondershare.com/video-effects/bullet-sync-effects.html (search snippet)
- https://www.capcut.com/explore/aura-edit/7520688360962099208 (search snippet)
