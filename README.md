# Videoscript

A Claude Code plugin that lets Claude edit videos by writing **Videoscript**, a small language made for editing.

You give Claude clips and a song (files or links) and describe a style, or point at a reference edit. Claude writes a `.vs` script, renders it, reviews its own draft, and shows it to you in a localhost editor where you can watch it work, lock sections, pause it, and leave notes.

> **Status: pre-release.** Videoscript Beta 1 is being built milestone by milestone. Today the repo holds the design, the research, and the project skeleton. Nothing renders yet. See [Roadmap](#roadmap).

## What it will do in Beta 1

- **A language tied to the music.** Cuts and effects are anchored to beats, bars, sections and lyrics instead of timestamps.
- **One engine for preview and export.** A WebGL2 render graph draws both, so what you watch is what gets exported.
- **Designed sound, not pasted sound.** Every sound effect is synthesized from layers (or built from your own samples), tuned to the song's key and tempo, and checked before it goes in the mix.
- **Cutouts and 2.5D.** People, anime characters and cars are cut out automatically; clips and cutouts can sit on planes in 3D space with a moving camera.
- **A first cut in seconds.** A draft solver places clips on the music, then Claude refines the result.
- **An anti-slop review.** Every draft is scored against a rubric (sync, pacing, motivated effects, restraint, mix) before you see it.
- **An editor for oversight.** A browser tab on localhost shows the timeline as Claude works.

A taste of the language:

```
section drop at drop for 8 bars intent "hardest hits, red flashes":
  cut every beat   pick by motion high   hero at drop
  on kick: hit()
  on "~ x ~ x" per bar: rgbsplit 2px decay 3f
  at drop: flash white 1f, shake 40px decay 12f, impact.drop
  cutout subject outline white 6px glow
  expect cuts_on_beat >= 90%
```

## Roadmap

| Milestone | What it delivers | State |
|---|---|---|
| 0 | Repo, plugin skeleton, design spec, research | done |
| 1 | Language core, engine core, preview, export, editor v0 | next |
| 2 | Music sync, draft solver, phonk/AMV effect kit | planned |
| 3 | Sound environment | planned |
| 4 | Cutouts, slow motion, depth, 2.5D camera | planned |
| 5 | Oversight: notes, locks, pause, history | planned |
| 6 | Style presets, reference-edit extraction, more effects | planned |
| 7 | Self-review, skills, docs, Beta 1 release | planned |

## Repository layout

```
.claude-plugin/marketplace.json   marketplace entry for this repo
plugin/                           the Claude Code plugin (manifest, skills, later: hooks, MCP server)
packages/                         TypeScript: lang, engine, media, editor, mcp
py/                               Python sidecar: analysis, ML, draft solver, sound, review
docs/superpowers/specs/           the design spec
docs/research/                    20 research reports behind the design
examples/                         demo projects (generated media only)
```

## Requirements (for development)

- Windows 11 (first supported platform), Node 22+, Python 3.12
- A GPU that Chromium can use for WebGL2 (integrated graphics are fine)

## Installing the plugin

Not useful until Milestone 1 lands. When it does:

```
/plugin marketplace add bobblyionized/videoscript
/plugin install videoscript@videoscript
```

## Design and research

- [Design spec](docs/superpowers/specs/2026-12-20-videoscript-design.md)
- [Research index](docs/research/README.md)

## License

MIT. See [LICENSE](LICENSE).
