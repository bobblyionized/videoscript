I couldn't finish the live research for this. The shared web-search budget ran out after 5 searches, so only part of this was checked against sources this turn. Section 1 is partly verified; sections 2 and 3 come from my own knowledge up to mid-2026.

**What I checked this turn:**
- **ResolveFX:** I extracted the category and effect names from Blackmagic's Resolve 18.5 manual.
- **Resolve 20:** I extracted the AI feature headings from the Resolve 20 New Features Guide.
- **Premiere Pro:** the category list from Adobe's help pages and a Videomaker effects list.
- **CapCut:** the effect names CapCut's own pages give for its effects and AI features.
- **Alight Motion:** an unofficial effects list.

Everything else is marked *(prior knowledge)*. Treat the trend table as a starting list to check, not as researched findings. If you want it checked, start a follow-up after the search budget refills.

**[NEW]** marks an item that round 1 (basic transitions, text animations, grades, phonk hit stacks, captions) probably did not cover.

---

## 1. Built-in libraries by category

### A. Subject / body / face effects (mostly NEW)
- **[NEW] Body-tracked outline / stroke:** a glowing neon or solid line that follows the person's silhouette (CapCut body effects, "stroke" family). It needs a person mask every frame.
- **[NEW] Echo / clone trails:** copies of the subject left behind as it moves. CapCut has "Echo Power" (4 offset copies), "Outline Echo", "Echo Swag" and "Floating Ghosts". Resolve has Motion Trails and Smear. Premiere has Echo.
- **[NEW] Trails / Neon Motion:** light streaks swept along the subject's path (CapCut "Trails", "Neon Motion").
- **[NEW] Ghosting:** the frame washes toward white with a soft edge, close to a light leak (CapCut "Ghosting").
- **[NEW] Body particles and auras:** sparks, flames, hearts, lightning or wings that come off the body. CapCut describes "glowing outlines, particle bursts, and velocity lines" for dance and sports.
- **[NEW] Body reshape:** body, waist, legs, head, shoulders, arms (CapCut retouch). Low priority for music edits.
- **[NEW] Face retouch / beauty:** CapCut AI retouch, and Resolve Beauty and Face Refinement (eyes, lips, blush, forehead, cheek, chin).
- **[NEW] Funny-face / portrait / mood effects:** face-tracked warps and stickers (CapCut body-effect families).
- **[NEW] Relight:** virtual directional, point or spot light on the subject using a surface or depth map (Resolve Relight; CapCut AI relighting).
- **[NEW] Depth map:** an AI depth matte used for fog, defocus or depth-sorted parallax (Resolve Depth Map v2). This drives 2.5D work.
- **[NEW] Magic mask / auto cutout:** Resolve Magic Mask v2, CapCut background remover and face cutout, Final Cut Pro Magnetic Mask *(prior)*.

### B. Lens and camera (partly NEW)
- **[NEW] Camera Shake:** a procedural shake with level and quality controls and blanking handling (Resolve). Alight Motion has Auto Shake, Random Jitter, Oscillate and Swing.
- **[NEW] Shake variants worth having as presets:** impact punch, earthquake, handheld drift, rotational wobble, zoom-pulse shake, and RGB-split shake *(prior)*.
- **Lens Distortion / Fisheye / Spherize / Magnify / Bulge:** Premiere Distort; Resolve Lens Distortion and Dent.
- **[NEW] Aperture Diffraction:** starburst rays on highlights (Resolve Light).
- **[NEW] Lens Reflections and Lens Flare presets:** ghost elements, anamorphic streaks (Resolve, Premiere).
- **[NEW] Chromatic Aberration:** both the repair version and the stylized fringe (Resolve Revival). Premiere has VR Chroma Leaks.
- **[NEW] Tilt-shift blur / miniature look:** Resolve Stylize *(prior)*.
- **Blurs:** Box, Directional, Gaussian, Lens (shaped bokeh), Mosaic, Radial, Zoom (Resolve Blur). Premiere has Camera Blur.
- **[NEW] Prism Blur:** a prism-split blur, one of the signature AMV looks (Resolve Stylize).
- **[NEW] Defocus Background:** AI separates the subject and blurs the rest (Resolve 19+) *(prior)*.
- **[NEW] Cinematic Haze:** depth-aware atmosphere (Resolve 20.2).

