# Halo One

A ten-second product piece, 1080x1920 at 60 fps, for a lamp that does not exist. Everything in it is drawn by [`cards.vs`](cards.vs) from shapes and text. There are no image files, and the name, the mark and the lettering were made for this example.

```
npm run demo
```

makes the click track the piece is cut to (`assets/`, generated and never committed) and serves the piece to the editor at the address it prints. Then, from another terminal:

```
node packages/media/dist/cli.js check examples/m1-cards/cards.vs
node packages/media/dist/cli.js board examples/m1-cards/cards.vs
```

## The idea

A point of light becomes a sun on a horizon, and the sun turns out to be a lamp. It is tried at dawn, noon and dusk, and a button that says "Good night" switches everything off, back to the point it began with. So the piece loops.

At 120 BPM a beat is 30 frames and a scene is one bar.

| Scene | What happens | On the beat |
|---|---|---|
| `mark` | One point bursts into twelve, which spin out, fall back in and fuse into a ring. A bar comes up from below. | 3: the ring closes. 4: the bar knocks it into place. |
| `word` | Daylight floods out of the ring. The letters rise, and the camera eases in 6%. | 1: the light. 3: a drop of the sun lands as the "o". |
| `card` | A card opens from behind the ring at 28 degrees and swings flat. The bar becomes the lamp's base. | 3: the light has run once round the lamp and catches. |
| `colors` | The card grows tall. A swatch grows into the whole card, three times. | 2, 3, 4: dawn, noon, dusk. |
| `layout` | The card widens into a page and its colour shrinks into the picture. | 3: the button is pressed. 4: the daylight has closed to a point. |

## How it is put together

- **What outlives a cut is written outside the scenes.** The daylight, the card, its colours and the lamp are top-level elements timed from `card.start`, `colors.start` and so on. One eased move can then run straight through a cut and be at its fastest on it. A scene holds only what belongs to it.
- **The order in the file is the order in depth.** The card comes before the scenes and the lamp after them, so captions, swatches and the page lie between the two.
- **The letters rise from behind a plate** in the colour of the background, because this version of the language has no clipping.
- **`blur off`** is set where a `size` changes fast. Motion blur currently smears a growing box to one side; growing with `scale` does not have the problem.

Five palette colours (white is the language's own), one type family, no linear easing.
