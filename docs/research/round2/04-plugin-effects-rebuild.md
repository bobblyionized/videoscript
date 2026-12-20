# Paid effect plugins editors rely on, and how to rebuild each one

**Sourcing.** The official docs I could read were Boris FX Sapphire (Shake, Glow, Rays, EdgeRays, RackDefocus, WarpChroma, BlurMoCurves, SwishPan, DissolveBlur, DissolveShake, FilmEffect), Maxon Trapcode Shine and Starglow, and Video Copilot's Optical Flares page. Nothing came back from aescripts (Deep Glow), Adobe helpx, Toolfarm or the RE:Vision parameter pages: they returned 403 or 404. The web-search budget ran out early, so I made only 6 searches and never reached Reddit or forums.

Entries marked **[K]** come from my general knowledge of these plugins and their published behaviour, not from a page I fetched this round. Treat their defaults as approximate. Cost tiers are **S** (one shader pass), **MP** (multipass shader), **ML** (Python sidecar model) and **3D** (needs a 3D scene).

## Shared primitives (build these once)

Almost everything below reduces to these building blocks:

1. **Threshold/key pass:** `max(luma - t, 0)` with a soft knee, a per-colour threshold offset, and an optional matte.
2. **Blur pyramid:** downsample/upsample chain (dual-Kawase or a 13-tap CoD-style filter) in linear light. It feeds glow, bloom, rack defocus pre-blur and dissolve-blur.
3. **Radial/directional sampler:** N taps along `uv → center` or along a direction. It feeds rays, zoom blur, swish and streaks.
4. **Per-channel offset sampler:** a different UV transform per RGB channel or per spectral step. It feeds chroma split, WarpChroma and shake RGB fringing.
5. **Seeded noise:** value/Perlin/fBm with seed, evolution and octaves. It drives shake, shimmer, turbulent displace, grain and glitch.
6. **Optical-flow field:** from the ML sidecar (RAFT, or OpenCV DIS/Farneback as a fallback), stored as an RG16F texture. It feeds RSMB, Twixtor, datamosh and Time Displacement.
7. **Matte/segmentation:** from the ML sidecar (SAM2/RVM/BiRefNet). It feeds Roto Brush, object-separated blur and occlusion.

Work in **linear light** with a half-float FBO (`EXT_color_buffer_float`), and convert to sRGB only at output. That single choice is most of why Deep Glow looks "physical".

---

## Boris FX Sapphire

**S_Shake** (doc)
- **Look:** procedural camera shake with optional per-channel RGB fringing. Genres: phonk, AMV and sports hits; trailer impacts.
- **Params:** Style (Normal / Twitchy / Jumpy); Amplitude 1; Frequency 8; Stillness 0.7 and Twitch Freq 2 (Twitchy); Drift 0.3 and Center Bias 0 (Jumpy).
  - Per axis (X, Y, Z = zoom, Tilt), each with Rand Amp, Rand Freq 1, Wave Amp, Wave Freq 0.5 Hz and Phase. Rand Amp defaults are X 0.2, Y 0.1, Z 0, Tilt 0.
  - Motion Blur off by default, Mo Blur Length 1. Seed. Wrap = Reflect.
  - Channel controls: R/G/B Amp and Phase, RGB Randomness, RGB Freq 2.
- **Algorithm:** per axis, offset = Amp·(RandAmp·noise(t·Freq·RandFreq, seed) + WaveAmp·sin(2π·WaveFreq·t + phase)).
  - Twitchy gates the noise with a burst envelope.
  - Jumpy holds a random target, then drifts, with a pull back toward centre.
  - Motion blur averages several sub-frame transforms. Edges are mirrored (reflect wrap).
  - The RGB variant samples each channel with its own transform.
- **Build:** a JS transform generator plus one sampling shader with `MIRRORED_REPEAT`, about 8–16 temporal taps for blur and 3 transforms for RGB. Tier S.

**S_Glow** (doc)
- **Look:** soft bloom whose colour shifts with distance. Genres: all of them, especially AMV and music video.
- **Params:** Brightness 2; Threshold 0.5 plus Threshold Add Color; Glow Width 0.4; Width X/Y 1 (set one to 0 for streak-only glow); Width R/G/B 1 / 1.2 / 1.4; Color; Combine = Screen (also Add, Mult, Diff, Overlay).
- **Algorithm:** threshold, then a separable blur with a different radius per channel (red tighter, blue wider), so the halo goes warm to cool. Scale by Brightness, then screen over the source.
- **Build:** threshold pass, then the pyramid. Take 3 per-channel radii by weighting pyramid levels differently per channel. Tier MP.

