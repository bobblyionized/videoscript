# Three in the morning

A fifteen-second piece in flat colours, 1440x1080 at 24 fps, about a cat that is awake when nobody else is. It screams, its owner guesses why, and the bowl is full, except in the middle. The tempo is 160: a beat has nine frames, and what changes, changes on a third of one. The last frame leads into the first, so it runs in a loop.

Words and figures never want the same place. A word stands on the calmest thing in the picture, or in a gap that the figures leave for it: on a chest, in an open mouth, between two noses.

```
node packages/media/dist/cli.js board examples/pop/pop.vs
node packages/media/dist/cli.js render examples/pop/pop.vs
```

| From | What happens | How it is written |
|---|---|---|
| 0 s | One drawing in four sets of colours, 0.13 to 0.25 s each. The first word stands on the black cat | colours with names for what they do (`back ring cat rim eye word`), and `palette back tang, ring sun … at 9f` |
| 0.75 s | The next drawing comes over it with a torn edge | a path as a `mask` that moves across in three frames, its edge made ragged by `wobble`, and the same path in white a little ahead of it |
| 0.9 s | Cat and copy change places: black before white, white before black | a hard `shadow rim` on the group, and a palette that swaps the two |
| 1.9 s | A word more than half as wide as the frame. It goes behind the cat's chest, and three frames later the cat is only a tinted pane | `in focus by letter`; the cat's `opacity` steps to 60%, and the word is there a second time, over it |
| 2.5 s | The picture before, once more, for three frames and without its words | a scene of its own that uses the same part |
| 2.6 s | The word is in the mouth. Then the mouth is larger than the frame, then the cat is far away and the word fills it | the text in the colour of the fur, inside the group of the cat; single values with `at`: steps, not moves |
| 3.4 s | Its shadow steps out from behind it. The word before is still there, out of focus, so that the two are read as one question. In the last two frames the first two cats of the next picture lean in | a `shadow` whose offset grows from nothing to 70px; a `blur` and a smaller copy of the word; the same part as in the next scene, at the same place |
| 4.1 s | A lane of ten, five on each side. The camera rushes down it to the last two, who stand nose to nose, and the word comes out of their mouths, from the middle outwards | pairs at depths of up to 5900px and one `look` that comes from 7200px away and holds there for the first frame; `each letter stagger 2f from center` |
| 4.9 s | The same two in other colours. They go apart like a curtain and leave the word, and the question goes on it, one mark every three frames | the word behind them in white, and again in dark with the two as its `mask`; texts that last `for 3f` |
| 5.6 s | The marks fly past the camera, one on each side of the face. Then a poster: nothing is cut for a second, things drift, the nearer the faster | the same text, `fixed on`, which grows from 112% to 900% around the gap between two marks; `look` goes across layers from 2400px behind the cat to 640px before it |
| 6.8 s | The next poster: one eye and one fish, in six palettes. The eye opens, and the fish is in it. In the last one stands the outline of what comes next | `palette … at 3f`, and so on; the pupil of the same head, 480% large; a part in which only the face and the rays of the fins are lit |
| 8.3 s | One place, and another thing in it every half beat, two for each word, each a print in one colour. The paper on the wall goes with the word | things drawn in greys, then `halftone`, `gradientmap ink, tone` and a hard shadow; `each what, size in facing 125%, bones 122% … stagger 0.5b for 0.5b` |
| 9.4 s | A second and a half of rest. The cat puts its nose into a bowl that is heaped all around, and throws a piece off it. Then the bowl turns up, until one looks into it from above | one slow move of the camera, rings whose `phase` moves; the hop is two groups: the way across is `linear`, the way up and down `toss` and `fall`. The bowl knows the angle from which it is seen: heights go with its `cos`, depths with its `sin`, and six rings of small pieces lie on it, with `rand` for how each of them lies |
| 10.9 s | The same bowl in the same place, four times, each time nearer: one can see the bottom. A black cat and a white one stay before it, and the words on the black chest | sizes from 82% to 340%, and the larger the thing, the finer its print; pupils that go from 16 to 36 wide |
| 12 s | How the cat sees it: the fish grows out of the one at the bottom of the bowl, and out of reach | the same place and the same size on both sides of the cut, with `hold 1f`; a dry brush of 34 thin lines; the camera's `roll` goes back to level |
| 13.1 s | The paw that reached for the fish is the first of eleven. The others open from it like a fan, each a little too far and back, and the cat ducks at every pair. The last set of colours is a print | a loop over a list of places and sides, each arm from the place of its neighbour with `arriveSoft`, back with `soft`, and a `sway` for the rest; `zindex (0 - $i)`; every second one is filled with `dots` in two colours that are the same until the print |
| 14.8 s | The first picture comes back in slanting strips | the first drawing masked by `stripes` whose width goes from 0% to 100% |

`cats.vs` has the figures: sitting, from near, screaming, screaming from the side, leaning over something, starved, and a paw. Each is one flat colour that whoever uses it can choose. `things.vs` has what a cat might want, in greys, with `print`, the style that makes ink and paper of them, the bowl that can be turned, the paper for the wall and the dry brush.

It was made as a study of the fourth of the project's [references](../../docs/research/references/README.md): not of what that one shows, but of how one picture turns into the next and what comes after it.
