# Motion design craft and storyboards

> **Sourcing note.** Timing, easing, safe-area, contrast and reading-speed values are well sourced (Material, Carbon, NN/g, Netflix, W3C, School of Motion, Dan Ebberts), while storyboard practice is sourced but mostly qualitative, and professional sources largely decline to give numbers for panel density, anticipation/overshoot size, type scale and palette size. `[S]` = stated on a page I fetched (a few are course or brand-guide pages, not standards; "derived" = my arithmetic on an [S] value); `[P]` = common practice, a value seen only in a search snippet, or my inference.

Frame counts assume 24–30 fps. SoM = School of Motion.

## 1. Storyboard, styleframe, animatic

**Artifacts, in order**
- Pipeline: idea → moodboard → storyboard → styleframes → animatic → production boards → feedback gate [S, SoM]. Some studios do moodboard + styleframes before the storyboard [S, VMG].
- **Storyboard**: rough thumbnails, one per shot, showing what happens and in what order. Draw the first scene, then the last, then fill in the transitions [S, SoM]. Boxes, circles and stick figures are enough; readable action beats rendering [S].
- **Styleframe**: a still with the final look of a key moment. Make a few frames in 2–3 variations [S, SoM]; studios typically deliver 2 [S, VMG]. Show variations of the *same* scene side by side, each named, with a one-line note [S, Milanote].
- **Animatic**: boards on a timeline, synced to music/VO, simple motion on key elements. Its job is to show what to speed up or slow down [S, SoM].
- **Production boards**: near-final layered artwork per shot [S, SoM].

**What a panel contains**
- Sketch at delivery aspect; 3–6 panels per page with room for notes [S, StudioBinder].
- Shot number, action, dialogue/narration, and an "FX" line (camera angle, camera move, shot type, sound/effects) [S, Vyond].
- Caption under the panel with specific verbs. One story beat per panel; if the caption needs "and then", split it [S, SoM].
- Timing: duration per scene plus a time on each motion ("hold 2 sec: …") [S, StudioBinder]; pauses and holds marked beneath panels [S, SoM].
- Audio: dialogue, SFX, music cues and VO in captions beside the panel, never bubbles inside it [S, BMCC].
- A transition note for every adjacent pair naming what connects the two images ("cut closer, follow the ball", not "cool transition"); thumbnail the outgoing end frame next to the incoming start frame [S, SoM]. Default is a straight cut or continuous shot [S].

**Notation**
- Subject motion: arrow = direction, line = path, ghosting (semi-transparent copies) = positions along the path, multi-frame strips for sequences [S, Boords]. Dashed ghost at the end position; numbered badges (1, 2, 3) for entrance order [P].
- A movement arrow under each panel to audit screen direction [S, SoM].
- Camera: pan arrow points in the travel direction; tilt-then-pan = L-shaped arrow; zoom = four arrows in the corners pointing in or out; add a text label ("PAN RIGHT") [S, StudioBinder]. Pull-out = nested frames, inner is the start and outer the end; pan/track = start frame + end frame + arrow [S, Videomaker].
- Sub-panels lettered 10a, 10b, 10c [S, Videomaker].

**Panel density**
- No professional source gives panels per second. The rule is "enough to show setup, key changes and result; add where action is unclear, remove where it repeats" [S, SoM].
- One frame ≈ 6 s, so a 3-minute video = 30 frames [S, Vyond] = 0.17 panels/s. 30 s ≈ 4–6 panels; 60–90 s ≈ 10–20 [P, snippets].
- Fast motion graphics: one panel per scene or beat (every 1.5–3 s) plus a start/end pair per camera move ≈ 0.3–0.7 panels/s [P].
- VO check: read the script aloud at a natural pace while pointing at panels. Planning rates 100/125/150/175 wpm [S, Typecast]; 150 wpm is the usual default [P]. If behind, cut a shot — faster animation does not fix a crowded script [S, SoM].

**Approval**
- Client feedback at every step; a late concept rejection sends you back to step one [S, SoM]. Storyboards usually get 2–3 revision rounds and all parties must approve before animation; sketch boards can be approved before digital art exists [S, VMG].
- Style is far cheaper to change now than in production, "where simple changes can take days" [S, Milanote]. Freeze each draft as a PDF [S, StudioBinder]; the approved board is the animation reference [S, Boords].
- Caption-free test: hide captions and arrows, ask a newcomer "what happened?" [S, SoM].

