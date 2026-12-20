# Video editing patterns: cuts, transitions and camera-motion effects

**How to read the values.** A number marked **†** came from one of the sources listed at the end. An unmarked number is a common starting point from general editing practice, not something I confirmed in a source this session. Tune unmarked numbers by eye and do not treat them as rules. Frame counts assume 24/25/30 fps.

**Genre tags:** CALM = calm/explainer · VLOG · CIN = cinematic · SOC = short-form social · MUS = music edit/phonk/AMV · GAME = gaming · DOC = documentary · AD = ad/commercial

Each entry reads: **Name** (aliases) — what it looks like | Use: when and why | P: parameters | Build: how it's made | tags.

---

## A. Editorial cuts (no effect)

1. **Hard cut** (straight cut, standard cut) — the picture changes instantly. | Use: the default for almost every edit. It keeps momentum and is invisible when motivated. | P: 0 frames. Placement (on action, beat, blink or thought) is the only real setting. | Build: split the clip. | All genres.
2. **Cut on action** (match on action, action cut) — the cut lands mid-movement and the next angle continues the motion. | Use: hides the cut and makes the edit feel dynamic. | P: cut at the peak of the motion†. Overlapping the action by 1–3 frames sells continuity. | Build: align the same motion phase in both clips. | CIN, DOC, AD, VLOG.
3. **Jump cut** — same framing with time removed, so the subject "jumps". | Use: compresses talking heads and conveys time passing or unease; popularized by the French New Wave†. | P: remove pauses and filler words. One source cites a cut every 5–10 s in fast sections, another 15–25 s for relaxed talking heads†. | Build: ripple-delete. | VLOG, SOC, CALM.
4. **Punch-in cut** (zoom cut, scale jump) — a jump cut combined with a scale change. | Use: hides jump cuts, adds emphasis, resets attention. | P: static 100→120% instant† (110–115% is subtler), or a short eased 3–6 frame zoom†. Alternate between punched and unpunched. | Build: scale/crop keyframe. Needs extra resolution (for example 4K source for 1080 output). | VLOG, SOC, CALM, podcast.
5. **J-cut** — the next shot's audio starts before its picture†. | Use: pulls the viewer forward and softens a scene change. | P: audio lead of about 0.5–2 s. | Build: offset the audio and video edit points. | CIN, DOC, interviews.
6. **L-cut** — the outgoing audio continues over the incoming picture†. | Use: reactions, B-roll over speech, emotional carry-over. | P: tail of about 0.5–3 s. | Build: same as J-cut. | CIN, DOC, CALM.
7. **Graphic match cut** — composition or shape matches across the cut†. | Use: links ideas or time; a polished "wow" moment. | P: match subject position and scale within a few %. | Build: align centers by tracking and position offset. | CIN, AD, MUS.
8. **Sound bridge / sound match cut** — a sound in scene A becomes a similar sound in scene B†. | Use: thematic link, smooth scene change. | P: cross-fade the matched sounds over 2–10 frames. | Build: audio overlap. | CIN, DOC.
9. **Smash cut** — an abrupt cut between contrasting moments, often loud to silent†. | Use: comedy irony, shock, mystery endings†. | P: 0 frames, often with an audio drop to silence. | Build: hard cut plus audio cut. | VLOG, CIN, SOC, comedy.
10. **Cutaway** — briefly leaves the main action, then returns†. | Use: context, covering a jump, showing a point of view. | P: about 1–4 s, kept short to preserve momentum†. | Build: overlay on the upper track. | DOC, VLOG, CALM.
11. **Insert / cut-in** — wide shot to a close-up detail†. | Use: draws attention to an object or person. | P: 1–3 s. | Build: hard cut. | All genres.
12. **B-roll cover** — illustrative footage over narration. | Use: explainers, hiding edits. | P: change B-roll every 2–5 s. | Build: video on track 2 with an L-cut. | CALM, DOC, VLOG.
13. **Cross-cutting** (parallel editing) — alternates between storylines happening at the same time†. | Use: suspense, scale. | P: shorten the time between cuts as the climax approaches†. Resolve all lines together. | Build: sequence alternation. | CIN, AD, trailers.
14. **Montage** — loosely connected shots that compress time or express a mood†. | Use: training, transformation, travel. | P: each shot about 0.5–2 s, cut to the music†. | Build: beat-mapped cuts. | All genres.
15. **Contrast cut** — juxtaposes opposing tones†. | Use: commentary, irony. | Build: hard cut with matched audio. | DOC, AD.
16. **Invisible cut** (hidden cut, stitch) — the cut is hidden on a dark or solid object, or inside a whip-pan blur†. | Use: "one-shot" illusion (*Rope*, *Birdman*, *1917*†). | P: the cut lands on the frame with the most occlusion or blur. | Build: hard cut plus mask or blend over 2–6 frames. | CIN, AD, SOC.
17. **Eyeline match / POV cut** — a character looks, then we cut to what they see. | Use: subjectivity. | Build: hard cut. | CIN, DOC.
18. **Shot / reverse shot** — alternates between speakers, keeping the 180° line. | Use: dialogue. | P: cut slightly before or after the line ends. | CIN, VLOG.
19. **Reaction cut** — cut to the listener's face. | Use: comedy timing, emotion. | P: hold about 8–20 frames before the punchline beat. | VLOG, SOC, CIN.
20. **Cut on the beat** (beat-sync cut) — cuts land on kicks or downbeats. | Use: music videos, montages, phonk. | P: beat interval = 60000/BPM ms, e.g. 469 ms at 128 BPM†. Cut on every beat at a drop, every bar in verses. Many editors cut 1–2 frames early so the cut feels on time. | Build: beat markers. | MUS, SOC, AD, GAME.
21. **Cut on the blink** (Murch) — cut where a subject blinks or their thought changes†. | Use: natural rhythm. | CIN, DOC.
22. **Dynamic / rapid cutting** (MTV-style) — overt, very fast cutting that calls attention to itself†. | Use: energy, chaos. | P: average Hollywood shot length fell from about 12 s (1930) to about 2.5 s now; about 1.5 s is a practical floor so far†. Social edits often run under 1 s. | MUS, SOC, AD, GAME.
23. **Flash cut / subliminal frame** — a 1–3 frame insert of a different image. | Use: horror, memory flashes, phonk "hit" frames. | P: 1–3 frames, often inverted or high-contrast. | MUS, CIN, GAME.
24. **Morph cut** — the jump cut is healed by AI interpolation. | Use: interviews where cutaways aren't wanted. | P: built on face tracking and frame interpolation†. Start and end near word peaks†; about 10–20 frames. Fails with big head moves or different angles†. | Build: Premiere Morph Cut (optical-flow blend). | CALM, DOC.
25. **Split screen / multi-panel** — several clips shown at once. | Use: simultaneous action, comparisons, before/after. | P: 2–4 panels with 4–20 px gutters; panels can slide in over 6–10 frames. | Build: crop and position. | AD, SOC, DOC.

