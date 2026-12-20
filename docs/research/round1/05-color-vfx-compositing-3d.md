# Color grading, VFX, compositing and 3D patterns for an AI video-editing language

Each record lists: **look** | **use** | **params** (typical values) | **impl** (how to do it from code) | **diff** | **tags**.

`diff` uses four levels: **F** = an FFmpeg filter chain, **S** = a GLSL shader, **ML** = needs a model, **3D** = needs a 3D engine.

Where the parameter numbers come from:
- The FFmpeg option values are a mix of FFmpeg docs, cookbook pages and community recipes (see Sources).
- Grading numbers are practitioner starting points. Treat them as defaults to tune, not as standards.

---

## A. Correction (making footage "correct" before it gets a style)

1. **Correction vs grading.** Correction makes footage neutral, matched and legal. Grading is the creative look applied afterwards.
   - **Pipeline order:** input transform (log→709) → white balance and exposure → contrast → secondaries (skin, sky, windows) → look/LUT → finishing (halation, grain, vignette, sharpen) → output transform.
   - **Rule:** add grain last, after any scaling.
   - **diff:** concept. **tags:** all.

2. **White balance** (aliases: temperature/tint, neutralize).
   - **look:** whites read white, with no blue or orange cast.
   - **params:** temperature in Kelvin (default 6500), tint on the green↔magenta axis.
   - **impl:**
     - `colortemperature=temperature=5600:mix=1:pl=0` (lower K warms; check the direction once on test footage).
     - Automatic: `grayworld`.
     - Manual: `colorbalance` on the mids (`rm`/`gm`/`bm`), or `colorchannelmixer`.
   - **diff:** F. **tags:** all.

3. **Exposure / brightness.**
   - **params:** ±0.3–1 stop.
   - **impl:** `exposure=exposure=0.5:black=0`, or `eq=brightness=0.05` (range −1 to 1), or `colorlevels`.
   - **diff:** F. **tags:** all.

4. **Contrast / S-curve.**
   - **look:** deeper shadows, brighter highlights, more "pop".
   - **params:**
     - Mild: `curves=all='0/0 0.25/0.22 0.5/0.5 0.75/0.78 1/1'`
     - Strong: `curves=all='0/0 0.25/0.15 0.5/0.5 0.75/0.85 1/1'`
     - Global alternative: `eq=contrast=1.1–1.3` (default 1).
   - **impl:** `curves` (presets: `increase_contrast`, `medium_contrast`, `strong_contrast`, `linear_contrast`, `lighter`, `darker`, `vintage`, `cross_process`, `color_negative`, `negative`).
   - **diff:** F. **tags:** all.

5. **Lift / Gamma / Gain** (aliases: shadows/mids/highlights wheels, ASC CDL slope/offset/power).
   - **look:** tonal-range color pushes, e.g. teal shadows with warm highlights.
   - **params:** per-range RGB offsets of ±0.05–0.15. Keep the lift move near center.
   - **impl:**
     - `colorbalance=rs:gs:bs (lift) rm:gm:bm (gamma) rh:gh:bh (gain)`, each −1 to 1; `pl=1` preserves lightness.
     - Exact CDL: `curves` per channel, or `lut1d`, or a shader computing `out = pow(in*slope + offset, power)`.
   - **diff:** F. **tags:** all.

6. **Saturation / vibrance.**
   - **params:** saturation 0.8–1.3 (`eq=saturation`, 0–3). Vibrance intensity 0.1–0.4 boosts muted colors and spares already-saturated ones.
   - **impl:** `eq=saturation=1.1`, `vibrance=intensity=0.2`, `huesaturation=saturation=0.2:colors=r+y`.
   - **diff:** F. **tags:** all.

7. **Selective color / HSL secondaries** (aliases: hue-vs-hue, hue-vs-sat, qualifiers).
   - **look:** change only one color family, e.g. turn greens teal or deepen the sky.
   - **params:** per-family CMYK-style adjustment of ±0.1–0.3.
   - **impl:** `selectivecolor=greens='0.2 0 -0.1 0':blues='0.1 0 0 0.1'`, `huesaturation=hue=-15:colors=g`, `colorhold`.
   - **diff:** F. **tags:** cinematic, travel.

8. **Skin tone protection.**
   - **look:** skin stays natural under a strong look.
   - **params:**
     - Skin hue sits on the vectorscope "skin line" at about 123°.
     - Classic YCbCr skin box: Cb 77–127, Cr 133–173 (8-bit).
     - Feather the mask with gblur sigma 3–6.
   - **impl:** compute the skin mask with `geq` on Cb/Cr, or `hsvkey`, then `maskedmerge` the ungraded (or lightly graded) skin over the styled frame. Better: a face/skin segmentation model (MediaPipe Face/Selfie).
   - **diff:** F / ML. **tags:** portraits, vlog, teal-orange.

9. **Shot matching.**
   - **look:** consecutive shots share exposure, white balance and saturation.
   - **impl:** compute per-shot mean and percentile stats (numpy), then solve `colorlevels`/`colorbalance` or a Reinhard color transfer (mean/std matching in Lab). ML option: a color-transfer network.
   - **diff:** F + script. **tags:** docs, interviews.