**Common mistakes** [S]: cause and result squeezed into one panel; flipped screen direction; boards readable only with captions; decorative or unplanned transitions; action that does not fit the VO time; no durations; more than one main idea; over-polished art.

## 2. Composition and layout

- **Grid**: thirds (3×3, key elements on the cross points); also 4×3, 8×8, 7×6, 12×10 [S, SoM]. Slides and pushes need both scenes on one shared grid and scale [S, Cursa].
- **Safe areas**: SMPTE ST 2046-1 = action safe 93%, title safe 90% of width and height (3.5% / 5% margin per edge). Legacy 90% / 80% is still the default in most editors [S, PremiumBeat]. Brand-system example: 16:9 margin = 5% of height (54 px at 1080p); 9:16 at 1080×1920 = 48 px side margins and a type-safe box of 896×1264 starting 260 px from the top (≈ 13.5% top, 20.6% bottom, 8.5% sides, derived) [S, Canadian Tire]. Reels ≈ 14% top / 35% bottom / 6% sides [P, snippet].
- **Focal point**: one dominant element, everything else supports it; verify with a black-and-white squint test [S, SoM]. One focal point and one hero element per scene [S, Cursa].
- **Hierarchy**: one clear primary-versus-secondary relationship, built from scale, weight, colour, placement or motion — not all five at once [S, SoM]. Secondary text = 60–80% of primary size [S, Cursa]. Skip weights (Bold against Light) to widen contrast [S, SoM]. Max 3 levels [P].
- **Type scale**: modular ratios 1.2 / 1.25 / 1.333 / 1.5 / 1.618 [P, snippets]; video titles usually need ≥ 1.5 between levels [P].
- **Typefaces**: one family; add a second only for clear contrast [S, SoM]. Anti-pattern: "five font weights, three colors, outlines, shadows" [S].
- **Colour**: 60-30-10 split, 3 hues plus tints [P, snippet]. Value contrast matters more than chroma [S, SoM].
- **Contrast**: ≥ 4.5:1 for normal text, ≥ 3:1 for large (≥ 18 pt, or 14 pt bold) [S, W3C]. Test the worst frame of the hold, not one thumbnail [S, Open Design]. Thin weights vanish on busy or moving plates [S, SoM].
- **Size**: displayed size = source size × (display width ÷ source width); a 72 px title in a 1080-wide video is 24 px in a 360-wide phone view [S, Open Design]. Running text ≤ 42 characters per line, ≤ 2 lines [S, Netflix].
- **Negative space**: make room by moving neighbours, not by shrinking type; no orphan words [S, SoM]. Title frames ≥ 40% empty [P].
- **Tracking/leading**: looser tracking for short all-caps, tighter for big punchy words, more leading for blocks [S, SoM].

## 3. Timing and choreography

**Durations**
- Film-style: element entrance 10–12 f; scene transition 12–16 f; calm hold 6–10 f after a transition; scene readability hold 1.0–1.5 s [S, Cursa]. Lower third eases in over 15 f [S, Graduate School]. Letter cascade ≈ 1 s [S, SoM].
- UI-derived: most moves 100–500 ms; 100 ms feedback, 200–300 ms large change, 500 ms starts to drag [S, NN/g]. Material 3 tokens: short 50–200, medium 250–400, long 450–600, extra-long 700–1000 ms [S]. Carbon: 70 / 110 / 150 / 240 / 400 / 700 ms [S].
- Exits are shorter than entrances: 300 ms in vs 200–250 out [S, NN/g]; 225 vs 195 ms [S, Material 1]; exits travel less [S, Cursa]. Duration grows with distance and area [S, Carbon, Material].

**Reading time**
- Ceiling: 20 characters/s for adults, 17 for children [S, Netflix] ≈ 3.3 words/s (derived). Minimum on screen 20 f at 24 fps (5/6 s), reserved for 1–2 words; maximum 7 s [S, Netflix].
- Comfortable: readable twice at 200 wpm [S, SSW] = 0.6 s per word (derived). A 2–5 word title needs ≥ 1 s plus animation time [S, Cursa].
- Working rule: settled hold = max(0.83 s, characters ÷ 20) minimum, words × 0.6 s target (derived from [S]).
- Text is fully settled before the hold starts; nothing moves during reading [S, Cursa]. Gaps between text events are 2 f or ≥ 12 f, never 3–11 f [S, Netflix].

