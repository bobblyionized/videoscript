# Reference-style techniques: After Effects builds and engine algorithms

**Sourcing note.** Roughly half of the numeric values below are quoted from the 45 pages I fetched ([S]); the rest are common practice or my own derivations ([P]), and nothing was tested in After Effects. No fetched source names the effect behind the AMV "scramble" (YouTube descriptions were unreadable; Adobe's user guide, Motion Array, Behance and Medium returned 403 and were skipped), so A4 is a reconstruction from sourced slice-glitch and Sapphire TileScramble builds.

Legend: [S n] = stated by fetched source n (see Sources; these are third-party tutorials of uneven quality). [P] = common practice or derived, unsourced. Pixel values assume 1920x1080; scale by height/1080.

---

## A. Graphic collage + "scramble" block transition

### A1. Black-and-white halftone cutout
Subject isolated, crushed to two tones, mid-tones replaced by dots.
- **AE:** Cut out with Object Matte / Roto Brush, duplicate, keep the background on the lower copy [S6]. On the cutout: Threshold, then Noise above it to break the edge [S6]. Halftone texture under the cutout with Track Matte = cutout; cutout blend mode Linear Burn [S6]. Procedural dots: CC Ball Action on a solid, Ball Size 18-20 / Grid Spacing 5 [S5], or 30 / 5 at 1080p [S4]; Camera Lens Blur with Blur Map Layer = footage precomp, Invert Blur Map on [S5]; then on alpha: Levels 45/50, Gaussian Blur 5, Levels 50/100 [S4].
- **Algorithm:** (1) sidecar matte -> alpha. (2) L = 0.2126R + 0.7152G + 0.0722B; L' = smoothstep(0.25, 0.75, L) [P]. (3) Rotate screen coordinates 45 degrees; cell pitch p = 8-12 px [P]. (4) Read L' at the cell centre from a blurred or mip copy. (5) r = 0.7 * p * sqrt(1 - L') [P]; ink = smoothstep(r + 0.75, r - 0.75, distance to cell centre). (6) Zones: L' < 0.3 solid ink, > 0.8 paper, dots between [P]. (7) out = mix(paper, inkColour, ink) * alpha.
- **Polish:** One luminance sample per cell (round dots); antialiased dot edges; dots merge into a solid mass when the grid is too tight for the dot size, and values must be rebuilt per resolution [S4]; grid locked to the screen, not the subject [P].

### A2. Big type behind subject, stroked panels, two-colour palette
- **AE:** Order: background, text, cutout copy [P]. Subject outline: Layer Styles > Stroke, white, Size 15-20 [S6][S7]. Panels: shape-layer rounded rectangles, Roundness 24-48 px, stroke 4-8 px [P]. Palette: Tint (Map Black To / Map White To) [P].
- **Algorithm:** Draw background, type (cap height 60-90% of frame height [P]), panels, cutout. Two-tone remap: mix(colourA, colourB, thresholded L). Rounded-rect SDF: d = length(max(abs(p) - b + r, 0)) - r; fill where d < 0, stroke where abs(d) < w/2.
- **Polish:** Type cropped by the frame and partly hidden by the subject; one accent colour; one stroke weight for all panels [P].

### A3. Stepped colour-block wipe
3-5 flat palette rectangles slide across in discrete jumps and hide the cut.
- **AE:** Solids with Hold position keyframes, staggered 1-2 frames [P], or Posterize Time 8-12 fps [S1]. Total 6-10 frames ("eight frames at 24 fps"); past about 12 frames it stops reading as a transition [S1].
- **Algorithm:** For block i: t_i = clamp((t - i * stagger) / dur); x_i = start + (end - start) * floor(ease(t_i) * n) / n, n = 3-4 steps [P]. Switch source when coverage reaches 100%, then step the blocks out.
- **Polish:** Steps land on the beat; blocks of unequal height (1/2, 1/3, 1/6 of frame); no easing inside a step, no motion blur [P].

### A4. "Scramble" slice shuffle
Image cut into horizontal strips, each shifted sideways by a random amount that re-rolls every few frames, while the strips get thinner.
- **AE, three candidate builds:**
  - (a) Built-in: solid with Fractal/Turbulent Noise, Noise Type Block, Uniform Scaling off, Scale Width much greater than Scale Height, raised Contrast, Evolution `time*1000` or Random Seed `time*15` [S1][S3]. Precompose; Displacement Map on the footage or an adjustment layer: Use For Horizontal = Luminance, Max Horizontal 30-80 (peak 80-200 px on the cut frame), Max Vertical 0 [S1]. Keyframe Scale Height large to small for shrinking strips [P]. Posterize Time 8-12 fps [S1].
  - (b) Plugin: Sapphire S_TileScramble: Tiles 10 (default; higher = smaller tiles), Scramble Speed 0.1, Scramble Rel Y 0 = horizontal only, Tile Rel Width/Height set strip aspect, Wrap No/Tile/Reflect, Seed 0.123 [S2]. A YouTube tutorial titled "Tile Scramble Tutorial After Effects" exists (title only readable) [S44]. Keyframe Tiles upward [P].
  - (c) Wave Warp, Wave Type Square, small height, large width, direction 0 or 180 degrees [S1].
  - Probably not: Venetian Blinds only mattes strips (about 50% completion, width 2-4 px = scanlines) [S1]; Block Dissolve dissolves in blocks without shifting [S43]; CC Scale Wipe stretches rather than slices [P].
- **Algorithm:** (1) N = round(mix(4, 48, t^2)), strip height 270 -> 22 px [P]. (2) tick = floor(time * 12) (8-12 fps [S1]). (3) row = floor(uv.y * N); optionally split each row into 1-3 segments [P]. (4) h = hash(row, segment, tick) in [-1, 1]. (5) amp = A * (1 - abs(2t - 1)), A = 80-200 px [S1]. (6) uv.x = fract(uv.x + h * amp / width) (wrap [S2]). (7) source = hash(row) < t ? incoming : outgoing [P]. (8) Sample with nearest row index.
- **Polish:** Hard strip edges; time-quantised re-rolls with 2-6 frame spikes [S1]; hold or linear keys [P]; wrap or mirror so no black gaps [S2]; unequal strip heights look designed, smooth sine offsets look like a cheap wave [P].

### A5. Zoom blur
- **AE:** Adjustment layer about 20 frames across the cut: Scale 100 -> about 250 -> 100%, blur 0 -> about 60 -> 0 (Gaussian in that tutorial) [S8]; or Radial Fast Blur Amount 0 -> 20-50 -> 0 synced to scale [S9]; shutter angle 180 degrees [S9].
- **Algorithm:** dir = uv - centre; colour = average over i of tex(centre + dir * (1 - s * i / n)), n = 16-32, s = 0-0.25 [P]; jitter the first tap per pixel.
- **Polish:** Blur peaks at maximum zoom speed and is zero at rest; avoid scaling past 300% [S9]; enough taps plus dither to hide banding [P].

---

## B. Editorial kinetic type in 3D space

### B1. Layers in z-space with a travelling camera
- **AE:** One-node camera behaves like a real camera (pan/tilt, no orbit); two-node has a point of interest and is the default [S10]; one-node avoids point-of-interest flips [S11]. Rig: Camera -> CTRL_PAN_TILT -> CTRL_DOLLY (-> CTRL_ORBIT) [S13], or CAM_Z_Zoom -> CAM_Orbit_Rot -> CAM_Pos_Master with separated dimensions [S11]. Lens: default 50 mm, film size 36 mm [S10]; 35 mm energetic, 50 mm balanced, 85 mm compressed [S11]. Spacing: background +400 to +800 px, hero 0, foreground -120 to -250 px [S11]; deep parallax +6000 to +10000 with 400-500% scale compensation [S12]. Tilt 4-12 degrees [S11]. Drift: `wiggle(0.6,20)` position, `wiggle(0.5,0.3)` rotation, `smooth(0.2,5)` [S13].
- **Algorithm:** zoom_px = W * focal / film (1920 * 50 / 36 = 2667 px; horizontal FOV = 2 * atan(film / (2 * focal)) = 39.6 degrees) [P]. Camera at z = -zoom looking down +z, so z = 0 renders 1:1. Screen scale = zoom / (zoom + z); compensate with scale * (dist / zoom) [S12]. Sort back to front, premultiplied alpha, no depth write [P]. Animate the null chain, not the camera.
- **Polish:** Linear spatial interpolation to stop boomerang drift [S11][S12]; cruise 150-300 px/s, hard settle with 80-85% incoming influence [S11]; re-rasterise text at its on-screen size (soft type on push-ins is the cheap tell) [P].

### B2. Depth of field and motion blur
- **AE:** Enable Depth of Field; Aperture 35-60 px, Blur Level 80-100% [S11]; 150 px+ or 200 for shallow focus [S12][S14]; Focus Distance by expression: `length(cam.toWorld([0,0,0]) - focus.toWorld([0,0,0]))` [S13]. Shutter 180 degrees filmic, 90 degrees crisp UI [S11].
- **Algorithm:** One blur per flat layer: coc_px = aperture * zoom * abs(1/focus - 1/d) * blurLevel [P]; disc or Gaussian blur, radius coc/2, premultiplied. Motion blur: average 8-16 sub-frames across shutter/360 of a frame [P].
- **Polish:** Hero plane pin-sharp; rack focus between planes; blur in linear light; enough samples to avoid strobing [P].

### B3. Stroke draw-on (Trim Paths)
- **AE:** Shape layer, fill off, Round Cap; Trim Paths End 0 -> 100% over 1 s, Easy Ease; travelling segment: Start follows 0.3 s later; loop: Start 0, End 20%, Offset `time*180`; Trim Multiple Shapes Simultaneously or Individually [S15]. Stroke 6-10 px [P].
- **Algorithm:** Flatten path to a polyline with cumulative arc length s in [0,1]; draw only s in [start + offset, end + offset]; stroke via SDF or tessellation with round caps at both cut ends.
- **Polish:** Arc-length trimming (constant speed); round caps; ease-out; optional taper [P].

### B4. Hand-drawn boil
- **AE:** Adjustment layer, Turbulent Displace Amount 5-10, Size 20-60 [S16] (or 5 / 40 [S18]); Random Seed = `posterizeTime(4);random(100)`, 12 for faster [S16][S18]; or Evolution = `posterizeTime(5); time*10000` [S17].
- **Algorithm:** seed = floor(time * boilFps), boilFps 4-12; d = (noise2(pixel / size, seed) - 0.5) * 2 * amount; sample tex(uv + d / resolution); 2-3 octaves.
- **Polish:** Displace vector geometry or a 2x raster so edges stay crisp [P]; lower values on small animation, higher only on big text [S16].

### B5. Typed text with cursor
- **AE:** Source Text expression: n = floor((time - inPoint) * 14); output first n characters plus "|" while typing or when floor(time * 2) is even; range 2-60 chars/s [S19].
- **Algorithm:** Same; lay out the full string once and reveal glyphs so wraps never jump.
- **Polish:** Monospaced font so the cursor does not jitter; small random speed variation [S19]; cursor solid while typing, blinking after [P].

### B6. Text scramble / decode
- **AE:** Text animator Character Offset + Range Selector: Offset keyed 2 -> 12 over 3 s with `loopOut()`, Units Index, Randomize Order On [S20]. Preset "Decoder Fade In" contains Character Offset, Opacity and a Range Selector [P]; `wiggle(4,40)` on Character Offset [P].
- **Algorithm:** Glyph i resolves at r_i = (i + jitter_i) / N; while t < r_i show charset[hash(i, floor(time * 15))], else the true glyph.
- **Polish:** Fixed advance widths; scramble within the same character class; near left-to-right resolve [P].

### B7. Heat-map silhouette
- **AE:** Matte + Colorama (Get Phase From: Intensity; custom Output Cycle), or Tritone / gradient map [P]. Palettes: Iron = black, red, orange, yellow, white; Inferno = black, purple, magenta, orange, yellow [S21].
- **Algorithm:** L -> slight blur -> contrast -> 256x1 LUT lookup -> bloom on the top 20% -> alpha from matte.
- **Polish:** Grade before the LUT; soft source, grain and gentle bloom after [S21]; interpolated stops, no banding [P].

### B8. Glow
- **AE:** Three stacked Glows: Threshold 75%, Radius 50 / Intensity 1; Radius 250 / 0.8; Radius 500 / 0.6 [S7].
- **Algorithm:** Bright-pass at 0.75 -> blur at three radii via mip chain -> add with weights 1, 0.8, 0.6 in linear light.
- **Polish:** Multi-radius falloff instead of one blur; additive in linear; glow keeps source hue [P].

### B9. Radial light background
- **AE:** Gradient Ramp (Radial Ramp) or a large feathered ellipse, 2-4% noise [P].
- **Algorithm:** c = mix(inner, outer, smoothstep(0, R, length((uv - c0) * aspect))), R = 0.7-1.1 frame heights; dither +/- 0.5/255 [P].
- **Polish:** Off-centre hot spot; dithered; subtle vignette [P].

### B10. Ink-blot / liquid shapes
- **AE:** Adjustment layer: Gaussian Blur 50 -> Simple Choker Choke Matte 50; optional Roughen Edges Border 25, Edge Sharpness 1, Fractal Influence 0 [S22]. Or Gaussian Blur 2 -> Matte Choker Choke Matte 50, in that order [S23]. Or blur + Levels on alpha with input black/white pulled together; too tight gives crunchy edges [S24].
- **Algorithm:** Shapes -> alpha buffer -> Gaussian blur (sigma 15-25 px for a 50 px merge reach [P]) -> alpha' = smoothstep(0.5 - e, 0.5 + e, alpha), e about 0.02 -> recolour.
- **Polish:** Keep a 1-2 px soft edge; slow approach speeds read as liquid [S23]; blur scaled to shape size [P].

### B11. Ring of layers
- **AE:** Rotation `360/(thisComp.numLayers-1)*index + slider` with anchor offset by a Radius slider on a "Center" null [S25]. 3D: position [cx + R sin a, cy, cz + R cos a], Y rotation a [P].
- **Algorithm:** a_i = 2 pi i / N + spin; model = T(centre) * Ry(a_i) * T(0, 0, -R); dim rear items.
- **Polish:** R >= 1.15 * N * width / (2 pi) so cards never touch; slight camera tilt [P].

### B12. Scatter / explode with trails
- **AE:** Precompose the motion, then Echo: Echo Time -0.020, Number of Echoes 40, Decay 0.90 [S26]. Negative time trails behind; Add/Screen for luminous trails; Echo ignores effects above it unless precomposed [S27].
- **Algorithm:** p_i(t) = p0 + v_i * easeOut(t); draw frame(t - 0.02k) for k = 0..n with weight decay^k; or feedback buffer acc = max(acc * decay, current).
- **Polish:** Sub-frame echo spacing gives a streak, not stamps [P]; high counts are expensive, cache them [S27].

---

## C. Silhouette pop-art lyric edits

### C1. Pure silhouette
- **AE:** Green screen: Keylight, View = Screen Matte, Clip Black 40, Clip White 70, Screen Softness 3, then a colour solid with Track Matte = footage [S28]. Otherwise Threshold (brighter than the level -> one colour, darker -> the other), smoothing first to stop speckle [S29]; level about 110-128 of 255, or Levels input black/white pulled to mid-grey, then Fill [P].
- **Algorithm:** Preferred: sidecar segmentation matte -> temporal smoothing -> blur 1-2 px -> smoothstep(0.45, 0.55) -> flat fill. Fallback: L -> blur sigma 1.5-3 px -> threshold. White accessories: second mask where L > 0.85 inside the matte [P].
- **Polish:** No speckle [S29]; edge stable between frames; no interior detail except one deliberate white accent [P].

### C2. Offset outline
- **AE:** Layer Styles > Stroke, white, Size 15-20 [S6][S7]. Or Fill + Simple Choker Choke Matte about -66 (negative expands) + CC Composite [S30]. Minimax (Maximum, alpha and colour) when Simple Choker cannot reach far enough, original knocked out with Silhouette Alpha [S24]. Line only: Simple Choker -100 -> Auto-trace -> Vegas [S31].
- **Algorithm:** Distance field of the matte (jump flood); outline where sdf is in [gap, gap + w], gap 6-12 px, w 6-10 px [P]; composite under the subject.
- **Polish:** Euclidean (round) dilation, constant gap, temporally smoothed matte [P].

### C3. Vector pattern backgrounds
- **AE:** Concentric circles: stroked ellipse + Repeater, Position 0,0, Scale 120% [S32]. Radial burst: Repeater rotation = 360 / copies (12 -> 30 degrees, 24 -> 15 degrees), anchor at centre [S32][S33]. Start/End Opacity 100 -> 0 for fades [S32].
- **Algorithm:** Rings: fract(length(p) / pitch - t * speed) < duty. Burst: fract(atan2(p.y, p.x) * N / (2 pi) + t) < 0.5. Antialias with screen-space derivatives.
- **Polish:** Analytic antialiasing; slow drift (rings 20-60 px/s, burst 3-10 degrees/s); two flat colours [P].

### C4. Halftone dot gradients and tinting
- **AE:** Gradient -> CC Ball Action (values as A1 [S4][S5]); tint by Colorama placed above Threshold, or Invert [S6]; Linear Burn seats dots on colour [S6]. Color Halftone is not a stock AE effect [P].
- **Algorithm:** A1 with L replaced by a gradient g(uv); out = mix(bg, dotColour, ink).
- **Polish:** Dots shrink to zero rather than clip; 45-degree screen [P].

### C5. Cloned subjects
- **AE:** Duplicate the matted layer, offset position and time by 2-4 frames, flat fill per copy [P].
- **Algorithm:** Draw silhouette(t - i * delay) at offset i * (dx, dy), back to front, one palette colour each.
- **Polish:** Even spacing, at most 4 copies, delays on the beat [P].

### C6. Lyric typography (serif + condensed italic)
- **AE:** Two text layers or runs, baseline aligned, word-timed animators (see D5) [P].
- **Algorithm:** Per-run fonts; condensed run sized 1.3-1.6x to match serif x-height; leading 0.85-0.95 [P].
- **Polish:** Optical size matching; one emphasised word per line [P].

### C7. Blur dissolve
- **AE:** Outgoing clip: Gaussian Blur keyed from 0 upward while Opacity fades over the overlap [S34]; about 0 -> 40-80 px over 8-15 frames, incoming reversed [P].
- **Algorithm:** b = sin(pi t) * Bmax; out = mix(blur(A, b), blur(B, b), smoothstep(0.3, 0.7, t)).
- **Polish:** Clamp edges so borders do not darken; mix in linear light [P].

### C8. Rounded frame border
- **AE:** Full-frame rounded-rect matte, inset 24-40 px, radius 32-60 px [P].
- **Algorithm:** Rounded-rect SDF mask applied as the last pass.
- **Polish:** Applied after all effects; equal inset on every side [P].

---

## D. Product / UI card motion

### D1. Rounded cards with animated size and radius
- **AE:** Shape-layer Rectangle Path, keyframe Size and Roundness [P].
- **Algorithm:** Rounded-rect SDF in the shader with size and r as uniforms (never scale a bitmap); r <= min(w, h) / 2 [P].
- **Polish:** Radius constant in pixels while size changes; inner radius = outer - padding [P].

### D2. Soft shadows
- **AE:** Three stacked Drop Shadows, Direction 180 degrees: 35% / distance 2 / softness 4; 20% / 8 / 20; 12% / 24 / 60 [S35]. Lift: distance 4 -> 20, softness 4 -> 30, opacity 50 -> 30%, slight scale-up [S35]. Colour: darker, more saturated background hue, not black [S35].
- **Algorithm:** shadow_k = blur(alpha, sigma_k) offset by d_k, times opacity_k; for rounded rects use 1 - smoothstep(-sigma, sigma, sdf).
- **Polish:** Contact plus ambient layers instead of one grey blob; shadow grows with elevation [S35].

### D3. 3D tilt and flip
- **AE:** Back face rotated 180 degrees on Y and parented; opacity expression `toCompVec([0, 0, 1])[2] > 0 ? value : 0` hides the face turned away [S36]. Swap content mid-flip; parallel light for flat lighting [S45]. Tilt 8-15 degrees [P].
- **Algorithm:** model = Ry(theta); pick the face by the sign of the transformed normal's z; shade = 1 - 0.15 * abs(sin theta) [P].
- **Polish:** Spring-driven theta (D8); shadow and highlight respond; one quad with two textures, no z-fighting [P].

### D4. Logo reveal from a ring of dots
- **AE:** Ellipse stroke with Dashes: Dash 0, Round Cap, Stroke Width 8, Gap 16 (dot diameter = stroke width; dots touch when gap = width) [S37]; Offset `time*60`; Trim Paths End 0 -> 100% [S37].
- **Algorithm:** N dots at angle 2 pi i / N; stagger scale-in 20-30 ms; rotate; converge to centre or to logo anchor points; cross-fade to the mark [P].
- **Polish:** Per-dot spring; even spacing around the full circle; small overshoot on the final mark [P].

### D5. Per-letter wordmark reveal
- **AE:** Text animator (Opacity 0, Position offset) + Range Selector, Shape Ramp Up, Ease High/Low about 50% (Square looks choppy) [S38]; Start 0 -> 100% in 15 frames at 30 fps [S39].
- **Algorithm:** t_i = clamp((t - i * stagger) / dur), stagger 20-40 ms, dur 400-600 ms; y = (1 - ease(t_i)) * 0.4 em; alpha = ease(t_i) [P].
- **Polish:** Overlapping staggers; baseline clip mask; ease-out or spring [P].

### D6. Colour-variant cycling
- **AE:** Fill/Tint keyframes or precomp swap behind a wipe [P].
- **Algorithm:** Interpolate in OKLCH over 300-500 ms; update shadow and reflection tints together [P].
- **Polish:** No grey midpoint; background shifts with the product [P].

### D7. Floor reflection
- **AE:** Duplicate, Scale Y -100, place below, blend Soft Light [S40]. Reflection opacity 20-40%, blur 4-12 px, gradient or Linear Wipe fade [P]. Related floor shadow: Gaussian Blur 10, opacity 30-50%, Linear Wipe 40% completion, Feather 200 [S35].
- **Algorithm:** Flip about the floor line; alpha *= opacity * (1 - smoothstep(0, 0.3-0.5 * height, distance)); blur radius grows with distance.
- **Polish:** Fades out before the frame edge; tight contact line [P].

### D8. Spring / bounce settle
- **AE:** Inertial bounce: value + v * amp * sin(freq * t * 2 pi) / exp(decay * t), v = velocity just before the last keyframe; amp 0.05-0.06, freq 3, decay 6 [S41][S42]. Ranges: amp 0.03 subtle to 0.1 cartoonish, freq 2-4, decay 5-8 for UI [S42].
- **Algorithm:** Damped spring; freq 3 / decay 6 is equivalent to omega about 19.8 rad/s, damping ratio about 0.30 (stiffness 391, damping 12, mass 1) [P].
- **Polish:** One visible overshoot (5-8% at most); velocity carried into the spring; never bounce opacity [P].

### D9. Background gradients
- **AE:** Gradient Ramp or 4-Color Gradient, slow stops, 2-3% noise [P].
- **Algorithm:** 2-4 soft radial blobs summed in linear or OKLab, drifting over 8-20 s, dithered [P].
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