## B. Classic optical transitions

26. **Cross dissolve** (mix) — one image blends gradually into the next†. | Use: time passing, softness, connection. | P: traditional 24–48 frames (1–2 s)†. Shorter reads like a cut; longer feels dreamlike†. Premiere's default is reportedly 30 frames† (unverified tutorial claim). | Build: opacity A 100→0 with B 0→100, linear. | CALM, DOC, CIN, wedding.
27. **Additive / film dissolve** — like a cross dissolve but the highlights bloom at the midpoint. | Use: warmer, filmic feel. | P: 12–36 frames. | Build: blend in linear light or Add mode. | CIN, wedding.
28. **Fade to/from black** (dip to black) — the image goes to or comes from black†. | Use: opening, ending, chapter breaks, finality†. | P: 0.5–2 s; dip to black about 12–24 frames total. | Build: opacity over a black solid. | All genres except hyper social.
29. **Dip to white / wash** — fade through white or another solid color†. | Use: heaven, fainting†, memories, a gentle reset. | P: 10–30 frames. | Build: fade through a white solid. | CIN, wedding, CALM.
30. **White flash** (flash transition) — a 1–3 frame white burst at the cut. | Use: impact, beat drops, camera "photo" feel. | P: opacity 100→0 over about 3 frames†; one source gives "1-frame, 120 ms decay"†. Use exponential ease-out. | Build: white solid or Exposure spike on an adjustment layer. | MUS, SOC, GAME, AD.
31. **Black flash / blackout hit** — 1–4 black frames at the cut. | Use: hard punctuation, horror, trailers. | P: 1–4 frames. | MUS, trailers.
32. **Overexposure / burn-to-white** — the image blows out to white, then the next shot comes in. | P: gl Overexposure strength 0.6†. 8–16 frames. | CIN, MUS.
33. **Ripple dissolve** — a wavering dissolve†. | Use: flashbacks or dreams (dated 70s–80s look†). | P: 1–2 s; gl ripple amplitude 100, speed 50†. | CALM, retro parody.
34. **Defocus / blur transition** — the image racks to full blur, then resolves to the next shot†. | Use: concussion or drugging†, dream, a soft scene change. | P: Gaussian blur 0→40–80 px→0 over 10–24 frames; gl DefocusBlur blurSize 0.02†. | CIN, VLOG, SOC.
35. **Luma fade / luma dissolve** — the transition follows brightness, so highlights or shadows switch first. | Use: organic, filmic reveal. | P: softness 10–30%; gl luma uses a grayscale mask†. | Build: luma key or gradient map driving the alpha. | CIN, AD.
36. **Grayscale / HSV fade** — the cross-fade passes through desaturation or hue shifts. | P: gl fadegrayscale intensity 0.3†. | CALM, retro.
37. **Color-phase fade** — the RGB channels switch at staggered times. | P: gl colorphase fromStep (0, .2, .4) / toStep (.6, .8, 1)†. | MUS, AD.

