# Sound design (Milestone 3)

This file fills in section 5, "Sound environment", of `2026-12-20-videoscript-design.md`: how a piece gets its sound, the syntax, and the data the parts share. Where the two differ, this file is newer and wins.

It is argued from four things. The owner's judgement of earlier attempts ("AI slop"). The two research reports (`docs/research/round1/08` and `round2/08`). Three papers read for this design: how things that swing through air sound (Selfridge, Moffat and Reiss 2017), what tells a listener which material was struck (Klatzky, Pai and Krotkov 2000), and how many small events make one sound (Cook's PhISEM). And a throwaway test: the ten-second lamp piece of Milestone 1 was given 65 sounds that take their moment, force, place and pitch from its own timeline. All of it was made in under four seconds, in plain JavaScript.

## What makes sound slop, and what stands against it

| What gives it away | What this design does |
|---|---|
| A stock whoosh pasted on every move | A moving sound is driven by the speed, place and size of the thing on the screen, frame by frame |
| Hits that are nearly on time | A hit is placed by the motion itself, at the moment the thing lands |
| Every sound from another world | One room, one key and a small set of materials for the whole piece |
| The same sample again and again | Each blow is struck anew: another place, another force, never the same twice |
| All of it equally loud | Each sound has a role with a level of its own; soft landings are soft |
| Bare beeps and hiss | Things are struck, rubbed, torn and blown: models of bodies, not oscillators with an envelope |
| A sound on everything | No sound is added by itself. What has none, and what has too many, is listed for Claude to judge |
| Gone on a phone | Every sound is also measured the way a phone plays it |

Claude cannot hear. So nothing here depends on Claude's ear: levels are measured, tuning cannot go wrong, and everything that is heard can also be seen (section 8). The last word is the owner's (section 9).

## 1. The engine

A new package, `packages/sound`: plain TypeScript without Node or browser calls. It runs in Node for the export and in a Worker for the preview, so both hear the same samples.

This replaces the Python kernel of the overall spec, which was Claude's call and not the owner's. A second engine for the preview, a large install on first use and a process to keep alive would buy speed that is not needed: in the test one sound took between 2 and 130 ms. Python stays for Milestone 4, where the models need it.

- 48 kHz, stereo, 32-bit float. All chance is seeded. The same input gives the same bytes.
- `music` is decoded by FFmpeg on the server side for both, so preview and export also mix the same music.
- **Budget on the owner's laptop:** one sound under 100 ms; a minute with 200 cues in under 5 s the first time; after one changed cue, under 0.4 s. A cue is kept under the hash of what it is made from, and the room is worked out in blocks, of which only the changed ones are done again.

## 2. Voices

A voice is one source of sound. There are seven, and everything else is made of them.

| Voice | What it is | Driven by |
|---|---|---|
| `strike MATERIAL [SHAPE]` | a body that is hit: a sum of its modes, set off by a contact that is short for hard things and long for soft ones | a moment |
| `rub MATERIAL` | one thing drawn over another: a hiss with the grain of paper, a line of a pen, or the singing of glass, metal and strings | speed |
| `air` | wind round something that moves | speed |
| `grains MATERIAL` | very many tiny blows at random times: paper, gravel, sparks, a zip | speed or a rate |
| `tone WAVE` | a sine, triangle, saw or pulse whose pitch and level follow chains | its own chains |
| `noise COLOR` | white, pink or brown noise through a band that moves | its own chains |
| `file "PATH"` | a sound file of the owner's | a moment |

**Struck.** What a thing is made of is heard mostly from how fast it dies, not from its pitch. The time to 1/e of a mode of frequency `f` is `tau / f`, and `tau` belongs to the material. Klatzky and her colleagues found the values at which half of all listeners name a material: about 3 for rubber and wood, 126 for glass, 447 for steel. The first setting, to be tuned with the library:

