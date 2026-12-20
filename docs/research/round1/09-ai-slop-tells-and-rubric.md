# What makes an edit feel like "AI slop" vs. skilled: research brief for an AI music-edit plugin

**Limits on this research:**
- reddit.com refused both search and fetch, so nothing from r/editors, r/AMV, r/CapCut or r/AfterEffects is quoted directly.
- The shared WebSearch budget ran out partway through. Topics I couldn't search: After Effects easing values, contest rubrics beyond those below, and silence before the drop.
- Many sources are vendor or tutorial blogs. **[S]** marks a claim or number taken from a source. **[P]** marks a threshold I'm proposing from editing practice so a machine can check it. Calibrate the [P] numbers against reference edits before treating them as law.

---

## 1. Visual slop tells

| # | Tell | Why it reads as cheap | Skilled alternative / parameters |
|---|---|---|---|
| V1 | **A transition on every cut** (crossfades, spins, glitches) | Judges' most common complaint was "too many crossfades" and that hard cuts work better in fast sections [S: judging log]. Transitions stand in for intent [S: Lightworks/Editors Keys]. | Default to the hard cut. Use at most 2–3 transition types per edit [S: Editors Keys]. [P] Non-cut transitions on ≤15% of cuts, and only at section boundaries or impact points. |
| V2 | **Effects not tied to the music** (random shake, chromatic aberration (CA), flashes) | Viewers can't feel a reason for them, so they read as decoration. | Fire each effect on a specific hit. CA of 2–3 px "on heavy beats only — not constant, not random" [S: OnsetEngine]. [P] Every effect start is within ±1 frame of an onset or motion event in the plan. |
| V3 | **The "formula stack"**: dramatic zoom + screen shake + CA + particle explosion on everything | It's widely mocked: it signals that "something happened" without saying what [S: Cornell Sun]. | [P] At most 2 impact effects stacked on one hit. Full stacks only on designated peaks, at most about 3 per minute. |
| V4 | **Uniform cut length** (metronome cutting, every beat or every subdivision) | It's mechanical. "Cutting on every beat leads to visual clutter" [S: BeatSync PRO]. Pacing ends up "technically fine but emotionally flat" [S: Entrepreneur]. | Cut on significant beats: kicks and snares, phrase starts, chord changes [S: BeatSync PRO, Lightworks]. [P] Shot-length coefficient of variation ≥0.35 within a section, except in deliberate stutter runs. Cut density must change between sections. |
| V5 | **Linear easing** on zooms, pans and scale | A zoom at a fixed speed "looks boring and unnatural" [S: tutorial in search results]. Snapping overlays and harsh zooms are amateur tells [S: Finzar]. | Ease every transform. Impact zoom 100→104–106→100% with an exponential ease-out snap-back [S: OnsetEngine]. [P] On every keyframed move, peak speed ≥1.8× mean speed, and speed at the endpoints is near zero unless it's a deliberate whip. |
| V6 | **No motion blur on fast moves** | The move strobes and looks like a "PNG sliding." Motion blur is "non-negotiable" for movement edits [S: search summary]. | [P] Render a 180° shutter (equivalent) on any transform faster than about 30 px/frame at 1080p. Whip pans use the blur to hide the cut [S: Hailuo]. |
| V7 | **Shake everywhere / too much shake** | Effects fatigue: nothing reads as an accent any more. | Tie shake to bass or 808 hits, not constant [S: OnsetEngine/Filmora]. [P] Shake on ≤15% of frames per section, decaying within 6–10 frames. |
| V8 | **Everything at max intensity** | Without valleys, peaks can't land. Judges flag "lackluster chorus sections" when there's no contrast [S: judging log]. | [P] Visual intensity (cut rate + effect energy + motion) tracks the song's energy curve: Pearson r ≥0.6. At least one clear valley before each drop. |
| V9 | **Clips held too briefly to register** | Judges said "some cuts were too quick to register the scene" [S: judging log]. | [P] Minimum shot length about 6 frames at 30 fps outside stutter runs. Any shot carrying story or reveal information holds at least 0.5–0.8 s. |
| V10 | **Effects that ignore the subject** (zooms anchored at frame center, shake moving the subject out of frame) | It shows the effect was applied blind to what's in the shot. | [P] Zoom and punch-in anchor inside the subject's bounding box (from detection or segmentation). The subject stays inside the title-safe area through every effect. |
| V11 | **Color that doesn't match between clips; over-graded or over-saturated look** | Overdone grades are a hallmark tell [S: No Film School]. Pushed saturation gives a "video-game look" [S: Opus]. | Keep the palette to 3–5 primary colors, consistent within a scene [S: BeatSync PRO]. Correct exposure and white balance before the creative grade, and apply the grade through one adjustment layer [S: Editors Keys]. Phonk look: desaturate 15–20%, contrast +30–40%, push shadows toward blue [S: OnsetEngine]. [P] Mean CIELAB difference between neighbouring shots within a section ≤8, unless the cut is a deliberate grade change. |
| V12 | **Captions or text covering faces, cut off, or under platform UI**; loud default caption styling | Reads as a template [S: Reap]. "Bad fonts and titles" is a top-5 mistake [S: No Film School]. | [P] Zero overlap between text boxes and face boxes. All text inside the 9:16 safe zone (clear of the right-side buttons and the bottom ~20%). Only fonts from a curated style pack, never system defaults. |
| V13 | **Motion direction flips across a cut** (crossing the line) | Viewers lose orientation [S: Videomaker]. | Cut on action. Keep screen direction, or insert a neutral shot toward or away from the camera [S: Videomaker]. [P] See flow rule F1 in section 4. |
| V14 | **Technical defects** | Contest teams reject stretched aspect ratios, blocky video, color banding, blur, line aliasing, interlacing, and audio clipping or distortion [S: ACEN]. | Automated QC: aspect check, blockiness and banding detection, interlace detection, and an audio true-peak check. |
| V15 | **Too many sources / random clip picks** | Judges said sources seemed "used for visual variety rather than purpose" and selections "felt random" [S: judging log]. | [P] Each clip needs a stated reason: mood, motion, lyric, or callback. Only add a new source when the concept calls for it. |
| V16 | **Floaty synthetic camera moves** | No micro-jitter, so moves feel "like a flight simulator" [S: Opus tell 5]. | [P] Virtual camera moves get weight: an overshoot-and-settle curve, plus optional low-amplitude handheld noise (≤0.3% scale or about 2 px) on slow drifts. |

