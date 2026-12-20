# Text, captions, typography and motion graphics: pattern catalog

**How to read the values.** Values marked `[src]` come from the pages listed under Sources. Values marked `[prac]` are common practitioner defaults that I could not confirm on a fetched page. Treat `[prac]` values as starting points to tune. Sizes are given as % of frame height (H) or in px at 1080×1920 (9:16) or 1920×1080 (16:9). Genre tags: **C** calm/explainer, **V** vlog, **Ci** cinematic, **S** short-form social, **M** music edit, **G** gaming, **D** documentary, **A** ad, **T** tutorial.

## A. Speech-synced captions (short-form)

1. **Word-by-word pop captions** (aka "TikTok captions", animated subs)
   - Looks: 1–3 words on screen at a time; each word pops in as it is spoken.
   - Use: retention and sound-off viewing in short-form. Captions appear in 80.2% of high-performing clips, animated ones in 78.6% `[src Opus]`.
   - Params: bold sans (Montserrat Bold/Black, Proxima Nova Bold); white or yellow fill with a black outline; 55–75pt at 1080×1920 `[src Blitzcut]`; lower-middle third.
   - Build: word timestamps from ASR, then group into pages; each word gets an enter spring.
   - Tags: S, V, A.

2. **Karaoke highlight** (aka active-word color)
   - Looks: the whole phrase is visible; the word being spoken changes color or scales up.
   - Use: the default template on most caption tools (Ssemble's default is "Karaoke") `[src]`.
   - Params from the Remotion reference build `[src]`:
     - Montserrat 700, 80px, line-height 1.5
     - Fill #FFFFFF, active word #2563EB
     - Stroke #000 at fontSize/7, `paint-order: stroke fill`
     - Active word scales to 1.03; spring damping 200; enter ≤4 frames (never more than half the token length)
     - Pages group words within 800ms; text box 682px wide
   - Tags: S, A, T.

3. **Active-word background box** (aka pill highlight)
   - Looks: a rounded rectangle slides or snaps behind the current word.
   - Params: the box has its own transition. Captions.ai exposes "active word background" and "background padding/border radius" as settings `[src]`. Box color is usually yellow, green or purple with dark text; corner radius ≈ 0.2× font size `[prac]`.
   - Build: measure each word's bounding box and interpolate the box's x and width between words.
   - Tags: S, A.

4. **Hormozi style** (old and new)
   - Old `[src Submagic]`: TheBoldFont, uppercase, shadow, no stroke.
   - New `[src Submagic]`: Anton, uppercase, subtle shadow, yellow stroke; words pop in moving bottom to top.
   - Keyword color: yellow #FDE047 or #F7C204, or green `[src]`.
   - CapCut recipe `[src]`: 4–6 words over 2 lines, split at keywords; shadow opacity 100%, blur 70%, distance 14%. Premiere recipe `[src]`: max 15 characters per line, minimum caption duration 2s.
   - Extras: animated emoji on keywords.
   - Tags: S, A (business/education).

5. **MrBeast style**
   - Looks: comic-style heavy display font, all caps, thick black outline, white or yellow fill, green keywords.
   - Params: Komika Axis is the most-cited font; Bebas Neue and Anton are alternatives. Sources disagree and none is confirmed by his team `[src]`. Outline ≈ 10–15% of font size `[prac]`.
   - Tags: S, G, V.

6. **Ali Abdaal style** `[src Choppity]`
   - Looks: handwritten/script font in sentence case; multi-line captions placed beside the speaker, not under them.
   - Color: white text with yellow keywords over a desaturated/B&W grade where yellow is the only color.
   - Rhythm: phrase-by-phrase, not word-by-word; no stroke (the dark background gives contrast); shots last 2–5s; lo-fi music.
   - Tags: C, S.

7. **Keyword emphasis / supersize**
   - Looks: one stressed word turns a different color or weight, or grows to 1.3–2× size.
   - Use: change the word's color or weight at the moment it is stressed in speech; keep all caps for 1–2 emphasis words only `[src Opus]`. Captions.ai offers "AI Emphasis" with underline, emphasis and supersize options `[src]`.
   - Tags: S, A.

8. **Emoji / keyword pop**
   - Looks: an emoji or 3D sticker pops above or beside the caption on a keyword.
   - Params: Captions.ai exposes emoji size, timing and position `[src]`. Overshoot pop scale 0→1.2→1 over about 200ms `[prac]`.
   - Tags: S, V.

9. **Subtitle block / boxed captions**
   - Looks: 3–5 words in a semi-transparent or opaque box `[src Blitzcut]`.
   - Use: busy backgrounds; a broadcast feel.
   - Params: black at 60–80% opacity, padding about 0.3em `[prac]`.
   - Tags: D, T, C.

10. **Colored background block captions**
    - Looks: text on a solid yellow, white or brand-color slab in the lower third `[src]`.
    - Use: a consistent branded look.
    - Tags: S, A.

11. **Outlined-only captions**
    - Looks: light text with a thin dark outline and no box.
    - Use: product demos where a box would cover the content. Check against the brightest shot `[src]`.
    - Tags: T, A.

12. **Full-sentence static subtitles**
    - Looks: a whole sentence appears, holds, then is replaced; no animation `[src]`.
    - Params: up to 42 characters per line, 2 lines max, ≤17 characters/second, 5/6s minimum, 7s maximum, Arial-like sans, white, centered at the bottom `[src Netflix]`.
    - Tags: D, Ci, C.

13. **Single-word center captions** ("one word at a time")
    - Looks: one large centered word, hard cuts between words.
    - Use: high energy. Opus recommends 1–2 words per beat `[src]`.
    - Params: 8–12% of H; a slight scale bump on each cut `[prac]`.
    - Tags: S, M.

14. **Iman Gadzhi / "luxury" captions**
    - Looks: serif or clean sans, smaller, often white with a subtle glow; slow fades.
    - Evidence: exists as a named template ("Iman", "Iman 2") in the Ssemble API, but no parameters are published `[src]`. Look description is `[prac]`.
    - Tags: S, A.

15. **Randomized-rotation captions**
    - Looks: each caption page is tilted ±3–8° and nudged in position.
    - Evidence: Captions.ai has "randomize rotation", "auto movement" and "auto scale" settings `[src]`. Angles are `[prac]`.
    - Tags: S, G.

16. **Letterbox hook layout**
    - Looks: 16:9 clip centered in a black 9:16 frame; hook title above the clip, captions near its bottom.
    - Params: layout "fit", no blur, background #000 `[src Ssemble]`.
    - Tags: S (podcast clips).

17. **Blurred-fill vertical layout**
    - Looks: horizontal clip centered over a blurred, scaled-up copy of itself; captions sit on the blur band.
    - Build: background copy at 300%+ scale with Gaussian blur 40–80px `[prac]`.
    - Tags: S.

18. **Typewriter captions**
    - Looks: letters appear one at a time.
    - Use: short titles, quotes, or a pause before a reveal. Not for spoken instructions `[src Blitzcut]`.
    - Params: 20–40 characters/second, optional blinking cursor `|` at about 530ms per blink `[prac]`.
    - Tags: C, D, T.

19. **Hook title card (opening text)**
    - Looks: large text in the first seconds stating the promise or question.
    - Timing `[src Renderforest]`: show within the first 3–10s for long-form and almost immediately for Shorts; hold 2–5s.
    - Placement: upper third for long-form; upper-middle or center-left for Shorts.
    - Copy formulas: "Stop doing X", "I tested N things".
    - Tags: S, T, A.

20. **Bilingual / dual-track captions**
    - Looks: primary language large, translation smaller underneath. Opus suggests duplicating the caption track in a second language `[src]`.
    - Tags: S, D.

## B. Text animation primitives (kinetic typography)

21. **Per-character stagger** (aka cascade, range-selector reveal)
    - Looks: letters animate in one after another.
    - Build: an After Effects animator plus a range selector. Animate Start/End/Offset; Ease High/Low control falloff; shapes include Square, Ramp Up and others `[src Adobe]`. In code: `delay = i * stagger`.
    - Params: stagger 1–3 frames per character, 30–60ms; each character takes 8–15 frames `[prac]`.
    - Tags: all.

22. **Per-word stagger**
    - Params: 5-frame delay between words, 15 frames per word, spring damping 20, stiffness 200 (community spec) `[src]`.
    - Tags: S, A, C.

23. **Per-line stagger / line-by-line reveal**
    - Params: lines offset by 5–10 frames (Adobe's trim-path stagger guidance uses 5 and 10 frames) `[src]`.
    - Tags: C, D, A.

24. **Scale pop with overshoot** (aka bounce in)
    - Looks: 0 → overshoot → settle.
    - Keyframes `[src mtmograph]`: 50 → 150 (50% overshoot) → 75 → 100.
    - Bounce expression `[src]`: freq 3, decay 5, amp derived from velocity.
    - Remotion springs `[src]`: default mass 1 / damping 10 / stiffness 100; bouncy {damping 8}; snappy {damping 20, stiffness 200}; no-bounce {damping 200}.
    - Tags: S, A, G.

25. **Slide in / slide up** (aka rise)
    - Looks: text moves 20–60px up while fading in.
    - Params: ease-out cubic or expo, 300–500ms `[prac]`. CapCut's default In/Out/Loop presets run about 0.5s each (a community figure, not official) `[src]`.
    - Tags: C, T, A.

26. **Mask/clip reveal** (aka wipe-up, line mask)
    - Looks: text slides up from behind an invisible baseline, cropped at the line.
    - Build: a track matte or `overflow: hidden` per line; translateY 100%→0.
    - Params: 400–700ms, ease-out expo `[prac]`.
    - Tags: Ci, A, C.

27. **Blur-in / focus pull**
    - Looks: letters start blurred and transparent, then sharpen.
    - Params: blur 20→0px, opacity 0→1, often with tracking tightening; 500–800ms `[prac]`.
    - Tags: Ci, A (Apple-like).

28. **Tracking expand / letter-spacing animation**
    - Looks: wide-spaced title slowly tightens or expands.
    - Params: tracking ±50–200 over the whole hold, linear or very gentle ease `[prac]`.
    - Tags: Ci, D (trailers).

29. **Typewriter / type-on**
    - Covered in #18. An In-slot preset in CapCut `[src]`.
    - Tags: C, D, T.

30. **Text scramble / decode**
    - Looks: random characters cycle before resolving to the real letters.
    - Build: AE Character Offset with an animated range selector `[src Adobe examples]`. In code: random glyphs until `t_i`.
    - Params: 30–60ms per glyph swap `[prac]`.
    - Tags: G, Ci (tech/hacker), A.

31. **Fade in/out**
    - Params: 6–12 frames. The baseline preset in all tools `[src CapCut list]`.
    - Tags: all.

32. **Flip-up / 3D rotate in**
    - Looks: characters rotate on X from -90° to 0°.
    - Build: per-character 3D, perspective ~800px. Named CapCut preset "flip-up" `[src]`.
    - Tags: A, S.

33. **Wave / loop float**
    - Looks: letters bob in a sine wave.
    - Params: amplitude 5–15px, period about 1s, per-letter phase offset `[prac]`. A CapCut Loop-slot preset `[src]`.
    - Tags: S, V.

34. **Flicker / strobe on**
    - Looks: text blinks on irregularly, like a failing neon light. Named CapCut preset `[src]`.
    - Params: 2–4 on/off frames over about 300ms `[prac]`.
    - Tags: M, G, Ci (horror).

35. **Glitch text**
    - Looks: RGB-split, sliced, jittering text.
    - Build `[src]`:
      - PremiumBeat: duplicate ×3 tinted R/G/B with a position wiggle; shape-based displacement map; segmented noise; repeater lines.
      - Pixflow: Shift Channels plus Displacement Map.
    - Params: bursts of 2–6 frames synced to beats `[prac]`.
    - Tags: M, G, S.

36. **RGB trail / echo text**
    - Looks: colored ghost copies trail behind moving text `[src Motion Array]`.
    - Build: Echo or time-offset copies at 1–3 frames, additive blend.
    - Tags: M, G.

37. **Shake / impact text** (aka camera-shake text)
    - Looks: text slams in and the frame or text shakes.
    - Params: wiggle freq 15–25, amp 10–30px, decays over 6–10 frames; often a white flash frame `[prac]`.
    - Tags: M (phonk/velocity), G, S.

38. **Beat-synced text** (audio-reactive)
    - Looks: words cut, scale or flash exactly on beats or audio peaks.
    - Build: keyframes placed on audio waveform peaks `[src Pixflow]`; onset detection in code.
    - Tags: M, S.

39. **Lyric / "word slam" typography** (phonk/music edits)
    - Looks: one huge word per beat, often stretched, distorted, with glow and strobe. Phonk templates bundle glitch, flashing strobes and bold type `[src Pippit/CapCut]`.
    - Tags: M.

40. **Text on path**
    - Looks: words follow a curve or spiral.
    - Build: split into layers keyed along the curve with staggered timing `[src Pixflow]`, or AE Path Options.
    - Tags: A, M.

41. **Shape morph letters** (aka liquid type)
    - Looks: one glyph morphs into another shape `[src School of Motion]`.
    - Build: path interpolation with matched vertex counts.
    - Tags: A, Ci (logo).

42. **Liquid fill text**
    - Looks: liquid sloshes inside the letterforms.
    - Build: Wave Warp plus Turbulent Displace, contained by a track matte inside the text `[src Noble Desktop]`.
    - Tags: A.

43. **Stretch / squash text**
    - Looks: letters stretch vertically on entry, then snap back.
    - Params: scaleY 140%→100% with scaleX 80%→100% over 6–10 frames `[prac]`.
    - Tags: S, M, G.

44. **Stop-motion text** ("boil")
    - Looks: text redrawn or jittered at 8–12fps for a handmade feel. Stop-motion-style titles are cited as a trend `[src Motion Array]`.
    - Build: hold frames (posterize time to 12) plus a ±1–2px wiggle.
    - Tags: D, V, C.

45. **Dissolve / particle disintegrate**
    - Looks: text breaks into particles or dust on exit ("dissolve" preset) `[src CapCut list]`.
    - Tags: Ci, A.

46. **Ink print / brush reveal**
    - Looks: letters revealed by a brush stroke or ink bleed ("ink print" preset; brush-stroke title animators) `[src]`.
    - Build: animated stroke as a matte.
    - Tags: D, V, A.

47. **Expression-driven jitter / oscillation**
    - Looks: subtle constant jitter or wobble on text layers `[src Pixflow]`.
    - Params: wiggle(2, 3) idle drift `[prac]`.
    - Tags: S, M.

48. **Nested group motion**
    - Looks: letters animate individually while the whole word also drifts or scales `[src Pixflow]`.
    - Params: a slow 100→105% "breathing" push over the hold `[prac]`.
    - Tags: Ci, A.

49. **Counter-scroll / ticker crawl**
    - Looks: text scrolls horizontally, like a news ticker or marquee.
    - Params: constant speed about 100–200px/s, looping `[prac]`.
    - Tags: D, A, S.

50. **Split-flap / rolling digits**
    - Looks: characters flip like an airport board, or digits roll vertically.
    - Build: per-character vertical strip translate.
    - Tags: D, A, T.

## C. Text styling and treatments

51. **Stroke / outline**
    - Params: about 1/7 of font size `[src Remotion]`; draw the stroke behind the fill (`paint-order: stroke fill`). Black on white is the norm `[src]`.
    - Tags: S.

52. **Drop shadow / long shadow**
    - Params: CapCut Hormozi recipe uses opacity 100%, blur 70%, distance 14% `[src]`. Soft shadow: 0, 4–8px offset, 10–20px blur, 50–80% black `[prac]`.
    - Tags: all.

53. **Glow / neon**
    - Looks: colored outer glow, often with flicker (#34).
    - Build: stacked blurred copies (blur 10, 30, 60px) in additive blend `[prac]`.
    - Tags: M, G.

54. **Chrome / metallic text**
    - Looks: glossy reflective type; cited as performing well on short-form `[src Pixflow]`.
    - Build: gradient map plus bevel and environment reflection, or 3D.
    - Tags: M, G, A.

55. **Faux 3D extrude**
    - Build: duplicate the text, offset slightly, darken the copy, add directional blur, keyframe scale/rotation `[src Pixflow]`; or stack N copies 1px apart.
    - Tags: G, S, A.

56. **True 3D text** (camera-tracked)
    - Looks: extruded text in 3D space that rotates or reacts to light `[src Pixflow]`; or text tracked onto a floor or wall in footage.
    - Build: 3D renderer (C4D, Three.js) plus camera solve.
    - Tags: Ci, M, A.

57. **Text behind subject**
    - Looks: a big title sits behind the person, in front of the background.
    - Build: duplicate the clip, apply an AI object mask or background removal to the top copy, put the text between the two layers `[src Adobe/CapCut]`. Works best with a static subject `[src Filmora]`.
    - Tags: S, V, A.

58. **Gradient / animated gradient fill**
    - Looks: hue sweep through the letters.
    - Params: gradient offset loop over 2–4s `[prac]`.
    - Tags: A, M.

59. **Vintage / grain typography**
    - Looks: serif or hand-lettered type with film grain and slight gate weave `[src Pixflow]`.
    - Tags: D, Ci, V.

60. **Handwritten / script annotations**
    - Looks: casual marker font, often written on.
    - Use: Ali Abdaal-style personal tone `[src]`.
    - Tags: C, V.

61. **Sticker / cutout text**
    - Looks: text on a white die-cut sticker shape with a drop shadow, sometimes tilted.
    - Tags: V, S.

62. **Highlight-color selective grade**
    - Looks: B&W footage with one accent color that matches the caption highlight `[src Choppity]`.
    - Build: desaturate everything, keep one hue via HSL or a mask.
    - Tags: C, S.

## D. Titles and structural graphics

63. **Lower third** (aka name strap, super)
    - Hold: 3–6s `[src multiple]`; 4–7s, shown at first appearance and then removed `[src Renderforest]`; or long enough to read every word twice `[src Frame.io]`.
    - Placement: inside the title-safe area about one-third up from the bottom `[src Storyblocks]`. Simple sans; name plus optional title; don't cover the mouth.
    - Motion: slide or fade, keyframes ≤1–2s `[src StudioBinder]`.
    - Tags: D, T, C, V.

64. **Title card / opening title**
    - Looks: full-screen title.
    - Use: cinematic titles combine scale animation, light leaks and layered depth `[src Pixflow]`. Branded intros appear in only about 1% of top clips, so cut them in short-form `[src Opus]`.
    - Tags: Ci, D, V.

65. **Chapter / section card**
    - Looks: "Part 2: X" card or corner label.
    - Hold: 2–4s `[src Renderforest]`. Often a number in large type plus a title, with a wipe transition.
    - Tags: D, T, C.

66. **Step labels** (tutorials)
    - Looks: "Step 3" tag visible for the whole step, placed off the action `[src Renderforest]`.
    - Tags: T.

67. **Quote card / pull quote**
    - Looks: centered phrase-by-phrase typography on an open background `[src Renderforest]`; for documentaries, a quote with attribution.
    - Tags: D, C.

68. **Newspaper / document reveal** (Vox / Johnny Harris style)
    - Looks: an article on off-white paper; 3D camera sweeps across it and settles; a highlighter wipes over the key line `[src templates]`.
    - Params `[src]`: halftone texture; off-white rather than pure white; paper texture in multiply blend at low opacity; slow camera move; paper-rustle SFX; graphics sometimes at 12fps.
    - Tags: D, C.

69. **Highlighter sweep**
    - Looks: a translucent marker block wipes across a line of text left to right.
    - Build: solid layer in the highlight color, mask animated across, multiply blend `[src]`.
    - Params: yellow #FFE600 at 60–80% `[prac]`, 300–600ms.
    - Tags: D, C, T.

70. **Logo reveal / sting**
    - Looks: 2–5s animated logo (mask wipe, particle form, shape build, liquid).
    - Use: intros and outros. Keep branding for the outro in short-form `[src Opus]`.
    - Tags: A, Ci.

71. **Subscribe / like button animation**
    - Looks: button pops in, a cursor clicks it, it turns gray "Subscribed", a bell rings.
    - Duration: 3–4s; lower corner `[prac]`.
    - Tags: V, G, T.

72. **End screen / outro**
    - YouTube: video ≥25s, up to 4 elements on 16:9, placed in the last 20s `[src Google]`. Third-party guides give 5–20s length; element sizes 294×294 subscribe and 615×345 video tile `[src HubSpot/others, unverified]`.
    - Tags: V, T, G.

73. **CTA text**
    - Timing: appears after the value is delivered; hold 4–8s; keep away from the bottom edge `[src Renderforest]`.
    - Tags: A, S, T.

74. **Countdown / timer**
    - Looks: big numbers 3-2-1 or a running clock (challenge videos).
    - Params: one digit per second with a scale pop and tick SFX `[prac]`.
    - Tags: V, G, A.

75. **Credits roll / crawl**
    - Looks: vertical scroll of names at constant speed; or Star-Wars-style perspective crawl.
    - Tags: Ci, D.

## E. Annotation and callouts over footage

76. **Callout box / label**
    - Looks: short label beside the target element, never covering it. Hold 2–4s `[src Renderforest]`.
    - Tags: T, C, D.

77. **Arrow (hand-drawn or clean)**
    - Looks: an arrow draws on, pointing at a detail.
    - Build: trim-path stroke from 0→100% over 300–500ms, then the arrowhead pops `[prac]`. Scribble arrow packs are common stock assets `[src Adobe Stock]`.
    - Tags: T, C, V.

78. **Circle / scribble circle**
    - Looks: a marker circle draws around a subject.
    - Build: hand-drawn path with trim paths; slight boil.
    - Tags: T, V, D.

79. **Highlight box / spotlight dim**
    - Looks: a rectangle outlines a region while the rest of the frame dims to 40–60% `[prac]`.
    - Tags: T, D.

80. **Subtle pulse**
    - Looks: a ring expands and fades from a point; repeats every 1–1.5s `[prac]`. Listed as a callout motion `[src Renderforest]`.
    - Tags: T, A.

81. **Underline / strike-through draw**
    - Looks: a line draws under or through a word in sync with speech.
    - Tags: C, D, S.

82. **Screen-recording zoom-and-pan** (aka auto-zoom, Screen Studio style)
    - Looks: the camera smoothly zooms to click locations and follows the cursor.
    - Params `[src Screen Studio]`: auto zooms target click points; zoom speed presets Slow/Mellow/Quick/Rapid; cursor smoothing with motion blur; webcam placed so it never covers the cursor.
    - Typical values: zoom 1.5–2.5×, transition 0.6–1s ease-in-out `[prac]`.
    - Tags: T, A (SaaS).

83. **Smoothed / enlarged cursor plus click ripple**
    - Looks: oversized cursor gliding on a smoothed path, with a ring ripple on click `[src Screen Studio; FocuSee]`.
    - Tags: T.

84. **Keyboard shortcut overlay**
    - Looks: on-screen keycaps such as "⌘ + K" appear when pressed `[src Screen Studio]`.
    - Tags: T.

85. **Padded screen frame**
    - Looks: the screen recording sits on a gradient or wallpaper background with padding, rounded corners and a shadow `[src Screen Studio]`.
    - Params: padding about 5–8%, radius 12–20px `[prac]`.
    - Tags: T, A.

86. **Face tracking / tracked label**
    - Looks: a name tag or emoji follows a face or object. Face-camera tracking is described as very popular on TikTok `[src Motion Array]`.
    - Build: point tracker or face detection, then offset.
    - Tags: S, V, G.

87. **Blur / pixelate redaction**
    - Looks: blurred or mosaic box over faces, emails or plates; tracked.
    - Tags: D, T, V.

88. **Freeze frame + character intro**
    - Looks: the frame freezes and desaturates; a name plus a sarcastic tag slams in, with a record-scratch SFX `[prac]`.
    - Tags: V, G, S.

## F. Data and information graphics

89. **Number counter / ticker**
    - Remotion reference `[src]`: Easing.out(exp); reaches its value at 75% of the duration, then holds; Inter 800; tabular numbers; en-US commas.
    - CountUp.js default `[src]`: 2s, easeOutExpo.
    - Tags: D, A, C.

90. **Progress bar** (video timeline)
    - Looks: thin bar at the top or bottom filling over the runtime; increases watch-through in Shorts `[prac]`.
    - Params: 4–8px at 1080 wide, brand color, linear fill.
    - Tags: S, T.

91. **Loading / progress meter**
    - Looks: segmented bar filling bar by bar.
    - Build: repeater plus trim paths `[src Adobe forum]`.
    - Tags: T, A.

92. **Animated bar chart**
    - Looks: bars grow from the baseline with stagger; values count up alongside.
    - Params: 100–150ms stagger, ease-out, 600–1000ms per bar `[prac]`.
    - Tags: D, C, A.

93. **Line chart draw-on**
    - Looks: a line plots left to right with a leading dot and value label.
    - Build: trim-path end 0→100%.
    - Tags: D, C.

94. **Pie / donut fill**
    - Looks: an arc sweeps to its percentage with the number in the center. "Donut" exists as a CapCut text preset `[src]`.
    - Tags: D, A.

95. **Bar chart race**
    - Looks: ranked bars that re-sort over time with a date ticker.
    - Build: interpolate value and rank y-position per frame.
    - Tags: D, C.

96. **Map route animation**
    - Looks: a dashed or solid line travels from A to B on a map with pulsing markers and a camera push-in.
    - Build: trim paths on a stroke path `[src Adobe]`, or a Write-On brush for a hand-drawn look `[src Videomaker]`. Make the Illustrator map about 2× comp size `[src]`. 3D camera and pulsing markers `[src Skillshare]`.
    - Tags: D, V (travel).

97. **Map zoom (Earth to location)**
    - Looks: zoom from the globe down to a city, with a label pin drop.
    - Tags: D, V.

98. **Timeline / date stamp**
    - Looks: a horizontal timeline scrolls to a year, or a year typewrites in a corner ("1994 — Tokyo").
    - Tags: D, C.

## G. Layout and compositing

99. **Split screen** (2-up / 3-up)
    - Looks: 50/50 vertical or horizontal panels with a thin divider; or reaction plus gameplay stacked in 9:16.
    - Tags: S, G, A.

100. **Gameplay-under-talk** (stacked 9:16)
    - Looks: speaker or podcast on top, satisfying or gameplay footage below, captions at the seam.
    - Tags: S, G.

101. **Picture-in-picture**
    - Looks: small rounded webcam in a corner with a 2–4px border and shadow, 20–30% of frame width `[prac]`.
    - Tags: T, G, V.

102. **Floating screenshot / image card**
    - Looks: a tweet, Reddit post, headline or photo slides in as a rounded card with a shadow and slight 3D tilt.
    - Tags: D, C, S.

103. **iMessage / chat bubble animation**
    - Looks: chat bubbles pop in sequentially with a typing indicator and send sound.
    - Tags: S, V.

104. **Image grid / collage reveal**
    - Looks: tiles fly in or scale in with stagger to form a grid.
    - Tags: V, A, D.

105. **Parallax 2.5D photo**
    - Looks: a still photo split into layers with a slow camera push for depth.
    - Tags: D, C.

106. **Ken Burns pan/zoom on stills**
    - Params: 100→110–120% scale over 4–8s, linear or slight ease `[prac]`.
    - Tags: D, C.

107. **Letterbox bars as a graphic**
    - Looks: 2.35:1 bars animate in for a cinematic moment; titles sit on the bars.
    - Tags: Ci, V.

108. **Frame-within-frame / device mockup**
    - Looks: footage placed inside a phone or laptop mockup.
    - Tags: A, T.

## H. Shape and abstract motion graphics

109. **Line drawing** (trim paths)
    - Looks: a stroke draws itself.
    - Build: animate Start/End/Offset `[src]`; stagger groups by 5/10 frames; ease to a slow stop in the graph editor `[src Adobe]`; animate Offset for looping travel `[src CreativeCow]`.
    - Tags: all.

110. **Tapered stroke**
    - Looks: lines thicker in the middle and thin at the ends `[src School of Motion]`.
    - Tags: A, C.

111. **Shape burst / spark accents**
    - Looks: 4–8 short lines radiate from a pop point for 6–10 frames `[prac]`.
    - Tags: S, A.

112. **Liquid / blob transition**
    - Looks: an organic blob wipes the screen.
    - Build: shape layers plus displacement, with a "squish" SFX `[src Motion Array]`.
    - Tags: A, S.

113. **Shape wipe transition** (circle/rect/diagonal)
    - Looks: a solid brand-color shape covers the screen, the content swaps, the shape exits.
    - Params: 8–14 frames, ease-in-out `[prac]`.
    - Tags: A, S, T.

114. **Metaballs / gooey merge**
    - Looks: circles merge and split organically `[src Skillshare]`.
    - Build: blur plus threshold.
    - Tags: A.

115. **Illustrated FX overlays**
    - Looks: cartoon explosions, impact flashes, speed lines, smoke over live action `[src Pixflow]`.
    - Tags: G, S, M.

116. **HUD / sci-fi overlay**
    - Looks: holographic UI rings, scan lines, data readouts `[src Pixflow]`.
    - Tags: G, Ci, A.

117. **VHS / retro overlay**
    - Looks: scan lines, chroma bleed, tracking lines, timestamp text "PLAY ▶ 00:01" `[src Pixflow]`.
    - Tags: V, M.

118. **Text match cut**
    - Looks: the same word or shape stays fixed while the background footage changes underneath `[src Envato listing]`.
    - Tags: M, A, Ci.

119. **Doodle / scribble overlays**
    - Looks: hand-drawn stars, underlines and sparkles boiling at 12fps around the subject.
    - Tags: V, S, C.

120. **Kinetic infographic icons**
    - Looks: flat icons pop in with overshoot as they are mentioned, alongside labels.
    - Tags: C, D, A.

## Rules of thumb

**Safe zones (9:16, 1080×1920).** These come from AdaptlyPost and are not official specs.

| Platform | Top | Bottom | Right | Safe area |
|---|---|---|---|---|
| TikTok | 108 px | 320 px | 120 px (left 60) | 900×1492 |
| Instagram Reels | 210 px | 310 px | 84 px | 996×1400 |
| YouTube Shorts | 120 px | 300 px (360 with description expanded) | 96 px | 984×1500 |
| Facebook Reels | 100 px | 300 px | — | — |
| Instagram Stories | 100 px | 200 px | — | — |

- Other bottom-margin figures:
  - TikTok ads need 370 px at the bottom.
  - Sponsored Reels lose about 80 px more.
  - Some tools reserve the bottom 670 px on Reels and Shorts.
  - Conservative cross-platform margins: sides 10–15%, top 15%, bottom 25–35% `[src Reap]`.
- A universal box of about 900×1400 centered works everywhere `[src]`.
- Platform UI covers roughly the bottom 15% `[src Opus]`. Keep captions in the lower-middle area, above the description band and off the right-side button stack.
- Long-form 16:9: keep text off the bottom edge (player controls) and off faces, mouths, hands and UI. Broadcast title-safe is the inner 90% `[prac]`.

**Size**
- Short-form captions: 55–75pt at 1080×1920 `[src]`, roughly 4–7% of H. Hook titles 7–12% of H `[prac]`.
- Scale graphics up 30–40% when converting from 16:9 to 9:16 `[src Pixflow]`.

**Words and lines**
- Short-form: 1–3 words per screen (or 1–2 per beat); 4–6 words over 2 lines for the Hormozi style; 3–5 for boxed captions `[src]`.
- Traditional subtitles: ≤42 characters per line and ≤2 lines `[src Netflix]`; Premiere's Hormozi recipe caps lines at 15 characters.

**Reading time**
- ≤17 characters/second for adults (15 for children) `[src Netflix]`; BBC 160–180 wpm, about 0.33s per word `[src]`.
- Subtitle duration: minimum 5/6s, maximum 7s `[src Netflix]`.
- Lower thirds 3–7s; callouts 2–4s; section cards 2–4s; CTAs 4–8s; hooks 2–5s `[src]`.
- Text you can't read twice in its hold time is too long `[src Frame.io]`.

**Contrast and fonts**
- Always use an outline, shadow or box on busy footage. Test on the brightest shot. Avoid thin fonts `[src]`.
- Heavy sans for social (Montserrat, Anton, Bebas, TheBoldFont, Komika for MrBeast); simple sans for lower thirds; Arial-class sans for subtitles.

**Motion**
- Animate to guide attention, not to decorate. Keep essential, dense or legal text still. Never animate paragraphs or every caption line `[src Renderforest]`.
- Over-editing reads as dated `[src Opus]`.
- Entrances 6–15 frames; exits faster than entrances; ease-out (expo or cubic) for entrances and ease-in for exits.
- Use springs for pops; reserve bouncy overshoot for playful or social content and gentle curves for corporate `[src]`.

**Hierarchy** (most important first): captions, then hook, then callouts, then labels and lower thirds, then CTA, then decorative kinetic type `[src Renderforest]`.

**Hook timing:** win the first 3s. The first audio line should confirm the opening frame's promise within 1s `[src Opus]`.

## Sources
- https://www.submagic.co/blog/how-to-make-alex-hormozi-captions
- https://www.submagic.co/blog/how-to-make-captions-like-mrbeast
- https://blitzcutai.com/blog/tiktok-caption-trends-2026
- https://reap.video/blog/short-form-video-safe-zones
- https://adaptlypost.com/blog/social-media-safe-zones-2026-complete-guide
- https://www.remotion.dev/elements/captions/popping-word-captions.md
- https://www.remotion.dev/docs/spring (search summary)
- https://www.remotion.dev/elements/data/number-counter.md
- https://github.com/inorganik/countUp.js (search summary)
- https://captions.ai/help/docs/captions/styles.md
- https://captions.ai/help/guides/engagement/choosing-a-style
- https://www.ssemble.com/docs/endpoints/templates
- https://www.choppity.com/tools/recreate-video-editing-style/ali-abdaal/
- https://www.videocaptions.ai/mrbeast-font and https://sendshort.ai/uncategorized/what-font-does-mrbeast-use/ (search summaries)
- https://partnerhelp.netflixstudios.com/hc/en-us/articles/219375728
- https://clevercast.com/bbc-subtitling-guidelines (search summary)
- https://blog.frame.io/2017/12/04/create-lower-thirds-titles-that-dont-suck/
- https://www.storyblocks.com/resources/blog/lower-thirds-for-video and https://riverside.fm/blog/lower-thirds (search summaries)
- https://www.renderforest.com/blog/animated-text-youtube-videos
- https://pixflow.net/blog/top-video-editing-trends-2025/
- https://www.opus.pro/blog/video-editing-tips
- https://autoae.online/blog/how-to-do-text-animation-in-capcut-pc
- https://mtmograph.com/blogs/tools/the-bounce-and-overshoot-animation-trick-every-motion-designer-should-know
- https://helpx.adobe.com/after-effects/using/animating-text.html (search summary)
- https://screen.studio/llms.txt and https://screen.studio/guide/auto-zoom (search summary)
- https://support.google.com/youtube/answer/6388789
- https://www.adobe.com/learn/after-effects/web/map-animation and https://www.videomaker.com/article/f12/14206-how-to-use-adobe-after-effects-photoshop-to-create-the-line-map-animation-effect/ (search summaries)
- https://helpx.adobe.com/si/after-effects/how-to/animate-multiline-patterns.html (search summary)
- https://www.premiumbeat.com/blog/glitch-effect-tutorial-after-effects
- https://motionarray.com/learn/after-effects/rbg-text/ (search summary)
- https://www.adobe.com/learn/premiere-pro/web/text-behind-subject-object-mask (search summary)
- https://www.premiumbeat.com/blog/replicating-vox-motion-graphic/ (search summary)
- https://www.nobledesktop.com/learn/after-effects/liquid-animation and https://www.schoolofmotion.com/tutorials/morphing-letters-after-effects (search summaries)
- https://pippit.capcut.com/templates/how-to-make-phonk-edit (search summary)

**Gaps**
- I found no authoritative font or hex values for MrBeast, Ali Abdaal or Iman captions; those items are community claims.
- I found no slice-jitter frame timing for glitch text and no Screen Studio numeric zoom levels.
- No fetched source covered phonk/velocity text specifics.
- Several fetches failed (Linearity 502, Adobe examples 403, capeditcut DNS, Screen Studio animations page 404).