10. **Log → Rec.709 conversion** (aliases: technical LUT, CST).
    - **look:** flat grey "log" footage becomes normal contrast.
    - **params:** the camera vendor's LUT (S-Log3, V-Log, D-Log, Apple Log, LogC).
    - **impl:** `lut3d=file.cube:interp=tetrahedral`. Tetrahedral is the best quality but slower than trilinear/nearest. Add `-pix_fmt yuv420p` after `curves`/`colorbalance`/`lut3d`, otherwise the output can end up 4:4:4 and fail to play on many devices.
    - **diff:** F. **tags:** all.

11. **HDR → SDR tonemap.**
    - **impl:** `zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p`. Alternative: `libplacebo` tonemapping on the GPU.
    - **diff:** F. **tags:** phone footage, iPhone HDR.

12. **Color spaces basics.**
    - Delivery default: Rec.709 primaries, BT.1886 (≈2.4) gamma, limited ("tv") range, 8-bit 4:2:0.
    - HDR: BT.2020 + PQ or HLG, 10-bit.
    - Always tag outputs: `-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv`.
    - Do grading math in float or 16-bit to avoid banding.
    - **diff:** concept.

13. **Legalize / broadcast safe.**
    - **impl:** clamp to 16–235 with `colorlevels` or `limiter`.
    - **diff:** F. **tags:** broadcast.

## B. Creative grades and looks

14. **Teal & orange** (aliases: blockbuster, complementary).
    - **look:** cyan shadows and backgrounds, warm skin and highlights.
    - **use:** action, trailers, travel.
    - **params:** lift toward teal (small, near center), gain or gamma toward orange, leave the midtones mostly alone to protect skin, then a Hue-vs-Sat boost on teal.
    - **impl:** `colorbalance=rs=-0.1:bs=0.1:gs=0.02:rh=0.1:bh=-0.1,eq=saturation=1.1` + skin protection (record 8).
    - **diff:** F. **tags:** cinematic, action, travel.

15. **Bleach bypass** (aliases: skip-bleach, silver retention).
    - **look:** desaturated, harsh, metallic contrast.
    - **use:** war, thriller, gritty sports.
    - **params:** a greyscale high-contrast copy over the original in Overlay at about 50% opacity, an S-curve on luminance only, global saturation about −40%.
    - **impl:** `split[a][b];[b]hue=s=0,curves=all='0/0 0.3/0.2 0.7/0.8 1/1'[g];[a][g]blend=all_mode=overlay:all_opacity=0.5,eq=saturation=0.6`
    - **diff:** F. **tags:** war, gritty, music video.

16. **Film print emulation** (aliases: Kodak 2383/2393, Fuji Eterna 3513).
    - **look:**
      - 2383: rich dense blacks, neutral rolled-off highlights, a warm-red bias; greens tend toward yellow.
      - 2393: cleaner, with purer shadow color.
    - **impl:** a print-emulation `.cube` LUT via `lut3d`, or approximate it: curves with lifted toe and rolled shoulder (`0/0.02 0.5/0.5 1/0.96`), red/yellow mids `colorbalance=rm=0.04:bm=-0.04`, `huesaturation` to shift greens.
    - **Note:** a print LUT alone does not make "the film look". It also needs halation, grain and soft highlights.
    - **diff:** F / LUT. **tags:** cinematic, narrative.

17. **Negative stock looks** (aliases: Portra, Ektar, CineStill 800T, Fuji Pro 400H).
    - Portra: warm, soft pastel skin, low contrast.
    - CineStill 800T: tungsten-blue cast with strong red halation around lights.
    - Fuji: cooler, with green-cyan shadows.
    - **impl:** curves + `colorbalance` + `selectivecolor` recipe, or a Hald CLUT (`haldclut`).
    - **diff:** F. **tags:** lifestyle, fashion, night street.

18. **Moody desaturated** (aliases: Fincher, "cinematic dark").
    - **look:** low saturation, green-yellow mids, crushed blacks.
    - **params:** saturation 0.6–0.7, `exposure=-0.3`, `colorbalance=gm=0.04:bm=-0.03`, black point curve `0.08/0`.
    - **diff:** F. **tags:** thriller, drama, sad edits.

19. **Pastel / airy.**
    - **look:** lifted blacks, bright, soft, low contrast.
    - **params:** `curves=all='0/0.10 0.5/0.55 1/0.95'`, saturation 0.85, slight warm `rh=0.03`, optional glow.
    - **diff:** F. **tags:** wedding, lifestyle, vlog.

20. **Cyberpunk / neon.**
    - **look:** magenta and cyan, high saturation, blooming lights.
    - **params:** `eq=saturation=1.5:contrast=1.3,colorbalance=rs=0.2:bs=0.2` (community recipe) + `rgbashift=rh=-3:bh=3` + bloom (record 22).
    - **diff:** F. **tags:** sci-fi, gaming, phonk, night city.

21. **Mono / noir / color-pop** (aliases: B&W, selective color, Sin City).
    - **impl:**
      - B&W: `hue=s=0` or `monochrome`.
      - Keep one color: `colorhold=color=red:similarity=0.2:blend=0.1`.
    - **params:** strong S-curve, grain 8–12, vignette.
    - **diff:** F. **tags:** noir, phonk/sigma edits (B&W + red), dramatic.

22. **Day-for-night.**
    - **params:** `exposure=-1.5`, `colortemperature` cool (~9000K), saturation 0.4, highlights compressed, sky darkened via a mask.
    - **diff:** F. **tags:** narrative.

23. **Cross-process / vintage / sepia.**
    - **impl:**
      - `curves=preset=cross_process` or `preset=vintage`
      - sepia: `colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131`
    - **diff:** F. **tags:** retro, memories.