| | rubber | wood | plastic | stone | glass | metal |
|---|---|---|---|---|---|---|
| `tau` | 3 | 9 | 17 | 34 | 170 | 520 |
| contact, soft to hard | 14 to 1.4 ms | 3.2 to 0.4 ms | 1.9 to 0.25 ms | 0.8 to 0.15 ms | 0.7 to 0.14 ms | 0.8 to 0.15 ms |

A tuned bar (a marimba, a celesta) is freed from what a plain one does and rings longer: `ring` multiplies `tau`. The shape says where the modes lie, as ratios to the lowest: `bar` 1, 2.757, 5.404, 8.933, 13.34; `tuned` 1, 3.95, 9.4; `cup` n(n²−1)/√(n²+1) from n = 2, which is 1, 2.83, 5.42, 8.77; `plate` m² + (1.37 n)²; `skin` 1, 1.593, 2.136, 2.295, 2.653, 2.917; `string` 1, 2, 3 … a little sharp. Where it is struck decides how loud each mode is.

**Air.** The band lies at `0.2 v / d`: speed over thickness. The loudness of its tone goes with the third power of the speed and that of the wake behind it with the fourth, as amplitudes, which is why a slow thing is silent and a fast one is not merely louder but brighter. It is made of five strands of noise whose pitch and level each wander by themselves; a single filtered noise is what a cheap whoosh is.

**Three rules the test taught.** Every voice ends in silence: a tone that is cut off clicks. A grain has no constant part: thousands of them that start upwards add up to a push of the loudspeaker below 60 Hz. And tones are made without aliasing (PolyBLEP), saturation at four times the rate.

## 3. A sound

```
sound latch(note = 0):
  strike wood plate:
    pitch note
    hard 70%
  strike metal bar at 4ms:
    pitch (note + 5)
    level -12db
  air:
    level -8db

sound click = "assets/my-click.wav"
```

- **`sound NAME[(PARAM = DEFAULT, …)]:`** stands at the top level. Each line in it is a voice. A voice is written like an element: a header, then a block of its properties. All that Milestone 2 has for values works in it: chains, easings, brackets, `rand`, `repeat`, `each`, `$i`.
- **`sound NAME = "PATH"`** names a file of the owner's: WAV, FLAC, MP3, OGG, M4A. It can also be a voice inside a sound: `file "assets/tail.wav"`.
- **Every sound has a run and a hit.** The run is the time in which something moves, the hit is the moment it arrives. `strike` and `file` sit at the hit, `air`, `rub`, `grains`, `tone` and `noise` fill the run. `at start`, `at hit`, `at hit+30ms`, `for D` and `until T` on a voice say otherwise. A sound that only strikes has no run.

Properties of a voice:

| Property | What it is |
|---|---|
| `pitch P` | a step of the key (`0`, `4`, `-3`), or `220hz`. Several steps make a chord: `pitch 0 2 4`, and `strum 12ms` breaks it |
| `level L` | `-6db`, or a chain in percent for a voice with a run |
| `hard P` · `ring N` | how hard the two touch; how much longer or shorter it rings |
| `size N` | for `air`: how thick the thing is. Taken from the screen unless it is given |
| `rate N` | grains a second |
| `band F [WIDTH]` | the band of a `noise`; `lowcut F` and `highcut F` cut any voice |
| `drive DB` | saturation, which also carries a low sound on a phone |
| `room P` | how much of it goes into the room; 100% is the piece's own share |
| `pan P` | -100% to 100%. Taken from the screen unless it is given |

New units: `hz`, `khz`, and `st` for semitones.

**The built-in sounds are written in this language too** and lie in the plugin as one file. `vs explain knock` prints how it is made, so Claude can take it over and change it. A `sound` of the same name in the script wins over the built-in one.

## 4. Cues

```
rect 300 52:  #bar
  pos 50% 120% -> 50% 60% ease m3Exit over 18f
  sfx knock on pos

text "Halo One":
  in rise by letter stagger 2f
  sfx tick(note=$i) on in

scene two for 2s:
  transition scramble 32f
  sfx shuffle on transition
  look title.1 -> title.2 over 30f
  sfx whoosh on look
  sfx boom at 1s
```