## 2. Audio slop tells

| # | Tell | Skilled alternative / parameters |
|---|---|---|
| A1 | **The same whoosh on every cut** | "Most cuts should be silent handoffs." Save sound effects (SFX) for real shifts, and on the second pass cut about half of them [S: Sonilo]. [P] SFX on ≤25% of cuts. No single sample used more than 3 times per minute. Vary pitch ±1–3 semitones and change the sample. |
| A2 | **SFX louder than the music** | "Quieter than you think" [S: Sonilo]. Whooshes about -18 to -24 dB, impacts -10 to -14 dB only when nobody is speaking [S: ChatCut]. Duck the music 3–6 dB under the effect with fast recovery [S: Sonilo]. [P] SFX short-term loudness ≤ music short-term loudness +2 LU at that moment, except on designated impact frames. |
| A3 | **Whoosh peak not on the cut** | Line the loudest point up with the cut frame, starting 2–5 frames early [S: ChatCut, Epidemic, Morphic]. Match whoosh length to the transition [S: Sonilo/Pixflow]. [P] Peak within ±1 frame of the cut. |
| A4 | **SFX that doesn't match the motion** | Sharp swipe = short attack and quick decay. Slow dissolve = a riser or nothing. Scene or tone change = sweep plus soft impact, using tones in the track's key [S: Sonilo]. "Reserve SFX for motivation, never filler"; drop any sound with no visual trigger [S: ChatCut]. |
| A5 | **Redundant SFX** where the music already swells or resolves at the cut | Skip it [S: Sonilo]. [P] Suppress a planned SFX when a music onset or riser at that moment already has strength above a threshold. |
| A6 | **Cartoon pops / beeps on everything** | "Overusing loud cartoon pops… fatigues viewers faster than having no sound effects at all" [S: ChatCut]. |
| A7 | **No ducking / music fighting the voice** | Duck music to about -24 to -30 dB under speech [S: ChatCut]. Dialogue around -6 dB, music -18 to -24 dB [S: Editors Keys]. |
| A8 | **Music cut mid-phrase; abrupt or fade-out ending** | [P] Every music edit point lands on a bar line (downbeat), with a ≤10 ms crossfade. The edit ends on a resolved downbeat or a phrase end, with a natural tail of ≥0.5 s. No fade-out over a mid-phrase. |
| A9 | **No space before the drop** | (Not sourced; search budget ran out.) [P] A ½–1 bar pre-drop gap: music filtered or muted, a riser or a reversed sound, visual hold or slow-mo. The drop then hits with a hard cut plus impact. |
| A10 | **Clipping, distortion, loudness errors** | Contests reject audio distortion and clipping [S: ACEN]. Social feeds normalize near -14 LUFS [S: ChatCut]. [P] Integrated loudness -14 ±1 LUFS, true peak ≤ -1 dBTP. |
| A11 | **Metronomic captions / TTS plateau** (talk formats) | Captions timed "like a metronome instead of a conversation" [S: Entrepreneur]. Same prosody every sentence, no breaths every ~5–10 s [S: Opus]. [P] Caption breaks follow phrase and pause boundaries (VAD gaps ≥150 ms), not a fixed word count. |

