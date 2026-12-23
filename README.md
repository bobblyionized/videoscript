# Videoscript

A Claude Code plugin that lets Claude make **motion graphics** by writing **Videoscript**, a small language made for it.

You describe a piece, or point at a reference video. Claude writes a `.vs` script, renders a sketched storyboard for you to react to, animates it, designs the sound, reviews its own draft, and shows it in a localhost editor where you can watch it work and leave notes.

> **Status: pre-release, second milestone.** The language, the GPU engine, text animation, layouts, effects, transitions, the storyboard, the live editor and the MP4 export work. Designed sound, video clips and notes in the editor are still to come. See [Roadmap](#roadmap) and [docs/STATUS.md](docs/STATUS.md).

## What works today

- **A readable language.** Shapes, text, images and groups, placed in 3D space, animated with named easings and springs, seen through a camera. `vs check` answers in a moment and offers fixes.
- **Type that moves.** By the letter, the word or the line: ready-made entrances and exits, typing, decoding, counting, or a move of your own for each. Lines run under words, and boxes go round them.
- **Layouts that place themselves.** Rows, stacks, grids and rings, panels that fit what is in them, things pinned to a corner.
- **A look of its own.** Glow, halftone, duotone, threshold, grit, echoes and reflections; stripes, dots, rings and paper as paints; drawings from SVG files whose lines draw themselves; masks, depth of field, motion blur.
- **From scene to scene.** A cut, or one of seven transitions: a scramble of torn rows, a wipe, a glow, a zoom, blocks of colour, a blur, a fade. The camera flies from one thing to the next by their names.
- **Storyboard first.** Before anything moves, the real engine draws a sketched storyboard from the script, so the layout can be fixed while it is cheap.
- **One engine for preview and export.** What you watch is what gets exported, motion blur included, and an edit draws only the two-second parts it touched.
- **Tools that let Claude see.** An edit is saved only if the script still compiles, and comes back as pictures of the frames it changed, half a second later and without a render.
- **An editor to watch in.** A page on your own machine shows the piece, its timeline and its storyboard, and follows every save. A save with a mistake in it keeps the last good picture and lists what is wrong.
- **A finished file.** `vs render` makes an MP4 with your music, without anyone opening the editor: all of it, a part, or a quick draft.

- **A guide that teaches a craft, not only a syntax.** For each of four families of motion graphics it has the plan of a piece, its numbers, a whole small one to start from, and what usually goes wrong.

Four pieces made with it, each after another of the [reference videos](docs/research/references/README.md) that set the bar:

| Piece | What it is |
|---|---|
| [`cards`](examples/cards) | a product without a cut: a mark, a word, a yo-yo, its card, its five colours, and the mark again |
| [`type`](examples/type) | type in space: a camera runs from word to word, and twelve noisy things fall silent |
| [`scramble`](examples/scramble) | a collage in four posters about a pear that is ripe for ten minutes |
| [`pop`](examples/pop) | flat figures in loud colours, on the beat: a cat that is awake at three in the morning |

## What Beta 1 adds

- **Designed sound.** Sound effects are synthesized from layers and anchored to the motion they belong to.
- **Reference breakdown.** Claude can take a reference video apart into techniques and build an original piece at the same level. The first baseline is five motion design posts, [broken down here](docs/research/references/README.md).
- **A self-review.** Every draft is checked for hierarchy, easing, timing, readability and sound sync before you see it.
- **More to make things with:** video layers, subject cutouts and music-synced edits.
- **A say in it:** notes on a moment or a panel, locks, a pause button, history.

A taste of the language: a disc springs in, and stretches into a card right through the cut to the next scene.

```
project "first-light" 1080x1920 @60
palette ink #16181d, paper #eceae4, sun #ffb52e
tempo 120
bg paper

rect 560 560 radius 280 at open.start+6f:  #disc
  fill sun
  scale 0% -> 100% ease spring.stiff over 40f
  size 560px 560px -> 860px 1180px ease pro over 40f at offer.start-20f
  radius 280px -> 72px ease pro over 40f at offer.start-20f

scene open for 1bar intent "one warm shape":
  note "the disc springs in and settles"
  zoom 100% -> 104% ease soft

scene offer for 1bar intent "the disc opens into a card that carries the promise":
  note "the words rise once the card has landed, and a line runs under the last one"
  text "Wake up to the sun.":  #promise
    size 76px
    color ink
    in rise by word stagger 4f at 16f
  line under promise.5 10px:
    stroke ink 6px
    in draw 14f at 44f
```

## Roadmap

| Milestone | What it delivers | State |
|---|---|---|
| 0 | Repo, plugin skeleton, design, research | done |
| 1 | Language core, graphics engine, storyboard, editor v0, export | done |
| 2 | Motion toolkit: text animation, effects, layout helpers, transitions | in progress |
| 3 | Sound environment | planned |
| 4 | Video layers, cutouts, music sync | planned |
| 5 | Oversight: notes, locks, pause, history | planned |
| 6 | Style packs and reference breakdown | planned |
| 7 | Self-review, skills, docs, Beta 1 release | planned |

## Repository layout

```
.claude-plugin/marketplace.json   marketplace entry for this repo
plugin/                           the Claude Code plugin (manifest, skill, setup script, and packed: the tools, the command, the editor)
packages/                         TypeScript: lang, engine, media, editor, mcp
docs/STATUS.md                    where the build is right now
docs/superpowers/specs/           the design spec
docs/research/                    research reports and the baseline reference breakdown
examples/                         finished pieces to learn from and to start with, all of them drawn in code
```

## Requirements

- Windows 11 (the first supported platform) and Node 22 or newer
- Microsoft Edge or Google Chrome, and a GPU they can use; integrated graphics are fine
- About 420 MB for FFmpeg and a browser driver, which the setup script downloads into the plugin's data folder when you first need them

## Using the plugin

```
/plugin marketplace add bobblyionized/videoscript
/plugin install videoscript@videoscript
```

Then ask Claude for a piece: "Make an eight-second vertical animation for a kitchen timer called Otto." Claude shows you a storyboard, waits for your go, animates it and hands you an MP4.

## Working on it

```
npm install
npm run setup          # FFmpeg, Python and the browser driver, into .vsdata
npm run build
npm run demo           # the demo piece in the editor
npm test               # unit and end-to-end tests
npm run test:browser   # tests on the real GPU, in Edge
npm run typecheck      # the types in the tests, which the build leaves out
npm run bundle         # plugin/dist, which is committed: run it when a milestone is done
```

## Design and research

- [Design spec](docs/superpowers/specs/2026-12-20-videoscript-design.md)
- [Research index](docs/research/README.md)

## License

MIT. See [LICENSE](LICENSE).