**`sfx NAME[(ARGS)] [on MOTION] [at T] [for D | until T] [every D] [times N] [gain DB] [pan P] [force P]`**

- **`on MOTION`** ties the cue to a motion of the element it stands in, or of the scene: a property (`pos`, `scale`, `size`, `rotate`, `tilt`, `opacity`, `trim`, `radius`, `turn`, any that has a chain), a ready-made move (`in`, `out`, `type`, `decode`, `count`), an effect that is drawn again (`scramble`), the camera (`look`, `zoom`, `orbit`, `roll`, `dof`), `flash`, `palette` or `transition`. From outside, the element is named: `on lamp.pos`.
- When the property moves more than once, the cue says which: `on scale.2`, or `on each scale` for all. Leaving it open is an error that lists the moves with their times. A chain that repeats (`every`, `loop`) sounds each time.
- **Units.** On a text with units there is one hit for each, and `$i`, `$n` and `$t` are the unit's. The same holds in `repeat`, `each` and `every`.
- `at` shifts a cue that has a motion (`sfx tick on pos at hit-1f`) and places one that has none (`sfx boom at 1s`, which is its start; without a run that is also its hit).
- A cue whose element or scene is over before its tail is keeps its tail. Sound does not stop at a cut.

**The run and the hit of a motion**

- The run lasts from the start of the move to its hit.
- **The hit is where the move has gone 97% of its way for the first time**, whatever its easing. For `depart` that is the end, for `pro` after 80% of the time, for `arrive` after half of it, for a springy one just before it first swings over. `bounce` hits each time it touches, each time more softly.
- `count`, `decode` and `scramble` hit whenever the picture changes, `flash` and `palette` when they set in, `transition` at its middle for those that hide the change (`glow`, `blocks`, `zoom`) and at its end for the others.
- What is read off the screen along the run: the **speed** (the mean over the middle and the corners of what is seen, in picture heights a second, so growing and turning count), the **place** and the **size**.

**What follows from it, unless the cue says otherwise**

| From the picture | In the sound |
|---|---|
| Speed along the run | pitch and level of `air`, level and grain of `rub`, rate of `grains` |
| Speed just before the hit, over the last tenth of the way | the force: `√(v / 2)`, between 25% and 100%. It sets level (9 dB from the softest to the hardest) and brightness |
| Size on the screen | large things sound lower in `air`, and up to 3 dB louder |
| Place on the screen | pan, up to 70% to a side, by level only. A delay between the ears would make holes in the sound of a phone |
| Distance to the camera | less level, more room |

**Many at once.** Two hits of one line closer than 40 ms melt into a buzz. Those that would are left out, and the others keep their notes.

**No two alike.** Each cue has a seed from the piece's `seed`, its statement and its number. It moves the place of the strike, the detuning of the modes above the first, the decay (±15%) and the level (±1 dB). The pitch stays in tune.

## 5. The piece's own world

Top-level lines, each at most once:

- **`key D minor`**: the notes that steps count in. `major`, `minor`, `dorian`, `lydian`, `pentatonic`, `minor pentatonic`. The default is D pentatonic, in which nothing clashes. Step 0 is the key's note nearest to 294 Hz.
- **`room NAME [SHARE]`**: `none`, `booth`, `studio` (the default, 15%), `hall`, `plate`, `cave`. A room is worked out, not recorded: the first reflections of a box and a tail whose high end dies sooner. All cues share it.
- **`duck DB`**: how far the music goes down under a hit with the role `impact`; 3 dB by default, half of it for `accent`. 5 ms down, 200 ms up.

A bed needs nothing new. The library has a few instruments (`pad`, `bass`, `kick`, `hat`, `shaker`, `pluck`), and `every`, `each` and `repeat` already give them a rhythm:

```
sfx pad(0, 2, 4) for 2 bars
sfx kick every 1b
each n in 0, 4, 2, 5 stagger 0.5b:
  sfx pluck(note=n)
```