### C. Light and glow
- **Glow:** shape, spread, color and composite controls; glow from alpha (Resolve 20.2). Alight Motion has Soft Glow, Light Glow and Edge Glow.
- **[NEW] Halation:** red film bleed around highlights (Resolve).
- **[NEW] Secondary Glow:** a second wider bloom layer (Resolve 20.2).
- **[NEW] Light Rays / god rays** from a point (Resolve Light; Final Cut Pro Light Rays).
- **Lightning:** generated bolts (Premiere Generate).
- **[NEW] Strobe Light:** periodic flashes to a color or to transparent (Premiere Stylize).
- **[NEW] Flicker Addition:** controlled luma or color flicker (Resolve Color). It is the base for "flicker CC".
- **[NEW] Light leaks / chroma leaks / film burn:** Film Impact transitions bundled in Premiere 25+ *(prior)*.

### D. Stylize and texture (many NEW)
- **[NEW] Abstraction:** posterized, painterly look with drawn edges (Resolve).
- **[NEW] Pencil Sketch, Watercolor** (Resolve), **Brush Strokes** (Premiere), Comic Basic/Cool/Warm (Final Cut Pro) *(prior)*.
- **Edge Detect / Find Edges / Emboss / Color Emboss:** good for line-art and manga looks.
- **[NEW] Mirrors:** with modes for individual mirrors, rosette and kaleidoscope (Resolve Mirrors). Also Premiere Mirror, Final Cut Pro Kaleidoscope, Kaleidotile and Tile *(prior)*.
- **[NEW] Replicate / tile grid:** an N×N copy wall (Premiere Replicate). CapCut's 3-, 4- and 9-screen splits work the same way *(prior)*.
- **[NEW] Scanlines:** CRT lines (Resolve).
- **[NEW] Halftone / line screen / crosshatch:** manga look (Final Cut Pro Stylize) *(prior)*.
- **Mosaic / Pixelate / Posterize / Threshold / Palette Map / Replace Color:** Premiere, plus the Alight Motion list.
- **[NEW] Blanking Fill:** fills letterbox areas with a blurred stretch of the image, as for vertical reformat (Resolve).
- **[NEW] Analog Damage:** VHS tracking, noise, ghosting, chroma bleed (Resolve Texture).
- **[NEW] Film Damage:** blur and shift (gate weave), vignetting, dirt, scratches (Resolve).
- **[NEW] JPEG Damage:** compression blocking, the "deep-fried" look (Resolve).
- **Film Grain / Fast Noise** (animated procedural noise, useful for maps), **[NEW] Texture Pop** (micro-contrast), **Detail Recovery** (Resolve Texture).
- **[NEW] Deband / Dehaze / Contrast Pop:** finishing tools for the "4K/HD" clarity look (Resolve).
- **[NEW] False Color / Color Compressor / Gamut Limiter:** utilities and safe-gamut checks.

### E. Warp and distort
- **Turbulent Displace, Twirl, Wave Warp, Offset, Corner Pin** (Premiere Distort). Resolve has Ripples, Vortex, Waviness and Dent.
- **[NEW] Warper:** point-based free-form warp (Resolve Studio). Good for "liquify" bumps on the beat.
- **[NEW] Stretch / Stretch Segment:** squash and stretch along one axis (Alight Motion).
- **[NEW] Repeaters:** Linear Repeat, Radial Repeat and Path Repeat clone a layer along a line, circle or path (Alight Motion). Clone arrays and spiral trails come from these.
- **[NEW] Echo Keyframes:** delayed copies that follow a layer's keyframes (Alight Motion).
- **[NEW] Polar coordinates, fisheye "tiny planet"** (Final Cut Pro Tiny Planet) *(prior)*.

### F. Time
- **Echo, Pixel Motion Blur, Posterize Time, Time Warp** (Premiere). Posterize Time is the "choppy / stop-motion fps" anime look.
- **[NEW] Stop Motion:** frame-hold with jitter (Resolve Temporal).
- **[NEW] Motion Blur, Motion Trails, Smear:** in-plugin vector motion blur (Resolve Temporal).
- **Speed-curve presets:** CapCut and VN ship **Montage, Hero, Bullet, Jump Cut, Flash In, Flash Out** plus custom curves *(prior)*. CapCut also has **"Auto velocity"** (one click).
- **[NEW] Optical-flow slow motion / frame interpolation:** CapCut "Smooth slow-mo", Resolve Speed Warp, Twixtor-style *(prior)*.
- **[NEW] Frame Replacer:** repairs a bad frame by interpolating neighbours (Resolve). Also useful for creative frame blends.