## C. Wipes and shape transitions

38. **Linear wipe** — an edge sweeps across the frame†. | Use: lively scene changes, retro TV. | P: 10–20 frames, angle, feather 0–50 px. | Build: animated gradient matte. | SOC, AD; cheesy in drama†.
39. **Clock / radial wipe** — a hand sweeps around the center†. | Use: time passing, playful. | P: start angle (gl 90°†), 15–30 frames. | SOC, kids, AD.
40. **Iris in/out** — a growing or shrinking circle†. | Use: silent-film or cartoon ending, breaking the fourth wall, spotlighting a subject†. | P: center on the subject, 12–24 frames, feather. | Comedy, VLOG.
41. **Barn door / split** — opens from or closes to the center from two edges†. | P: 12–20 frames, horizontal or vertical. | AD, retro.
42. **Shape wipes** (star, heart, matrix, cross, diamond) — a shape grows to reveal the next shot†. | Use: comedy and kids only; widely flagged as amateur†. | P: gl StarWipe rotation 0.75, white border 0.01†. | Comedy, parody.
43. **Push** — the incoming shot shoves the outgoing one off screen†. | Use: modern, directional energy. | P: 8–15 frames; direction should follow the motion in the shot; ease-in-out plus motion blur. | Build: position keyframes on both clips. | SOC, AD, VLOG.
44. **Slide / slide-over** — the incoming shot slides over a static outgoing one (some tools leave a gap†). | P: 10–20 frames. | AD, slideshow.
45. **Split slide** — the image halves slide in opposite directions. | P: gl splitSlide variants (horizontal/vertical, in/out)†; 10–16 frames. | AD, SOC.
46. **Venetian blinds / window slice / checkerboard** — reveals through stripes or squares. | P: gl windowslice count 10; chessboard grid 10†. | Corporate, retro.
47. **Grid flip / tile flip / puzzle** — tiles flip one by one. | P: gl GridFlip 4×4, pause 0.1, randomness 0.1†. | AD, slideshow.
48. **Page peel / page curl / book flip** — the page turns to reveal the next shot†. | Use: storybook, scrapbook. | P: 20–30 frames. | Kids, slideshow.
49. **Natural wipe / object-pass wipe** (foreground wipe) — an object passes close to the lens and the shot changes behind it†. | Use: seamless "invisible" transitions in travel or ads. | P: the object should cover the frame top to bottom and fully cross the frame†. Feather the mask edge, more if the object is motion-blurred†. | Build: keyframe the mask path along the object's edge, or track it†. | CIN, AD, VLOG, SOC.
50. **Mask / shape reveal** — the next shot appears inside a shape, text or silhouette. | P: animate mask expansion over 10–20 frames with feather. | Build: track matte. | AD, MUS, SOC.
51. **Luma-matte texture transitions** (ink, smoke, paint, brush stroke, film-burn matte) — an organic texture reveals the next shot. | Use: artsy, branded, travel. | P: matte clip 15–40 frames. | Build: texture clip used as a luma track matte†. | AD, VLOG, CIN.
52. **Body or lens-cover transition** — a hand, jacket or the subject covers the lens; the cut happens on the dark frame. | Use: TikTok outfit or location changes. | P: cut on the darkest frame. | SOC, VLOG.
53. **Cube / 3D flip / doorway / swap** — images sit on 3D faces that rotate. | P: gl cube perspective 0.7, unzoom 0.3, reflection 0.4†; 15–25 frames. | Corporate, slideshow; dated.

## D. Motion-based transitions ("smooth transitions")

