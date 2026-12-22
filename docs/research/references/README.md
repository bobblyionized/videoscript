# Baseline references: motion graphics

Five Instagram posts chosen by the project owner as the bar Videoscript has to reach. Each was watched frame by frame (contact sheets sampled from the 720p stream) on 2026-12-20. The goal is to reproduce the **techniques and the level of finish** with original content, never the creators' footage, text, or artwork.

`timings.md` has the same pieces read frame by frame: how long each move takes, what overlaps what, and how it eases.

| # | Post | Creator | What it is | Length, shape |
|---|---|---|---|---|
| R1 | `instagram.com/p/DgfMyOIuY2-/` | johan.vfxx | Tutorial reel for a block "scramble" transition between graphic collage scenes | 55 s, 9:16 |
| R2 | `instagram.com/p/DeKDmkmh_gM/` | jordans.archivess | "Visual Test 01 - Change": an editorial kinetic-type piece staged in 3D space | 20.5 s, 4:3 |
| R3 | `instagram.com/p/DeUWvorhI8D/` | jordans.archivess | Behind the scenes of R2: the After Effects 3D view above the final picture | 20.5 s, 9:16 |
| R4 | `instagram.com/p/DfYB8NhCwFw/` | mr.fumilive | Silhouette-and-lyrics graphic edit in a pop-art, anime-opening style | 14.8 s, 4:3 |
| R5 | `instagram.com/p/Dg7ZbsYA7e7/` | hans_bube | Product motion piece in a clean UI-card style, made in a mobile editor | 8.7 s, 9:16 |

## R1: collage scenes and the block-scramble transition

**The showcased piece (first 12 s, looping).**
- **Scenes are graphic collages.** A cutout of a person in high-contrast black and white sits over oversized block letters, inside framed panels with rounded corners and thin outlines. Small interface-like details fill the panels: rows of dots, a waveform, a labelled product photo tilted in its own panel.
- **Two-colour palettes per scene.** Teal with yellow, then white with yellow slashes on a grid, then purple with lime.
- **Repetition.** One scene splits into three panels showing the same subject at different sizes.
- **The transition.** Five solid-colour blocks slide across in steps. A "scramble" cuts the picture into horizontal slices and shifts them sideways; the slices get thinner as the move settles. A zoom with blur lands the next scene.

**The tutorial part.** A glowing two-line title, small captions, and a screen recording of the layers and keyframes. Its captions state the recipe: arrange five solid layers and animate their positions; a shape layer enters from the right with scramble already applied; the scramble height decreases over time.

**Needs:** subject cutouts, threshold and duotone treatment, text behind a subject, rounded panels with strokes, clipping content to a panel, grid and dot generators, stepped position animation, slice displacement, zoom blur, glow text.

## R2 and R3: editorial type in 3D space

**What happens.**
1. Hand-lettered "HOW" on a paper-white background with a soft vignette. The camera then sits very close to bold type inside a construction box with dashed guide lines.
2. A small sentence types on word by word. Thin signature-like scribbles draw themselves on; one sits out of focus in the foreground.
3. Small pixel-art icons fly in with motion blur. A glowing blue four-point shape grows from the left edge while a dark vignette closes in, taking the scene from light to dark.
4. Dark scene: a head silhouette filled with a heat-map gradient (black through red and orange to yellow). Two words, then three. The scene inverts to light with a grey silhouette.
5. A ring of icons. Ink blots spread. Quick dark inserts: one object, a red starburst behind it, one typed word with a block cursor ("action.", "intention.", "curiosity."). A red diagonal slash wipes across one of them.
6. The icons scatter with trailing arcs. A heat-map hand rises with a typed line.
7. Fast cuts on single objects with one letter each, then spaced letters drifting on paper, ending with red scribble loops around them.

**How it is built (from R3).** Everything is a flat layer placed in one 3D space. The camera's frustum is visible moving between groups of layers: a row of layers stretched along the depth axis at the start, a ring of icon layers in the middle, a large background plane carrying a radial light that flips between white and black.

**Needs:** layers with depth, a perspective camera that travels between stations, depth of field, motion blur, stroke draw-on, hand-drawn wobble, word-by-word and typed text with a cursor, text scramble, gradient maps on cutouts, glow, radial light backgrounds, ink-blot shapes, ring layouts, scatter motion with trails, paper texture and grain.

## R4: silhouettes, patterns and lyrics

**What happens.** Footage of pilots and aircraft is reduced to pure black or pure white silhouettes with an offset white edge. Every cut swaps the flat background colour (cyan, orange, lime, magenta, yellow) and its vector pattern: concentric rings, starbursts, halftone dot fields, stars. Aircraft appear as halftone images tinted to the palette. Lyrics sit behind or across the subject, mixing a high-contrast serif with a condensed italic. Silhouettes flip from black to white on accents, repeat as clones, and scenes change through quick blur dissolves. A rounded white border frames everything.

**Needs:** video layers, threshold and posterize, offset outline, invert on accents, halftone, tint and duotone, pattern generators, clones, lyric text timed to the song, blur dissolve, frame border, cuts on the beat.

## R5: product cards

**What happens.**
1. On a white-to-periwinkle gradient, a ring of dots spins in and resolves into a logo. The logo becomes a wordmark whose letters arrive one by one.
2. A 3D product model tumbles in with motion blur and a floor reflection.
3. It lands in a rounded card with a soft shadow. The card tilts in 3D and settles. A caption sits under the product.
4. The card grows to a tall portrait and cycles through colour variants. The card colour, the product, and a row of swatch dots change together.
5. The card widens into a layout with grey placeholder text bars and a blue button, loses its tint, shrinks to a small tile, then to a dot.

**Needs:** gradient backgrounds, shape layers with animated size and corner radius, soft shadows, groups that move as one, 3D tilt, per-letter text animation, colour transitions, a product image or 3D model with a reflection, spring easing, scale-to-dot exits.

## What the baseline demands of the engine

| Capability | R1 | R2/R3 | R4 | R5 |
|---|---|---|---|---|
| Vector shapes: fills, strokes, rounded corners, gradients | yes | yes | yes | yes |
| Text with per-letter and per-word animation | some | yes | yes | yes |
| Layers in 3D space with a moving camera | | yes | | yes |
| Depth of field and motion blur | some | yes | some | yes |
| Groups, panels and clipping | yes | | yes | yes |
| Stroke draw-on and hand-drawn wobble | | yes | | |
| Image treatments: threshold, duotone, gradient map, halftone | yes | yes | yes | |
| Subject cutouts | yes | yes | yes | |
| Pattern generators: rings, bursts, dots, grids | yes | some | yes | |
| Glow, blur, soft shadow | yes | yes | some | yes |
| Slice displacement and block wipes | yes | | | |
| Video layers and cuts on the beat | some | | yes | |
| 3D model with reflection | | | | yes |
| Sound design tied to motion | yes | yes | yes | yes |

## Order of attack

1. **R5** first: it needs only shapes, text, groups, 3D tilt and shadows.
2. **R2** next: the 3D camera journey, text animation, strokes and gradient maps.
3. **R1** then: cutouts, treatments, panels and the scramble transition.
4. **R4** last: video layers and music timing.