**Stagger and overlap**
- ≤ 20 ms between staggered items [S, Material 1]; 20 ms per row with total stagger ≤ 500 ms [S, Carbon].
- Text: 25–50 ms per character or word [S, Motion]. Layered moves 2–3 f apart [S, SoM]. At least 1 f apart to avoid "twinning" [P, snippet].
- Order: hero first, secondary follows [S, Jitter]; headline → subhead → details [S, Cursa]; or stable content first, most important last [S, Carbon]. Never all at once, and never wait for one item to finish before the next starts [S, Material 1].

**Easing by kind of move** (cubic-bezier) [S]

| Move | Curve | Material 1 | Material 3 | Carbon expressive |
|---|---|---|---|---|
| Enter | decelerate | `0,0,0.2,1` | `0.05,0.7,0.1,1` | `0,0,0.3,1` |
| Exit | accelerate | `0.4,0,1,1` | `0.3,0,0.8,0.15` | `0.4,0.14,1,1` |
| On-screen A→B | ease in-out | `0.4,0,0.2,1` | `0.2,0,0,1` | `0.4,0.14,0.3,1` |

- After Effects influence: on-screen 40% out / 80% in; enter 0 / 80; exit 40 / 0 [S, Material 1].
- Linear only for mechanical or constant motion [S, Cursa, Material]. Vevo brand rule: strong ease on every key, Quint/Expo, no Sine/Quad, no bounce or elastic [S]. Same element class = same curve [S, Cursa]. Speed reaches 0 at a stop [S, Cursa].

**Anticipation, overshoot, follow-through**
- Anticipation: "a few frames of opposite animation" [S, Tuts+]; 2–4 f, 5–10% of travel [P].
- Overshoot: pop 90–95% → 100%, or 105% → 100% [S, Cursa]. Ebberts expression `freq 3, decay 5` (higher frequency = smaller overshoot); bounce `e 0.7, g 5000, nMax 9` [S, MotionScript]. Typical 3–10% past target, settled in 4–8 f [P]. Overshoot for springs, bounce for impacts [S]. None on body text or scene transitions [S, Cursa].
- Follow-through: primary settles first, secondary adjusts after; shadows lag [S, Graduate School]. Second text animator ~2 f late [S, SoM].
- Apple HIG: motion is purposeful and brief, never the only carrier of information; dismiss along the entrance axis; avoid sustained ~0.2 Hz oscillation [S].

**Scene transitions**
- Six basics: hard cut, dissolve, cut on action, match cut, dynamic zoom, morph [S, SoM].
- Match cut: subject at about the same position and the momentum continues; e.g. a 12 f move, cut on frame 6, resume on frame 7 [S, SoM]. Cut at peak speed [S, SoM]. Last frame of A ≈ first frame of B in position, scale and rotation [S, Cursa].
- Shape carry: one carrier (card, circle, bar, line) exists in both scenes and transforms mid-move [S, Cursa].
- Slide/push: A 0 → −100% of frame width, B +100% → 0, same easing. Wipe: one shape, one direction, one frame width. Zoom-through: 100% → 115–130% [S, Cursa].
- Direction: left-to-right = forward, right-to-left = back, top-down = reveal [S, Cursa]; reversed entrance = cancel [S, Carbon]; keep screen direction across cuts [S, SoM].
- Hold → change → hold. End A on a stable pose. Do not stack wipe + blur + masks. Few shared elements; paths never cross [S, Cursa, Material 1].

**Rhythm against music**
- Frames per beat = fps × 60 ÷ BPM (120 BPM at 24 fps = 12 f). Fractional result → alternate 12 and 13 [S, Animator Island].
- Hits land 2–4 f *before* the beat, never after; snap into the hit rather than easing in [S].
- Many cuts and fast moves = energy; long uncut moves = mellow [S, Vevo]. Check rhythm with the sound off [S, Cursa].

## 4. Kinetic typography

