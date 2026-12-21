# Reference-style techniques: After Effects builds and engine algorithms

**Sourcing note.** Roughly half of the numeric values below are quoted from the 45 pages I fetched ([S]); the rest are common practice or my own derivations ([P]), and nothing was tested in After Effects. No fetched source names the effect behind the AMV "scramble" (YouTube descriptions were unreadable; Adobe's user guide, Motion Array, Behance and Medium returned 403 and were skipped), so A4 is a reconstruction from sourced slice-glitch and Sapphire TileScramble builds.

Legend: [S n] = stated by fetched source n (third-party tutorials of uneven quality). [P] = common practice or derived, unsourced. Pixel values assume 1920x1080; scale by height/1080.

---

## A. Graphic collage + "scramble" block transition

### A1. Black-and-white halftone cutout
Subject isolated, crushed to two tones, mid-tones replaced by dots.
- **AE:** Cut out with Object Matte / Roto Brush, duplicate, keep the background on the lower copy [S6]. On the cutout: Threshold, then Noise above it to smooth the threshold edge; halftone texture underneath with Track Matte = cutout; cutout blend mode Linear Burn [S6]. Procedural dots: CC Ball Action on a solid, Ball Size 18-20 / Grid Spacing 5 [S5], or 30 / 5 at 1080p [S4]; Camera Lens Blur with Blur Map = footage precomp, Invert Blur Map on [S5]; then on alpha Levels 45/50, Gaussian Blur 5, Levels 50/100 [S4].
- **Algorithm:** (1) sidecar matte -> alpha. (2) L = 0.2126R + 0.7152G + 0.0722B; L' = smoothstep(0.25, 0.75, L) [P]. (3) Rotate screen coordinates 45 degrees; cell pitch p = 8-12 px [P]. (4) Read L' once per cell, at its centre, from a blurred copy. (5) r = 0.7 p sqrt(1 - L'); ink = smoothstep(r + 0.75, r - 0.75, distance) [P]. (6) L' < 0.3 solid ink, > 0.8 paper, dots between [P].
- **Polish:** Round antialiased dots; dots merge into a solid mass when the grid is too tight, and sizes must be rebuilt per resolution [S4]; grid locked to the screen, not the subject [P].

### A2. Big type behind subject, stroked panels, two-colour palette
- **AE:** Order: background, text, cutout copy [P]. Subject outline: Layer Styles > Stroke, white, Size 15-20 [S6][S7]. Panels: rounded rectangles, Roundness 24-48 px, stroke 4-8 px; Tint (Map Black To / Map White To) for the palette [P].
- **Algorithm:** Draw background, type (cap height 60-90% of frame height), panels, cutout; colour = mix(A, B, thresholded L). Rounded-rect SDF d = length(max(abs(p) - b + r, 0)) - r; fill d < 0, stroke abs(d) < w/2 [P].
- **Polish:** Type cropped by the frame and partly hidden by the subject; one accent colour; one stroke weight [P].

### A3. Stepped colour-block wipe
3-5 flat palette rectangles slide across in discrete jumps and hide the cut.
- **AE:** Solids with Hold position keyframes staggered 1-2 frames [P], or Posterize Time 8-12 fps [S1]. Total 6-10 frames ("eight frames at 24 fps"); past about 12 it stops reading as a transition [S1] (figures from glitch-transition guidance, applied here by analogy).
- **Algorithm:** t_i = clamp((t - i * stagger) / dur); x_i = start + (end - start) * floor(ease(t_i) * n) / n, n = 3-4; switch source at full coverage, then step out [P].
- **Polish:** Steps on the beat; unequal block heights (1/2, 1/3, 1/6); no easing inside a step, no motion blur [P].

### A4. "Scramble" slice shuffle
Image cut into horizontal strips, each shifted sideways by a random amount that re-rolls every few frames, while the strips get thinner.
- **AE, candidate builds:**
  - (a) Built-in: solid with Fractal/Turbulent Noise, Noise Type Block, Uniform Scaling off, Scale Width much greater than Scale Height, raised Contrast, Evolution `time*1000` or Random Seed `time*15` [S1][S3]. Precompose; Displacement Map: Use For Horizontal = Luminance, Max Horizontal 30-80 (peak 80-200 px on the cut frame), Max Vertical 0 [S1]. Keyframe Scale Height large to small for shrinking strips [P]. Posterize Time 8-12 fps [S1].
  - (b) Sapphire S_TileScramble: Tiles 10 (default; higher = smaller tiles), Scramble Speed 0.1, Scramble Rel Y 0 = horizontal only, Tile Rel Width/Height for strip aspect, Wrap No/Tile/Reflect, Seed 0.123 [S2]; keyframe Tiles upward [P]. A YouTube tutorial titled "Tile Scramble Tutorial After Effects" exists (title only readable) [S44].
  - (c) Wave Warp, Wave Type Square, small height, large width, direction 0 or 180 degrees [S1].
  - Probably not: Venetian Blinds only mattes strips (about 50% completion, width 2-4 px = scanlines) [S1]; Block Dissolve dissolves blocks without shifting [S43]; CC Scale Wipe stretches rather than slices [P].
- **Algorithm:** (1) N = round(mix(4, 48, t^2)): strip height 270 -> 22 px [P]. (2) tick = floor(time * 12) (8-12 fps [S1]). (3) row = floor(uv.y * N); optionally split rows into 1-3 segments [P]. (4) h = hash(row, segment, tick) in [-1, 1]. (5) amp = A (1 - abs(2t - 1)), A = 80-200 px [S1]. (6) uv.x = fract(uv.x + h * amp / width), wrapping [S2]. (7) source = hash(row) < t ? incoming : outgoing [P].
- **Polish:** Hard strip edges; time-quantised re-rolls in 2-6 frame spikes [S1]; wrap or mirror so no black gaps [S2]; hold keys; unequal strips look designed, smooth sine offsets look like a cheap wave [P].

### A5. Zoom blur
- **AE:** Adjustment layer about 20 frames across the cut: Scale 100 -> 250 -> 100%, blur 0 -> 60 -> 0 (Gaussian in that tutorial) [S8]; or Radial Fast Blur Amount 0 -> 20-50 -> 0 synced to scale, shutter 180 degrees [S9].
- **Algorithm:** dir = uv - centre; average tex(centre + dir * (1 - s * i / n)) over n = 16-32 taps, s = 0-0.25; jitter the first tap [P].
- **Polish:** Blur peaks at maximum zoom speed, zero at rest; avoid scaling past 300% [S9]; dither against banding [P].

---

## B. Editorial kinetic type in 3D space

### B1. Layers in z-space with a travelling camera
- **AE:** One-node camera acts like a real camera (pan/tilt, no orbit); two-node has a point of interest and is the default [S10]; one-node avoids point-of-interest flips [S11]. Rig: Camera -> CTRL_PAN_TILT -> CTRL_DOLLY (-> CTRL_ORBIT) [S13], or CAM_Z_Zoom -> CAM_Orbit_Rot -> CAM_Pos_Master [S11]. Lens: default 50 mm, film size 36 mm [S10]; 35 mm energetic, 85 mm compressed [S11]. Spacing: background +400 to +800 px, hero 0, foreground -120 to -250 px [S11]; deep parallax +6000 to +10000 with 400-500% scale compensation [S12]. Tilt 4-12 degrees [S11]. Drift: `wiggle(0.6,20)` position, `wiggle(0.5,0.3)` rotation [S13].
- **Algorithm:** zoom_px = W * focal / film = 1920 * 50 / 36 = 2667; horizontal FOV = 2 atan(film / 2 focal) = 39.6 degrees [P]. Camera at z = -zoom, so z = 0 renders 1:1; screen scale = zoom / (zoom + z); compensate with scale * dist / zoom [S12]. Sort back to front, premultiplied alpha, no depth write [P].
- **Polish:** Linear spatial interpolation stops boomerang drift [S11][S12]; cruise 150-300 px/s, settle with 80-85% incoming influence [S11]; re-rasterise text at on-screen size, soft type on push-ins is the cheap tell [P].

### B2. Depth of field and motion blur
- **AE:** Enable Depth of Field; Aperture 35-60 px, Blur Level 80-100% [S11]; 150 px+ or 200 for shallow focus [S12][S14]; Focus Distance `length(cam.toWorld([0,0,0]) - focus.toWorld([0,0,0]))` [S13]. Shutter 180 degrees filmic, 90 crisp UI [S11].
- **Algorithm:** One blur per flat layer: coc_px = aperture * zoom * abs(1/focus - 1/d) * blurLevel; radius coc/2. Motion blur: average 8-16 sub-frames across shutter/360 of a frame [P].
- **Polish:** Hero plane pin-sharp; rack focus between planes; blur in linear light [P].

### B3. Stroke draw-on (Trim Paths)
- **AE:** Shape layer, fill off, Round Cap; End 0 -> 100% over 1 s, Easy Ease; travelling segment: Start follows 0.3 s later; loop: Start 0, End 20%, Offset `time*180`; Trim Multiple Shapes Simultaneously or Individually [S15].
- **Algorithm:** Flatten to a polyline with cumulative arc length s in [0,1]; draw s in [start + offset, end + offset]; round caps at both cut ends.
- **Polish:** Arc-length trimming (constant speed), ease-out, optional taper [P].

### B4. Hand-drawn boil
- **AE:** Adjustment layer, Turbulent Displace Amount 5-10, Size 20-60 [S16] (or 5 / 40 [S18]); Random Seed `posterizeTime(4);random(100)`, 12 for faster [S16][S18]; or Evolution `posterizeTime(5); time*10000` [S17].
- **Algorithm:** seed = floor(time * boilFps), boilFps 4-12; d = (noise2(pixel / size, seed) - 0.5) * 2 * amount; sample tex(uv + d / resolution).
- **Polish:** Displace vectors or a 2x raster so edges stay crisp [P]; low values on small artwork, high only on big text [S16].

### B5. Typed text with cursor
- **AE:** Source Text expression: n = floor((time - inPoint) * 14); first n characters plus "|" while typing or when floor(time * 2) is even; 2-60 chars/s [S19].
- **Algorithm:** Same; lay out the full string once so wraps never jump.
- **Polish:** Monospaced font so the cursor does not jitter; slight random speed [S19].

### B6. Text scramble / decode
- **AE:** Text animator Character Offset + Range Selector: Offset keyed 2 -> 12 over 3 s with `loopOut()`, Units Index, Randomize Order On [S20]. Preset "Decoder Fade In"; `wiggle(4,40)` on Character Offset [P].
- **Algorithm:** Glyph i resolves at r_i = (i + jitter_i) / N; before that show charset[hash(i, floor(time * 15))] [P].
- **Polish:** Fixed advance widths; scramble within the same character class [P].

### B7. Heat-map silhouette
- **AE:** Matte + Colorama (Get Phase From: Intensity, custom Output Cycle) or Tritone [P]. Palettes: Iron = black, red, orange, yellow, white; Inferno = black, purple, magenta, orange, yellow [S21].
- **Algorithm:** L -> slight blur -> contrast -> 256x1 LUT -> bloom on the top 20% -> alpha from matte [P].
- **Polish:** Grade before the LUT; soft source, grain and gentle bloom after [S21].

### B8. Glow
- **AE:** Three stacked Glows: Threshold 75%; Radius 50 / Intensity 1, 250 / 0.8, 500 / 0.6 [S7].
- **Algorithm:** Bright-pass 0.75 -> three blur radii from a mip chain -> add with weights 1, 0.8, 0.6 in linear light.
- **Polish:** Multi-radius falloff instead of one blur; glow keeps source hue [P].

### B9. Radial light background
- **AE:** Gradient Ramp (Radial) or a large feathered ellipse, 2-4% noise [P].
- **Algorithm:** mix(inner, outer, smoothstep(0, R, length((uv - c0) * aspect))), R = 0.7-1.1 frame heights; dither [P].
- **Polish:** Off-centre hot spot; no banding [P].

### B10. Ink-blot / liquid shapes
- **AE:** Adjustment layer: Gaussian Blur 50 -> Simple Choker 50; optional Roughen Edges Border 25, Edge Sharpness 1, Fractal Influence 0 [S22]. Or Gaussian Blur 2 -> Matte Choker 50, in that order [S23]. Or blur + Levels on alpha, input black/white pulled together; too tight gives crunchy edges [S24].
- **Algorithm:** Shapes -> alpha buffer -> Gaussian blur (sigma 15-25 px) -> smoothstep(0.48, 0.52, alpha) -> recolour [P].
- **Polish:** Keep a 1-2 px soft edge [P]; slow approach speeds read as liquid [S23].

### B11. Ring of layers
- **AE:** Rotation `360/(thisComp.numLayers-1)*index + slider`, anchor offset by a Radius slider on a "Center" null [S25]. 3D: position [cx + R sin a, cy, cz + R cos a], Y rotation a [P].
- **Algorithm:** a_i = 2 pi i / N + spin; model = T(centre) Ry(a_i) T(0, 0, -R).
- **Polish:** R >= 1.15 N width / 2 pi so cards never touch; dim rear items [P].

### B12. Scatter / explode with trails
- **AE:** Precompose the motion, then Echo: Echo Time -0.020, Number of Echoes 40, Decay 0.90 [S26]. Negative time trails behind; Add/Screen for luminous trails; precompose so upstream effects are echoed [S27].
- **Algorithm:** p_i(t) = p0 + v_i easeOut(t); draw frame(t - 0.02k), k = 0..n, weight decay^k; or feedback buffer acc = max(acc * decay, current).
- **Polish:** Sub-frame echo spacing gives streaks, not stamps [P]; cache, high counts are expensive [S27].

---

## C. Silhouette pop-art lyric edits

### C1. Pure silhouette
- **AE:** Green screen: Keylight, View Screen Matte, Clip Black 40, Clip White 70, Screen Softness 3, then a colour solid with Track Matte = footage [S28]. Otherwise Threshold (brighter than the level -> one colour, darker -> the other), smoothed first to stop speckle [S29]; level 110-128 of 255, or Levels pulled to mid-grey, then Fill [P].
- **Algorithm:** Sidecar segmentation matte -> temporal smoothing -> blur 1-2 px -> smoothstep(0.45, 0.55) -> flat fill. Fallback: L -> blur sigma 1.5-3 px -> threshold. White accessories: L > 0.85 inside the matte [P].
- **Polish:** No speckle [S29]; edge stable between frames; no interior detail except one white accent [P].

### C2. Offset outline
- **AE:** Layer Styles > Stroke, white, Size 15-20 [S6][S7]. Or Fill + Simple Choker about -66 (negative expands) + CC Composite [S30]. Minimax (Maximum) when Simple Choker cannot reach far enough, original knocked out with Silhouette Alpha [S24]. Line only: Simple Choker -100 -> Auto-trace -> Vegas [S31].
- **Algorithm:** Distance field of the matte (jump flood); outline where sdf is in [gap, gap + w], gap 6-12 px, w 6-10 px [P].
- **Polish:** Round dilation, constant gap, temporally smoothed matte [P].

### C3. Vector pattern backgrounds
- **AE:** Concentric circles: stroked ellipse + Repeater, Position 0,0, Scale 120% [S32]. Burst: Repeater rotation = 360 / copies (12 -> 30 degrees, 24 -> 15), anchor at centre [S32][S33]. Start/End Opacity 100 -> 0 for fades [S32].
- **Algorithm:** Rings: fract(length(p) / pitch - t * speed) < duty. Burst: fract(atan2(p.y, p.x) * N / 2 pi + t) < 0.5.
- **Polish:** Derivative-based antialiasing; slow drift (rings 20-60 px/s, burst 3-10 degrees/s) [P].

### C4. Halftone dot gradients and tinting
- **AE:** Gradient -> CC Ball Action as A1 [S4][S5]; tint with Colorama above Threshold, or Invert; Linear Burn seats dots on colour [S6]. Color Halftone is not a stock AE effect [P].
- **Algorithm:** A1 with L replaced by a gradient; mix(bg, dotColour, ink).
- **Polish:** Dots shrink to zero rather than clip [P].

### C5. Cloned subjects
- **AE:** Duplicate the matted layer, offset position and time 2-4 frames, flat fill per copy [P].
- **Algorithm:** Draw silhouette(t - i * delay) at offset i * (dx, dy), back to front.
- **Polish:** Even spacing, at most 4 copies, delays on the beat [P].

### C6. Lyric typography (serif + condensed italic)
- **AE:** Two text runs, baseline aligned, word-timed animators as D5 [P].
- **Algorithm:** Per-run fonts; condensed run 1.3-1.6x larger to match serif x-height; leading 0.85-0.95 [P].
- **Polish:** Optical size matching; one emphasised word per line [P].

### C7. Blur dissolve
- **AE:** Outgoing clip: Gaussian Blur keyed from 0 upward while Opacity fades over the overlap [S34]; 0 -> 40-80 px over 8-15 frames [P].
- **Algorithm:** b = sin(pi t) Bmax; mix(blur(A, b), blur(B, b), smoothstep(0.3, 0.7, t)).
- **Polish:** Clamp edges so borders do not darken; mix in linear light [P].

### C8. Rounded frame border
- **AE:** Full-frame rounded-rect matte, inset 24-40 px, radius 32-60 px [P].
- **Algorithm:** Rounded-rect SDF mask as the last pass.
- **Polish:** Applied after all effects; equal inset on every side [P].

---

## D. Product / UI card motion

### D1. Rounded cards with animated size and radius
- **AE:** Shape-layer Rectangle Path, keyframe Size and Roundness [P].
- **Algorithm:** Rounded-rect SDF with size and r as uniforms (never scale a bitmap); r <= min(w, h) / 2.
- **Polish:** Radius constant in pixels while size changes; inner radius = outer - padding [P].

### D2. Soft shadows
- **AE:** Three stacked Drop Shadows, Direction 180: 35% / distance 2 / softness 4; 20% / 8 / 20; 12% / 24 / 60 [S35]. Lift: distance 4 -> 20, softness 4 -> 30, opacity 50 -> 30%, slight scale-up [S35]. Colour: darker, more saturated background hue, not black [S35].
- **Algorithm:** shadow_k = opacity_k * (1 - smoothstep(-sigma_k, sigma_k, sdf(p - offset_k))).
- **Polish:** Contact plus ambient layers, not one grey blob [S35].

### D3. 3D tilt and flip
- **AE:** Back face rotated 180 degrees on Y and parented; opacity `toCompVec([0, 0, 1])[2] > 0 ? value : 0` hides the face turned away [S36]. Swap content mid-flip; parallel light for flat lighting [S45]. Tilt 8-15 degrees [P].
- **Algorithm:** model = Ry(theta); pick the face by the sign of the transformed normal's z; shade = 1 - 0.15 abs(sin theta) [P].
- **Polish:** Spring-driven theta; shadow responds; one quad, two textures [P].

### D4. Logo reveal from a ring of dots
- **AE:** Ellipse stroke with Dashes: Dash 0, Round Cap, Stroke Width 8, Gap 16 (dot diameter = stroke width) [S37]; Offset `time*60`; Trim Paths End 0 -> 100% [S37].
- **Algorithm:** N dots at 2 pi i / N; stagger scale-in 20-30 ms; rotate; converge to logo anchor points; cross-fade to the mark [P].
- **Polish:** Per-dot spring; small overshoot on the final mark [P].

### D5. Per-letter wordmark reveal
- **AE:** Text animator (Opacity 0, Position offset) + Range Selector, Shape Ramp Up, Ease High/Low about 50%; Square looks choppy [S38]. Start 0 -> 100% in 15 frames at 30 fps [S39].
- **Algorithm:** t_i = clamp((t - i * stagger) / dur), stagger 20-40 ms, dur 400-600 ms; y = (1 - ease(t_i)) * 0.4 em; alpha = ease(t_i) [P].
- **Polish:** Overlapping staggers; baseline clip mask [P].

### D6. Colour-variant cycling
- **AE:** Fill/Tint keyframes or precomp swap behind a wipe [P].
- **Algorithm:** Interpolate in OKLCH over 300-500 ms; update shadow and reflection tints together [P].
- **Polish:** No grey midpoint; background shifts with the product [P].

### D7. Floor reflection
- **AE:** Duplicate, Scale Y -100, place below, blend Soft Light [S40]. Opacity 20-40%, blur 4-12 px, gradient or Linear Wipe fade [P]. Related floor shadow: Gaussian Blur 10, opacity 30-50%, Linear Wipe 40%, Feather 200 [S35].
- **Algorithm:** Flip about the floor line; alpha *= opacity * (1 - smoothstep(0, 0.4 height, distance)); blur grows with distance.
- **Polish:** Fades out before the frame edge; tight contact line [P].

### D8. Spring / bounce settle
- **AE:** Inertial bounce: value + v * amp * sin(freq * t * 2 pi) / exp(decay * t), v = velocity just before the last keyframe; amp 0.05-0.06, freq 3, decay 6 [S41][S42]. Ranges: amp 0.03 subtle to 0.1 cartoonish, freq 2-4, decay 5-8 for UI [S42].
- **Algorithm:** Damped spring; freq 3 / decay 6 equals omega 19.8 rad/s, damping ratio 0.30 (stiffness 391, damping 12, mass 1) [P].
- **Polish:** One visible overshoot, 5-8% at most; never bounce opacity [P].

### D9. Background gradients
- **AE:** Gradient Ramp or 4-Color Gradient, slow stops, 2-3% noise [P].
- **Algorithm:** 2-4 soft radial blobs summed in OKLab, drifting over 8-20 s, dithered [P].
- **Polish:** Low contrast behind the product; no banding [P].

---

## Sources

1. https://glitchology.com/after-effects-glitch/
2. https://borisfx.com/documentation/sapphire/ae/tilescramble/
3. https://www.storyblocks.com/resources/tutorials/distort-effects
4. https://kott.io/journal/halftone-effect-after-effects-cc-ball-action
5. https://borisfx.com/blog/create-after-effects-halftone-plugin-2-methods/
6. https://editingvisuals.com/blogs/tutorials/y2k-halftone-effect-after-effects
7. https://editingvisuals.com/blogs/tutorials/object-outline-effect-after-effects
8. https://aejuice.com/blog/how-to-create-a-smooth-zoom-blur-transition-in-after-effects/
9. https://www.styleframe.ai/blog/how-to-do-zoom-in-after-effects
10. https://schoolofmotion.com/blog/cameras-after-effects
11. https://trydemotion.com/blog/after-effects-motion-techniques
12. https://designkkashi.com/en/after-effects-parallax-2-5d-depth-map-expression-guide/
13. https://olafmotion.com/tutorials/how-to-create-a-camera-rig-in-after-effects/
14. https://www.nobledesktop.com/learn/after-effects/animating-3d-layers-depth-of-field
15. https://www.crazypoint.com/en/notes/trim-paths-after-effects/
16. https://www.premiumbeat.com/blog/wiggle-text-line-boil/
17. https://motiondesign.school/blog/cartoon-effect-stylization-with-turbulent-displace/
18. https://brandonberlew.com/how-to-create-the-cartoon-wiggle-animation-style-in-after-effects/
19. https://aeexpressions.com/expressions/text/typewriter-effect-with-blinking-cursor
20. https://www.nobledesktop.com/learn/after-effects/even-more-text-animation
21. https://immerground.com/blog/thermal-camera-effect-video
22. https://www.nobledesktop.com/learn/after-effects/metaballs-animation
23. https://note.com/kagehito_muji/n/n394482356fe9?hl=en
24. https://schoolofmotion.com/blog/toon-shaded-after-effects
25. https://creativecow.net/forums/thread/distribute-evenly-in-a-circle/
26. https://riztagar.com/echo-effect-in-after-effects/
27. https://adobevideoworld.com/echo-effect-after-effects/
28. https://aejuice.com/blog/how-to-create-a-stunning-silhouette-effect-in-after-effects/
29. https://modulate.to/effects/threshold/
30. https://aejuice.com/blog/how-to-add-stroke-to-image-in-after-effects/
31. https://creativecow.net/forums/thread/cut-out-people-and-offset-stroke-effect-to-roto-brush/
32. https://aftereffectscloud.com/2026/08/09/how-to-use-the-repeater-in-adobe-after-effects-create-repeating-shape-animations/
33. https://adobevideoworld.com/repeater-after-effects/
34. https://digitalfilms.wordpress.com/2011/06/18/simple-effects-techniques/
35. https://leggerolab.com/layerstyles-pro/guides/drop-shadow-after-effects
36. https://community.adobe.com/t5/after-effects/flipping-multiple-cards-in-one-composition/td-p/10548132
37. https://visualwiseai.com/how-to-create-dotted-or-dashed-lines-in-after-effects/
38. https://www.premiumbeat.com/blog/animate-individual-letters-in-after-effects/
39. https://suza.pro/after-effects-text-reveal-range-selector/
40. https://www.nobledesktop.com/learn/after-effects/create-a-dynamic-background-in-after-effects
41. https://www.crazypoint.com/en/notes/inertial-bounce-after-effects/
42. https://olafmotion.com/tips/after-effects-bounce-expression/
43. https://borisfx.com/blog/after-effects-dissolve-transition-tutorial/
44. https://www.youtube.com/watch?v=LQP6XGT5h0c (title only; description not readable)
45. https://www.uxinmotion.com/blog/how-to-animate-a-3d-card-flip-in-after-effects

Refused or unreachable, skipped: helpx.adobe.com (403), motionarray.com (403), behance.net (403), toolify.ai (403), medium.com (403), jjgifford.com, aftereffectsbeginner.com, videofort.com, discussions.apple.com.