## 3. Editorial slop tells

| # | Tell | Rule |
|---|---|---|
| E1 | **No hook**: viewers are lost "in the first four seconds" [S: Entrepreneur] | [P] Within 0–2 s there's a strongest-image teaser or a motion event synced to the first strong onset. No black frames or slow logo at the start. |
| E2 | **Ignoring song structure** | Map intro, build, drop and breakdown first [S: BeatSync PRO]. Contests score "scenery matched to different musical sections" [S: Arctic Lights]. Choruses must carry the most weight [S: judging log]. [P] Section boundaries from audio analysis; every boundary gets a change in cut density, grade or effect vocabulary. |
| E3 | **Clip energy doesn't match music energy** | Praised: "great mood matching with song," upbeat scenes in choruses and sad ones in verses [S: judging log]. [P] Shot motion energy (mean optical-flow magnitude) vs. audio energy at its slot: Spearman ρ ≥0.5 per section. |
| E4 | **No lyric relevance** where vocals exist | It's a scored criterion [S: Arctic Lights]. [P] Transcribe the lyrics; on key lyric words the shot is tagged as literal, thematic or contrasting, at least once per chorus. |
| E5 | **Gimmick over story / no concept** | Judges flagged a "vague and confusing concept" [S: judging log]. Gimmicks must be very good to work [S: Yattatachi]. [P] The edit plan opens with a one-sentence concept, and every section states its role. |
| E6 | **No build / release** | Celebrated AMVs "start slowly, then escalate" [S: Yattatachi]. [P] Intensity curve is monotonic or mostly rising into each peak. |
| E7 | **No motif or callback; ending without payoff** | Strong edits end by echoing an earlier image [S: Yattatachi, "Hold Me Now"]. [P] At least one visual motif (shot, framing, color or text) appears 2 or more times. The final shot pays off the opening (same subject or composition) or hard-cuts on the last hit. |
| E8 | **Clips starting mid-action or mid-thought** | [S: Reap; Videomaker on cut-on-action timing] [P] Each clip's in-point sits at or just before a motion onset, not in the middle of a move, unless the cut is a match-on-action. |

## 4. How edit communities judge, as checkable rules

**What contests score:**
- **Arctic Lights** (0–8 each, equal weight): concept/mood, covering rhythm, internal sync, music–video match, lyric relevance and scene selection; storytelling/concept; and editing, covering transitions, coloring, cuts, effects relative to source and music, flow, masking, clean blending of sources and typography.
- **Anime North:** editing (effects, cutting, fading, pacing to music) is 35% of the objective score.
- **Anime NYC** gives a separate "Most On-Point Sync" award.
- **Anime North** rejects videos with no real editing, however well they sync.

Here is each judged quality turned into a rule:

- **Sync (external, cuts to beats).** Off by more than 2 frames, the "kinetic feel weakens" [S: Hailuo].
  - Rule: [P] ≥85% of cuts within ±1 frame of a detected onset at the intended level of the beat hierarchy. Detect onsets per instrument band, roughly kick <150 Hz, snare 150–2.5 kHz, hats >5 kHz.
  - Hierarchy [S: BeatSync PRO]: kick = intensity peaks, snare = hard cuts or color shifts, hats = subtle glitches.
