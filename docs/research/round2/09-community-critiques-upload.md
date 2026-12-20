I couldn't do this research as briefed, so treat the community-specific parts as unverified. After 5 search queries the shared web-search budget (200 searches across all agents this turn) ran out. Phonk, CapCut and sports edit communities, the animemusicvideos.org guides (blocked with HTTP 403), and platform help pages for in-app quality toggles were never reached. Everything below that has a source attached was fetched or seen in search results this session. Items marked **[unverified]** are my own synthesis of editor-community practice. Please re-check them, or run a follow-up sweep once the search budget refills.

## 1. Pro tips / habits of experienced editors

- **Emotion first.** Murch's Rule of Six ranks the reasons to cut: emotion, story, rhythm, eye trace, the 180° line, then physical space. Emotion is weighted at over 50%. A cut that serves the emotion beats a cut that is only technically clean. (StudioBinder)
- **Decide the target emotion before touching the timeline.** "Fast cuts and lots of graphics won't fix a bad story" (Dan Hinz, via Descript).
- **Ask whether you should, not whether you can.** Hayden Hillier-Smith calls this the "Jurassic Park Theory" of effects. (Descript)
- **Audio matters more than picture.** Viewers forgive weak video much more readily than weak audio. (Descript, LWKS)
- **Build with sound while you cut, even rough.** Don't lock picture and then start sound design. (No Film School)
- **Use music for impact, not as wallpaper.** Sit it 10–15 dB under any voice, and prefer instrumental tracks under speech. (Descript, NFS)
- **Let moments breathe.** Cutting right after a line lands signals that you don't trust the story. (NFS)
- **The hook is the first ~5 seconds.** Viewers who stay that long tend to stay through the first minute. Make each 30-second block stand on its own. (Descript)
- **Check with fresh ears and eyes.** Step away for an hour or more and listen on headphones. Show the cut to others to test whether each transition earns its place. (SlashGear)
- **Trust the level meters over your ears.** (LWKS)
- **Lock the frame rate and format before editing starts.** (NFS)
- **Organise and name everything before you import.** Color-code clips, use templates, save every 30–60 minutes, and keep 2–3 backups. (NFS, SlashGear, Epidemic)
- **Use J-cuts and L-cuts, and cut on action.** Hide cuts inside movement and atmosphere. (NFS, Epidemic)
- **Simple cuts usually beat transitions.** Master the basics before adding effects. (T3)
- **AMV sync means following either the vocal line or the instrumental line, consistently.** Work around source shots you can't control rather than letting them drift off the music. (r/amv thread, from a search snippet)
- **The stated goal of AMV editing is "a feeling of synchronization and unity".** Timing, flow and masking all serve that. (Wikipedia, Anime music video)
- **Heavy effects work when they're deliberate.** Hype Williams' "All of the Lights" video is the example. (NFS)

## 2. Critique phrases → measurable meaning → fix

S = backed by a source fetched this session. U = synthesized community vocabulary **[unverified]**.

