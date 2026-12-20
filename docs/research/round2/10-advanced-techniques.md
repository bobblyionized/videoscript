I hit the shared web-search limit after 5 searches, so most of this is not sourced. Only 7 page fetches worked. The web gave usable step-by-step detail for 4 effects: clone, invisibility, Thanos snap and fire/smoke. PremiumBeat gave the only exact values (Displacement R/B channels, Ray Length 0→30, intensity 300). Every other build recipe and parameter value below comes from my own knowledge of common After Effects, Nuke and CapCut practice, translated to our primitives. Treat those as starting defaults to tune by eye.

Legend: **seg** = segmentation mask, **depth**, **flow** = optical flow, **trk** = point/planar tracking, **lmk** = face/pose landmarks, **plate** = clean background plate (made from the median of several frames or by inpainting), **SDF** = signed distance field of a mask, **pfx** = particles. Cost tiers: S = shader only, M = needs an ML model, P = particles, 3D.

## A. Compositing illusions

**1. Clone effect** — the same person appears 2–5 times in one shot. Used in skits, musician edits and the "talking to myself" format. *[sourced]*
- Build:
  1. Lock the camera; each take is one clone (or reuse one clip with time offsets).
  2. Run seg on each take.
  3. Composite each take's subject over a shared plate.
  4. Where clones overlap, sort them by depth so the nearer one wins.
  5. Match grain across all layers.
- Params: mask feather 2–6px; matte choke -1px; per-clone time offset ≥0.5s.
- Tier: M.

**2. Invisibility / Predator cloak** — the subject becomes a refracting, see-through ripple. Used in reveals and sci-fi gags. *[sourced]*
- Build:
  1. Build a plate (median of frames, or inpaint the subject).
  2. Composite the plate over the subject inside seg.
  3. Displace the plate's UVs using the subject's own luma or normals (from depth) plus slowly moving fractal noise.
  4. Add a faint edge rim: the Sobel edge of seg times 0.3, with chromatic aberration.
  5. Animate the reveal with a noise-threshold wipe.
- Params: displacement 8–25px; noise scale 40–80px; rim opacity 0.2–0.4; CA 1–3px.
- Tier: M + S.

**3. Glitch teleport** — the subject stutters with RGB tears and vanishes, then pops in somewhere else. Used in gaming/phonk edits on the beat.
- Build:
  1. Over 4–8 frames before the cut, apply horizontal slice-offset (block displace) inside seg.
  2. Add an RGB split that grows 0→20px.
  3. Hold 1–2 frames of white or inverted flash.
  4. On the new shot, reverse the sequence.
  5. SFX: digital zap plus a sub drop.
- Params: slice height 4–24px random; offset ±60px; frame duration 2–3 frames per stage.
- Tier: S (+M for subject-only).

**4. Portal** — a sparking or liquid ring opens onto another clip. Used in transitions and Doctor Strange homages.
- Build:
  1. Track an ellipse onto the scene (or a planar surface).
  2. Inside it, composite clip B with depth-based parallax.
  3. On the ring, run a polar-coordinate noise shader: an angular streak texture, rotating.
  4. Emit sparks tangentially from the ring with gravity.
  5. Add a light wrap and the ring's glow onto the scene.
- Params: ring width 4–10% of radius; spin 0.5–2 rev/s; sparks 300–800/s, lifetime 0.4–1s; open with ease-out over 12–18f.
- Tier: S + P.

**5. Sky replacement** — swap the sky; optionally relight the foreground. Used in travel and cinematic B-roll.
- Build:
  1. Sky seg (or a luma key on the top region refined by depth > threshold).
  2. Track camera rotation with flow or homography, and apply it to the new sky.
  3. Match foreground tint toward the sky's average color.
  4. Add a horizon haze gradient.
- Params: edge defringe 2px; foreground color match 15–30%; haze 10–20%.
- Tier: M.

**6. Day-to-night** — convert a day shot to blue moonlight with practical lights. Used in mood edits.
- Build:
  1. Underexpose 2–3 stops; desaturate 40%; white balance toward ~4000K blue.
  2. Replace the sky (dark gradient plus stars).
  3. Use depth fog to crush the distance.
  4. Add tracked glow sprites on windows and lamps.
  5. Add a vignette of 30%.
- Tier: S (+M for sky).