- **Internal sync** (in-shot motion like a punch, blink, landing or drift snap hitting a sound) [S: vectree/OnsetEngine].
  - Rule: [P] peaks in optical-flow magnitude (or detected action events) within ±2 frames of accent onsets.
  - At least 1 internal-sync hit per 8 bars, and at least 3 on the drop.
- **Lyric/vocal sync.** [P] Key-word onsets (forced alignment) get a cut, a text hit or an action within ±2 frames.
- **Flow** (motion carried from one clip into the next, match cuts [S: vectree, Yattatachi]).
  - F1: [P] the dominant flow direction in the last 3 frames before a cut and the first 3 frames after it differ by <45°, or by roughly 180° on purpose (opposition), not in between.
  - F2 (eye trace): [P] subject centroid moves less than 25% of the frame diagonal across a cut, except on intentional jump cuts.
  - F3: [P] match cuts with similar silhouette or shape, scored by edge-map similarity ≥ threshold, at least once per section.
- **Smoothness.**
  - [P] Eased curves (V5) and motion blur (V6).
  - No flash frames: no stray 1–2 frame shots unless marked as stutter.
  - No judder: duplicated-frame ratio <2% outside freeze effects.
  - Speed ramps change speed continuously (no step changes of more than 2× within one frame).
- **CC (coloring).** [P] Rule V11 per section, plus a waveform check: shadows not crushed below 2%, highlights not clipped above 98% on more than 1% of pixels.
- **Clip choice.**
  - [P] E3 energy correlation.
  - Each clip has a "why" tag.
  - Number of sources ≤ concept needs.
  - Shots aren't reused unless they're a declared motif.
  - Contact-sheet check: no near-duplicate frames (perceptual hash distance under threshold) in adjacent shots.
- **Impact moments.** [P] 1–3 declared peaks per minute. Each is preceded by ≥½ bar of lower intensity (visual hold, slow-mo, darker grade or dropout) and hits with a stack of at most 3 effects on the exact downbeat.
- **Creativity/concept.** Can't be measured directly. [P] Require a written concept plus a motif list, and score it with an LLM judge against the contact sheet.

## 5. Proposed self-review rubric (run on every draft; 100 points; ship at ≥80 and no hard fails)

| # | Item | Pts | Automatic check |
|---|---|---|---|
| 1 | Beat sync accuracy | 10 | Onset detection (librosa/madmom) vs. edit decision list (EDL) cut times: % of cuts within ±1 frame. |
| 2 | Cut-hierarchy sanity (not every subdivision) | 5 | Shot-length CV per section ≥0.35; cut density differs between sections by ≥30%. |
| 3 | Internal sync hits | 8 | Optical-flow (RAFT/Farneback) magnitude peaks vs. accent onsets within ±2 frames; count per section. |
| 4 | Structure mapping | 8 | Section boundaries (novelty curve) each coincide with a change in cut density, grade or effect set. |
| 5 | Energy arc / contrast | 8 | Correlation of visual-intensity curve with audio RMS/onset-strength envelope ≥0.6; valley before each drop. |
| 6 | Effect motivation | 6 | Every effect event in the timeline language has an anchor (onset, lyric, motion) within ±1 frame; stack ≤2, or ≤3 on declared peaks. |
| 7 | Transition restraint | 5 | Non-cut transitions ≤15%, ≤3 types. |
| 8 | Easing and motion blur | 6 | Sample keyframe curves (peak/mean speed ≥1.8); blur flag present on fast transforms. |
| 9 | Flow across cuts | 6 | Flow-direction difference <45° or about 180° on ≥70% of cuts with motion; centroid jump check. |
| 10 | Clip–energy match | 6 | Spearman ρ ≥0.5 between shot motion energy and slot audio energy. |
| 11 | Color consistency / grade health | 5 | Per-shot CIELAB means, adjacent difference ≤8 within a section; waveform clip/crush check. |
| 12 | Subject-aware framing | 4 | Detection or segmentation boxes stay inside the safe area through zooms and shakes; zoom anchor inside the subject box. |
| 13 | Text and captions | 3 | Zero text–face overlap, safe zones, curated fonts only. |
| 14 | SFX restraint and fit | 6 | SFX on ≤25% of cuts; ≤3 uses of one sample per minute; peak aligned ±1 frame; each SFX has a visual trigger; none where the music already has a strong onset or riser there. |
| 15 | Mix and loudness | 5 | -14 ±1 LUFS integrated; true peak ≤ -1 dBTP; SFX short-term loudness ≤ music +2 LU except on impacts; ducking under any speech. |
| 16 | Music edit integrity | 4 | Music edits on downbeats with crossfades; no mid-phrase ending; tail ≥0.5 s. **Hard fail** if the ending is a mid-phrase cutoff. |
| 17 | Hook and payoff | 4 | Event within the first 2 s; final shot matches a motif or the opening (perceptual hash or embedding similarity) or lands on the last hit. |
| 18 | Technical QC | 4 | **Hard fail** on aspect stretch, interlacing, audio clipping, black or flash frames, duplicated-frame ratio >2%, banding or blockiness detectors [S: ACEN list]. |

