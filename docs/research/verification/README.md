# Verification pass (2026-12-20)

Three low-cost agents re-checked claims that the research reports left unsourced. Each file lists every claim with a verdict and a source.

| File | Confirmed | Corrected | Unconfirmed |
|---|---|---|---|
| [01 Effect plugin defaults](01-effect-plugin-defaults.md) | 9 | 3 | 6 |
| [02 Music-edit conventions](02-music-edit-conventions.md) | 7 | 5 | 6 |
| [03 Tooling and licences](03-tooling-and-licenses.md) | 32 | 1 | 8 |

## Corrections applied to the design

- **RobustVideoMatting is GPL-3.0.** It is not shipped. People cutouts use a BiRefNet matting model (MIT); the Milestone 4 plan re-checks licences before fixing the exact model.
- **gl-transitions** has "100+" transitions, not about 125. It is MIT except for two BSD-licensed transitions.
- **Mediabunny is MPL-2.0**, not MIT. It is used as an npm dependency and bundled unmodified, which MPL allows; the bundle keeps its notice.
- **ffmpeg-static** ships a GPL build of FFmpeg. The installer downloads it into the data directory; it is never committed to this repository.
- **Depth Anything V2**: only the Small model is Apache-2.0. The larger models are non-commercial and are not used.

## Corrections to keep in mind when writing presets

- Drift phonk tempo is about 90-140 BPM in the sources found, not 120-160.
- YouTube Shorts is officially capped at 1080p. 1080x1920 for TikTok, Reels and Shorts is third-party guidance.
- The -14 LUFS and -1 dBTP master target is a convention. No platform publishes it as a spec.
- Twixtor's Motion Vector Quality has five choices, not four.
- After Effects layer motion-blur defaults (shutter phase, samples) could not be confirmed for current versions. Videoscript sets its own: a 180 degree shutter centred on the frame.
- CapCut's beat sync is a mode of "Auto Cut".

## Still unconfirmed

Sped-up and slowed speed ranges, the meaning of "QCC", modern film average shot length, Turbulent Displace defaults, and the Saber and ReelSmart parameter sets. Presets built on these are tuned by eye against reference edits rather than trusted as numbers.