**7. Screen replacement** — put any clip onto a phone, laptop or billboard screen. Used in product and meme edits.
- Build:
  1. Planar track of the 4 corners (homography).
  2. Corner-pin the insert.
  3. Matte out fingers with a luma key or seg.
  4. Add a reflection layer: the original screen's highlights, Screen blend at 20–40%.
  5. Apply slight blur plus a moiré-free glow.
- Tier: trk + S.

**8. Hologram** — the subject becomes blue, scanlined, flickering and translucent. Used in sci-fi and intro cards.
- Build:
  1. Seg the subject.
  2. Tint by luma with a cyan ramp.
  3. Add scanlines.
  4. Fade opacity 0.6–0.8 with random 1-frame dips.
  5. Add horizontal jitter of ±3px every few frames.
  6. Add an additive glow, plus a base light cone underneath.
- Params: scanline period 3–4px; flicker probability 5%/frame.
- Tier: M + S.

## B. Time and camera tricks

**9. 2D bullet time** — time freezes while the camera appears to orbit. Used for the climax beat of a phonk edit.
- Build:
  1. Freeze the frame at the hit.
  2. Depth-split it into 3–5 layers, inpainting the gaps behind each.
  3. Animate a virtual camera on a small orbit or push-in: 5–15° of yaw, 10–20% zoom.
  4. Add radial blur along the motion; desaturate the background.
  5. Resume via a ramp (time remap 0→100% over 8f).
- Tier: M + 2.5D.

**10. Speed ramp + time freeze** — playback goes fast → slow-mo → freeze on the hit.
- Build:
  1. Remap time on a bezier: 200% → 20% → 0%.
  2. RIFE interpolation in the slow region.
  3. Add a flow-based motion blur on the fast parts.
  4. On the freeze, push-in 5–10% plus a white flash or outline.
- Tier: M.

**11. Echo / afterimage trails** — semi-transparent copies of the subject trail behind them. Used in dance, sport and anime edits.
- Build:
  1. Seg every frame.
  2. Composite N past frames' subjects, each 2–4f apart, with opacity falloff 0.6^k.
  3. Optionally tint each copy along a hue ramp.
  4. Add a glow pass.
- Params: N = 3–8; blend Add or Screen.
- Tier: M + S.

**12. Light trails / light painting** — glowing ribbons follow hands or a car. Used in dance and car edits.
- Build:
  1. Track a point: lmk wrist, or the centroid of a seg blob.
  2. Draw a spline ribbon through the last 0.3–1s of positions.
  3. Taper the width; give it an HDR core plus a wide glow.
  4. Optionally emit sparks along it.
- Params: core 2–4px; glow radius 20–60px; hue shift along the trail.
- Tier: trk + S (+P).

**13. Dolly zoom fake (vertigo)** — the subject stays fixed in size while the background stretches.
- Build:
  1. Seg the subject plus inpaint the background.
  2. Zoom the background 100→140% (or the reverse).
  3. Counter-scale the subject to hold its size.
  4. Or use depth-driven scale: `bg_scale = 1 + k*(1 - depth)`.
- Params: duration 1–2s; ease in-out.
- Tier: M.

**14. Hyperlapse stabilize** — smooth fast-forward from shaky footage.
- Build:
  1. Pick every Nth frame (N = 4–15).
  2. Estimate a homography per frame pair.
  3. Smooth the trajectory with a Gaussian, σ = 15–30 frames.
  4. Warp each frame; crop 10–15% to hide the borders.
  5. Optionally deflicker luma with a rolling mean.
- Tier: flow/trk + S.

**15. Rewind / VHS rewind** — plays backwards with tracking lines and wobble. Used for flashbacks and "wait, go back" gags.
- Build:
  1. Reverse the clip at 300–800% speed.
  2. Add head-switching noise in the bottom 8% band.
  3. Add a horizontal wave warp: amplitude 3–8px, frequency 2–4/frame height.
  4. Apply chroma bleed (blur the UV channels 4px), plus a "◀◀" OSD font.
  5. SFX: tape whir.
- Tier: S.

**16. CRT turn-off** — the picture collapses to a horizontal line, then to a dot.
- Build:
  1. Over 3f, scale Y 1→0.01 while brightness goes up 2×.
  2. Over 3f, scale X 1→0.
  3. Leave a dot glow that decays over 6f.
  4. Add barrel distortion and scanlines throughout.
