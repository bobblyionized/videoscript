I've put together the research notes below. Partway through, every agent in this turn hit the shared web-search limit (200 calls), so I switched to fetching pages directly. Adobe helpx returned 403 errors, and old.reddit.com, the Motion Array article and several School of Motion pages could not be fetched. Items marked **[unverified]** come from general practitioner knowledge, not from a page I fetched this run. Everything else is cited.

# Animation and keyframe craft for Videoscript

## 1. Easing

**How After Effects keyframe influence maps to a cubic-bezier** (derived by me, not taken from a source)
- Influence is how far the handle reaches along the segment's time, from 0 to 100%. Speed 0 means a flat handle.
- For a 1D move that starts and ends at rest, the curve is `cubic-bezier(outInfluence/100, 0, 1 − inInfluence/100, 1)`.
  - Easy Ease (F9) uses 33.33% on both sides, so it equals `(0.333, 0, 0.667, 1)`. That is about the same as easeInOutSine `(0.37, 0, 0.63, 1)`, which is why it reads as soft and amateur.
  - 75% on both sides gives `(0.75, 0, 0.25, 1)`. One VDCI tutorial example sets a keyframe to speed 0 with 78% influence, then changes it to 75%.
  - 90–100% on both sides gives `(0.9, 0, 0.1, 1)`, close to easeInOutExpo `(0.87, 0, 0.13, 1)`. This is the "pro" curve: a fast middle and long settles at both ends. A Creative Cow reply suggests dragging the first and last keyframes out to 100% as a starting point.
  - The "snap" or exponential-out shape is an outgoing influence of about 0–15% and an incoming influence of 85–100%. That gives about `(0.16, 1, 0.3, 1)` (easeOutExpo), where the move arrives almost at once and then glides. The reverse, `(0.7, 0, 0.84, 0)` (easeInExpo), suits a whip exit into a cut.
- **Value graph vs. speed graph.** School of Motion recommends the value graph. A steep line means fast, a flat line means stopped, and you can separate X and Y to shape each axis. The speed graph is harder to read, but it is where velocity edits and time-remap ramps are shaped, because you are drawing the speed directly.
  - Videoscript should store one bezier per segment, define it as "value", and also show speed (its derivative) in the overseer UI.
- **Fewest keys.** School of Motion: two keyframes are usually enough. In their bounce example, the timing ratios are a 16-frame fall, an 8-frame rise, then 4, 3 and 2 frames.

**Pattern recipes for an editor** [unverified, practitioner consensus]
- **Velocity edit (time remap):** 100% speed, then an expo ramp into a slow section at 10–30%, held on the beat, then an expo ramp back up to 200–400% into the cut. In the speed graph, each ramp is about 80–95% influence. Turn on frame blending or optical-flow interpolation (pixel motion) for the slow section.
- **Zoom or punch transition:** scale from 100 to 120–200% (or a blur zoom) over 6–12 frames with easeInExpo on the outgoing clip. Cut on the peak blur. The incoming clip starts zoomed and settles with easeOutExpo over 8–15 frames. Motion blur must be on.
- **Shake decay:** amplitude × e^(−decay·t), with decay 4–8 per second and a frequency of 8–15 Hz for impacts. This is the same envelope as the inertial-bounce expressions below.

**Named eases and what they suit.** Bezier values are from the easings.net source; formulas are from easingsFunctions.ts.
- **Sine and Quad:** subtle drift, camera pans, calm explainers.
- **Cubic and Quart:** UI-style text and lower thirds.
- **Quint and Expo:** punchy edits, zooms, whips, slide-ins in phonk/AMV edits.
- **Circ:** in-out `(0.85, 0, 0.15, 1)` has the most extreme middle. It suits snap-zooms and ultra-fast slides.
- **Back:** overshoot using c1 = 1.70158 (about a 10% overshoot). Use it for pop-ins, stickers and titles. easeOutBack is `(0.34, 1.56, 0.64, 1)`.
- **Elastic** (2^(−10x)·sin((10x − 0.75)·2π/3) + 1) and **Bounce** (piecewise, n1 = 7.5625, d1 = 2.75) cannot be expressed as CSS beziers. They must be functions. Use them for cartoony impacts and logo landings.
- **GSAP naming:** power1 = quad, power2 = cubic, power3 = quart, power4 = quint. The default GSAP ease is power1.out.