Patterns as text (`"x ~ x"`) come with the music analysis in Milestone 4, as planned.

## 6. Levels

Each sound has a role, and a role has a level: the loudness of its loudest 200 ms, K-weighted as in BS.1770. A sound is brought to it before force, size and `gain` act.

| Role | Level | Sounds |
|---|---|---|
| `impact` | −15 LUFS | a boom, a slam: at most a few in a piece |
| `accent` | −20 | a knock, a glass, a pop, a chord |
| `move` | −25 | air, sweeps, slides, tears |
| `detail` | −32 | ticks, letters, keys |
| `bed` | −27 | pads, hums, instruments |

`role NAME` in a `sound` sets it; the default is `accent` with a strike and `move` without. The levels are the ones that worked in the test, and they are set once more by the owner's ear at the end of the milestone.

- Music sits at −16 LUFS before `gain`.
- The master holds the true peak below −1 dBTP with a limiter that looks 3 ms ahead. A piece with music is brought to −14 LUFS. One without is left as loud as its sounds are: lifting a few ticks to −14 would only make them shout.
- Below 120 Hz everything is mono.

## 7. The library

About thirty, each for something the references do. The names say what one hears, not what it is for.

| | |
|---|---|
| Hits | `knock` `thud` `boom` `slam` `tap` `click` `pop` `snap` `glass` `chime` `pluck` |
| Moves | `swish` `whoosh` `sweep` `slide` `flap` `rip` `shuffle` `pen` `suck` `riser` `fall` |
| Details | `tick` `key` `digit` `glitch` `shutter` `spark` |
| Tones | `pad` `hum` `sing` `bass` `kick` `hat` `shaker` |

What the references need of them:

| Reference | Motion | Sound |
|---|---|---|
| R5 | letters fly in; a ring of dots opens and closes; a card grows and rocks; five colours in a row; a product turns | `swish` with a `tick` per letter; `spark`; `knock` with `glass`; `chime`, a step higher each time; `sing` |
| R2, R3 | words on the beat; a block slides off a word; a typed line; the camera goes from word to word; strokes; the light closes | `tap`; `slide`; `key`; `sweep`; `pen`; `fall` |
| R1 | rows of a picture slide; bars in steps; the next scene comes through | `shuffle` and `glitch`; `tick`; `rip` |
| R4 | one drawing in many palettes, lyrics | the owner's song leads. `pluck` or `snap` on a few of the changes, nothing on the rest |

## 8. Seeing sound

**`vs listen FILE [--from T] [--to T]`** writes a sheet and prints a table. The MCP tool `vs_listen` gives the same.

The sheet, one picture: small frames at the hits, the waveform, the momentary loudness, a spectrogram on a log scale from 40 Hz to 16 kHz, and a lane for each kind of cue with its name and its hit. Above them lies a curve of how much moves in the picture, so one sees whether sound and picture breathe together. It is drawn by Videoscript itself. FFmpeg's `showspectrumpic` cannot be used: in the test a note of 587 Hz stood at about 1 kHz on its log axis.

The table has a line per cue: when it hits, how loud it is, how loud through a phone (mono, nothing below 200 Hz), how bright (spectral centroid), how long (to −60 dB), and what it says about itself. And below it, what is worth a look:

- `W601` a cue that is covered: something else is 10 dB louder in its band at the same time
- `W602` a cue that a phone loses: more than 12 dB quieter there
- `W603` the same sound more than eight times in two seconds without a change of note
- `W604` more than a quarter of the piece's time covered by `move` sounds
- `W605` a sound longer than the scene it belongs to
- the five strongest motions that have no sound, with their times. This is a list and not a warning: silence can be right

`expect sound on every cut`, `expect loudness -14 +-1`, `expect silence >= 1s` go with the checks of Milestone 2.

**While the library is made, and only then,** each built-in sound is held against its description by an audio model (CLAP, Apache-2.0), next to sounds it must not be taken for: is a `rip` closer to "tearing paper" than to "white noise"? The model is not part of the plugin.