**Review loop [P]:**
1. Render a low-res proxy and a contact sheet: one frame per shot, plus cut-adjacent pairs to judge flow.
2. Run the automatic checks.
3. Have a vision-model pass read the contact sheet and answer the qualitative questions: concept clear? clip choice motivated? motif present? anything that looks like a "formula stack"?
4. Fix the lowest-scoring items.
5. Re-score, then show the user the draft with the scorecard.

---

## Sources
- https://arcticlightscomiccon.messukeskus.com/en/amv-competition/ (AMV rubric)
- https://animenorth.com/index.php/programming/amvcontest (search summary only; the fetch returned 403)
- https://animenyc.com/?p=11800 and https://www.otakuthon.com/2025/events/amv_contest (search summaries)
- https://kumoricon.org/amv-contest
- https://www.acen.org/video-programming/amv-contests/
- https://docs.google.com/spreadsheets/d/1eFzRFiyYE9B5IFHjLTFoBKLJHEAzUPDhxtEYSnD8d7E/edit (an informal fan judging log, not official criteria)
- https://yattatachi.com/what-is-an-amv-the-ultimate-starter-kit
- https://yattatachi.com/amv-mixtape-synaesthesia-productions and https://vectree.io/c/anime-music-video (search summaries: internal/external sync, flow)
- https://www.opus.pro/blog/ai-slop-aesthetic-12-tells
- https://www.entrepreneur.com/business-news/tech/creators-are-handing-their-video-edits-to-ai-heres-where-it-starts-to-backfire
- https://www.cornellsun.com/article/2026/08/hater-friday-stop-making-tiktok-edits
- https://reap.video/blog/ai-slop-video
- https://sonilo.com/blog/guides/transition-effect-sound-video-edits
- https://chatcut.io/blog/how-to-add-sound-effects-to-video
- https://www.epidemicsound.com/youtube/transition-sound-effects/, https://pixflow.net/blog/cinematic-whoosh-sound-effects/, https://morphic.com/resources/sounds/transition-sound-effects (search summaries)
- https://uppbeat.io/blog/sound-effects/how-to-add-sound-effects-to-videos (search summary)
- https://www.editorskeys.com/blogs/news/5-editing-mistakes-that-make-your-videos-look-amateur-and-how-to-avoid-them
- https://lwks.com/blog/common-video-editing-mistakes-and-how-to-avoid-them-part-one (search summary)
- https://nofilmschool.com/2017/09/5-music-video-editing-mistakes-and-how-fix-them
- https://www.videomaker.com/article/8948-video-editing-go-with-the-flow/
- https://finzar.substack.com/p/the-real-secret-to-pro-level-editing
- https://hailuoai.video/knowledge/phonk-edit-camera-speed-kineticism
- https://onsetengine.pages.dev/guides/make-phonk-drift-edits (vendor page)
- https://beatsyncpro.ai/blog/phonk-music-video-editing-guide-2026.html (vendor page)
- https://filmora.wondershare.com/video-effect/tip-to-create-video-with-velocity-edit.html (search summary)

**Not covered:** Reddit community threads (blocked for this agent) and the animemusicvideos.org opinion-form categories (not found). After Effects easing values, more contest rubrics and silence before the drop also went unsearched once the shared search budget ran out. A follow-up run could fill these in once the budget refills, or the user could paste Reddit threads in directly.