24. **Gradient map / duotone.**
    - **look:** luminance mapped to two or three colors (Spotify-style duotone).
    - **impl:** `geq`, or `lut1d`/`haldclut` generated from a gradient; in a shader, `mix(c1, c2, luma)`.
    - **diff:** F / S. **tags:** music, promo, posters.

## C. Lens, film and optics emulation (finishing)

25. **Vignette.**
    - **params:** `vignette=angle=PI/5` (default), PI/4 is stronger; `mode=backward` brightens instead of darkening.
    - **Rule:** subtle, about 10–25% edge darkening.
    - **diff:** F. **tags:** all.

26. **Film grain.**
    - **look:** organic luminance noise.
    - **params:** `noise=alls=6–12:allf=t+u` (`t` = temporal, `u` = uniform). For chroma-free grain, noise only `c0`: `noise=c0s=8:c0f=t`.
    - **Better:** overlay a scanned grain plate in `blend=all_mode=overlay`/`grainmerge` at 20–40%, or use a shader that scales grain size with resolution (35mm ≈ fine, 16mm ≈ coarse).
    - **Tip:** adding saturation to the grain reads more filmic. Grain also hides 8-bit banding.
    - **diff:** F / S. **tags:** film, vintage, narrative.

27. **Halation.**
    - **look:** a red-orange glow bleeding around bright, high-contrast edges.
    - **Method:** isolate highlights (ideally in linear light) → blur, mostly the red/green channels → recombine.
    - **impl:** `split[a][b];[b]curves=all='0/0 0.75/0 1/1',colorchannelmixer=rr=1:gg=0.25:bb=0,gblur=sigma=10[h];[a][h]blend=all_mode=screen:all_opacity=0.3`
    - **diff:** F. **tags:** film, CineStill, night.

28. **Bloom / glow / diffusion** (aliases: Pro-Mist, Orton).
    - **look:** soft glow off highlights and a dreamy blur.
    - **params:** threshold 0.7–0.85, blur sigma 15–40, screen/add at 0.2–0.6.
    - **impl:** same split chain as halation without the color restriction. A Pro-Mist look is a lower threshold (~0.5) at low opacity. `frei0r=glow` only if FFmpeg is built with frei0r; FFmpeg has no built-in bloom filter.
    - **GPU:** multi-pass downsample/upsample bloom shader (the Unity/UE approach).
    - **diff:** F / S. **tags:** dreamy, wedding, cyberpunk, phonk.

29. **Chromatic aberration** (aliases: RGB split, fringe).
    - **params:** 2–6 px. Animated: `rgbashift=rh='5*sin(t*3)':bh='-5*sin(t*3)'`.
    - **impl:**
      - `rgbashift=rh=-4:bh=4`, or `chromashift=cbh=4:crh=-4`
      - Radial (realistic): shader that scales R/G/B samples differently from the center.
    - **diff:** F / S. **tags:** glitch, music video, phonk, impact frames.

30. **Lens distortion.**
    - **params:**
      - Barrel: `lenscorrection=cx=0.5:cy=0.5:k1=0.5:k2=0.5`
      - Pincushion: `k1=-0.3:k2=-0.3`
      - Lens correction from real lens profiles: `lensfun`
      - Fisheye/360 reprojection: `v360`
    - **diff:** F. **tags:** skate/fisheye, CRT, impact.

31. **Anamorphic look.**
    - **look:** horizontal blue streak flares, oval bokeh, 2.39:1 frame.
    - **impl:**
      - Streak: threshold highlights → 1D horizontal blur (`gblur=sigma=60:sigmaV=0.5`, or `dblur=angle=0:radius=100`) → tint blue `colorbalance=bh=0.3` → screen.
      - Alternative: stock flare overlays.
    - **diff:** F / S. **tags:** cinematic, sci-fi.

32. **Letterbox / aspect ratios.**
    - **ratios:** 2.39:1 (SMPTE scope), 2.35, 2.40, 2.00 (Univisium), 1.85, 1.33. From 16:9 3840×2160, 2.39 crop = 3840×1606.
    - **impl:** `drawbox=y=0:h=(ih-iw/2.39)/2:color=black:t=fill` (top and bottom), or `crop`+`pad`. Animated bars "opening" = keyframed drawbox h.
    - **diff:** F. **tags:** cinematic, trailers, edits.

33. **Lens/camera imperfections.**
    - Gate weave: subtle sub-pixel random `crop` offsets per frame, 0.5–1 px.
    - Flicker: `eq=brightness='0.02*random(1)'`.
    - Dust/scratches: overlays (record 47).
    - **Restraint:** weave and flicker easily become "too dramatic". Default them off or to a low setting.
    - **diff:** F. **tags:** vintage film, 8mm/16mm.

34. **Fake depth of field / tilt-shift.**
    - **impl:**
      - Tilt-shift: gradient mask → `maskedmerge` of blurred and sharp, plus saturation 1.3 and a sped-up frame rate (toy look).
      - Real DOF: depth map (Depth Anything) → depth-weighted blur shader.
    - **diff:** F / ML. **tags:** miniature, cinematic, product.

## D. Cleanup and repair

35. **Sharpening.**
    - **params:** `unsharp=5:5:0.8:3:3:0.0` (luma only), or `cas=strength=0.3–0.6` (contrast-adaptive, cleaner). Heavy `unsharp=5:5:1.5` reads as the aggressive "edit" look.
    - **diff:** F. **tags:** all, phonk edits (over-sharpened).