### G. Transform / tracking / reframe
- **[NEW] Auto Reframe** (Premiere Transform; CapCut AI) and **Smart Conform** (Final Cut Pro) *(prior)*: AI keeps the subject in frame across aspect ratios.
- **[NEW] Match Move / Surface Tracker:** attach graphics to planar or deforming surfaces (Resolve Transform).
- **[NEW] Motion tracking for attachments:** text, stickers or effects pinned to the subject (CapCut).
- **Basic 3D / Drop Shadow** (Premiere Perspective). Alight Motion 4 adds camera objects with focus blur and fog.
- **Edge Feather, Crop, Horizontal and Vertical Flip, Transform2, Wipe2, Scale Assist** (Premiere, Alight Motion).

### H. Keying and compositing
- **Ultra Key, Luma Key, Color Key, Track Matte, Alpha Adjust** (Premiere). Resolve has 3D Keyer, HSL Keyer, Luma Keyer, Despill and Alpha Matte Shrink/Grow.
- **[NEW] Cryptomatte, deep compositing, MultiText / MultiPoly** (Resolve 20 Fusion).
- **[NEW] Object Removal, Patch Replacer, Dust Buster, Dead Pixel Fixer** (Resolve Revival). Also CapCut people remover and AI inpainting.

### I. Color / generate
- **[NEW] Color Stabilizer, Chromatic Adaptation, ACES 2.0, Color Space Transform with tone mapping** (Resolve).
- **CapCut color matching** across clips, which helps unify mixed sources.
- **Generators:** Color Generator, Color Palette, Grid (Resolve); 4-Color Gradient, Ramp, Lens Flare, Lightning (Premiere).

### J. Transitions
- **Premiere built-ins** *(prior)*:
  - 3D Motion: Cube Spin, Flip Over
  - Dissolve: Additive, Cross, Dip to Black/White, Film, Morph Cut, Non-Additive
  - Iris shapes
  - Page Peel
  - Slide: Band, Center Split, Push, Split, Whip
  - Wipes: Block Dissolve, Gradient Wipe, Linear Wipe, and more
  - Cross Zoom
- **[NEW] Film Impact pack, bundled in Premiere 25.x** *(prior)*: Impact Push, Zoom Blur, Spin, Flash, Glitch, Light Leaks, Blur Dissolve, Chroma Leaks, Burn Alpha, Roll, Stretch, Wave, Glass, Rays, VHS Damage, Earthquake, Copy Machine.
- **CapCut transition tabs** *(prior)*: Basic (Mix, Black Fade, White Flash), Camera (Pull In/Out, Spin, Shake, Zoom), Blur, Light/Overlay, Glitch, Slide/Wipe, Split, Mask shapes, MG, Comic, 3D Cube / Flip / Page Turn, plus **[NEW] Inhale / Squeeze / Rubber Band** deformation transitions.
- **[NEW] Final Cut Pro "Replicator/Clones" transitions** *(prior)*: the frame breaks into a grid of copies.

### K. AI / automation features to match (NEW as features)
- **Auto beat detection.** Resolve 20 has an "AI Beat Detector Displays Music Beats". CapCut has auto beat markers *(prior)*.
- **AI IntelliCut** (Resolve 20): Remove Silence, Checkerboard to new tracks (one track per speaker), Create ADR cues.
- **AI IntelliScript** (Resolve 20): builds a timeline from a script.
- **AI Animated Subtitles** (Resolve 20): word-timed animated captions.
- **AI Multicam SmartSwitch** (Resolve 20): automatic angle switching.
- **AI Music Editor** (Resolve 20): retimes music to a target length.
- **AI Dialogue / EQ / Level Matcher, AI Audio Assistant** (Resolve 20).
- **AI Super Scale 3×/4× Enhanced** (Resolve 20): upscaling for "4K edits".
- **CapCut:** video enhancer, AI stylize (anime look), smart scene detection, stabilization, auto captions with trending styles.
- **Fairlight FX** *(prior)*: Chorus, Delay, Echo, Flanger, Phaser, Pitch, Reverb, Distortion, Modulation, Multiband Compressor, Limiter, Soft Clipper, De-Esser, De-Hummer, Noise Reduction, Voice Isolation, Music Remixer (stem split), Ducker, Stereo Width, Foley Sampler.
  - Of these, stem split, ducker and pitch matter most for slowed+reverb and phonk.