**S_Rays / S_EdgeRays** (doc)
- **Look:** volumetric "god rays" streaming from a centre, either from bright regions (Rays) or from edges (EdgeRays). Genres: AMV title cards, glowing text, car headlights.
- **Params (Rays):** Center; Rays Length 0.25 (range −5…3, negative beams inward); Length R/G/B 1; Bias Outer Bright 0 (rays fade toward their ends); Brightness 3; Threshold 0.5; Shimmer Amp 0.5 and Freq 40; Atmosphere Amp 0; Rays Res Full/Half/Quarter; Rays Under Source.
- **Params (EdgeRays):** Edge Thickness 0.022; Rays Brightness 2; Show = Edges/Rays/Result.
- **Algorithm:** source mask (threshold, or an edge mask from a gradient magnitude or dilate−erode) modulated by shimmer noise in polar angle, then a radial accumulation toward the centre with decaying weight. Per-channel length gives fringing.
- **Build:**
  - Mask pass, then a radial blur at half resolution.
  - Cheap path: 3 passes of 16 taps each with doubling step (log-steps). That is the same trick as Trapcode Shine and GPU Gems "volumetric light scattering".
  - Then upsample and combine. Tier MP.

**S_LensFlare** [K]
- **Look:** a flare built from components: glow, star streaks, rings and iris ghosts on the axis through the frame centre. Genres: car, cinematic, trailer.
- **Algorithm:** each element sits at pos = light + k·(center − light), with k ∈ [−1, 2] (negative is behind the light, about 2 lands at the mirrored point). Each element is an analytic SDF sprite (disc, hexagon, ring, star) with a tint. Intensity follows the light's visibility.
- **Build:** additive instanced quads, one fragment shader per element type. Tier S. A JSON flare preset format would mirror Optical Flares.

**S_FilmEffect** (doc)
- **Look:** film stock emulation with tone, grain, vignette, and gate weave/damage via S_FilmDamage. Genres: vintage, AMV "film" look, calm explainers.
- **Params:** Grain Amp 1 with per-channel R/G/B 0.9 / 1 / 1.6; Grain Amp Darks 0.2, Brights 0; Midtone Pos 0.5; Grain Blur 0 (per-channel 1 / 0.9 / 1.2); Grain Hold (Frame); Seed. Vignette Darkness 0, Radius 1, Softness 0.5. Neg film Kodak 5245, print 2383; Neg/Print exposure in stops; Print Lights 25 (1 point = 1/12 stop).
- **Algorithm:**
  - Grain: per-channel noise whose amplitude follows a darks → 1.0 at midtone → brights curve, optionally blurred, added ±.
  - Colour: simulated negative → print pipeline (H&D curves per channel).
  - Vignette: elliptical smoothstep.
- **Build:** one shader. Approximate the film stocks with a 3D LUT (bake 5245→2383 curves as a `.cube`). Tier S.

**S_Distort** [K]
- **Look:** wavy displacement driven by the gradient of the source's luma, or of a noise texture. Genres: glitch, dream, trippy transitions.
- **Algorithm:** offset = Amount·∇(blur(luma)).
- **Build:** blur pass, then one sample with `uv + k·grad`. Tier MP.

**S_WarpChroma** (doc)
- **Look:** spectral smear, like a rainbow zoom/rotate ghost. Genres: phonk impacts, hyperpop, AMV.
- **Params:** Warp Amount 0.5; Steps 15 (3–100); From Z Dist 0.85 (zoom), Rotate, Shift; To Z Dist 1; Color1/2/3 = R/G/B along the path; White Balance.
- **Algorithm:** take N steps from the From transform to the To transform. Each step samples the image with an interpolated transform and multiplies by a spectral colour (red → green → blue ramp). Sum, then normalise so the weights total white.
- **Build:** one shader with an N-tap loop over mat3 transforms. Tier S. This is the "premium" version of RGB split.