36. **Denoise.**
    - **impl:**
      - Fast: `hqdn3d=4:3:6:4.5`
      - Quality: `nlmeans=s=3:p=7:r=15` (slow), `bm3d` (very slow)
      - Temporal: `atadenoise`; chroma noise: `chromanr`
    - **diff:** F. **tags:** low light, phone.

37. **Debanding.**
    - **impl:** `deband` (or `libplacebo` deband) + light grain.
    - **diff:** F. **tags:** skies, gradients, dark scenes.

38. **Stabilization.**
    - **impl:**
      - Two-pass: `vidstabdetect=shakiness=5:accuracy=15:result=t.trf` then `vidstabtransform=input=t.trf:smoothing=10–30:zoom=0:optzoom=1`
      - Quick: `deshake`
      - Reverse use: add camera shake for edits (record 59).
    - **diff:** F. **tags:** vlog, travel, drone.

39. **Deflicker** (timelapse, LED lights).
    - **impl:** `deflicker=size=5:mode=am`.
    - **diff:** F.

40. **Upscaling / restoration.**
    - **impl:** Real-ESRGAN (ncnn-vulkan build runs on Intel iGPUs); `libplacebo` ewa_lanczos for non-ML; face restore (GFPGAN/CodeFormer).
    - **diff:** ML.

## E. Keying, segmentation, masking and tracking

41. **Green/blue screen chroma key.**
    - **params:** `chromakey=color=0x00FF00:similarity=0.10–0.2:blend=0.05–0.1` (positional order is color, similarity, blend). Raise similarity until the edges are clean; lower blend to keep edges sharp. Use `colorkey` (RGB) for CG/animation sources.
    - **Spill:** `despill=type=green:mix=0.5:expand=0`.
    - **Pipeline:** `[fg]chromakey=...,despill=green[k];[bg][k]overlay,format=yuv420p`. Also `hsvkey` (hue-based), and `backgroundkey` (difference against a static clean plate).
    - **diff:** F. **tags:** YouTube, meme, explainer.

42. **AI background removal / rotoscoping** (aliases: matting, segmentation, "remove background").
    - **impl:**
      - People video: RobustVideoMatting. Temporally stable, ONNX available (MobileNetV3/ResNet50, FP16/32). The authors report 4K at 76 fps on a GTX 1080 Ti, counting only tensor throughput.
      - Any object from a click or box prompt: SAM2 video predictor (newer: SAM2-Matte/SAM2Matting for soft alpha; MatAnyone).
      - Single images and stills: rembg (u2net/isnet/BiRefNet).
      - Cheapest real-time: MediaPipe selfie segmentation.
      - Output: alpha sidecar video → `alphamerge`/`maskedmerge`.
    - **diff:** ML. **tags:** edits (subject in front of text), thumbnails, explainer.

43. **Text/graphics behind the subject** (aliases: depth sort, "occlusion text").
    - **look:** a title sits between the person and the background.
    - **impl:** background + text + matted foreground (record 42), composited in three layers.
    - **diff:** ML + F. **tags:** viral, YouTube, edits.

44. **Masks / power windows.**
    - **look:** a grade or effect limited to a shape: circle, gradient, polygon, feathered.
    - **impl:** generate the mask (`geq` circle expression, `gradients` source, or a drawn PNG) → `gblur` feather → `maskedmerge`. Animate via expressions or keyframes.
    - **diff:** F. **tags:** all (spotlight, face brighten).

45. **Point tracking / attach to motion.**
    - **look:** text, sticker or blur follows an object or face.
    - **impl:**
      - OpenCV `TrackerCSRT` or `calcOpticalFlowPyrLK` (fast, CPU)
      - CoTracker3 (dense, occlusion-robust; mostly CC-BY-NC)
      - Faces: MediaPipe Face Mesh
      - Output: per-frame x/y keyframes → `overlay=x='...':y='...'` via `sendcmd`, or the renderer's own keyframes
    - **diff:** ML/CV. **tags:** vlog, meme, face blur, captions.

46. **Planar track / corner pin** (aliases: screen replacement, billboard insert).
    - **impl:** track at least 4 points on a plane → OpenCV `findHomography(RANSAC)` per frame → warp the insert (`cv2.warpPerspective`, or a shader) → composite. The FFmpeg `perspective` filter works for static pins.
    - **diff:** CV. **tags:** ads, phone-screen replacement, VFX.

47. **Sky replacement.**
    - **impl:** sky mask (SegFormer/ADE20K "sky" class, a dedicated sky model, or SAM2) → feather → composite the new sky → match the foreground to the new sky (white balance shift and relight of about 10–20%) → add a little haze at the horizon. Track the sky plate to camera motion (record 45).
    - **diff:** ML. **tags:** travel, real estate, drone.

48. **Object removal / clean plate.**
    - **impl:** SAM2 masks propagated through frames → ProPainter video inpainting (MIT license; per-frame masks; `--width/--height` and `--fp16` to save memory). Static shots: median of frames, or `delogo`/`removelogo` for small fixed areas.
    - **diff:** ML (heavy). **tags:** VFX, real estate, cleanup.

## F. Compositing and overlays