### L. VN and Final Cut Pro (*prior knowledge*, not verified)
- **VN** mirrors CapCut: effect packs (Glitch, Retro, Dazzle, Shake), the same speed-curve presets, manual beat markers, masks, chroma key, keyframes.
- **Final Cut Pro effect categories:** Basics, Blur, Color, Comic Looks, Distortion, Keying, Light, Looks, Masks, Nostalgia, Stylize, Text Effects, Tiling, 360°.
- **Notable Final Cut Pro Distortion effects:** Bad TV, Black Hole, Earthquake, Insect Eye, Glass Block, Stained Glass, Underwater, Water Pane, Tiny Planet.

---

## 2. Trends from 2025–2026 (*prior knowledge, not verified this turn*)

| Trend | Visual / pacing traits | Signature effects | Music |
|---|---|---|---|
| **Aura / "+1000 aura" / aura farming** | A calm, confident subject shot; slow push-in; glow builds and pops on the drop | Body-outline glow, purple/white flame aura overlay, glowing eyes, bloom, slow zoom, "+aura" text pop | Phonk or Brazilian funk drop, slowed intros |
| **"4K" / QCC quality edits** | Over-sharpened, high-contrast, upscaled anime or football clips; clean cuts on every beat | Upscale + sharpen + Contrast Pop, a heavy CC (teal/orange or cold), subtle shake, flicker CC, deband | Phonk, funk, sped-up songs |
| **Velocity** | Speed ramps (fast, slow, fast) locked to beats; freeze accents | Montage/Bullet curves, optical-flow slow motion, motion blur, flash on the ramp | Jersey club, hip-hop, phonk |
| **Jersey club edits** | Very fast triplet-kick cut rhythm; lots of flashes | Rapid zoom-pulses on kicks, flash/strobe, RGB split, "bed squeak" SFX sync | Jersey club (~140–150 BPM) |
| **Brazilian funk / "montagem"** | Aggressive distorted bass; hard cuts on cowbell or vocal chops | Hard shake, chromatic aberration, invert flashes, JPEG-damage crunch, zoom punches | Funk/phonk "Montagem…" tracks |
| **Anime flow / AMV** | Smooth continuous motion, cuts matched on motion direction, "choppy" holds | Posterize Time, smooth shakes, prism blur, glow, motion-matched zoom transitions, manga halftone overlays, character outlines | Phonk, slowed J-pop or vocal tracks |
| **Sports transition edits** | Every transition hides a camera move; a player cutout pops over the text | Zoom/spin/whip transitions, subject cutout, text behind the player, flashes, scoreboard text | Phonk, funk, drill |
| **Car rolling-shot / night drive** | Long smooth rolling shots, light trails, night city | Directional and motion blur, light streaks, halation, rain/lens overlays, speed ramps, film grain | Phonk ("drift phonk"), synthwave |
| **Slowed + reverb / sad edits** | Slow fades, long holds, soft grain, lowercase lyric text | Film grain, Analog Damage, vignette, light leaks, gentle zoom, kinetic lyrics | Slowed+reverb, sped-up audio edits |
| **"Literally me" / sigma / doomer** | Moody film stills (Drive, Blade Runner style), monologue text | Teal/blue grade, grain, letterbox, slow push, typewriter text | Phonk, darkwave, slowed tracks |
| **Brainrot / meme / "Italian brainrot"** | Chaotic, loud, random zooms, split-screen gameplay | Deep-fry (JPEG Damage), hard shake, bass-boost audio, sticker spam, TTS captions, parkour split | Meme sounds, TTS, distorted bass |
| **Retention / creator style (MrBeast, Hormozi)** | A zoom or cut every 1–3 s; word-by-word captions | Bold captions with highlight words, punch-in zooms, SFX on every cut, progress bar | Light background beds |
| **POV / before-after / glow-up** | Text hook, a contrast reveal on the drop | Freeze frame, flash transition, split/wipe reveal, snap zoom | Trending sound snippet |
| **Gaming clips with captions** | Kill montage, hit-markers, kill counter | Velocity ramps, shake on kills, flash, kill-count text, hit-marker SFX | Phonk, drill |
| **Y2K / Frutiger Aero** | Glossy, aqua, bubbles, sky and nature-tech, 2000s UI chrome | Bloom, lens flare, bubble/water overlays, gradient chrome text, soft blur | Hyperpop, Y2K pop |
| **Digicam / camcorder / VHS** | Date stamp, low resolution, flash photos | Analog Damage, Scanlines, CA, timestamp text, 4:3 crop, flash pops | Indie, nostalgia pop |
| **Clean girl / "core" aesthetics** (coquette, old money, dark academia) | Soft neutral or themed grades, slow pace, minimal serif text | Soft glow, light grain, warm or pastel CC, gentle crossfades | Soft pop, lo-fi, classical |
| **K-pop fancam / flash edits** | Strobing flashes on beats, colored overlays | Strobe Light, color flash, zoom pulse, sparkle overlays | K-pop |
| **Hard 2.5D / 3D edits** | A 3D camera through cutout layers, text behind the subject | Depth-sorted layers, 3D camera parallax, depth-map fog, 3D text | Phonk |