**S_RackDefocus** (doc)
- **Look:** a real lens defocus with shaped bokeh highlights. Genres: rack-focus transitions, sports intros, car beauty shots.
- **Params:** Defocus Width 0.088; Boost Highlights 0; Hilight Threshold 0.9; Shape (Circle / 3–7+ sides); Roundness; Rotate; Bokeh (negative values give ring bokeh); Color Fringing; Chroma Distort; Use Gamma 1.
- **Algorithm:** circle-of-confusion convolution with an iris kernel (not a Gaussian), done on gamma-boosted highlights so they stay bright.
- **Build:**
  1. Linearise and boost luma above the threshold (×exp).
  2. Gather blur with a polygon kernel. Use a golden-angle spiral of 64–128 taps masked by the polygon SDF, or 3 skewed separable passes for hexagons (the "Bokeh" trick from DICE/Frostbite).
  3. Un-boost.
  4. Per-channel radius gives fringing. Tier MP.

**S_BlurMoCurves** (doc)
- **Look:** motion blur computed from the layer's own animated transform. Genres: every zoom punch and whip in phonk/AMV.
- **Params:** Z Dist, Rotate, Shift (animated); Shutter Duration 1 frame; Shutter Shift 0; Exposure Bias 0.5; Blur Res.
- **Algorithm:** sample the transform curves across [t − dur/2, t + dur/2] and average N transformed copies.
- **Build:** this belongs in Videoscript's core. Every keyframed transform gets free motion blur by evaluating the curve at N sub-times in one shader loop of 8–32 taps. Tier S.

**Transitions: S_DissolveBlur, S_SwishPan, S_DissolveShake** (doc)
- **DissolveBlur:** clip A blurs and fades out while B sharpens in. Blur Amount 2; Blur Rel X/Y [1 0] (directional by default); Blur Rel From/To 1; filter Gauss/Box/Triangle. Implement as a pyramid blur of each clip with mix(t). Tier MP.
- **SwishPan:** both clips slide in the pan direction with directional motion blur. Blur Amount 2; Overlap 0 (screen-blends the seam); Slow In/Out 0.5; works best when short. Implement as offset = ease(t)·W plus a directional blur scaled by d(offset)/dt, in one shader. Tier S.
- **DissolveShake:** shake plus dissolve. Amplitude 3; Frequency 10; Dissolve Speed 3 (the dissolve is shorter than the shake); Motion Blur on, length 0.5. This is the S_Shake code plus mix. Tier S.

## Red Giant (Maxon)

**Trapcode Shine** (doc, partial)
- **Look:** 2D volumetric rays from a Source Point; a famous logo reveal. Genres: titles, AMV text.
- **Params:** Source Point (2D, or a 3D light named "Shine"; can sit up to one layer-width outside the frame); Ray Length (0 means no light; does not affect render time); Boost Light (0 / 7 / 12 examples; high values flood to white, so it is used for transitions); Pre-Process threshold; Shimmer; Colorize (gradient maps such as "Fire"); Transfer mode.
- **Algorithm [K]:** threshold, then a radial blur toward the source using a log-step iterative gather, so cost is independent of length. Colorize maps the accumulated luma through a 3–5-stop gradient.
- **Build:** same as S_Rays plus a gradient-map pass. Tier MP.

**Trapcode Starglow** (doc)
- **Look:** 8-direction star-filter streaks on highlights; the classic AMV sparkle. Genres: AMV, anime, glitter, jewellery.
- **Params:** Input Channel; Threshold and Threshold Soft; circular mask; Streak Length (master); Boost Light; Individual Lengths ×8 (Up/Down/Left/Right plus 4 diagonals); Individual Colors map each direction to Colormap A/B/C (1-, 3- or 5-colour gradient); Shimmer (Amount, Detail, Phase, loop); Transfer = Screen.
- **Algorithm:** threshold, then 8 one-directional (one-sided) line blurs, each colourised by its colormap as a function of distance, then summed and screened. Shimmer modulates length with fBm.
- **Build:** 4 bidirectional or 8 directional line-blur passes at half resolution (16–32 taps, or iterated log-step). Tier MP.

**Trapcode Particular** [K]
- **Look:** a 3D particle system. Emitters: point, box, sphere, layer, light, text/mask. Physics: gravity, air resistance, turbulence. Aux particles give trails. Genres: titles, magic, embers, dust, sports sparks.
- **Params:** Particles/sec; Life (s) with random; Velocity; Size; Opacity over life; Color over life; Turbulence field (Affect Position); Spherical field; Motion blur.
- **Algorithm:** CPU/GPU particle integration (Euler plus a curl-noise turbulence field) with sprite or streaklet rendering, additive or normal blending.
- **Build:** WebGL2 transform-feedback ping-pong on positions/velocities, curl noise in the shader, instanced quads. Make it deterministic per seed for scrubbing: either a closed-form per-particle function of (spawnTime, seed), or cached simulation. Tier 3D-lite.