49. **Blend modes.**
    - **impl:** `blend=all_mode=...` (screen, addition, multiply, overlay, softlight, hardlight, darken, lighten, difference, exclusion, dodge, burn, linearlight, vividlight, grainmerge, glow, phoenix, heat and more) + `all_opacity`. Use `overlay` for alpha compositing.
    - **Rules:**
      - Light-on-black assets (flares, leaks, fire, particles): **screen/add**.
      - Dark-on-white (dust, paper, scratches): **multiply**.
      - Texture: **overlay/softlight**.
    - **diff:** F.

50. **Overlay library.**
    - **items:** light leaks, film burns, dust/scratches, bokeh, lens flares, rain, snow, fog, smoke, fire, sparks, particles, paper texture, VHS noise plates.
    - **impl:**
      - Stock clips with a blend mode.
      - Procedural: rain/snow as a particle shader or numpy sprite system.
      - Light leak: animated large-sigma colored gradients (`gradients` source + `gblur`) screened at 30–60%.
    - **diff:** F / S. **tags:** vlog, wedding, vintage, edits.

51. **Displacement / heat haze / water ripple.**
    - **impl:**
      - Haze: animated noise → `gblur` → `displace=edge=smear`
      - Wave: `geq=lum='lum(X+10*sin(Y/20+T*5),Y)'...`
      - Ripple: radial `sin(dist)` displacement
      - Shader: UV offset from a noise texture
    - **diff:** F (slow via geq) / S. **tags:** desert, fire, dreamy, transitions.

52. **Trails / echo / ghosting.**
    - **impl:** `lagfun=decay=0.9–0.97`; frame averaging `tmix=frames=5`; difference `tblend=all_mode=difference`.
    - **diff:** F. **tags:** music video, phonk, dance.

## G. Stylized, retro and glitch

53. **VHS / camcorder.**
    - **impl:** `noise=c0s=15:c0f=t:c1s=10:c1f=t,eq=saturation=1.4:contrast=1.1:brightness=-0.02,chromashift=cbh=3:crh=-3,rgbashift=rh=2:bh=-2,unsharp=3:3:-0.5,drawgrid=w=iw:h=2:t=1:c=black@0.3,curves=preset=vintage`
    - **Add:** downscale to ~360p and back; chroma blur; tracking jitter `crop=iw:ih-20:0:'20*random(1)',pad=iw:ih+20:0:10`; REC/date overlay; 4:3.
    - **diff:** F. **tags:** nostalgia, 90s, horror.

54. **CRT.**
    - **impl:** `gblur=sigma=0.5,drawgrid=w=iw:h=2:t=1:c=black@0.4,vignette=PI/4,eq=saturation=1.2:contrast=1.1,lenscorrection=k1=0.1:k2=0.1,noise=c0s=5:c0f=t`. Better: a CRT shader with phosphor mask, curvature and bloom.
    - **diff:** F / S. **tags:** retro gaming, vaporwave.

55. **Digital glitch / block corruption.**
    - **impl:**
      - `noise=c0s=30:c0f=a+t,rgbashift=rh='5*random(1)'`
      - Bit-crush: `geq=lum='floor(lum(X,Y)/32)*32'`
      - Compression artifacts: encode at `-crf 51` and re-encode
      - Shader: random horizontal block offsets + RGB split + scanline jitter, gated by `enable='lt(mod(t,2),0.2)'` for bursts
    - **diff:** F / S. **tags:** phonk, gaming, tech, transitions.

56. **Datamosh.**
    - **look:** pixels from one shot "melt" through the motion of the next.
    - **impl:**
      - Real: drop I-frames and duplicate P-frames at the bitstream level (ffglitch, or an Xvid/AVI I-frame removal script).
      - Approximation: `minterpolate='mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none'`.
    - **diff:** F (approximate) / bitstream tool. **tags:** music video, edits.

57. **Pixel sort.**
    - **look:** streaks of sorted pixels inside brightness-threshold spans.
    - **impl:** CPU per-frame numpy sort of row spans where luma is in [lo, hi]; or a GPU odd-even transposition sort over many passes; or a "fill span with sorted ramp" shader. Common threshold ~0.25–0.8, animated.
    - **diff:** S / script. **tags:** glitch art, music.

58. **Posterize / halftone / cartoon / pixelate / ASCII.**
    - Posterize: `lutyuv=y='floor(val/32)*32'`, or `elbg=codebook_length=8`.
    - Pixelate: `pixelize=w=16:h=16`, or `scale=iw/10:-1,scale=iw*10:-1:flags=neighbor`.
    - Cartoon: `bilateral` + posterize + `edgedetect=mode=wires` multiplied on top.
    - Halftone, ASCII, Kuwahara/oil, crosshatch: shaders.
    - Edge/neon outline: `edgedetect=mode=colormix` + glow.
    - **diff:** F / S. **tags:** comic, anime, music.

59. **Camera shake / impact / flash** (these sit next to the grading area).
    - Shake: `crop` with `random(1)` or `sin(t*N)` offsets on an upscaled frame.
    - Flash: `eq=brightness` spike, or a white `blend`.
    - Impact frame: invert (`negate`) + B&W + zoom, 1–3 frames.
    - **diff:** F. **tags:** phonk, AMV, sports edits.

60. **Mirror / kaleidoscope.**
    - **impl:** crop + `hflip` + `hstack` (quad mirror); polar-coordinate kaleidoscope shader.
    - **diff:** F / S. **tags:** music, psychedelic.

## H. Depth, 2.5D and 3D

