# Loop

A nine-second product piece, 1080x1920 at 60 fps, for a yo-yo that does not exist. One background, no cut: everything is made of what was there before it, and the last frame leads into the first.

```
node packages/media/dist/cli.js board examples/cards/cards.vs
node packages/media/dist/cli.js render examples/cards/cards.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | A mark grows. While it still does, ten dots run out around it and come back | `ring` with a `radius` and a `turn` that move |
| 0.55 s | It is the first o of a word: the other letters fly in, each from a side of its own, and then it eats them | one `each` with a place and a side for every letter; on the way back `pos … -> mark`, by its name |
| 1.3 s | It turns edge on, and what opens on the other side is a toy with a body | a `tilt` that one element begins and another ends; two halves of 18 discs each, flat at first, that swell and spring apart |
| 1.8 s | It is thrown, sleeps at the end of its string and climbs back | `depart` down, `arrive` up. How its dots go round is a `def` of its own that the part is given |
| 2.45 s | A card grows out of it and rocks | a `panel` and a loose `spring` |
| 3.5 s | The card grows tall. Five colours, each with a turn and a small drop | one `palette` that changes while the toy is seen edge on, so everything changes at once |
| 6.05 s | It widens into a shop page. The toy falls out of it, pulls at it, and comes back in the first colour | a `size` that moves; lines that come from behind the card's edge |
| 7.75 s | All of it folds to the point it came from | the page leaves first, then the toy moves, then the card closes around it |

Nothing in it fades where it could move. Where two things take each other's place, one is turned until it is as thin as a line, and the other goes on from there.

It was made as a study of the fifth of the project's [references](../../docs/research/references/README.md): not of what that one shows, but of how each thing in it turns into the next.