**Trapcode Form** [K]
- **Look:** a grid or OBJ of particles that never die, displaced by fractal fields and audio react. Genres: music visualisers, abstract intros.
- **Build:** a static instanced grid in a vertex shader with displacement = fBm(pos, t) + audioSpectrum(band). Tier 3D-lite.

**Trapcode Mir** [K]
- **Look:** a fractal-displaced 3D mesh surface (wireframe or shaded). Genres: abstract and music backgrounds.
- **Build:** a plane mesh in a vertex shader with fBm displacement. Tier 3D-lite.

**Trapcode 3D Stroke** [K]
- **Look:** an animated stroke along a mask path with taper, start/end, and 3D rotation/repeater. Genres: line-art reveals, light trails.
- **Build:** tessellate the bezier into a triangle strip with variable width, plus an SDF line shader and glow. Tier S/3D-lite.

**Universe** [K]
- **Glitch:** block displacement on random horizontal bands, RGB channel offsets, scanline jitter and "corrupt" blocks; Seed and Glitch Frequency. Build: hash(floor(uv.y·bands), floor(t·rate)) picks offsets per band. Tier S.
- **Holomatrix:** hologram look via scanlines, RGB split, posterised tint, noise and flicker. Tier S.
- **Chromatic Glow:** glow whose per-channel radii and offsets create a rainbow fringe. Tier MP, same as S_Glow with offsets.
- **Swish / Zoom transitions:** directional or radial blur ramp plus an overshoot transform. Tier S.

**Magic Bullet Looks** [K]
- **Look:** a grading stack modelled on a camera path: Subject (exposure, colour), Matte (gel or diffusion), Lens (vignette, edge softness), Camera (3-way, curves, LUT, film negative), Post.
- **Build:** a sequence of the grading ops you already have plus a diffusion filter. The diffusion ("Pro-Mist") is a wide-radius blur of the image mixed by lighten or screen with a highlight bias. Tier MP.

## Video Copilot

**Saber** [K]
- **Look:** an energy/lightsaber core with heavy multi-layer glow, flicker and noise distortion along a path, mask or text. Genres: AMV text, anime energy, neon outlines.
- **Params:** Preset; Glow Intensity; Glow Spread; Glow Bias; Core Size; Core Softness; Flicker (Intensity, Speed); Distortion (Glow/Core, noise); Start/End offset; Render Mode (Full / Saber only / transparent).
- **Algorithm:** SDF distance to the path, then core = smoothstep, and glow = a sum of several exponential falloffs exp(−d/r_i) in linear light, tinted. Noise-warp the distance for the "energy" look.
- **Build:** rasterise the shape to a mask. Get a distance field via a jump-flood algorithm (JFA, about 10 passes), then one shading pass. Tier MP.

**Optical Flares** (doc)
- **Look:** a library of flare elements. 12 core lens objects (glow, streak, ring, iris, polygon, shimmer, sparkle, caustic, multi-iris, etc.), placed by distance and offset along the light–centre axis.
- **Features:** sources from AE 3D lights (size and intensity derived from the light); Luminance Tracking (flares spawned from bright areas, with threshold and resolution); 3D occlusion; auto-shimmer; flicker with a per-light seed; chromatic aberration; lens dirt textures; dynamic triggers (flash on frame exit, iris size changes as it drifts).
- **Build:** the S_LensFlare engine plus a lens-dirt texture multiplied by flare energy. Luminance tracking is a tiny CPU readback of the downsampled threshold map, giving peaks that become flare sources. Tier S plus a readback.

**Element 3D** [K]
- **Look:** real-time OBJ/C4D models in AE: extruded text, reflections, shadows, replicators. Genres: 3D logos, car edits.
- **Build:** this is later "real 3D". Use Three.js-style PBR in WebGL2 with an extruded-text generator and an environment-map reflection. Tier 3D.

## Deep Glow / Deep Glow 2 (Plugin Everything)

Sources here are vendor marketing via search snippets only; the aescripts page returned 403.