61. **Depth maps.**
    - **impl:** Depth Anything V2 (the Small model is Apache-2.0; Base/Large/Giant are CC-BY-NC). V2 flickers on video because frames are processed independently; Video Depth Anything is temporally consistent.
    - **use:** fake DOF, fog, relight, parallax, occlusion.
    - **diff:** ML.

62. **2.5D parallax from a photo** (aliases: Ken Burns 3D, "3D photo", depth flow).
    - **impl:**
      - Shader: depth-displaced UV with camera dolly, orbit or zoom. DepthFlow is an open-source implementation built on Depth Anything.
      - Manual: split into fg/mid/bg layers via segmentation + inpaint the background holes, then move them at different speeds.
    - **params:** dolly 2–8% of the frame, 3–6 s, ease-in-out.
    - **diff:** ML + S. **tags:** documentary, history explainers, photo slideshows.

63. **3D camera with 2D layers** (aliases: AE 3D layers, multiplane).
    - **impl:** cards on planes at different z in three.js/WebGL or Blender; animate the camera with perspective.
    - **diff:** 3D (light). **tags:** explainer, title sequences.

64. **3D text and objects in scene.**
    - **impl:**
      - Real-time/simple: three.js (`TextGeometry`) or Remotion + `@remotion/three`.
      - Quality: Blender headless (`blender -b scene.blend -P script.py -a`), Eevee for speed.
      - Composite with alpha.
    - **diff:** 3D. **tags:** intros, phonk "3D edits", product.

65. **Match-moved 3D** (camera tracking).
    - **impl:** Blender Movie Clip solver (needs at least 8 markers; Tripod mode for rotation-only shots) → Camera Solver constraint → place 3D text or object → render with a shadow catcher → composite. Scriptable via bpy. COLMAP is an alternative solver.
    - **diff:** 3D (hard). **tags:** VFX, ads.

66. **Camera projection mapping.**
    - **look:** a photo projected onto simple geometry so the camera can move "into" it.
    - **impl:** Blender UV Project, or a depth mesh from a depth map.
    - **diff:** 3D. **tags:** documentary, VFX.

67. **Gaussian splats / NeRF flythroughs** (emerging).
    - **diff:** ML + 3D. Optional/future.

## I. Time and frame-rate tricks

68. **Speed ramp / time remap.**
    - **impl:** `setpts='PTS/speed'`. Variable ramps need segmenting, or a custom expression with frame-by-frame retiming in the renderer. Audio: `atempo`.
    - **diff:** F. **tags:** edits, sports, travel.

69. **Optical-flow slow-mo / frame interpolation.**
    - **impl:**
      - `minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`: CPU only, slow, artifacts at frame edges.
      - RIFE: much better; rife-ncnn-vulkan runs on Intel iGPUs. FILM is an alternative.
      - Cheap: frame blending `framerate=fps=60` or `tmix`.
    - **diff:** F / ML. **tags:** sports, cinematic, velocity edits.

70. **Stutter / "on twos" / step-print.**
    - **impl:** `fps=12` then `fps=24` (anime/stop-motion feel); `framestep`; freeze-frame `tpad=stop_mode=clone:stop_duration=1`; motion blur `tmix=frames=3`. Echo strobe: `tblend`.
    - **diff:** F. **tags:** AMV, anime, music.

71. **Reverse / boomerang.**
    - **impl:** `reverse` (buffers in RAM, so keep clips short) and concat.
    - **diff:** F.

72. **Hyperlapse / timelapse.**
    - **impl:** `setpts=PTS/20` + `deflicker` + `vidstab`.
    - **diff:** F.

---

## Look presets an AI editor should ship (starting values; tune per clip)

Order inside each preset: base correction, then the look, then finishing (glow/halation, vignette, grain last). Grain strength should scale with output resolution.