## 9. The owner's ear

The editor gets a third view, **Sound**: the piece's sounds and the library, each with its shape, a button to play it alone, and one to play it in its place. What the owner says about a sound is changed in its `sound` block, which is a few lines of text. Until notes arrive in Milestone 5, that is said in the chat.

The player plays the mix. When a cue changes, the new mix takes over at the same moment with a 10 ms crossfade.

## 10. What the parts share

```ts
interface Timeline { /* as before, and */ sound: Score }
interface Score {
  room: { name: RoomName; share: number };
  duck: number;                          // dB
  cues: Cue[];                           // by the time of their hit
  sounds: Record<string, Voice[]>;       // by hash: what a cue's sound is made of, once its arguments are known
}
interface Cue {
  id: string;                            // its statement, for checks and the sheet
  name: string; voices: string;          // the sound's name, and its key in `sounds`
  role: Role;
  start: number; hit: number; end: number;   // frames, fractions allowed
  of: { layer: string; from: number; to: number } | null;   // whose motion drives it, and when
  force: number | null; pan: number | null; gainDb: number;  // null: from the motion
  seed: number;
}
interface Voice { kind: VoiceKind; material: Material | null; shape: BodyShape | null; wave: Wave | null; source: string | null;
  at: "start" | "hit"; offset: number; length: number | null;   // seconds
  hz: number[]; strum: number; tracks: Tracks; hard: number; ring: number; drive: number; room: number }
```

- `lang/timeline/motion.ts` works out hits, and speed, place and size along a run, from the timeline alone. The checks use it as well: `expect still` and the list of motions without a sound.
- `packages/sound`: `voices/` (one file each), `room.ts`, `mix.ts` (roles, ducking, master), `measure.ts` (loudness, true peak, centroid, spectrum), `render.ts` with `renderScore(score, motions, music): Stereo`, and `library.vs`.
- Sound is not in the key of a video segment. Changing a cue never draws a frame again.

## 11. How it is known to be right

- **Meters against FFmpeg:** loudness within 0.1 LU and true peak within 0.2 dB of `ebur128` on five signals.
- **Bodies:** the pitch of a strike within 3 cents, its decay within 5% of what the material says.
- **Every sound of the library, by three seeds:** no constant part, silence at both ends, no sample above full scale, different from seed to seed but the same note, heard on a phone.
- **Time:** in a finished MP4 a white frame and the click tied to it lie within 5 ms of each other.
- **Same everywhere:** Node and the browser give the same mix to within −90 dB.
- **Speed:** the budget of section 1, in `docs/perf.md`.
- **Taste:** the demo pieces with their sound, heard by the owner.

## Order of work

1. The package: buffers, filters, chance, meters, WAV; `strike`, `tone`, `noise`
2. `air`, `rub`, `grains`, `file`; rooms
3. `motion.ts`: hits, speed, place, size
4. The language: `sound`, `sfx`, `key`, `room`, `duck`, the units, `vs explain`
5. The mix, the master, the export
6. The preview, and the Sound view of the editor
7. `vs listen`, its warnings, the MCP tool
8. The library, held against its descriptions
9. The instruments, and a bed for a piece without music
10. The Milestone 2 pieces with their sound, the skill's chapter on sound, the review

Tasks 1 and 3 depend on nothing and can start side by side.

## Calls Claude made (for the owner to check)

- **TypeScript instead of Python for sound**, for the reasons in section 1.
- **Nothing sounds unless the script says so.** An "automatic sound" switch would be the quickest way back to a whoosh on every cut.
- **Notes are steps of a key**, so a sound cannot be out of tune. The key of the owner's music is given by hand until Milestone 4 finds it.
- **Levels by role**, because Claude cannot judge them by ear. `gain` moves a cue away from its role's level.
- **No stock recordings.** The owner's own files can be used as they are or as a layer.
- **Patterns, stutters, tape stops and other work on the music itself** wait for Milestone 4, which knows where its beats are.