- **Look:** bloom that reads as physically lit: tight hot core, very long soft tail, no muddy grey halo. Genres: AMV, phonk and car edits all rely on it.
- **Claims:** simulates inverse-square falloff (a power law, not exponential); built-in gamma correction, so it looks right in a non-linear project; GPU; downsampling and quality controls.
- **Deep Glow 2 adds:** Cinematic Tonemapping, RGB Radius Multipliers, Lens Dirt, Multicolour Tint, Image-Based Glow.
- **Params [K]:** Radius; Exposure (in stops); Threshold and Threshold Smooth; Chromatic Aberration; Aspect Ratio; Tint; Quality/Downsample; Unmult.
- **Algorithm (reconstruction):**
  - Linearise.
  - Build a mip pyramid: about 8–10 levels, each half resolution, blurred.
  - Sum the levels with weights w_i ∝ 1/(r_i²)·r_i². The goal is an aggregate kernel approximating 1/(1 + (d/r)²), which gives a long tail.
  - Per-channel radius multipliers produce the chromatic dispersion.
  - Multiply by 2^exposure, then add.
  - Optionally tonemap (ACES or AgX) to stop hard clipping.
- **Build:** threshold, a downsample chain (13-tap), and an upsample chain with tent filter plus additive accumulation (the Jimenez / CoD:AW bloom). Add a lens-dirt texture multiplied by bloom energy, then the tonemap. Tier MP. At 1080p this is about 20 cheap passes, all real-time.

## RE:Vision Effects

**ReelSmart Motion Blur (RSMB)**
- **Look:** natural motion blur added to footage or renders that lack it. Genres: every velocity/sports/car edit after a speed ramp; it makes the speed feel heavy.
- **What it does:** tracks every pixel between neighbouring frames (optical flow) and blurs only moving pixels, scaled by how far they move.
- **Pro adds:** foreground/background separation with a matte; guiding the flow with up to 12 tracking points; feeding motion vectors from a 3D renderer.
- **Params [K]:** Blur Amount (about 0.5, where 1 ≈ a 360° shutter); Motion Sensitivity; Vector Detail; Smoothness; Max Displace.
- **Build:**
  1. The ML sidecar computes bidirectional flow (RAFT, or DIS for a fast draft) into a cached EXR or 16-bit PNG.
  2. A shader blurs along the flow: N = 8–24 taps from −v·s/2 to +v·s/2. Weight with depth/matte if separation is on.
  3. An occlusion fix: if a tap's own flow disagrees with the centre flow, down-weight it.
- **Tiers:** ML for the flow, S for the blur.

**Twixtor**
- **Look:** optical-flow slow motion (frames are synthesised, not duplicated). Genres: AMV and sports "smooth slowmo", the core of velocity edits.
- **Params (third-party manual):** Frame Interp: Nearest / Blend / Motion Weighted Blend. Motion Vectors quality: None / Sloppy / Best / High; set None + Blend while keyframing, then raise quality.
  - In the manual's example, frame 8⅓ warps frame 8 by ⅓ of the 8→9 motion.
  - Blend is a 67/33 dissolve of frames 8 and 9.
  - Motion Sensitivity decides whether a frame is interpolated or repeated.
- **Params [K]:** Speed % / Frame Num retime; Image Prep; Vector Detail; Smoothness; Warping (Inverse/Forward); FG/BG mattes; tracking points. Twixtor 8 adds an ML model.
- **Build:** the sidecar runs **RIFE** (fast, near real-time on GPU, acceptable on CPU at 720p) or **FILM** (large motion, slower) to synthesise in-between frames at arbitrary t. Cache them as an image sequence. Fallback: a flow warp of both neighbours plus an occlusion-weighted blend in a shader. Tier ML.

## AE / CC built-ins [K]