54. **Whip pan** (swish pan) — a very fast pan blur carries the viewer into the next shot†. | Use: energy, location change, fake one-shots†. Match motion speed and direction on both sides†. | P: about 10 frames total, keyframes 5 before and 5 after the cut†. Directional blur length about 100†, then Levels to fix blur darkening†. Easing slow→fast→slow. | Build: in camera, or in post with the position of nested clips plus directional blur, or motion blur via the Transform effect†. | VLOG, travel, SOC, CIN, AD.
55. **Zoom-in transition** (zoom through, crash zoom transition) — A zooms in fast and B arrives at the same speed†. | Use: energy, reveals, before/after†. | P: 6–12 frames. A scales 100→150–300%; B goes from about 150→100% or 60→100%. Peak radial/zoom blur at the cut. Steep ease (fast middle). | Build: adjustment layers either side of the cut, mirror/repeat edges so the overscale has image†, then blur†. | SOC, VLOG, MUS, AD.
56. **Zoom-out transition** — the reverse: A shrinks away and B scales down from oversize. | P: same as the zoom-in. | SOC, MUS.
57. **Cross zoom** — a cross-fade through a strong zoom blur. | P: gl CrossZoom strength 0.4†; 10–20 frames. | AD, SOC.
58. **Spin / roll transition** — the frame rotates 180–360° with rotational blur. | Use: hype, travel, AMV. | P: adjustment layer about 10 frames each side of the cut†; rotation 0→±90/180/360°; radial blur†; mirror edges. | SOC, MUS, VLOG.
59. **Rotate-tilt / 90° turn** — a quarter turn plus scale, with B coming in on the matching angle. | P: 6–12 frames; rotation ±90°; scale 100→130%. | SOC, AD.
60. **Swipe / directional slide with blur** — a fast lateral push with motion blur, the "whip in post". | P: 6–10 frames; offset 100% of frame width; directional blur. | SOC, VLOG, GAME.
61. **Stretch / warp transition** — the image stretches along one axis into the cut. | P: scale X 100→300% (Y fixed) over 4–8 frames, plus blur. | Build: anisotropic scale or warp. | SOC, MUS.
62. **Squash-and-stretch bounce** — B lands with elastic overshoot. | P: overshoot 5–15%, settles in 8–15 frames; gl Bounce has 3 bounces†. | SOC, kids, AD.
63. **Camera-move match transition** — the same pan or tilt direction and speed on both shots joins them. | Use: travel edits (e.g. Brandon Li†). | P: match speed and position†. | VLOG, CIN, AD.
64. **Swirl / revolve / twist zoom** — a swirl plus zoom distortion into the cut. | P: gl Revolve maxRotation 1.95, peakZoom 2.22, swirl 2.85, switch at 0.3–0.5†. | MUS, SOC.
65. **Rotate-scale-vanish** — A spins and shrinks away. | P: gl rotate_scale_fade rotations 1, scale 8†. | Slideshow, kids.
66. **Fly-out / tangent motion blur** — A is flung away along a curve. | P: gl tangentMotionBlur†. | SOC.
67. **Jump-on-beat transformation** — the subject jumps, the cut happens at the jump's apex, and the outfit or location changes. | P: cut at the apex frame, on the beat. | SOC.

## E. Glitch and digital stylized

68. **Glitch transition** — block displacement, tearing and color shifts†. | Use: tech, gaming, music, reveals; use sparingly†. | P: 3–8 frames; gl GlitchDisplace / StripDatamoshGlitch (horizontalBars 42, tear 0.18, chroma 0.032)†. | Build: displacement, slice offsets, RGB split. | GAME, MUS, SOC, tech AD.
69. **RGB split** (chromatic aberration, RGB stutter†) — the color channels separate. | Use: impact, unease, "digital" feel. | P: spike 0→100→0 within 3–5 frames for a transition†. Offset about 8–10 px default†; phonk uses 2–3 px on snares†; on a 0–100 scale, 50–80 is overt†. Red and blue offset in opposite directions†. | Build: channel-isolated duplicates with Shift Channels, or a plugin†. | MUS, GAME, SOC.
70. **Datamosh** — pixels from A smear along B's motion†. | Use: trippy, music videos, short-form hooks†. | P: 6–30 frames. | Build: remove I-frames from the encoded video†, or a plugin (Datamosh 2) / gl StripDatamosh†. | MUS, SOC.
71. **Pixelate / mosaic** — both images pixelate, cross over, then sharpen. | P: gl pixelize squaresMin 20, steps 50†; 8–16 frames. | GAME, retro.
72. **TV static / signal loss** — a burst of static hides the cut. | P: gl StaticFade (noise luminosity 0.8)†; 4–10 frames. | Horror, retro, GAME.
73. **VHS / tracking glitch** — tracking lines, tearing, chroma bleed. | P: gl old_tv_lost_signal†; 6–15 frames. | Retro, MUS, VLOG.
74. **Displacement-map transition** (turbulent displace) — the image warps through a noise map. | P: gl displacement strength 0.5†. | AD, MUS.
75. **Shatter / glass break / fragment** — A shatters and flies away. | P: 10–20 frames. | Build: Shatter effect or gl fragment. | AMV†, GAME, trailers.
76. **Kaleidoscope / mirror-tile transition** — a fold or mirror pattern spins in. | P: gl kaleidoscope speed 1, power 1.5†. | MUS, psychedelic.
77. **Invert flash** (negative frame) — 1–2 inverted frames on a hit. | P: 1–2 frames. | MUS, GAME, horror.
78. **Strobe / flicker** — alternates frames or brightness rapidly. | P: 2–4 frame period; keep it short for accessibility. | MUS, horror.
79. **Squeeze / line collapse** — the image squeezes to a line with color separation. | P: gl squeeze colorSeparation 0.04†. | MUS, retro.