- **Unit**: per-character only for short words, logos and playful or rhythmic type; per-word or per-line for headlines; never per-letter on sentences [S, SoM, Cursa].
- **Cascades must overlap**: AE range selector shape Ramp Down (Square shows one letter at a time and "looks bad"), Offset −100 → 100, Ease High/Low 50/50 [S, SoM]. Longer words get a longer cascade, not a faster one [S].
- **Stagger**: 25–50 ms per character, 40 ms per word [S, Motion] — about 1 f.
- **Masked line rise**: y 120% → 0% of the line's own height inside a clip; pad 0.15 em so descenders survive [S, Motion]. Travel is specified as % of line height [S, Jitter].
- **Slide + fade**: 20–60 px, opacity 0 → 100%; the exit travels less [S, Cursa]. Soft reveal: y 0.35 em → 0, blur 10 px → 0, opacity 0.05 → 1 [S, Motion].
- **Pop**: 90–95% → 100% [S, Cursa]. **Glitch**: 250% scale, wiggly selector on hold keys, reveal over ~3 f [S, SoM].
- **3D flip**: per-character rotation −142.5° → 0, z 200 px back, opacity keys offset later [S, SoM]. **Alternating**: even letters from +100, odd from −100 (up to ±300) [S, SoM].
- **Tracking-in**: +50–200 → 0 over 12–20 f [P]. Motion blur on [S, PremiumBeat].
- **Rules**: baseline stays fixed; one entrance direction per card; no diagonal move plus rotation; no vertical bounce on body text [S, Cursa].
- **Type-on**: 50 ms per character = 20 cps [S, Motion]; range 30–100 ms [P, snippets]. Slow down on long words, word starts and ends, and punctuation [S, Motion]. Cursor solid while typing, blinking at rest on a ≈ 1 s cycle (0.5 on / 0.5 off) [P]. 20 cps equals the reading ceiling, so anything faster needs a hold afterwards (derived).
- **Scale jumps and camera across type**: lines scroll on Y by baseline increments and colour shifts with hierarchy [S, Vevo]. Camera move word to word in 12–16 f ease in-out, then hold ≥ 6–10 f (Cursa timings applied) [S]. Scale jump on a cut ×1.5–3; emphasized word +5–15% while the rest stays still [P].

## 5. Automated reviewer checklist

1. **Read time**: every text block's settled hold ≥ max(20 f at 24 fps, characters ÷ 20 s); warn below words × 0.6 s [S].
2. **Still while read**: no transform or opacity change on a text block between settle and exit start [S].
3. **Safe area**: all text and logos inside the central 90% (16:9) or the 896×1264 box (9:16); key art inside 93% [S].
4. **Contrast**: ≥ 4.5:1 (≥ 3:1 for large type) on the worst frame of each hold [S].
5. **No linear keys** on position, scale or rotation unless flagged mechanical; velocity is 0 at rest [S].
6. **Easing direction**: entrances decelerate, exits accelerate, on-screen moves ease both ways [S].
7. **Consistency**: one element class = identical curve and duration; one transition family per piece [S].
8. **Durations**: entrances 10–12 f (200–500 ms); exits ≤ entrances; transitions 12–16 f; nothing over 600 ms except camera or scene moves (≤ 1000 ms) [S].
9. **No twinning**: elements entering in one beat start ≥ 20 ms / 1 f apart, total stagger ≤ 500 ms, and consecutive items overlap in time [S].
10. **Focal point**: in sampled frames the largest, highest-contrast element is the declared hero; one hero per scene [S]; ≤ 2 simultaneous entrances [P].
11. **Type system**: ≤ 2 families; secondary ≤ 80% of primary; running text ≤ 42 characters × 2 lines; no orphan word [S]; ≤ 3 size levels [P].
12. **Palette**: ≤ 3 hues plus neutrals, accent ≈ 10% of area [P].
13. **Transition continuity**: every scene pair has a declared connector; for a match or carry, the carrier's position, scale and rotation in A's last frame and B's first frame agree [S] within 2% of frame [P]; the cut sits at peak velocity [S].
14. **Breathing room**: 6–10 f without new motion after each transition; every scene has ≥ 1.0 s readable hold [S].
15. **Screen direction** constant across cuts; exits mirror the entrance axis [S].
16. **Overshoot** ≤ 10% of the move and settled within 8 f [P]; none on body text or transitions [S].
17. **Beat sync**: accent keys fall 0–4 f before the beat, never after [S].
18. **Motion blur** on for fast moves [S]; threshold > 2% of frame width per frame [P].
19. **Restraint**: elements do not all animate at equal intensity; no stacked effects in one transition [S]; no animated property without a storyboard beat [P].
20. **Ending**: last frame settled ≥ 1 s before the file ends [S, 1.4 s example].
21. **Storyboard conformance**: every approved panel maps to a time range, in order, with durations within ±10% [P].