- **CC Force Motion Blur:** samples several sub-frames of the layer's own animation (Samples about 8; Shutter Angle override) and averages them. Equivalent to BlurMoCurves; it comes free from the core transform-blur loop.
- **CC Wide Time:** averages N forward and N backward frames, giving smeary trails. Build it as a ring buffer of decoded frames with a weighted average. Tier MP over time.
- **Echo:** Echo Time (s; negative looks back), Number of Echoes, Starting Intensity, Decay (multiplicative), Operator (Add / Max / Screen / Composite back or front). Used for AMV ghost trails. Build as a frame ring buffer combined by the operator.
- **Time Displacement:** each pixel shows a different time, offset = map(luma)·MaxTime, giving slit-scan or "wave through time". Build with a frame stack as a `TEXTURE_2D_ARRAY` (texture array) and per-pixel layer lookup with interpolation. Tier MP, memory-heavy; cap at about 30 frames at half resolution.
- **CC Lens:** a fisheye/bulge disc, r' = r·(1 + k·r²), plus convergence. Tier S.
- **CC Radial Fast Blur:** a zoom blur from a centre with Zoom = Standard/Brightest. The "Brightest" mode keeps the max instead of the average, giving the streaky phonk zoom. Tier S/MP log-step.
- **CC Bend It:** bends a layer along an arc between two points. Tier S.
- **CC Ball Action:** splits the image into a grid of shaded spheres that scatter and twist. Build with instanced sphere impostors. Tier 3D-lite.
- **Turbulent Displace:** displacement by fBm noise. Types: Turbulent, Bulge, Twist, Vertical, Smoother. Amount about 50; Size about 100; Complexity 1 (octaves); Evolution (animate, with Cycle loop); Pinning. Used for warp transitions and heat. Tier S.
- **Displacement Map:** offset = (map.channel − 0.5)·MaxDisplace per axis, with any layer as the map. A core primitive for liquid/glass/glitch. Tier S.
- **Motion Tile:** tiles the layer beyond its bounds (Output W/H %, Mirror Edges, Phase). It is the reason editors can shake, rotate or zoom out without black edges. This is just `REPEAT` / `MIRRORED_REPEAT` wrap; make it the default for all transforms. Tier S.
- **Fractal Noise:** fBm (Basic / Turbulent / Dynamic) with Contrast, Brightness, Complexity, Sub-settings and Evolution. It feeds displacement maps, light leaks, smoke and mattes. Tier S.
- **Venetian Blinds:** a stripe-wipe transition (Completion, Direction, Width, Feather). Tier S.
- **Camera Lens Blur:** iris-shaped defocus (blade count, rotation, specular threshold/brightness) with an optional depth map. Same as RackDefocus; use ML depth (Depth Anything V2) for a depth-driven version. Tier MP plus ML.
- **Roto Brush 2/3:** ML subject segmentation with propagation; a key need for "auto character cutouts". The sidecar runs SAM2 video (prompted by point or box, propagates across frames) and outputs an alpha sequence. Refine with matting (RVM / BiRefNet). For anime, use a BiRefNet or anime-segmentation model; for cars/objects, use a SAM2 box prompt. Tier ML.
- **Content-Aware Fill:** removes an object by filling from flow-propagated neighbouring frames. Sidecar: ProPainter or E2FGVI (video inpainting); LaMa for single frames. Tier ML, slow.

## Workflow and utility plugins [K]

- **Flow (aescripts):** a cubic-bezier easing editor with presets. Videoscript should accept `ease: bezier(.7,0,.2,1)` plus named presets: expoOut, "phonk snap" (.9,0,.1,1), and back/overshoot.
- **Motion Bro / AEJuice categories:** transitions (zoom, spin, glitch, liquid, light-leak), shape elements, text animators, light leaks/flares, glitch/VHS, film burns, overlays, sound packs, LUTs. Each pack item maps to a parameterised Videoscript preset, not a stock video.
- **BCC (Boris Continuum) highlights:** BCC+ Glow/Light Wrap, BCC Optical Flow, Lens Flare 3D, Particle Illusion, Title Studio (3D text), Beat Reactor (audio-driven), BCC Film Damage, Bokeh, Prism (chromatic split), Damaged TV/VHS. The shader recipes are the same as the Sapphire equivalents above.
- **Mocha (planar tracking):** tracks planar regions into a homography per frame. Used for screen replacement and for locking text, flares or masks to surfaces. Sidecar: OpenCV feature tracking (ORB/SIFT or CoTracker) plus `findHomography` with RANSAC, exported as a 3×3 matrix per frame for the shader. Tier ML/CV.
- **Neat Video:** temporal-spatial denoise from a noise profile measured on a flat patch, with motion-compensated temporal averaging. Sidecar: FastDVDnet or OpenCV `fastNlMeansDenoisingColored` (with temporal multi-frame). Tier ML. It matters for low-light car and phone clips.
- **Topaz Video AI:** upscale (Proteus/Iris models) plus frame interpolation (Apollo/Chronos). Sidecar: Real-ESRGAN / AnimeVideo-v3 for anime upscale and RIFE for interpolation. Tier ML.

