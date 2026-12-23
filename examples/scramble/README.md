# Ten good minutes

A poster piece of eight seconds, 1080x1350 at 24 fps, about a pear, which is ripe for ten minutes. The pear is the letter O on four posters: NOT YET, NOW, TOO LATE, SOON. An orange sticker says how long it still has. The last frame is the first one, so it runs in a loop.

```
node packages/media/dist/cli.js board examples/scramble/scramble.vs
node packages/media/dist/cli.js render examples/scramble/scramble.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | Close on one word, and in six frames, out of focus, back to a wall of three | `look` and `zoom` with `pro`; a `blur` that comes, holds and goes |
| 0.1 s | Stickers turn in from edge on. A dark box types their figures, one at a time | `tilt … -> 0deg 0deg ease linear over 4f`, for a turn of so few frames has no time for a curve; then `in uncover ink 2f by letter stagger 2f` |
| 0.2 s | The sun goes over the wall in broad stripes, fast and then slowly | a `stripes` paint whose `angle` and `phase` move |
| 0.7 s | One pear after the other rocks, each another way | a group that turns about its foot: over, a third as far back, home |
| 1.4 s | The old poster, three bars and the new poster go by as one strip | `transition scramble` with three colours |
| 2 s | Only the pear. Then a word behind it, the same word in outlines, a grid | things that are there from one frame to the next; `in draw` |
| 2.1 s | Ten minutes go by in a second. The pear fills out and leans over meanwhile, and the light goes across its belly | `text "{:}"` with `count 600 -> 0`; a `scale` and a `rotate` that take as long |
| 2.3 s | The picture turns into a print: dots grow out of its shade | a shade in a group with `halftone` and `blend multiply`, masked by the pear |
| 2.9 s | Time is up, with a knock that goes through pear and sticker. The dots swell until they run together in brown spots | `ease arrive over 2f -> 100% ease spring.stiff`; black blobs under the same `halftone`, and a `gradientmap` that goes over into a dull one |
| 3.3 s | One colour fills the frame, and only then the next poster comes | a scramble with the same colour seven times among its bars |
| 4.2 s | Two pears stand there for a moment, and give in, one after the other | one group is squashed with `depart`, a little too far; two drawings change places on the last frame of the fall, when nobody can see it |
| 4.3 s | Their stems go limp | four short curves, each in a group that hangs on the one before it |
| 4.5 s | Two flies, and one comes down | a thing at the end of an arm that turns, on another arm; `motionblur off` on all of it, for a cut-out is crisp however fast it goes; `echo` leaves the dots |
| 5.4 s | The next poster falls | `scramble 90deg` |
| 5.9 s | Four colours, and then the word is set, one letter after the other. Two of the letters are pips | `at (13f + $i * 2f)`; everything else waits until that has been read |
| 6.3 s | A pip splits, sprouts and lifts the S like a lid | the stem between the back of the pip and its front, whose crack is a `mask … invert`; the panels lean with `spring.stiff` |
| 7.3 s | The years are over | `count 7 -> 0`, and the last scramble comes on zero |
| 7.4 s | Back to the first picture, from the other side | a scene that holds it, reached by a `scramble 0deg` |

`pear.vs` has the drawings: the pear in three shapes, what is printed on it, a fly, a leaf, a pip and how that comes up. They are greys only. A `gradientmap` where they are used gives them their colours, or `halftone` turns them into print.

It was made as a study of the first of the project's [references](../../docs/research/references/README.md): not of what that one shows, but of how one picture turns into the next and what comes after it.