## Sources

Storyboards and pre-production
- https://schoolofmotion.com/blog/5-storyboard-checks-before-you-animate
- https://schoolofmotion.com/blog/guide-completing-motion-design-project
- https://boords.com/how-to-storyboard/motion-graphics
- https://www.studiobinder.com/guides/storyboards/how-to-storyboard-an-animation/
- https://www.studiobinder.com/blog/storyboard-arrows-meaning/
- https://www.videomaker.com/article/f2/15415-how-to-make-a-storyboard-storyboard-lingo-techniques/
- https://www.vyond.com/resources/how-to-storyboard-your-next-video/
- https://openlab.bmcc.cuny.edu/ani-260-fall-2024/?p=532
- https://www.milanote.com/guide/motion-design-style-frames
- https://blog.vmgstudios.com/animation-mood-boards-style-frames-storyboards
- https://motionographer.com/2023/06/15/5-storytelling-questions-to-consider-when-creating-styleframes/
- https://typecast.ai/learn/words-per-minute-voice-over-script-length/

Composition, type, safe areas
- https://schoolofmotion.com/blog/fundamental-composition-rules-for-designers
- https://schoolofmotion.com/blog/tiny-typography-decisions-motion-graphics
- https://www.schoolofmotion.com/blog/4-simple-tips-to-design-with-contrast-and-type
- https://www.premiumbeat.com/blog/default-title-safe-guides-are-a-sham
- https://brand-qa2.canadiantire.ca/en/ctr/design-system/omni-channel/motion/margins-and-safe-space.html
- https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html
- https://open-design.ai/blog/kinetic-typography-readability/

Timing, easing, choreography
- https://www.nngroup.com/articles/animation-duration/
- https://m1.material.io/motion/duration-easing.html
- https://m1.material.io/motion/choreography.html
- https://raw.githubusercontent.com/material-components/material-components-android/master/docs/theming/Motion.md
- https://carbondesignsystem.com/elements/motion/overview/
- https://carbondesignsystem.com/elements/motion/choreography/
- https://developer.apple.com/tutorials/data/design/human-interface-guidelines/motion.json (data behind the HIG Motion page)
- https://partnerhelp.netflixstudios.com/hc/en-us/articles/217350977
- https://partnerhelp.netflixstudios.com/hc/en-us/articles/215758617
- https://partnerhelp.netflixstudios.com/hc/en-us/articles/360051554394-Timed-Text-Style-Guide-Subtitle-Timing-Guidelines
- https://www.ssw.com.au/rules/post-production-do-you-give-enough-time-to-read-texts-in-your-videos
- https://cursa.app/en/page/transitions-and-scene-building-cuts-slides-wipes-and-match-moves
- https://cursa.app/en/page/easing-and-motion-curves-smooth-starts-smooth-stops-and-natural-feel
- https://www.schoolofmotion.com/blog/six-essential-motion-design-transitions-tutorial
- https://www.schoolofmotion.com/blog/match-cuts
- https://www.animatorisland.com/?p=174
- https://www.motionscript.com/articles/bounce-and-overshoot.html
- https://www.schoolofmotion.com/blog/after-effects-bounce-expression
- https://mtmograph.com/blogs/tools/the-bounce-and-overshoot-animation-trick-every-motion-designer-should-know
- https://www.graduateschool.edu/learn/premiere-pro/animation-principles-motion
- https://design.tutsplus.com/the-principles-of-motion-design--ytc-79c
- https://brand.vevo.com/motion/
- https://www.premiumbeat.com/blog/10-after-effects-mistakes-avoid

Kinetic typography
- https://www.schoolofmotion.com/blog/text-animators-after-effects
- https://cursa.app/en/page/text-animation-for-readability-kinetic-type-without-overcomplication
- https://motion.dev/docs/text-animation
- https://motion.dev/docs/typewriter
- https://help.jitter.video/en/articles/6500074-animate-text
- https://help.jitter.video/en/articles/16072573-staggering-the-motion-trick-that-changes-everything

Not reachable, so not used: vidico.com, vpl.ca, freepik.com, learn.toonboom.com, uxdesign.cc (403); bbc.co.uk (blocked); brand.zalando.com (502); m2.material.io and ibm.com/design/language (empty without JavaScript). Ben Marriott and Jake in Motion publish as video, so no written values were found.