## F. Light and texture overlays

80. **Light leak** — warm light washes across the cut. | Use: nostalgic, warm, travel, wedding. | P: 1–2 s centered on the cut, peaking at 80–100% opacity at the cut†; packs often use about 20 frames†. Screen blend, or Add for stronger glow†. | Build: overlay clip in Screen mode, or as a luma matte†. | VLOG, wedding, CIN, AD.
81. **Film burn** — orange or red burn flares, then reveals the next shot†. | Use: drama, retro film†. | P: 10–30 frames; gl FilmBurn / burn (color 0.9, 0.4, 0.2)†. | Build: overlay in Screen mode or a plugin†. | CIN, MUS, VLOG.
82. **Burn-away** (fire edge) — A burns away in glowing patches. | P: gl burn0†. | Trailers, GAME.
83. **Lens flare / light sweep** — a streak of light sweeps across and the cut hides under its peak. | P: 8–15 frames. | AD, trailers.
84. **Glow / bloom hit** — highlights bloom briefly on the beat. | P: glow intensity spike, 4–8 frames. | Build: Deep Glow on an adjustment layer†. | MUS, AMV.
85. **Lens distortion / zoom warp** (zolly warp) — barrel distortion bulges into the cut. | P: Optics Compensation; don't set field of view too high†. | MUS, SOC.
86. **Edge-glow fade** — fades through black with glowing edges. | P: gl EdgeTransition brightness 8†. | Tech AD.

## G. Time manipulation

87. **Speed ramp** — speed changes smoothly within a clip. | Use: emphasize a dynamic moment (best with smooth, stable footage†), action, product hero. | P: at least 2 keyframes†; spreading the keyframe handles makes the ramp more gradual†. Typical 100%→20–30%→100%, or ramp up to 300–500%. Shoot at high fps for the slow parts†. | Build: time remap with eased handles in a speed graph†. | AD, CIN, SOC, MUS, VLOG.
88. **Velocity edit** — beat-locked fast/slow pulses with blur and shake. | Use: TikTok trends, AMV, phonk, cars. | P: CapCut curve presets Montage, Hero, Bullet, Jump Cut, Flash In, Flash Out†. Fast parts about 2–5×, slow about 0.2–0.5×, timed to beats. Add motion blur and shake per beat†. | Build: speed curve plus blur plus shake†. | MUS, SOC, GAME.
89. **Slow motion** — playback below real time. | P: shutter rule 1/(2×fps), e.g. 1/48 at 24 fps†. Retiming methods: frame sampling (choppy), frame blending (ghosting), optical flow (smooth but warps at occlusions)†; they look similar down to about 50%†. | Build: high-fps conform or interpolation (Twixtor, RIFE). | CIN, AD, MUS.
90. **Twixtor / optical-flow ramp** ("flow" edits) — very smooth interpolated slow motion on anime or games. | Use: AMV "flow" style†. | P: 10–25% speed. | MUS, GAME.
91. **Fast-forward / timelapse / hyperlapse** — time is compressed. | P: 2–100×+. | VLOG, DOC, AD.
92. **Freeze frame** — the picture holds on one frame. | Use: character intro with a name card, comedic "record scratch", ending, highlight. | P: hold 1–3 s, often with desaturate, punch-in and text. | Build: frame hold (Time > Freeze Frame)†. | VLOG, SOC, CIN, GAME, sport.
93. **Reverse / rewind** — the footage plays backwards. | Use: "rewind" gag, impossible actions. | P: often 2–4× speed with VHS rewind lines. | SOC, MUS, VLOG.
94. **Boomerang** — forward then back in a loop. | P: 0.5–1 s segment. | SOC.
95. **Stutter / repeat cut** (rewind stutter, "rapid repeat") — a short chunk repeats on the beat. | Use: hit emphasis, rhythmic hooks. | P: chunk 2–6 frames, repeated 2–4× on 1/8 or 1/16 notes. | MUS, SOC, GAME.
96. **Posterize time** (choppy / on twos) — frame rate drops for a stop-motion feel. | P: 12 fps in a 24 fps comp†, or 8 fps†. Echo stutter: two layers at half rate, one offset 4 frames†. | Build: Posterize Time effect or expression†. | MUS, AMV, stylized AD.
97. **Echo / frame trails** (CC Wide Time) — ghost copies trail the motion. | P: echo time −1 to −3 frames, 3–8 echoes, decay 0.5–0.8. | MUS, dance, GAME.
98. **Step-printing / undercrank** — a jerky, smeared fast look (Wong Kar-wai style). | P: drop frames and blend 2–4. | CIN, MUS.
99. **Bullet time / time-freeze orbit** — time stops while the camera moves around. | P: freeze plus 2.5D or 3D camera move. | GAME, AD, MUS.