| Phrase | Measurable meaning | Fix (as a Videoscript rule) | |
|---|---|---|---|
| "bad sync" / "off-beat" | A cut or hit lands more than 1 frame from a detected beat onset (1 frame is 33 ms at 30 fps, 17 ms at 60 fps) | Snap cuts and hits to onsets. Allow a deliberate 0–1 frame lead. | S (Epidemic, Wikipedia) + U thresholds |
| "scene shifting" (AMV) | A source shot's own internal cut or motion change happens between beats, not on one | Trim source so its internal cuts fall on beats, or follow the vocal line instead | S (r/amv snippet) |
| "too much shake" | Shake on more than ~30% of beats, or decay longer than ~0.3 s, or the same amplitude every time | Shake only on accents (kick or snare on the drop). Fast decay. Scale intensity with the song's energy curve. | U |
| "no flow" / "choppy" | Motion direction or eye-trace position jumps across a cut; energy drops in the middle of a phrase | Match motion vectors across cuts, cut on action, keep the subject's focal point near the same screen spot | S (Murch eye trace, Wikipedia "flow") + U |
| "random transitions" | A transition isn't tied to a musical event or to on-screen motion; many different transition types | Every transition needs a trigger (beat, riser, whoosh, or motion). Limit each edit to 2–3 transition families. | S (NFS, LWKS, SlashGear) |
| "effect spam" / "overedited" | An effect on almost every cut, with no escalation | Build an energy budget: hold the heaviest effects for the drop, keep verses restrained | S (Descript, LWKS, NFS) |
| "overcolored" / "overgraded" | Saturation clipping, wrong skin hue, crushed blacks, a mismatched look between clips | Grade with scope-based limits and match shots to a reference | S (NFS, SlashGear) |
| "inconsistent color" | Clips in the same section differ visibly in white balance or exposure | Copy a "hero" grade to the other clips, then auto-match | S (SlashGear, Epidemic) |
| "oversharpened" | Halos or ringing on edges, shimmer after platform compression | Sharpen after scaling, with a small radius and low amount; check on a phone-size preview | U |
| "low quality" / "pixelated" | Source below 1080p that has been upscaled, low export bitrate, or generational re-encoding | Keep intermediates high-bitrate, use proper upscaling, and export above the platform's own target | U |
| "banding" / "blocky darks" | Visible gradient steps in skies and shadows after upload | Add light grain or dither before export | U |
| "choppy" / "laggy" | Mixed or variable frame rates, dropped or duplicated frames | Conform to constant frame rate, and interpolate only on purpose | S (NFS frame-rate point) + U |
| "bad velocity" | A speed ramp doesn't land at 100% exactly on the hit, or has no ease | Ease into the beat; reach normal speed on the transient | U |
| "no motion blur" / "stuttery" | Fast moves or zooms without blur; or the opposite, smeared everything | Use roughly 180°-shutter-equivalent blur on fast synthetic motion only | U |
| "clips don't match the song" | Clip energy or mood doesn't match the song section (calm footage on the drop, hype footage on an outro); lyrics contradict the picture | Map each section's energy to clip motion energy; lyric-match key lines | S (Epidemic, LWKS, Descript) |
| "boring intro" | No hook in the first 1–3 s; slow buildup with nothing to look at | Open on the strongest shot or tease the drop; payoff within 5 s | S (Descript) |
| "flash spam" | A flash on every beat, all at the same intensity | Tie flashes to accents and vary intensity and color (the user chose no photosensitivity limits) | U |
| "mid" / "template-y" / "generic" | Default presets, trending-template look, no signature | Custom curves, motivated effects, one signature move per edit | S (NFS "not being original") |
| "SFX spam" / "cheesy SFX" | The same whoosh or hit on every transition; SFX clash with the song's key or rhythm | Fewer, layered, varied SFX that sit inside the song's mix | S (Descript, distracting-audio point) + U |
| "audio peaking" / "distorted bass" | Peaks above 0 dBFS, or a mix far louder than platform normalisation | True-peak limiter at about −1 dBTP; loudness at roughly −14 LUFS | S (Descript clipping point) + U numbers |
| "flash frame" | A stray 1–2 frame leftover from the previous shot | Lint for clips shorter than 3 frames unless intentional | S (Epidemic) |
| "abrupt ending" | Music cut off mid-phrase or mid-bar | End on a bar or phrase boundary with a natural tail or fade | U |
| "unreadable text" | On screen for less than reading time, too small or low contrast, or inside the platform UI zone | Minimum duration based on word count, minimum font size, 9:16 safe-zone check | S (SlashGear small text) + U |
| "jump-cut abuse" | Jump cuts used to cover missing footage rather than on purpose | Use B-roll, match cuts or dissolves instead | S (NFS, LWKS) |

## 3. Beginner mistakes → concrete fixes

- **Over-editing** to "keep it interesting" → set the emotion and structure first, then add effects only where they serve them. (Descript)
- **Bad or uneven audio** (clipping, noise, volume jumps between clips) → normalise per clip, denoise, and use meters. (Descript, LWKS, SlashGear)
- **Music too loud or wrong for the tone** → keep it 10–15 dB under voice and match the genre's conventions. (Descript, LWKS)
- **Generic B-roll** → use specific footage that illustrates what the audio is saying. (Descript)
- **Overly long shots, or cutting too soon** → vary shot length to fit the pacing, but hold on emotional beats. (LWKS, NFS)
- **Flashy wipes and stock transitions** → default to cuts and cut-on-action; flashy transitions date a video. (NFS, LWKS)
- **Audio drifts out of sync after moving clips around** → recheck sync after every timeline restructure. (Epidemic)
- **Near-identical shots cut together** → change angle or subject between consecutive shots. (Epidemic)
- **Extreme color settings and inconsistent grades** → learn basic color theory and paste attributes between clips. (SlashGear)
- **Novelty fonts, tiny text, heavy drop shadows** → clean fonts, rule-of-thirds placement, used sparingly. (SlashGear, NFS)
- **No backups** → autosave plus 2–3 storage locations. (Epidemic, SlashGear)
- **Wrong frame rate discovered late** → lock it at project creation. (NFS)

