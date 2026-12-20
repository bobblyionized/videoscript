# Videoscript

A Claude Code plugin that lets Claude make **motion graphics** by writing **Videoscript**, a small language made for it.

You describe a piece, or point at a reference video. Claude writes a `.vs` script, renders a sketched storyboard for you to react to, animates it, designs the sound, reviews its own draft, and shows it in a localhost editor where you can watch it work and leave notes.

> **Status: pre-release.** Videoscript Beta 1 is being built milestone by milestone. Today the repo holds the design, the research, and the project skeleton. Nothing renders yet. See [Roadmap](#roadmap) and [docs/STATUS.md](docs/STATUS.md).

## What it will do in Beta 1

- **A readable language.** Shapes, text, images and groups, placed in 3D space, animated with named easings and springs, seen through a camera.
- **Storyboard first.** Before anything moves, the real engine draws a sketched storyboard from the script, so the layout can be fixed while it is cheap.
- **One engine for preview and export.** What you watch is what gets exported, and an edit re-renders only the parts it touched.
- **Designed sound.** Sound effects are synthesized from layers and anchored to the motion they belong to.
- **Reference breakdown.** Claude can take a reference video apart into techniques and build an original piece at the same level. The first baseline is five motion design posts, [broken down here](docs/research/references/README.md).
- **A self-review.** Every draft is checked for hierarchy, easing, timing, readability and sound sync before you see it.
- **Later in Beta 1:** video layers, subject cutouts and music-synced edits.

A taste of the language:

```
scene card for 3s intent "product lands in a card, card settles":
  group:  #card
    pos 50% 50%
    tilt 0deg 28deg -> 0deg 0deg ease spring.default over 36f
    rect 760 940 radius 72:
      fill #ffffff
      shadow #00000033 60px 0px 24px
    text "Halo One":
      font "Inter"
      size 3.4%
      pos 0px 300px
  zoom 100% -> 106% ease soft
```

## Roadmap

| Milestone | What it delivers | State |
|---|---|---|
| 0 | Repo, plugin skeleton, design, research | done |
| 1 | Language core, graphics engine, storyboard, editor v0, export | in progress |
| 2 | Motion toolkit: text animation, effects, layout helpers, transitions | planned |
| 3 | Sound environment | planned |
| 4 | Video layers, cutouts, music sync | planned |
| 5 | Oversight: notes, locks, pause, history | planned |
| 6 | Style packs and reference breakdown | planned |
| 7 | Self-review, skills, docs, Beta 1 release | planned |

## Repository layout

```
.claude-plugin/marketplace.json   marketplace entry for this repo
plugin/                           the Claude Code plugin (manifest, skills, later: hooks, MCP server)
packages/                         TypeScript: lang, engine, media, editor, mcp
py/                               Python sidecar: analysis, ML, draft solver, sound, review
docs/STATUS.md                    where the build is right now
docs/superpowers/specs/           the design spec
docs/research/                    research reports and the baseline reference breakdown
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
