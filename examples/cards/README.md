# Loop

A product piece of nine and a half seconds, 1080x1920 at 60 fps, for a yo-yo that does not exist. One background, no cut: everything is made of what was there before it, and the last frame leads into the first.

```
node packages/media/dist/cli.js board examples/cards/cards.vs
node packages/media/dist/cli.js render examples/cards/cards.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | A mark grows. While it still does, ten dots run out around it and come back | `ring` with a `radius` and a `turn` that move |
| 0.55 s | It is the first o of a word: the other letters fly in, each from a side of its own, and then it eats them | one `each` with a place and a side for every letter; on the way back `pos … -> mark`, by its name |
| 1.25 s | A string lands on it and pushes it down a little. It swells, the light falls on it, and as it turns it is a toy with a body | the toy lies there flat, in the paint of the mark; the paint fades while the discs behind it spread in depth |
| 1.8 s | It is thrown, passes the end of its string, trembles there while it sleeps, and climbs back | `depart` down, `arrive` up. How its face goes round and how much string is still wound on its axle are a `def` each that the part is given |
| 2.5 s | A card grows out from behind it and rocks on the same string | a loose `spring` about the point where the string crosses the card's upper edge |
| 3.6 s | The card grows tall and takes the string over. Five colours, each with a turn and a small drop | the string is longer than it looks and stands under a `mask`, whose edge comes down while the card's comes up. A `palette` changes on the frame on which the toy is seen edge on; each new tint rises behind it under a `mask` with a soft edge |
| 6.2 s | It widens into a shop page | a `size` that moves; lines that come from behind the card's edge |
| 7.1 s | The toy falls out of the page onto the floor of its first throw, pulls at the page, changes its colour down there, and comes back | the same moves as the first time, a jolt for the group that holds page and toy, and `reflect` for the floor |
| 8.4 s | All of it folds to the point it came from | the page leaves first, then the toy moves, then the card closes around it |

There is one toy and one string from the first turn to the last, in front of the card and not inside it, so nothing ever has to take its place.

Nothing in it stops. Under the quick turns goes a slow one, in a group of its own, so that the two add up and no turn ever lands. It always goes the way that brings the face round to the viewer, and starts again in the middle of a quick turn, where nobody sees it. String and toy sway about the string's upper end, and the card comes nearer by a hair.

The toy is in [toy.vs](toy.vs): two halves of 24 discs each, one behind the other in depth, on a steel axle with six turns of string, which get thinner as it falls. From the side a disc is as good as nothing, so every part also has the outline it has from there, behind the discs.

In the background red, green and blue fall by the same amount from top to bottom. A video keeps its colours in coarser steps than its brightness, and where one channel falls faster than the others these steps show as bands.

It was made as a study of the fifth of the project's [references](../../docs/research/references/README.md): not of what that one shows, but of how each thing in it turns into the next.