## H. Camera-motion effects within a shot

100. **Handheld shake** (organic, documentary) — gentle constant drift. | Use: realism, tension. | P: wiggle(freq, amp) on position†; subtle example wiggle(1, 25)†. Scale up 105–110% or mirror edges to hide borders†. Drive frequency and amplitude from sliders so they can be keyframed†. | Build: wiggle on a Transform adjustment layer so all layers below shake†. | CIN, DOC, VLOG.
101. **Impact shake** (hit shake) — a short, violent shake that decays fast on a hit. | Use: beats, punches, drops. | P: 4–10 frames; amplitude 30–80 px decaying to 0; rotation ±2–5°; motion blur on. Keep it to short intervals, not the whole video†. | Build: keyframed bounce or expression; Sapphire S_Shake†. | MUS, GAME, SOC, trailers.
102. **Directional shakes** (horizontal, vertical, diagonal "flow shakes") — the shake runs along one axis†. | Use: AMV or flow edits synced to the rhythm. | P: 6–12 frames per hit; axis chosen to match the music or motion. | MUS.
103. **Twitch / jitter** — a tiny random offset combined with RGB split. | P: 1–4 frame bursts, 5–20 px. | MUS, GAME.
104. **Zoom pulse / beat bounce** — the frame scales up on the beat and snaps back. | Use: phonk, EDM, rhythm. | P: 100→104–106→100% with exponential ease-out† on every kick†. | Build: audio→keyframes driving scale†. | MUS, SOC, GAME.
105. **Slow push-in** (digital dolly-in) — creeping zoom across the shot. | Use: tension, intimacy, emphasis in interviews. | P: 100→105–110% across the whole shot, linear or very soft ease. | CALM, DOC, CIN, VLOG.
106. **Pull-out** (digital dolly-out) — slow reveal. | P: 110→100%. | DOC, CIN.
107. **Crash zoom / snap zoom** — a sudden fast zoom inside the shot. | Use: comedy emphasis, reaction. | P: 3–6 frames, 100→150–200%. Can be faked from two shots†. | SOC, VLOG, comedy, GAME.
108. **Ken Burns** — pan and zoom across a still. | Use: documentaries, photo stories. | P: scale 100→120% across the clip†; slow linear or soft ease; usually 4–8 s per still. | Build: scale and position keyframes. | DOC, CALM.
109. **2.5D parallax** (3D Ken Burns) — foreground and background layers move at different rates. | Use: bringing photos to life; much more compelling than flat Ken Burns†. | P: foreground moves about 2–3× the background; camera Z push about 5–15%. | Build: mask or cut out the foreground, fill the background, use 3D layers and a camera†. | DOC, CALM, AD.
110. **3D camera move / orbit** — a virtual camera dolly or orbit around layered planes. | Use: "3D edit" AMV, title sequences. | P: orbit 10–40°, depth spacing, depth-of-field blur. | Build: AE 3D layers plus camera, or Blender. | MUS, AD, GAME.
111. **Dolly zoom** (vertigo, zolly) — the subject stays the same size while the background stretches†. | Use: realization, dread. | P: keyframe scale and position so the subject size stays constant†. Needs high-res or parallax footage; doesn't work on a static timelapse†. | CIN, AD.
112. **Rotation drift / Dutch tilt** — slow roll or tilt. | Use: unease, dreaminess. | P: ±2–8° over the shot; or a 90° snap roll on a beat. | CIN, MUS.
113. **Barrel roll** — a full 360° roll. | P: 8–15 frames with rotational blur. | MUS, GAME.
114. **Motion blur** (on synthetic moves) — real-looking smear on keyframed motion. | P: 180° shutter is the standard†; 360° gives heavy smear; narrow angles look stuttery and newsreel-like†. Blending flow-interpolated frames can fake any shutter angle†. | Build: Transform effect's shutter angle†, CC Force Motion Blur, RSMB. | All motion transitions.
115. **Tracked zoom / follow** — the crop follows a moving subject. | Use: gaming highlights, sport, reframing to 9:16. | P: smoothing 5–15 frames. | Build: motion tracking applied to anchor point and scale. | GAME, SOC, sport.
116. **Rack focus** (synthetic) — blur moves between depth planes. | P: 12–24 frames. | CIN, AD.