| Preset | Use | Recipe (FFmpeg-style) |
|---|---|---|
| `clean` | explainers, corporate, tutorials | `eq=contrast=1.05:saturation=1.05,curves=all='0/0 0.25/0.23 0.75/0.77 1/1',cas=strength=0.3` |
| `teal_orange` | action, travel, trailers | `colorbalance=rs=-0.10:gs=0.02:bs=0.12:rh=0.10:gh=0.03:bh=-0.10:pl=1,curves=all='0/0 0.25/0.2 0.75/0.8 1/1',eq=saturation=1.1`, then skin-protect maskedmerge at 60% |
| `film_kodak` | narrative, cinematic vlog | `curves=all='0/0.03 0.25/0.22 0.75/0.78 1/0.96',colorbalance=rs=-0.03:bs=0.03:rm=0.04:bm=-0.04:rh=0.05:bh=-0.05,eq=saturation=0.92` + halation (σ10, screen 0.25) + `vignette=PI/5` + `noise=c0s=7:c0f=t` |
| `film_fuji` | lifestyle, nature | `curves=all='0/0.04 0.5/0.52 1/0.97',colorbalance=gs=0.04:bs=0.03:rh=0.02:gh=-0.02,selectivecolor=greens='0.15 0 0 0',eq=saturation=0.9` + grain 6 |
| `bleach_bypass` | war, gritty sports | split → B&W hard-contrast copy, overlay 0.5 → `eq=saturation=0.6` + grain 8 |
| `moody` | drama, sad edits | `exposure=exposure=-0.3,curves=all='0.08/0 0.5/0.47 1/0.95',colorbalance=gm=0.04:bm=-0.03:bs=0.05,eq=saturation=0.65` + `vignette=PI/4` |
| `pastel` | wedding, lifestyle | `curves=all='0/0.10 0.5/0.55 1/0.94',colortemperature=temperature=5800,eq=saturation=0.85` + bloom (thr 0.6, σ25, screen 0.2) |
| `cyberpunk` | sci-fi, gaming, night city | `eq=saturation=1.5:contrast=1.3,colorbalance=rs=0.2:bs=0.2:gh=-0.05,rgbashift=rh=-3:bh=3` + bloom (thr 0.75, σ30, screen 0.5) |
| `noir` | noir, dramatic B&W | `hue=s=0,curves=all='0/0 0.3/0.18 0.7/0.85 1/1'` + `vignette=PI/4` + `noise=c0s=10:c0f=t` |
| `phonk_dark` | phonk/sigma edits, sports edits | `colorhold=color=red:similarity=0.25:blend=0.1,eq=contrast=1.4:brightness=-0.05,unsharp=5:5:1.5` + grain 12 + shake/flash/RGB split on beats |
| `vintage70s` | retro, memories | `curves=preset=vintage,colorbalance=rh=0.08:gh=0.04:bh=-0.08,eq=saturation=0.85` + heavy grain 14 + vignette + gate weave 0.5px |
| `vhs90s` | nostalgia, horror | downscale 640×480 → VHS chain (record 53) → upscale, 4:3 pillarbox |
| `day_for_night` | narrative | `exposure=exposure=-1.5,colortemperature=temperature=9000,eq=saturation=0.4,curves=all='0/0 1/0.75'` |
| `golden_hour` | travel, romance | `colortemperature=temperature=4500,colorbalance=rh=0.06:gh=0.02,eq=saturation=1.1` + bloom 0.15 |
| `matrix_green` | tech, hacker | `colorbalance=gs=0.08:gm=0.06:rh=-0.04:bh=-0.06,eq=saturation=0.8:contrast=1.15` |

---

## Performance on an Intel Iris Xe laptop

The fps figures below are my estimates unless they are marked as sourced. The ML ones are rough guesses that should be benchmarked on the actual laptop.

**Hardware.**
- Gen12 Xe iGPU, 80–96 EUs, about 2 TFLOPS FP32, sharing system RAM.
- QuickSync supports H.264/HEVC 8/10-bit decode and encode, plus AV1 decode on Tiger Lake and newer.

**Encode and decode.**
- Use QSV: `-hwaccel qsv`, `-c:v h264_qsv` / `hevc_qsv`. This frees the CPU for filters.
- `scale_qsv` and `vpp_qsv` scaling/color conversion can raise throughput on Iris. Some FFmpeg versions broke `vpp_qsv` scaling, so pin the FFmpeg version.

**Real-time or near-real-time at 1080p30 (preview is OK):**
- **FFmpeg on the CPU:** `eq`, `curves`, `colorbalance`, `lut3d`, `colortemperature`, `vignette`, `noise`, `rgbashift`, `chromakey`/`despill`, `overlay`/`blend`, `crop`, `drawbox`/`drawgrid`, `hqdn3d`, `unsharp`/`cas`, small-sigma `gblur`.
- **GPU shaders** (WebGL/OpenGL/Vulkan/wgpu): single-pass color, RGB split, glitch, CRT, halftone, displacement, 2.5D depth parallax. Multi-pass bloom/halation is fine at 1080p but borderline at 4K.
- **Light 3D:** three.js scenes with text and a few objects at 1080p60.
- **ML (estimates):**
  - MediaPipe segmentation: real-time.
  - RVM MobileNetV3 at downsample 0.25–0.4 via ONNX Runtime/OpenVINO on the GPU: probably 10–25 fps at 1080p, so near real-time.

**Offline only (render queue; cache the results):**
- **FFmpeg:**
  - `nlmeans` and `bm3d`: well under real-time.
  - `minterpolate`: very slow, roughly 1–5 fps.
  - Large `geq` displacements: slow because `geq` evaluates per pixel; port them to shaders.
  - `vidstab`: two passes, moderate speed.
  - Big-sigma `gblur` chains at 4K.
- **ML:**
  - SAM2 (use tiny/small): a few fps at best.
  - Depth Anything V2 Small via OpenVINO: guess ~5–15 fps at 518 px. Sourced reference point: Geekbench AI depth/segmentation on Iris Xe is about 35–85 inferences/s FP32 and 90–160 quantized. Those are Geekbench's own small models, not end-to-end video fps.
  - Video Depth Anything: slower than V2 Small.
  - RIFE (ncnn-vulkan): about 2–8 fps at 1080p.
  - Real-ESRGAN: under 1 fps.
  - ProPainter: needs a CUDA-class GPU in practice. On this laptop, run it downscaled with `--fp16`, or treat it as cloud/optional.
- **Blender:** Eevee works for simple shots at seconds per frame. Cycles on the CPU is too slow except for tiny shots.

**Strategy for the tool.**
1. Preview at 540p proxies with GPU shaders.
2. Final render offline at full resolution with QSV encode.
3. Run ML passes once and cache alpha/depth/track sidecars, keyed by a hash of clip, frame range and model.
4. Keep the grading pipeline in float (`gbrpf32le`) or 16-bit, and convert to `yuv420p` only at output.
5. Put grain after any scaling.