---

## 3. Pack categories to recreate as presets (*prior knowledge*)

1. **CC / QCC packs.** Grade presets: LUTs, or app-specific adjustment stacks. Typical presets are "4K/HD clarity" (sharpen + contrast + saturation), anime vibrant, cold blue, teal-orange, monochrome red-accent, and flicker CC (keyframed exposure/hue pulses on beats). Ship these as named grade presets with an intensity knob.
2. **Shake packs.** Named preset curves: impact, smooth, earthquake, rotate-wobble, zoom-shake, directional whip-shake, and chromatic shake. Each is a keyframe curve on position, rotation, scale and RGB offset, plus motion blur. Usually sold as Alight Motion XMLs or After Effects presets ("S_Shake"-style).
3. **Transition packs.** Zoom in/out, spin, whip/slide, glitch, luma/ink fade, flash, light leak, stretch/squeeze, cube, clone-grid. Each one is two half-clips with blur and motion.
4. **Overlay packs.** Light leaks, film burns, dust and scratches, grain plates, VHS noise, smoke, fire, lightning, sparkles, bokeh, rain, glass and lens dirt, paper or halftone textures, aura flames, glowing anime eyes. These should be procedural generators, since outside assets aren't allowed.
5. **Text packs.** Kinetic lyric presets, typewriter, glitch text, 3D text, "text behind subject", caption styles.
6. **Flash / strobe packs.** White, black, inverted and colored flashes, strobe patterns timed to beat subdivisions.
7. **Alight Motion preset-sharing culture.** Creators trade effect stacks as preset "XML" files or links/QR codes, plus full project files, so others can paste a whole look onto their own clip. Videoscript's equivalent is shareable named style modules that bundle grade, shake and transition curves, imported by name or by link.
8. **SFX packs.** Whooshes, impacts, risers, sub drops, glitch blips, camera shutter, swooshes. These map to the round-1 synthesized-SFX work.
9. **Green-screen / PNG packs.** Meme inserts and effect elements. Out of scope under the "my files only" rule, except where we can generate them procedurally.

---

## Sources
- [DaVinci Resolve 18.5 Reference Manual, ResolveFX Overview chapters (PDF)](https://ltbits.github.io/davinci-resolve-manuals/DR18/DR18-RM12-ResolveFXOverview.pdf)
- [DaVinci Resolve 20 New Features Guide (PDF)](https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_20_New_Features_Guide.pdf)
- [Every Adobe Premiere Pro native effect you should know (Videomaker)](https://www.videomaker.com/how-to/editing/every-adobe-premiere-pro-native-effect-you-should-know/)
- [Adobe help: Premiere effects and transitions reorganization](https://helpx.adobe.com/nz/premiere/desktop/add-video-effects/effects-and-transitions-library/effects-and-transitions-reorganization.html)
- [Adobe help: Immersive Video effects](https://helpx.adobe.com/be_nl/premiere/desktop/add-video-effects/effects-and-transitions-library/immersive-video-effects.html)
- [CapCut: motion trail effects on a dance clip](https://www.capcut.com/create/silhouette-duet-motion-trail)
- [CapCut: AI effects resource page](https://www.capcut.com/resource/ai-effect)
- [Tuts+: A complete guide to body effects in CapCut](https://photography.tutsplus.com/tutorials/a-complete-guide-to-body-effects-in-capcut--cms-108858)
- [CapCut Guide: effects](https://capcutguide.com/capcut-effects/)
- [Alight Motion effects list (unofficial, bevy_alight_motion)](https://bli-aik.github.io/bevy_alight_motion/en/effects)
- [Alight Motion App Store listing](https://apps.apple.com/us/app/-/id1459833443) and [Apptopia version history](https://apptopia.com/ios/app/1459833443/about)