## I. Phonk / AMV / music "hit" stack (combos)

117. **Phonk drop stack** — on each hit, several effects fire at once. | P: zoom pulse 4–6% on 808s, RGB split 2.5 px on snares, 1-frame white flash on drops, a hard cut every beat. Grade: desaturate 15–20%, contrast +30–40%, shadows pushed blue†. One source gives about 384 keyframes for a 3-minute track at 128 BPM†. | MUS, car/drift edits.
118. **Shake + flash + chroma hit** — impact shake, white flash and RGB split layered on one frame. | P: all start on the beat frame; flash 2–3 frames, shake 6–8 frames, chroma 3–5 frames. | MUS, GAME.
119. **Velocity + blur + shake combo** — a speed curve combined with directional blur and shake on each beat†. | MUS, SOC.

---

## Rules of thumb

**Pacing**
- Pacing should follow the content. A constant fast speed tires viewers, and fixed "cut every N seconds" rules are not well supported†. Cut when the image or idea needs to change. One practical check: if a section feels slow when watched at 1.25×, trim it†.
- Feature-film average shot length is about 2.5–4 s†. Social and music edits run much shorter. Relaxed talking heads go 15–25 s per cut; fast sections 3–10 s†.
- In cross-cutting and montage, shorten shots as the climax approaches†.
- Murch's priorities for a cut: emotion 51%, story 23%, rhythm 10%, eye-trace 7%, then 2D screen plane and 3D space of the action (the last two percentages are not in my sources). A cut that works emotionally can survive technical flaws†.
- Cut on action, on the blink, or on the beat. Many editors cut music edits 1–2 frames early so they feel on time.

**When not to use a transition**
- The cut is the default. Use a dissolve or fade only for a change in time or place, or a change in mood.
- Avoid flashy transitions in interviews, drama, and serious documentary.
- Leave out stylized transitions if they don't share the motion direction or energy of the shots on either side.
- Don't use fades mid-sequence in fast content; they stall momentum†.
- Wipes and star wipes read as cheesy outside comedy, kids or retro content†.
- Use glitch sparingly†.

**Common amateur mistakes**
- Too many built-in transitions just because they're available†. Mixing many transition styles in one piece.
- Holding shots too long, or cutting away before the emotional payoff†.
- Punch-ins on every cut, which wears out the emphasis†.
- Zoom or spin transitions without motion blur, or with visible frame edges (fix: mirror or repeat the edges, or overscale)†.
- Whip pans whose direction or speed doesn't match between the two shots†.
- Shake applied to the whole video instead of to individual hits†.
- Over-scaling low-resolution footage until it goes soft†.
- Speed ramps on shaky footage†. Optical-flow slow motion on occluded motion, which leaves warps†.
- Beat cuts that drift off the grid.
- Directional blur that darkens the frame without a Levels fix†.

**Notes for building the language** (my synthesis)
- Express every transition as `(duration_frames, easing_curve, peak_at_cut, intensity, direction)`. Most "smooth" transitions put the peak velocity and peak blur exactly on the cut frame, with eased ramps on either side.
- The 125 gl-transitions shaders (MIT-licensed GLSL with named parameters) are a ready-made transition library to wrap.

**Coverage gaps.** Several key pages (Adobe helpx, Motion Array, Shotkit, mtholyoke, StudioBinder speed-ramp) blocked fetching or gave no numbers. That is why many durations, scales and blur amounts above are unmarked practice values rather than sourced ones. Reddit threads did not surface in search, so community input is thin.

---