## Implementation priorities for Videoscript

1. **Phonk/AMV kit first:** S_Shake, S_BlurMoCurves (core motion blur), WarpChroma, Deep Glow (pyramid), Starglow, CC Radial Fast Blur (brightest), Motion Tile (default wrap), and SwishPan/Zoom transitions. These are all S/MP tier.
2. **ML sidecar jobs, cached per clip:** flow (RAFT/DIS) feeds RSMB, Twixtor fallback and datamosh; RIFE gives slow-mo; SAM2/BiRefNet gives cutouts; Depth Anything gives lens blur and 2.5D parallax.
3. **Every effect is seeded and deterministic**, so scrubbing in the overseer preview matches the export.

## Sources
- [Sapphire S_Shake](https://borisfx.com/documentation/sapphire/ae/shake/)
- [Sapphire S_Shake (OFX)](https://borisfx.com/documentation/sapphire/ofx/shake/)
- [Sapphire S_Glow](https://borisfx.com/documentation/sapphire/ae/glow/)
- [Optics S_Glow](https://borisfx.com/documentation/optics/Optics-2024/Filters-S_Glow.html)
- [Sapphire S_Rays](https://borisfx.com/documentation/sapphire/ae/rays/)
- [Sapphire S_EdgeRays](https://borisfx.com/documentation/sapphire/ae/edgerays/)
- [Sapphire S_RackDefocus](https://borisfx.com/documentation/sapphire/ae/rackdefocus/)
- [Sapphire S_WarpChroma](https://borisfx.com/documentation/sapphire/ae/warpchroma/)
- [Sapphire S_BlurMoCurves](https://borisfx.com/documentation/sapphire/ae/blurmocurves/)
- [Sapphire S_SwishPan](https://borisfx.com/documentation/sapphire/ae/swishpan/)
- [Sapphire S_DissolveBlur](https://borisfx.com/documentation/sapphire/ae/dissolveblur/)
- [Sapphire S_DissolveShake](https://borisfx.com/documentation/sapphire/ae/dissolveshake/)
- [Sapphire S_FilmEffect](https://borisfx.com/documentation/sapphire/ae/filmeffect/)
- [Trapcode Shine: Source Point and Ray Length](https://help.maxon.net/rg/en-us/Content/html/04-Shine-source-point-and-ray-length.html.md)
- [Trapcode Shine: Boost Light](https://help.maxon.net/rg/en-us/Content/html/06-Shine-boost-light.html.md)
- [Trapcode Starglow: Main Controls](https://help.maxon.net/rg/en-us/Content/html/05-Starglow-main-controls.html.md)
- [Trapcode Starglow: Pre-Process](https://help.maxon.net/rg/en-us/Content/html/04-Starglow-pre-process.html.md)
- [Video Copilot Optical Flares](https://www.videocopilot.net/products/opticalflares/)
- [RE:Vision Twixtor](https://revisionfx.com/products/twixtor/)
- [RE:Vision RSMB](https://revisionfx.com/products/rsmb/)
- [Toolfarm RSMB listing](https://www.toolfarm.com/?p=5575)
- [Creative COW RSMB thread](https://creativecow.net/?p=131508)
- [Twixtor manual (third-party copy on Scribd)](https://www.scribd.com/document/533832596/Twixt-or-Manual-of-x)
- [Paper benchmarking against Twixtor](https://arxiv.org/pdf/2206.08572v2)
- [Deep Glow product page (search snippet only)](https://aescripts.com/deep-glow)
- [Toolfarm Deep Glow listing](https://www.toolfarm.com/?p=22265)
- [Toolfarm Deep Glow page](https://toolfarm.com/buy/plugin_everything_deep_glow)
- [Optical-flow vector-blur patent (general technique)](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12620067)

**Still open:** the Saber, Universe, Particular/Form/Mir/3D Stroke, Element 3D, CC/AE built-ins, Mocha, Neat Video, Topaz, Magic Bullet, Flow and Motion Bro/BCC entries are **[K]**, not checked this round. Deep Glow's official page returned 403 and RE:Vision's parameter docs returned 404. Once the search budget refills, a follow-up pass could check Adobe help mirrors (docs.yuelili.com) and the Video Copilot and Universe docs.