**Design implications for the language.**
- Expose these effects as composable nodes: `grade{}`, `look("film_kodak", strength=0.7)`, `mask(...)`, `track(...)`, `key(...)`, `depth(...)`, `layer3d(...)`.
- Have every node declare its cost tier (F/S/ML/3D) so the planner can choose between preview and final render.
- Compile simple nodes to FFmpeg filtergraphs, shader nodes to a GLSL pass graph, and ML nodes to cached sidecar jobs.

---

## Sources
- https://ffmpeg.org/ffmpeg-filters.html
- https://ffmpeg-cookbook.com/en/articles/color-correction/
- https://www.cincopa.com/learn/ffmpeg-video-color-grading-and-filters-tutorial
- https://www.jeffgeerling.com/blog/2026/apply-lut-color-grade-with-ffmpeg/
- https://claudskills.com/skills/ffmpeg-glitch-distortion-effects/SKILL.md
- https://openskillindex.com/skills/majiayu000-claude-skill-registry-ffmpeg-glitch-distortion-effects
- https://dev.to/javidjamae/ffmpeg-chromakey-filter-remove-green-screen-backgrounds-pjk
- https://gist.github.com/kerbeh/fbe0cd0d89c424708c119e0a0d00ca88
- https://sources.debian.org/src/ffmpeg/7%3A8.1-3/libavfilter/vf_backgroundkey.c
- https://transloadit.com/blog/2023/06/removing-a-green-screen/
- https://www.vegascreativesoftware.com/blog/teal-and-orange-color-grading-in-vegas-pro/
- https://thepostvillage.squarespace.com/blog/common-mistake-beginners-make-when-creating-the-teal-and-orange-look
- https://docs.kdenlive.org/en/tips_and_tricks/how-tos/lift_gamma_gain.html
- https://docs-alpha.unity3d.com/Manual/urp/Post-Processing-Lift-Gamma-Gain.html
- https://mixinglight.com/color-tutorial/emulating-film-halation-in-davinci-resolve
- https://thepostvillage.squarespace.com/blog/advanced-techniques-to-get-the-film-look-davinci-resolve-17-tutorial
- https://blog.dehancer.com/articles/dehancer-tool-profiles
- https://videovillage.com/images/filmbox/features/Filmbox%20Looks%20User%20Guide.pdf
- https://videvo.net/blog/?p=44110
- https://www.premiumbeat.com/blog/color-grading-bleach-bypass-look-in-davinci-resolve/
- https://en.wikipedia.org/wiki/Bleach_bypass
- https://borisfx.com/blog/bleach-bypass-in-davinci-3-methods/
- https://mixinglight.com/color-grading-tutorials/what-makes-film-print-emulation-luts-special-and-how-do-you-use-them
- https://lowepost.com/forums/topic/1029-kodak-vision-2383-greenery-reproduction/
- https://blog.dehancer.com/articles/print-film-profiles-in-dehancer/
- https://www.provideocoalition.com/review-pixeltools-film-lab-powergrade-collection/
- https://cdn.jsdelivr.net/gh/peterl1n/robustvideomatting@master/README.md
- https://github.com/PeterL1n/BackgroundMattingV2
- https://arxiv.org/html/2601.14255
- https://arxiv.org/abs/2606.27339
- https://github.com/DepthAnything/Depth-Anything-V2
- https://arxiv.org/html/2501.12375v3
- https://huggingface.co/spaces/BrokenSource/DepthFlow/blob/main/README.md?code=true
- https://raw.githubusercontent.com/sczhou/ProPainter/main/README.md
- https://huggingface.co/spaces/SkalskiP/SAM_and_ProPainter/commit/0ccb4811276b0702e09cc1ea9c5a91c28c804d40
- https://github.com/facebookresearch/co-tracker
- https://docs.blender.org/manual/en/3.6/animation/constraints/motion_tracking/camera_solver.html
- https://extensions.blender.org/add-ons/pcam-solver/
- https://helpx.adobe.com/uk/after-effects/using/tracking-3d-camera-movement.html
- https://behrmanz.github.io/projects/4_project
- https://www.shadcn.io/shaders/pixel-sort-shader
- https://docs.cycling74.com/reference/jit.fx.pixelsorting
- https://www.bhphotovideo.com/explora/video/tips-and-solutions/faking-it-getting-the-anamorphic-look-without-the-anamorphic-expense
- https://www.manula.com/manuals/fxhome/hitfilm/13/en/topic/anamorphic-lens-flare
- https://www.premiumbeat.com/blog/anamorphic-101-how-to-shoot-and-edit-anamorphic-footage
- https://www.baeldung.com/linux/ffmpeg-interpolate-frames
- https://lists.ffmpeg.org/pipermail/ffmpeg-devel/2016-August/198268.html
- https://ffmpeg.org/pipermail/ffmpeg-user/2021-January/051629.html
- https://videoprocessing.ai/benchmarks/video-frame-interpolation.html
- https://unpkg.com/gl-transitions@1.76.1/skills/gl-transitions/references/catalog.md
- https://intel.com/content/www/us/en/developer/articles/technical/onevpl-in-ffmpeg-for-great-streaming-on-intel-gpus.html
- https://fftrac-bg.ffmpeg.org/wiki/Hardware/QuickSync
- https://community.intel.com/t5/Graphics/ffmpeg-5-0-breaks-QSV-syntax-for-hardware-aceceleration/m-p/1368941
- https://www.intel.com/content/www/us/en/developer/articles/technical/media-framework-upstream-patches-2022-q3.html
- https://browser.geekbench.com/ai/v1/256960
- https://browser.geekbench.com/ai/v1/287972