**Springs**
- react-spring presets (tension / friction, mass 1):
  - default 170/26
  - gentle 120/14
  - wobbly 180/12
  - stiff 210/20
  - slow 280/60
  - molasses 280/120
- Remotion `spring()` defaults are mass 1, damping 10, stiffness 100, with optional overshootClamping. Raising damping removes the bounce, and lowering mass speeds the spring up.
- Remotion's `durationInFrames` plus a `durationRestThreshold` (for example 0.001) gives a spring of fixed length. That suits beat-locked work.

**Material 3** (useful for calm, explainer-style UI motion)
- Standard `(0.2, 0, 0, 1)`
- Standard decelerate `(0, 0, 0, 1)`
- Standard accelerate `(0.3, 0, 1, 1)`
- Emphasized decelerate `(0.05, 0.7, 0.1, 1)`
- Emphasized accelerate `(0.3, 0, 0.8, 0.15)`
- Durations run from 50 to 1000 ms in 50–100 ms steps.

**Flow plugin (aescripts)**
- Ships with 25 common curves plus downloadable packs (for example Ryan Summers' Flow Curves).
- Exports curves as cubic-bezier or CSS.
- Has "responsive overshoot & undershoot".
- The developer notes that AE can only do cubic interpolation, so true elastic or bounce shapes need expressions or extra keys.
- A community report says the bezier values Flow displays are rounded.

## 2. Expressions and what they produce (from the AE expression reference)
- **`wiggle(freq, amp, octaves=1, amp_mult=0.5, t=time)`**
  - More octaves add higher-frequency detail.
  - An amp_mult near 1 makes the shake harsher, with harmonics at similar amplitude.
  - The `t` parameter lets you offset or seed the shake, loop it, or ramp its speed.
- **Ramping a wiggle's frequency.** Animating `freq` directly causes jumps because "expressions have no memory". The fix is to keep freq at 1 and pass the integrated frequency (the area under the slider curve) as `t` (Dan Ebberts, motionscript).
  - Videoscript should build this in: an animated `freq` should always be integrated as phase.
- **Seamless looping wiggle:**
  ```
  t = time % loop
  w1 = wiggle(f, a, 1, .5, t)
  w2 = wiggle(f, a, 1, .5, t - loop)
  linear(t, 0, loop, w1, w2)
  ```
  The example uses freq 1, amp 110 and loop 3 s.
- **`temporalWiggle`:** wiggles the sampling time, not the value. It suits jittery playback of animated layers.
- **`smooth(width=0.2, samples=5)`:** a box filter over time. Use it to remove tracking jitter and to smooth audio amplitude.
- **`loopOut`/`loopIn(type, numKeyframes=0)`:**
  - `cycle` repeats.
  - `pingpong` alternates forward and back (breathing, idle motion).
  - `offset` accumulates the change each cycle (continuous rotation, scrolling).
  - `continue` keeps the last velocity (endless drift).
- **Inertial bounce (Animoplex/graymachine):** amp 5, freq 2, decay 4.
  ```
  value + v*(amp/100)*sin(freq*t*2π)/exp(decay*t)
  ```
  Here `v` is the velocity just before the last key, and the bounce applies for t < 1 s.
  - Typical ranges: amp 0.1–5, freq 1–4, decay 2–8.
  - Community fix for the blow-up: multiply by `Math.exp(-decay*t)` instead of dividing.
- **Ebberts overshoot:** freq 3, decay 5, with amp derived from velocity/ω. A higher freq gives a smaller overshoot.
- **Ebberts keyframe bounce-back:** elasticity e = 0.7 (each bounce is 70% of the last), gravity g = 5000, nMax = 9.
- **Audio-driven animation:**
  - Convert Audio to Keyframes creates an "Audio Amplitude" layer with Left, Right and Both Channels sliders, keyed every frame.
  - The standard remap is `linear(audioLev, 0, 15, 1.0, 2.0)` applied to scale.
  - Beat trigger: step back from the current frame to the last crossing of threshold 10, then run a squash-wobble with amp 25, freq 5, decay 4 from that point. Scale is `[x·w, y/w]`, which preserves volume.
  - For Videoscript, beat or onset detection should feed the trigger time directly.
- **`linear`/`ease`/`easeIn`/`easeOut(t, tMin, tMax, v1, v2)`:** clamped remaps. `ease` has zero velocity at both ends; `easeIn` and `easeOut` are zero on one side only. These are the core building blocks for "drive property B from property A".
- **`valueAtTime(time − i·delay)`:** delay or trail chains. For staggered text or followers, use about 2–4 frames per layer [unverified typical].
- **Marker-sync time remap (Ebberts):** a layer marker's comment names an action. The expression plays that segment of a precomp from the marker and clamps it before the next action. This is a good model for cues triggered by beat markers.
- **`seedRandom(offset, timeless=false)`:** `timeless=true` gives one stable random value per layer.
- **Other random functions:** `random()`, `gaussRandom()`, and `noise(v)`, which returns values from −1 to 1 and is smooth.
- **`posterizeTime(fps)`:** steps an expression at a lower rate. 8–12 gives choppy anime-style motion or a "on twos" look. `posterizeTime(1)` with `random()` gives one change per second.

## 3. Twelve principles applied to edits
**Squash and stretch:** keep volume constant, so scaleX × scaleY stays about 1. A typical impact squash is 110–130% / 90–77% [unverified]. Ebberts' wobble `[x·w, y/w]` does exactly this.

**Anticipation:** a small opposite move (5–15% of the main move, over 2–6 frames) before a zoom or whip [unverified]. The Ebberts and GSAP "anticipate" wiggle type is the programmatic version.

**Follow-through and overlap:** offset child layers by valueAtTime delays, and add inertial bounce on settle.

**Overshoot:** back c1 = 1.70158 gives about 10%. Practitioner pop-ins use 5–20% [unverified].

**Slow in / slow out:** the influence math in section 1. Ease out of beats, and cut on peak velocity.

**Arcs:** use curved spatial paths with separate X/Y eases (for example, X linear and Y quad) instead of straight lines.

**Timing:** use the bounce frame ratios above. Snaps in phonk edits are 2–6 frames; calm explainers use 12–24 frames per move [unverified].

**Staging and exaggeration:** one focal motion at a time, and push zoom and shake past realism, but on the beat.

## 4. Motion blur
- **Shutter angle:** 180° is the film default. 360° gives a full frame of blur, which is good for whips and smear transitions. Lower values (90° or less) look crisp and stuttery, for "action" frames [unverified].
- **Shutter phase:** set it to −½ × angle (−90 at 180°) so the blur is centred on the frame. That is the AE default since CS3, and Adobe calls it best for compositing over tracked footage. The old 0° phase trailed forward and stopped abruptly on keys.
- **Samples:** samples per frame (3D and shape layers) was 16 by default before CS3, with a maximum of 64. The adaptive limit for 2D layers goes up to 256. Too few samples cause echoes or strobing on fast moves.
- Tune the angle per project. Heavy blur reduces readability, so cut blur on text when it must be read.
- **Add blur** to any fast transform, zoom or whip, and to graphics composited onto camera footage, matching the footage's own blur (24p at a 1/48 shutter is equivalent to 180°).
- **Remove blur** for deliberately choppy "on twos" or posterized looks, and while text holds.
- For footage that is speed-ramped or doesn't move, use pixel-motion blur (CC Force Motion Blur or RSMB-style) [unverified; not fetched].

## 5. Masking, roto and tracking [mostly unverified: Adobe and Boris FX pages could not be fetched]
**Track mattes**
- Alpha uses the matte's opacity; Alpha Inverted cuts a hole.
- Luma uses brightness (white = visible); Luma Inverted is the opposite.
- Since AE 2023 the matte can be any layer chosen from a dropdown.
- Use luma for text-reveal-through-footage and gradient wipes.
- Use alpha for shapes and cutouts. Precompose before stacking mattes.

**Mask feather and expansion**
- Feather is 1–3 px for hard objects and 5–20 px for soft edges or vignettes. Large feathers (50–200 px) are for spot grades and relights.
- Expansion of −1 to −3 px chokes away edge halos.
- Variable-width feather handles motion-blurred edges.

**Roto Brush (AE)**
- Paint a base frame, then propagate. A green stroke adds, Alt or red subtracts.
- Freeze the result once it is clean.
- Refine Edge or Refine Soft Matte settings: Smooth, Feather, Contrast, Shift Edge (choke), Reduce Chatter (temporal smoothing), Use Motion Blur, Decontaminate Edge Colors.
- Workflow: use Standard quality while blocking out, then Best for the final. This matches Videoscript's plan of a fast draft and a quality final.

**Point vs. planar tracking**
- Point tracking (one or two points for position, rotation and scale) suits small, high-contrast features with little perspective change.
- Planar tracking (mocha) tracks a whole surface. It is robust to blur and partial occlusion, and its corner-pin output suits screen replacements, signs, and car or body surfaces.
- A 3D camera solve is needed when parallax matters.

**Stabilize, then track**
- Stabilize the shake out first, do the roto or comp in the stable space, then reapply the inverse.
- Parent overlays to a tracked null instead of baking keys.

**Cleaning jitter**
- Use `smooth(0.2, 5)`, or `smooth(0.1–0.3, 5–9)` per channel [the defaults are cited; the ranges are unverified].
- Or apply a low-pass filter or a Kalman filter to the track before applying it.

## 6. Easing preset table

| name | cubic-bezier / spring | use |
|---|---|---|
| `linear` | (0, 0, 1, 1) | speed holds, scrolling, wiggle phase |
| `soft` | (0.37, 0, 0.63, 1) (inOutSine, about AE Easy Ease) | calm explainer moves, b-roll pans |
| `smooth` | (0.65, 0, 0.35, 1) (inOutCubic) | general UI and text moves |
| `pro` | (0.76, 0, 0.24, 1) (inOutQuart, about 75% influence) | default for slide and position moves |
| `snap` | (0.87, 0, 0.13, 1) (inOutExpo, about 90–100% influence) | zoom transitions, whips, phonk moves |
| `slam` | (0.85, 0, 0.15, 1) (inOutCirc) | ultra-snappy punch-ins on the drop |
| `arrive` | (0.16, 1, 0.3, 1) (outExpo) | elements landing on the beat, title reveals |
| `arriveSoft` | (0.22, 1, 0.36, 1) (outQuint) | lower thirds, captions |
| `depart` | (0.7, 0, 0.84, 0) (inExpo) | whip-out into a cut, zoom-out exits |
| `departSoft` | (0.64, 0, 0.78, 0) (inQuint) | elements leaving frame |
| `pop` | (0.34, 1.56, 0.64, 1) (outBack, about 10% overshoot) | stickers, icons, text pop-ins |
| `anticipate` | (0.36, 0, 0.66, −0.56) (inBack) | wind-up before a zoom or launch |
| `swing` | (0.68, −0.6, 0.32, 1.6) (inOutBack) | playful swaps, card flips |
| `m3Emph` | (0.05, 0.7, 0.1, 1) | clean modern UI entrances |
| `m3Exit` | (0.3, 0, 0.8, 0.15) | clean modern UI exits |
| `velRamp` | (0.9, 0, 0.1, 1) applied in the speed domain | time-remap velocity edits |
| `spring.default` | tension 170, friction 26 (react-spring) | natural settle with no visible bounce |
| `spring.wobbly` | tension 180, friction 12 | bouncy pop-in, cartoony |
| `spring.stiff` | tension 210, friction 20 | fast, tight UI settle |
| `spring.remotion` | mass 1, damping 10, stiffness 100 | Remotion default, mild bounce |
| `bounce` (function) | inertial: amp 5, freq 2, decay 4; or e = 0.7, g = 5000, nMax = 9 | landings, impacts |
| `shakeDecay` (function) | wiggle(10–15 Hz, A) × e^(−5t) | camera shake on hits |

**Gaps you may want to re-check later** (the search budget was exhausted):
- Exact Roto Brush default values
- Flow's 25 preset bezier values
- Ben Marriott and Jake in Motion curve specifics
- Reddit threads

## Sources
- [Easings.net source: easings.yml (bezier values)](https://raw.githubusercontent.com/ai/easings.net/master/src/easings.yml)
- [Easings.net source: easingsFunctions.ts (formulas)](https://raw.githubusercontent.com/ai/easings.net/master/src/easings/easingsFunctions.ts)
- [GSAP eases](https://gsap.com/docs/v3/Eases/)
- [react-spring config constants](https://raw.githubusercontent.com/pmndrs/react-spring/main/packages/core/src/constants.ts)
- [Remotion spring()](https://www.remotion.dev/docs/spring)
- [Motion spring docs](https://motion.dev/docs/spring)
- [Material Components motion tokens](https://raw.githubusercontent.com/material-components/material-components-android/master/docs/theming/Motion.md)
- [AE expressions: Property methods](https://ae-expressions.docsforadobe.dev/objects/property/)
- [AE expressions: Interpolation](https://ae-expressions.docsforadobe.dev/general/interpolation/)
- [AE expressions: Random numbers](https://ae-expressions.docsforadobe.dev/general/random-numbers/)
- [AE expressions: posterizeTime](https://ae-expressions.docsforadobe.dev/general/global/)
- [Animoplex inertial bounce gist](https://gist.github.com/animoplex/aafd6a157282351c8dfeea385d969ef2)
- [motionscript: Bounce and overshoot](https://www.motionscript.com/articles/bounce-and-overshoot.html)
- [motionscript: Speed control](https://www.motionscript.com/articles/speed-control.html)
- [motionscript: Looping wiggle](https://www.motionscript.com/design-guide/looping-wiggle.html)
- [motionscript: Basic audio](https://www.motionscript.com/design-guide/basic-audio.html)
- [motionscript: Audio trigger](https://www.motionscript.com/design-guide/audio-trigger.html)
- [motionscript: Marker sync](https://www.motionscript.com/design-guide/marker-sync.html)
- [School of Motion: Graph editor intro](https://www.schoolofmotion.com/blog/intro-to-the-graph-editor-in-after-effects)
- [ProVideo Coalition: Motion blur](https://www.provideocoalition.com/motion_blur/)
- [Creative Cow: Easy ease softness](https://creativecow.net/forums/thread/easy-ease-adjusting-softness/)
- [VDCI: Custom ease](https://vdci.edu/learn/after-effects/mastering-motion-animations)
- [Adobe Community: Velocity and influence](https://community.adobe.com/t5/after-effects-discussions/keyframe-velocity-speed-and-influence-question/m-p/9624203/highlight/true)
- [aescripts Flow](https://aescripts.com/flow/)
- [aescripts Flow forum](https://aescripts.com/forums/discussion/1340/flow/p6)
- [Wikipedia: 12 principles of animation](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation)
- [Wikipedia: Match moving](https://en.wikipedia.org/wiki/Match_moving)