## 4. Upload/export settings (2025–2026)

| Platform | Resolution / aspect | fps | Codec / container | Bitrate | Color / audio | Source |
|---|---|---|---|---|---|---|
| YouTube long-form | Up to 2160p | Same as source (24/25/30/48/50/60) | MP4 with Fast Start (moov atom at front). H.264 High profile, progressive, 4:2:0, CABAC, 2 B-frames, closed GOP of half the frame rate, VBR. | SDR 1080p: 8 Mbps (30) / 12 Mbps (60). 1440p: 16/24. 4K: 35–45 / 53–68. | BT.709 primaries, transfer and matrix; limited range (YouTube converts full range). AAC-LC 48 kHz, 384 kbps stereo. | YouTube Help 1722171 |
| YouTube Shorts | Vertical, **max 1080p**. Sprout lists 9:16 or 1:1 (min 720×1280). | Not stated (use source fps) | MP4, H.264 + AAC-LC | Not stated (use the 1080p row above) | As above | YouTube Help 10059070; Sprout Social (updated Dec 2026) |
| TikTok | 1080×1920, 9:16 | 23–60 | MP4, MOV or WebM accepted | Not published for organic posts. Ads: at least 516 kbps, at most 500 MB. | Not published | Sprout Social; TikTok Ads Help |
| Instagram Reels | 1080×1920 (minimum width 720) | 30 fps minimum in-app; 23–60 via API | MP4 or MOV | Not published | Not published | Sprout Social |

**Community practice [unverified this session]:**

- Platforms always re-encode, so export above their delivery bitrate. Roughly 15–25 Mbps at 1080p60 is a common choice for TikTok and Reels.
- Upload at exactly 1080×1920; don't send 4K to Reels or TikTok.
- Turn on TikTok's "Upload HD" / high-quality upload toggle and Instagram's "Upload at highest quality" (in data usage and media quality settings).
- Add light grain to prevent banding.
- Sharpen only lightly, because compression amplifies halos.
- Tag BT.709 explicitly to avoid washed-out or gamma-shifted color.
- Use constant frame rate.
- Long-form YouTube creators often upload 1440p or 4K so YouTube applies a better encode, even when the source is 1080p.
- "QCC" in CapCut edit communities is usually expanded as "quality color correction". It's a preset stack (sharpen, clarity, HSL, contrast) paired with high-res, 60 fps export. I couldn't confirm the definition or any standard recipe from a source.

## Sources

- https://descript.com/blog/article/advice-for-video-editors-from-youtube-video-editors
- https://nofilmschool.com/2017/09/5-music-video-editing-mistakes-and-how-fix-them
- https://nofilmschool.com/eight-common-editing-mistakes
- https://epidemicsound.com/blog/worst-video-editing-mistakes
- https://t3.com/news/5-video-editing-tips-you-should-steal-from-the-pros
- https://www.slashgear.com/1661306/beginner-editing-mistakes-how-to-avoid-them
- https://lwks.com/blog/common-video-editing-mistakes-and-how-to-avoid-them-part-one
- https://www.studiobinder.com/blog/walter-murch-rule-of-six/
- https://en.wikipedia.org/wiki/Anime_music_video
- https://support.google.com/youtube/answer/1722171?hl=en
- https://support.google.com/youtube/answer/10059070?hl=en
- https://sproutsocial.com/insights/social-media-video-specs-guide/
- https://ads.tiktok.com/help/article/video-ads-specifications
- r/amv "scene shifting" thread: the search-result snippet only, not opened (it was a Reddit mirror)
- Seen in search results but not opened or used: https://artlist.io/blog/video-editing-mistakes-to-avoid/ (403 when fetched), https://motionarray.com/blog/10-common-video-editing-mistakes (403), https://www.animemusicvideos.org/guides/ (403)