- Tier: S.

## C. Elemental and energy

**17. Saber-style lightning / energy** — a glowing electrical arc along a path or around a subject's outline. Used in aura moments and power-ups.
- Build:
  1. Take the path: a seg contour, a text outline or a drawn spline.
  2. Displace the path with 1D fBm noise that re-seeds every 2–3f, which gives the electrical jitter.
  3. Render an HDR core with an exponential glow falloff.
  4. Spawn branch arcs with a 10–20% probability.
  5. Add a flicker on intensity of ±30%.
- Params: core 1.5–3px; glow 30–80px; displacement amplitude 5–20px.
- Tier: S.

**18. Fire via fractal noise** — procedural flames on objects or text. *[partly sourced]*
- Build:
  1. Generate fBm noise scrolling upward (or turbulent "Dynamic"-style noise).
  2. Multiply it by a vertical gradient times a source mask.
  3. Domain-warp it with a second noise.
  4. Map it through a fire ramp: black → red → orange (#FF9933) → yellow → white.
  5. Apply Add blend plus glow, and cast a flickering warm light onto the scene.
- Params: scroll 100–300px/s; octaves 5–6; warp 20–40px.
- Tier: S.

**19. Smoke / fog** — drifting wisps; matching the haze to depth gives atmosphere. *[sourced]*
- Build:
  1. Generate fBm with low contrast.
  2. Evolve it slowly; offset it at about 100px/s (the Boris FX expression is `[time*100, time*100]`).
  3. Stretch it non-uniformly (2:1).
  4. Use a feathered mask; Screen blend at 20–50%.
  5. Optionally gate it with depth so it sits behind the subject.
- Tier: S.

**20. Thanos snap disintegration** — the subject crumbles into drifting dust. *[sourced]*
- Build:
  1. Make a dissolve map: noise plus a directional gradient (for example left→right, or from the "impact" point).
  2. Animate a threshold so pixels below it leave the seg mask.
  3. At the eroding edge, emit particles that sample the pixel's color, driven by wind, curl noise and slight lift.
  4. Leave a plate behind the subject.
  5. Add a darkened, charred edge 3–6px wide along the threshold.
- Params: dissolve over 1.5–3s; 20k–100k particles; size 1–3px; lifetime 1–2s.
- Alternative (PremiumBeat): drive Displacement from an explosion layer (R/B channels) and set Light Burst ray length 0→30.
- Tier: M + P.

**21. Shatter** — the frame or subject breaks into glass shards.
- Build:
  1. Generate Voronoi cells (radial density around the impact point).
  2. Turn each cell into a textured quad.
  3. Give each shard a velocity away from the impact, rotation, and gravity.
  4. Add a specular glint on each shard's normal.
  5. Reveal the next shot behind it.
- Params: 30–150 cells; impact flash 2f; z-depth scatter for 2.5D.
- Tier: P / 2.5D.

**22. Liquid / morph transition** — shot A melts or warps into shot B.
- Build:
  1. Compute flow between A's last frame and B's first frame.
  2. Warp both toward a midpoint.
  3. Cross-dissolve using a noise or luma map.
  4. Add a gooey threshold edge with a slight refraction.
- Params: 8–16f; warp strength 0.5–1×.
- Tier: M (flow) / S (noise only).

## D. Tracking-driven

**23. Eye glow** — anime-style glowing eyes, with a lens streak. A phonk staple.
- Build:
  1. Get iris centers from lmk (MediaPipe face mesh).
  2. Place an additive radial gradient with an HDR core.
  3. Add a horizontal anamorphic streak 200–600px wide.
  4. Smooth the track (1€ filter).
  5. Optionally leave a trail on movement (see #12).
- Params: core 6–12px; color red/cyan; flash on the beat 1.5×.
- Tier: M + S.

**24. Sticker / emoji follow** — a graphic is pinned to a face or object. Used in memes and censoring.
- Build: track via lmk or point/planar; inherit position, scale and rotation; smooth; add a scale-pop on entry (0→110→100% over 6f).
- Tier: M/trk.

**25. Tracked censor / pixelate** — a mosaic over a face or a logo.
- Build: face detect or trk, then a dilated mask, then a mosaic shader (block 16–40px) or Gaussian blur; feather the edge; keep the mask locked through occlusions.
- Tier: M + S.

**26. Motion-tracked captions** — text pinned beside the subject. Used in vlogs and athletes' callouts.
- Build:
  1. Track the head or torso (lmk).
  2. Offset the text to one side, clamped to the frame.
  3. Damp it with a spring (stiffness 200, damping 25) for a floaty feel.
  4. Add a leader line or arrow.
- Tier: M.

**27. Text tracked into 3D** — the title sits on a wall or floor, parallaxing correctly.
- Build: planar track (homography), or a camera solve plus a ground plane; occlude with seg where people cross in front; match blur and grain.
- Tier: trk/3D.

**28. Faux-3D rotation of a flat subject** — a cutout swings in Y like a card. Used in the 2.5D intro.
- Build:
  1. Make a seg cutout.
  2. Displace it in z using depth (normalized 0–40px).
  3. Rotate ±15–25° under perspective.
  4. Fill the background with the plate.
  5. Add a rim light on the edge that faces the "light".
- Tier: M + 2.5D.

**29. Zoom-into-eye transition** — push into the pupil and come out into the next shot.
- Build:
  1. Track the iris with lmk.
  2. Scale up 100→3000% around that point with exponential easing.
  3. Mask clip B into the pupil circle and scale it with the push.
  4. Add a radial blur.
- Params: 10–16f.
- Tier: M + S.

## E. Stylization

**30. Toon outline / rotoscope** — animated ink line around the subject.
- Build:
  1. Get the seg edge from an SDF iso-line.
  2. Make the stroke width oscillate with noise.
  3. Boil it: re-seed the noise every 2–3f ("on twos").
  4. Optionally add interior lines from a depth or normal Sobel.
- Params: stroke 3–8px; boil amplitude 1–2px.
- Tier: M + S.

**31. Comic / manga panels** — a frame freezes into a halftone panel with speed lines and a bubble.
- Build:
  1. Freeze the frame.
  2. Posterize to 3–4 tones.
  3. Halftone the shadows (dot size 4–8px at 45°).
  4. Ink edges with a Sobel threshold.
  5. Add radial speed lines centered on the subject, a panel border, and a slide-in.
- Tier: S (+M for subject focus).

**32. Paper cutout / stop-motion** — a cutout with a white border and a cardboard feel, 8–12fps.
- Build: seg, dilate 8–15px into a white border, add a drop shadow (offset 6px, blur 10px), paper texture multiply, step the time to 12fps, and add a ±1° rotation jitter per held frame.
- Tier: M + S.

**33. Scribble / doodle overlay** — hand-drawn marks that boil over the footage.
- Build: offset paths from seg or lmk contours (halo, crown, arrows); use a marker-texture stroke; boil on twos; write on over 6–10f.
- Tier: M + S.

**34. X-ray / thermal / night vision** — false-color vision modes.
- Thermal: compute heat = seg × 0.7 + luma × 0.3, then map it through an iron palette.
- Night vision: luma → green tint, then gain 2×, then noise 15%, then a circular binocular vignette.
- X-ray: invert luma, apply a bluish tint, add an edge glow, and use seg to show a bright interior.
- Tier: S (+M).

**35. Tilt-shift miniature** — makes the scene look like a toy model.
- Build:
  1. Use a depth- or band-based blur (sharp in the middle 20–30%).
  2. Saturation +30–50%; contrast up.
  3. Speed up 4–10× and step it to 12fps.
- Tier: S (+M depth).

**36. Mirror world / kaleidoscope** — Inception-style folding, or a radial mirror.
- Build:
  1. Mirror around an axis, or fold in polar coordinates with N segments (6–12).
  2. Animate the rotation; zoom-scroll the UVs.
  3. Pulse the segment count on the beat.
- Tier: S.

**37. Infinite zoom** — an endless push through nested frames.
- Build:
  1. Chain clips where each fits inside the previous one at a 1/k scale.
  2. Animate an exponential zoom, `scale = k^(t/T)`, so the speed reads as constant.
  3. Feather the inner borders.
  4. Optionally keep a seg subject static at the center.
- Tier: S.

**38. 2D-to-3D photo animation** — a still becomes a parallax "3D photo".
- Build:
  1. Get depth.
  2. Make 3–5 layers, or do mesh displacement.
  3. Inpaint the disocclusions.
  4. Move the camera: circle or dolly over 3–5s with amplitude 2–5%.
- Tier: M + 2.5D.

## F. Graphics, audio and attention

**39. Audio-reactive visualizers** — bars, a circular waveform or a reactive ring.
- Build: FFT into 32–128 log-spaced bands, smoothed (attack 20ms, release 150ms); map the bands to bar heights or radial offsets; optionally place it around a seg subject; glow it.
- Tier: S.

**40. Aura outline** — a pulsing glow shell around the subject.
- Build:
  1. Take seg into an SDF.
  2. Shade a band 10–40px outside the edge.
  3. Displace it with noise flowing outward.
  4. Map through a color ramp; Add blend.
  5. Pulse the width on kicks.
- Tier: M + S.

**41. Ink / paint reveal** — the next shot is revealed through spreading ink blots.
- Build: an animated threshold on fBm combined with a growing radial gradient; add edge darkening; use it as the transition matte.
- Params: 12–24f; noise scale 100–200px.
- Tier: S.

**42. Shake transition** — a motion-blurred whip-shake hides the cut. Used in phonk and car edits.
- Build:
  1. Around the cut, shake position, rotation and scale (±40px, ±3°, +10%) at about 12Hz, decaying.
  2. Add directional blur along the shake vector (flow-matched).
  3. Optionally add RGB split of 4px.
  4. Cut on the peak frame.
- Tier: S.

**43. Scroll-stopper first frame** — frame 0 already shows the payoff.
- Patterns:
  - Open mid-action on the loudest frame.
  - Text plus a freeze on the climax.
  - A zoom-in starting at 120%.
  - Pattern-interrupt color (inverted or saturated).
  - A visible "loop seam" so the end flows into frame 0.
- Rule: the first 0.5s must contain motion plus a subject plus a reason to stay.
- Tier: S (editorial).

## Primitive gaps these recipes imply

- **Clean-plate service:** temporal median plus LaMa-style inpainting (#2, 5, 9, 13, 20, 28, 38).
- **lmk:** MediaPipe face and pose landmarks with 1€ smoothing (#12, 23, 26, 29).
- **Planar / homography tracker** (#7, 14, 27).
- **SDF-from-mask** (#17, 30, 40).
- **Pixel-sampling particle emitter tied to a threshold front** (#20, 21).
- **fBm and domain-warp noise library** (#17–19, 22, 41).

## Sources
- [Motion Array: clone yourself in After Effects](https://motionarray.com/learn/after-effects/after-effects-clone/)
- [DaVinci Resolve Club: clone yourself](https://davinciresolveclub.com/clone-yourself-davinci-resolve/)
- [PremiumBeat: disintegration effect](https://www.premiumbeat.com/blog/disintegration-effect-in-after-effects)
- [Motion Array: disintegration effects](https://motionarray.com/learn/after-effects/disintegration-effects-in-after-effects/) (search snippet only; the page fetch returned 403)
- [Maxon: Cheap Tricks 3, Infinity and Beyond](https://www.maxon.net/en/article/cheap-tricks-3-infinity-and-beyond)
- [Outpost VFX: Picard cloaking tutorial](https://outpost-vfx.com/en/news/tutorial-star-trek-picard-cloaking-device)
- [Creative Cow: invisibility displacement thread](https://creativecow.net/?p=235964)
- [Adobe Community: Predator camouflage](https://community.adobe.com/t5/after-effects-discussions/how-can-i-make-the-predator-camouflage-effect-in-the-same-style-as-the-1987-film/m-p/14652470)
- [Boris FX: realistic smoke in After Effects](https://borisfx.com/blog/how-to-create-realistic-smoke-vfx-in-after-effects/)
- [Pixflow: realistic fire in After Effects](https://pixflow.net/blog/how-to-create-a-realistic-fire-effect-in-after-effects/)
- [ProVideo Coalition: fractal noise](https://www.provideocoalition.com/fractal-noise-in-after-effects)
- [Video Copilot: Saber plug-in](https://www.videocopilot.net/tutorials/saber_plug-in)
- [Noble Desktop: Saber neon text](https://www.nobledesktop.com/learn/after-effects/neon-text-effect)

The search budget refilled about 100 calls per hour, so a follow-up round could find real step-by-step tutorials. Priority: bullet time, portal, teleport, Corridor Crew breakdowns, and CapCut/Alight Motion versions.