## Sources
- https://www.studiobinder.com/blog/types-of-editing-transitions/
- https://uppbeat.io/blog/motion-graphics/video-transitions
- https://nofilmschool.com/essential-cuts-every-video-editor-needs-know
- https://onsetengine.pages.dev/guides/make-phonk-drift-edits (promotional source; numbers are one vendor's preferences)
- https://www.schoolofmotion.com/blog/how-to-simulate-camera-shake-adobe-after-effects
- https://borisfx.com/blog/how-to-do-a-zoom-transition-in-premiere-pro-4-steps/
- https://www.premiumbeat.com/blog/create-whip-pan-using-built-effects-premiere-pro
- https://www.studiobinder.com/blog/how-to-speed-ramp-in-premiere
- https://unpkg.com/gl-transitions@1.76.1/skills/gl-transitions/references/catalog.md
- https://creativecow.net/?p=2451776 (10-frame whip timing)
- https://nofilmschool.com/2017/10/how-create-rgb-split-effect-after-effects
- https://docs.imgix.com/apis/video/vfx/video-vfx-chromatic-aberration
- https://www.mintlify.com/francozanardi/movielite/api/vfx/glitch
- https://www.premiumbeat.com/blog/how-to-create-video-foreground-transition
- https://www.adobe.com/learn/after-effects/web/create-custom-transitions
- https://www.premiumbeat.com/blog/screen-blending-mode
- https://davinciresolveclub.com/davinci-resolve-light-leaks/
- https://nofilmschool.com/2016/03/3-ways-illuminate-your-film-using-light-leaks-premiumbeat
- https://borisfx.com/documentation/sapphire/ae/filmburntransition/
- https://www.premiumbeat.com/blog/datamoshing-make-footage-look-trippy
- https://adobe.com/uk/express/learn/blog/what-is-datamosh
- https://helpx.adobe.com/premiere-pro/kb/morph-cut.html
- https://blog.adobe.com/en/publish/2015/06/18/morph-cut-tips-tricks-for-best-results
- https://www.adobe.com/creativecloud/video/post-production/transitions/dissolve
- https://community.adobe.com/t5/premiere-pro-discussions/cross-dissolve-default-duration/td-p/14702617
- https://premierebro.squarespace.com/premiere-in-post/tag/Spin
- https://motionarray.com/learn/premiere-pro/zoom-transitions-in-premiere-pro/ (search snippet only)
- https://motionarray.com/learn/after-effects/zoom-blur-transition-after-effects/ (search snippet only)
- https://www.premiumbeat.com/blog/create-crash-zoom-from-two-shots
- https://petapixel.com/2016/10/11/create-dolly-zoom-effect-post-no-zoom-lens-required/
- https://www.premiumbeat.com/blog/create-zolly-warp-effect-after-effects
- https://www.masterclass.com/articles/how-to-use-the-ken-burns-effect-in-a-documentary
- https://petapixel.com/2017/08/09/give-still-photos-2-5d-parallax-effect-photoshop/
- https://www.capcut.com/resource/how-to-do-velocity-on-capcut
- https://shotkit.com/velocity-capcut/ (search snippet only)
- https://www.capcut.com/features/how-to-add-camera-shake-in-capcut-capcut-workflow
- https://www.capcut.com/resource/best-film-transitions
- https://borisfx.com/blog/optical-flow-vs-frame-blending-main-difference/
- https://www.studiobinder.com/blog/what-is-the-180-degree-shutter-rule/
- https://provideocoalition.com/the-180-shutter-angle-rule-is-broken
- https://resources.mpi-inf.mpg.de/FrameRateEmulation/paper.pdf
- https://helpx.adobe.com/ca/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/time-effects.html
- https://creativecow.net/?p=139680 (posterize-time echo stutter)
- https://borisfx.com/blog/shake-effect-after-effects-tutorial/
- https://docs.google.com/document/d/1nDWVctTGSau4L8UfvG-OSIhGksAXfsdYgTERPhWIL_o/export?format=pdf (AMV technique outline, titles only)
- https://en.wikipedia.org/wiki/Wipe_(transition)
- https://docs.kdenlive.org/en/compositing/transitions/transitions_list.html
- https://www.studiobinder.com/blog/walter-murch-rule-of-six/
- https://nofilmschool.com/2016/11/6-rules-good-cutting-according-oscar-winning-editor-walter-murch
- https://pmc.ncbi.nlm.nih.gov/articles/PMC3485803
- https://news.cornell.edu/node/271563
- https://cinemetrics.uchicago.edu/article/7026830d-73a7-4b27-b8fe-41ebe823589b
- https://ytshark.com/youtube-video-pacing/
- https://www.opus.pro/blog/video-editing-tips
- https://nofilmschool.com/eight-common-editing-mistakes
- https://motionarray.com/blog/10-common-video-editing-mistakes
- https://www.editorskeys.com/blogs/news/5-editing-mistakes-that-make-your-videos-look-amateur-and-how-to-avoid-them
