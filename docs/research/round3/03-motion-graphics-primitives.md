# Motion graphics primitives: what the language needs

Sourcing: the Cavalry, Rive, Lottie, Motion Canvas, Remotion, Theatre.js, Figma, Jitter and MDN pages and the library READMEs listed at the end were read directly (15 searches, about 60 page reads). Adobe's After Effects help returned HTTP 403 and the bodies of Apple Motion's pages could not be read, so After Effects details come from the Lottie format spec (which mirrors AE's shape and text model) and everything not confirmed on a page is marked [unverified]; the ranking, the syntax and the items marked [design] are my proposals.

## 1. What existing tools expose

**Cavalry** (procedural, the closest model for a language)
- **Duplicator:** Input Shapes, a Distribution, per-copy Shape Position / Rotation / Scale / Opacity / Visibility, and Shape Time Offset. There are 21 distributions: Array, Circle, Custom (JavaScript), Fibonacci, Grid, Intersections, Linear, Mask, Math, Particle, Path, Point, Random, Rose, Shape Edges, Shape Points, Sort, Shuffle, Sub-Mesh, Transform, Voxelize. Circle takes Count, Radius, Start Angle, Angle. Grid takes Count [x,y] and Size. Path takes Length, Offset, Use Rotation.
- **Stagger:** Minimum, Maximum, Offset, Graph. Each index reads its value off the graph; wired into Shape Time Offset it becomes a per-copy delay.
- **Behaviours:** Oscillator (Sine/Cosine/Tangent; Normal/Square/Triangle/Sawtooth/Custom; Minimum, Maximum; Frequency per second or in BPM; Time Offset; Stagger). Noise (Cellular/Cubic/Simplex/Value; Seed; Looping with Loop Length; Octaves; Curl). Spring (experimental; Damping, Mass, Speed Limit; secondary motion on position keys). Look At (Target, Offset). There is no "Follow Path" behaviour: path following is the Path distribution, Text Path (Path Travel) or the Travel Deformer.
- **Falloff:** Circle, Rectangle, Linear, Sweep or Shape, with Strength, Size, Falloff Graph and Probability. Falloffs stack with Add/Min/Max/Minus/Multiply/Screen/Overlay.
- **Text:** the Sub-Mesh behaviour targets Lines, Words or Characters and sets per-unit Position, Rotation, Scale, Opacity, Time Offset and Pivot Position. Text Shape has Justified alignment, Character/Word/Line/Paragraph Spacing, Shrink to Fit Text Box, Avoid Orphans, connectable variable-font axes, Text Path, and a Background Shape per Paragraph/Line/Word/Character.
- **Auto-Animate:** one 0-100% Progress drives Position (Slide from Composition Edges, Drift, Zoom), Rotation (Spin, Swing), Scale Up/Down, Fade Up/Down and Appear/Disappear, per line/word/character, with Timing Normal/Random/Middle Out and Group by Parent.
- **Layout Group:** Direction, Wrap Mode, Margins, Spacing, Spacing Mode (Flex Start, Flex End, Centre, Space Between, Space Around, Space Evenly), Min/Max Size, Ordering Policy. Also Grid Layout and an Align behaviour (X and Y from -1 to 1).
- **Forge Dynamics:** Box2D. Bodies are Dynamic, Still, Kinematic or Kinematic Hybrid, with Friction, Bounce, Density, Gravity Scale. Geometry cannot change during a simulation.

**After Effects, read through the Lottie spec**
- **Shape modifiers:** Trim Path (Start, End, Offset, multiple shapes in parallel or in sequence), Repeater (Copies, Offset, Composite above/below, Transform with Start and End Opacity), Rounded Corners (Radius), Pucker/Bloat (Amount), Twist (Angle, Center), Offset Path (Amount, Line Join, Miter Limit), Zig Zag (Amplitude, ridges per segment, corner or smooth), Merge (Merge, Add, Subtract, Intersect, Exclude Intersection). Wiggle Paths is not in the spec [unverified: Size, Detail, Wiggles/Second, Correlation, Random Seed].
- **Range Selector:** Start, End, Offset, Units (Percent/Index), Based On (Characters, Characters Excluding Spaces, Words, Lines), Shape (Square, Ramp Up, Ramp Down, Triangle, Round, Smooth), Amount, Smoothness, Ease High, Ease Low, Randomize Order. It drives anchor, position, scale, skew, rotation, opacity, fill and stroke colour, stroke width, tracking, blur and line spacing.
- **Layer styles:** Stroke, Drop Shadow, Inner Shadow, Outer Glow, Inner Glow, Bevel Emboss, Satin, Color Overlay, Gradient Overlay. **Mattes:** Alpha, Alpha Inverted, Luma, Luma Inverted. **Parenting** passes transform but not opacity.
- **Usage signal:** in Lottie's player table, shapes, fills, strokes (cap, join, dash, gradient), transforms, parenting, Bezier and hold keys, add/subtract masks, alpha mattes and precomps work on every player. Range selectors, text on path and expressions work only on web. Merge Paths works almost nowhere.

**Others**
- **Rive:** Trim and Dash, clipping, alpha/luminance masks, solos, draw-order animation, vector feathering, constraints (IK, Distance, Scale, Rotation, Transform, Translation, Follow Path). Text Modifiers pair a Range (percent or index; characters/words/lines; Offset, Falloff, Mode, Strength) with Properties (Position, Rotation, Scale, Origin, Opacity, Follow Path, variable-font Variables). Layouts: Row/Column/Grid/Stack, Reverse, Wrap, nine-point Alignment, Padding, Gap; children are Fixed, Hug or Fill with min/max.
- **Jitter:** text animates by letter, word, line or layer with Order, Delay and Smoothing; effects combine Move, Rotate, Scale, Opacity, Color, Blur Radius, Clipping Mask. **Linearity Move:** stackable presets (masked reveal, from bottom, jiggle, breathe) and a two-element morph. **Fable:** preset Transitions or full Keyframes, trim-path and per-letter presets, orient along motion paths.
- **Motion Canvas:** Circle, Rect, Line, Polygon, Grid, Txt, Img, Video, Icon, Latex; flexbox Layout; `prop(value, seconds, easing).to(...)`; `spring()` with mass, stiffness, damping; flow `all`, `any`, `chain`, `delay`, `sequence`, `loop`. **Remotion:** `spring()` (mass 1, damping 10, stiffness 100, overshootClamping, durationInFrames, delay), `@remotion/paths` (evolvePath, interpolatePath, cutPath, getPointAtLength), `@remotion/layout-utils` (fitText, fillTextBox). **Theatre.js:** typed props (number, compound, rgba, stringLiteral) keyed on a sequence.
- **Apple Motion behaviors:** Basic Motion (Fade In/Fade Out, Grow/Shrink, Motion Path, Move, Point At, Spin, Throw), Parameter (Oscillate, Wriggle, Randomize, Ramp, Rate, Link, Clamp, Quantize), Retiming (Loop, Ping Pong, Hold Frame, Reverse, Strobe, Stutter), Simulation (Gravity, Spring, Attractor, Repel, Vortex, Wind, Edge Collision). Templates store a "snapshot" per display aspect ratio. Sequence Text controls [unverified].
- **Figma Smart Animate** matches layers by name and hierarchy and tweens size, position, opacity, rotation and fill; unmatched layers dissolve.

**Pattern across all of them:** (1) properties with tweens; (2) a set of units (copies, characters, children) addressed by index; (3) a per-index modifier that is either a time offset (Stagger, Jitter's Delay) or an amount (Range Selector, Falloff). The language needs one construct for each.

## 2. Ranked primitives

Ranked by how many tools ship the feature and how many baseline references need it (my judgement). In the syntax column `;` stands for a new indented line and `·` separates alternatives.

| # | Primitive | Why | Syntax |
|---|---|---|---|
| 1 | Shapes | The base set in every tool (Lottie: rectangle, ellipse, polystar, path) | `rect 720 900 radius 64` · `ellipse 200` · `star 5 120 60` · `poly 6 100` · `line 0 0 400 0` · `path "M0 0 C..."` |
| 2 | Fill, gradient, stroke | Colour, linear/radial/conic gradient, width, cap, join, dash work on every Lottie player | `fill #fff` · `fill linear 90deg #fff #aab8ff` · `stroke #111 6 cap round dash 12 8` |
| 3 | Transform with anchor | Position, scale, rotation, skew, opacity around a pivot; the pivot decides how a pop reads | `pos 50% 50%` · `anchor bottom` · `scale 120%` · `rot 8deg` · `opacity 60%` |
| 4 | Tweens and keys | Value to value with easing is the core of all eleven tools | `scale 0% -> 110% -> 100% ease out.expo over 18f` |
| 5 | Springs | Remotion and Motion Canvas share mass, stiffness, damping | `ease spring.pop` · `ease spring(100 10 1)` |
| 6 | Groups and parenting | Move many layers as one; children take transform, not opacity | `group: #card` · `parent #card` |
| 7 | Text block | Font, size, spacing, box, alignment, shrink to fit | `text "Hello": font "Inter" 700; size 4%; track -2%; box 80% auto; align center; fit shrink` |
| 8 | Per-unit text animation | Letter/word/line targeting exists in Jitter, Cavalry, AE and Rive | `each char: y 40 -> 0; opacity 0 -> 100%; over 10f` |
| 9 | Stagger | Cavalry Stagger, Jitter Order and Delay, Auto-Animate Random and Middle Out | `stagger 2f` · `stagger 2f from center` · `stagger total 20f curve in.quad order random seed 3` |
| 10 | In and out presets | Jitter, Auto-Animate, Linearity and Fable all start from a preset | `in rise 12f by word` · `out fade 8f` · `in pop` |
| 11 | Stack layout | Flex-style rows and columns in Cavalry, Rive, Figma, Motion Canvas | `stack down gap 24 pad 48 align center:` · `row gap 16 justify between:` |
| 12 | Align, pin, safe area | Nine-point placement against frame, parent or sibling | `pin top-left inset 6%` · `align center to #card` · `inside safe` |
| 13 | Clip and matte | Panels and reveals; alpha matte is universal, luma less so | `clip` · `matte #blob alpha` · `matte #tex luma invert` |
| 14 | Trim path | Draw-on; Start, End, Offset, parallel or sequential | `trim 0% -> 100% over 24f` · `trim 20%..60% offset 0deg -> 360deg` · `trim each` |
| 15 | Repeat with distributions | Duplicator and Repeater | `repeat 12 ring 300:` · `repeat 6x4 grid gap 40:` · `repeat 20 along #curve:` · `repeat 5 step x 80 rot 10deg fade 100%..20%` |
| 16 | Index variables | Cavalry's index context: every copy knows its place | `rot $i * 30deg` · `fill mix(#f00, #00f, $t)` |
| 17 | 3D layers and camera | Flat layers in depth with a travelling camera (R2, R5) | `z -400` · `tilt 0deg 25deg -> 0deg 0deg` · `camera: pos 0 0 1200 -> 300 0 600; fov 35deg` |
| 18 | Shadow, blur, glow | The layer styles used most in the references | `shadow 0 24 60 #0003` · `blur 12 -> 0` · `glow 24 #4af` |
| 19 | States with auto transition | Smart Animate: declare end states and tween every difference | `state tall: size 720 1200; fill #dfe` · `to tall ease spring.soft over 20f` |
| 20 | Size and path morph | Card to dot (R5); Linearity morph, Cavalry Morph | `size 720 900 -> 80 80; radius 64 -> 40` · `morph #a -> #b over 16f` |
| 21 | Procedural behaviours | Oscillator, Noise, Motion's Wriggle and Randomize | `y osc sine 0.5hz 20` · `rot wiggle 3hz 4deg seed 7` · `pos noise 0.3hz 12 loop 2s` |
| 22 | Range selector | Amount-based sweeps (highlight wipes) that a time stagger cannot express | `range by char 0%..25% offset -25% -> 100% shape ramp: scale 140%; fill #f40` |
| 23 | Text generators | Typed text with cursor, counters, scramble (R2) | `type 18cps cursor block` · `count 0 -> 1280 fmt "#,###" over 40f` · `scramble 12f` |
| 24 | Components | Rive Components, Cavalry Component, precomps | `def chip(label, c=#09f): ...` · `use chip("New") at 60% 20%` |
| 25 | Image, video, SVG layers | SVG imports as editable shapes | `image "shoe.png" fit contain` · `svg "logo.svg": each path: trim 0% -> 100%` |
| 26 | Responsive units and variants | Motion snapshots; Rive Fixed/Hug/Fill | `size 80vmin` · `when tall: stack down` · `when wide: row` |
| 27 | Follow path | Rive Follow Path, Motion's Motion Path, Lottie auto-orient | `follow #arc 0% -> 100% orient over 30f` |
| 28 | Path operators | AE modifiers; wobble gives the hand-drawn look (R2) | `round 12` · `offset 6` · `zigzag 4 8 smooth` · `pucker -20%` · `twist 40deg` · `wobble 3 12fps` |
| 29 | Pattern generators | Dots, rings, bursts, grids as one line (R1, R4) | `dots 24 gap 40` · `rings 6 gap 60` · `burst 16 300 40deg` |
| 30 | Grid and ring layout | Cavalry Grid and Circle distributions | `grid 3 gap 24:` · `ring 300 start -90deg arc 360deg face out:` |
| 31 | Distribute | Align and Distribute in Rive and Figma | `distribute x between` · `distribute y gap 40` |
| 32 | Blend modes | Standard in AE, Lottie, Rive, Fable | `blend multiply` |
| 33 | Time modifiers | Motion's Retiming set | `loop 2s` · `pingpong` · `hold 6f` · `reverse` · `step 12fps` |
| 34 | Motion blur, depth of field | Needed by R2 and R5 | `mblur 180deg` · `dof 2.8 focus #title` |
| 35 | Text highlight boxes | Cavalry Background Shape per word or line | `back by word pad 12 8 radius 8 fill #ff0` |
| 36 | Variable font axes | Animatable in Cavalry and Rive | `wght 300 -> 900 over 20f` · `axis "wdth" 75 -> 125` |
| 37 | Text on path | Cavalry Text Path, Rive Follow Path modifier | `text "round" on #circle travel 0% -> 100%` |
| 38 | Constraints | Cavalry Look At, Rive constraints, Motion Link | `look #cursor` · `link rot to #dial.rot * 0.5` · `lag 3f` |
| 39 | Boolean merge | Merge Paths; rarely supported, so rank low | `merge subtract` |
| 40 | Trails | Cavalry Trails; scatter arcs in R2 | `trail 8 fade taper` |
| 41 | Draw-order animation | Rive animates stacking order | `order above #card at 12f` |
| 42 | Physics | Forge Dynamics, Motion Simulation; rare and heavy | `physics gravity 980 ground: body dynamic bounce 0.4` |

## 3. Technology recommendations

### Text layout: shape glyphs ourselves, lay out ourselves, draw outlines

- **Canvas2D limits.** `measureText` returns metrics for the whole run (`width`, `actualBoundingBox*`, `fontBoundingBox*`, baselines) and nothing per glyph. The per-range methods (`getSelectionRects`, `getActualBoundingBox(start, end)`, `getIndexFromOffset`) were behind Chromium's `ExtendedTextMetrics` flag in December 2024; current status [unverified]. Canvas has `letterSpacing`, `fontKerning`, `fontStretch` and `fontVariantCaps`, but I found no property for arbitrary variable-font axes [unverified]. Drawing characters one at a time with `fillText` loses kerning and ligatures unless positions come from prefix measurements [design], and the pixels depend on the operating system's rasterizer.
- **opentype.js:** the easiest outlines (`getPath`, commands M/L/C/Q/Z), kerning from GPOS or kern, a variation API. Only the `liga` and `rlig` features, `charToGlyph` assumes one glyph per character, no WOFF2.
- **fontkit:** `font.layout()` returns glyphs with xAdvance and xOffset; GSUB/GPOS and AAT; `variationAxes` and `getVariation`; WOFF2; `glyph.path.toSVG()`.
- **harfbuzzjs:** the reference shaper as WASM; glyph ids, advances, offsets; `font.glyphToPath(gid)`. It is a stripped `HB_TINY` build. Variation and cluster support [unverified]. No line breaking.
- **Pick:** fontkit by default (one pure-JS library gives shaping, variable axes and outlines), with harfbuzzjs behind the same interface for complex scripts. `linebreak` (UAX #14) supplies break opportunities only; we choose breaks by measured width, with balancing and orphan avoidance. Units: characters are shaper clusters (a ligature stays one unit), words come from break opportunities, lines from our breaker [design].
- **Drawing:** each unique glyph outline becomes a Path2D rasterized once into a cached texture at the largest scale it reaches. Per-unit animation then only moves quads. Re-rasterize only when the outline changes (axis animation, draw-on, morph). Outlines make stroke draw-on a trim of the glyph contour [design].

### Vector rendering: keep Canvas2D to texture, add a raster cache and SDF shapes

- **Canvas2D** already has Path2D, `roundRect`, `setLineDash` and `lineDashOffset`, `clip` and conic gradients, with no download.
- **CanvasKit:** Skia on a WebGL surface with path trim, dash, stroke and boolean ops, Paragraph shaping and Skottie. Costs about 1.5 MB of download (Flutter's figure) and a second GPU pipeline to reconcile with ours.
- **Pixi Graphics:** triangulates on the CPU; its docs advise against rebuilding every frame; smooth edges need MSAA; holes can triangulate wrongly.
- **Rive Renderer:** analytic antialiasing on WebGL 2, MIT, but shipped as the .riv runtime [general drawing API unverified]. **ThorVG:** WASM with WebGL/WebGPU, trimmed strokes, Lottie, a core of about 170 KB. **Two.js, Paper.js:** scene graphs over svg/canvas/webgl; nothing we lack.
- **Path maths:** flatten paths to polylines with cumulative length in our own code, so trim, follow, zigzag, wobble, round and pucker share one representation [design]. Prior art: svg-path-properties (length, point, tangent without a DOM; about 20 KB gzipped), flubber (best-guess morph by polygonizing; `maxSegmentLength` 10; ignores holes and open lines), polymorph (6 kb; handles holes and unequal point counts). Defer boolean and offset; PathKit covers them if needed.
- **Per-frame cost rules:**
  1. Classify each layer every frame. Transform or opacity change only: reuse the texture. Geometry or paint change: re-rasterize its tight bounds only [design].
  2. MDN: uploads from DOM sources cause an internal pipeline flush, so do all uploads before the frame's draw calls. Allocate with `texStorage`, update with `texSubImage` (benchmark it), use RGBA8.
  3. MDN: avoid `shadowBlur` and avoid text rendering where possible. Do shadow, blur and glow in shaders.
  4. Rasterize at the largest projected scale and mipmap (about 33% more memory) for tilted or distant layers.
  5. Draw rect, rounded rect, ellipse, ring and line as SDF fragment shaders, so size and radius animate with no rasterization [design].

## 4. How layout helpers should work

- **Everything is a box.** Shapes use geometry bounds. Text uses font ascent and descent, not ink bounds, so baselines line up.
- **Layout assigns a slot; animation is an offset from the slot.** `y 40 -> 0` inside a stack means 40 below the slot. Scale and rotation never reflow siblings; `size` changes do. This keeps staggered entrances from shoving neighbours.
- **`align` / `pin`:** nine named points or -1..1 per axis (Cavalry Align, Motion Canvas `offset`), against `frame`, `safe`, the parent, or `to #id`. `pin` adds an inset and survives resizing, like Figma's Left / Right / Center / Scale constraints.
- **`distribute`:** along x or y, either a fixed `gap` or `between` / `around` / `evenly` over the parent's span (Cavalry Spacing Mode, Figma's Auto gap).
- **`stack` / `row`:** direction, `gap`, `pad`, `align` (cross axis), `justify` (main axis), `wrap`, `reverse`. Children are `hug` (default), fixed, or `fill`, with `min` / `max`. `skip` removes a child from the flow (Figma "Ignore auto layout", Cavalry "Exclude from Layout").
- **`grid`:** `grid 3 gap 24` fixes columns and adds rows as needed; cells divide the container or take a fixed size; `span 2`; order `rows`, `cols`, `snake`, `shuffle seed`.
- **`ring`:** the child count sets the divisions; radius, `start`, `arc`, and `face out`, `face in` or upright (Cavalry Circle: Count, Radius, Start Angle, Angle, Use Rotation).
- **Every layout publishes index variables:** `$i`, `$n`, `$t` (0..1), plus `$row` and `$col` or `$angle`. Stagger orders (`from center`, `by row`, `random`) read these, so layout and timing share one index.
- **Reflow:** when a state changes a size, slots tween with `reflow ease spring.soft over 12f` (Rive Layout Animation, Smart Animate).
- **Aspect ratios:** lengths in `%` of frame, `vmin` and `vmax`; `safe` insets per platform; `fit shrink` on text; `stack auto` (row when wide, column when tall); `when tall:`, `when square:`, `when wide:` override blocks, the equivalent of Motion's snapshots. One script should then render 9:16, 1:1 and 16:9.

## Sources

- https://cavalry.studio/docs/nodes/shapes/
- https://cavalry.studio/docs/nodes/shapes/duplicator/
- https://cavalry.studio/docs/nodes/general/distribution-types
- https://cavalry.studio/docs/nodes/general/distribution-types/circle-distribution/ (via search result)
- https://cavalry.studio/docs/nodes/general/distribution-types/grid-distribution/ (via search result)
- https://cavalry.studio/docs/nodes/general/distribution-types/path-distribution/ (via search result)
- https://cavalry.studio/docs/nodes/behaviours/
- https://cavalry.studio/docs/nodes/behaviours/stagger/
- https://cavalry.studio/docs/nodes/behaviours/oscillator/
- https://cavalry.studio/docs/nodes/behaviours/noise/
- https://cavalry.studio/docs/nodes/behaviours/spring/
- https://cavalry.studio/docs/nodes/behaviours/look-at/
- https://cavalry.studio/docs/nodes/behaviours/align/
- https://cavalry.studio/docs/nodes/behaviours/sub-mesh/
- https://cavalry.studio/docs/nodes/behaviours/auto-animate/
- https://cavalry.studio/docs/nodes/behaviours/common-attributes-behaviours/
- https://cavalry.studio/docs/nodes/utilities/falloff/
- https://cavalry.studio/docs/nodes/shapes/text-shape/
- https://cavalry.studio/docs/nodes/shapes/layouts/layout-group/
- https://cavalry.studio/docs/nodes/shapes/forge-dynamics/forge-dynamics-shape/
- https://lottiefiles.github.io/lottie-docs/shapes/
- https://lottiefiles.github.io/lottie-docs/text/
- https://lottiefiles.github.io/lottie-docs/layers/
- https://lottiefiles.github.io/lottie-docs/effects/
- https://raw.githubusercontent.com/airbnb/lottie/master/supported-features.md
- https://rive.app/docs/llms.txt
- https://rive.app/docs/editor/text/text-modifiers
- https://rive.app/docs/editor/layouts/arranging-children.md
- https://rive.app/docs/editor/layouts/sizing-and-positioning (via search result)
- https://rive.app/renderer
- https://help.jitter.video/en/articles/6500074-animate-text
- https://www.linearity.io/academy/tutorials/animate-with-move/5-animation-presets-and-how-to-use-them/ (via search result)
- https://fable.app/create-features (via search result)
- https://motioncanvas.io/docs/layouts/
- https://motioncanvas.io/docs/tweening/
- https://motioncanvas.io/docs/flow/
- https://motioncanvas.io/api/2d/components/
- https://www.remotion.dev/docs/spring
- https://www.remotion.dev/docs/paths
- https://www.remotion.dev/docs/layout-utils
- https://www.theatrejs.com/docs/latest/manual/prop-types
- https://support.apple.com/guide/motion/motn95a79a3e/mac (table of contents only)
- https://support.apple.com/guide/motion/motn141bb214/mac (via search result)
- https://help.figma.com/hc/en-us/articles/360039818874-Smart-animate-layers-between-frames
- https://help.figma.com/hc/en-us/articles/360040451373-Guide-to-auto-layout
- https://help.figma.com/hc/en-us/articles/360039957734-Apply-constraints-to-define-how-layers-resize
- https://developer.mozilla.org/en-US/docs/Web/API/TextMetrics
- https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D
- https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas
- https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
- https://blogs.igalia.com/schenney/canvas-text-editing/
- https://github.com/opentypejs/opentype.js
- https://github.com/foliojs/fontkit
- https://github.com/harfbuzz/harfbuzzjs
- https://github.com/foliojs/linebreak
- https://skia.org/docs/user/modules/canvaskit/
- https://skia.org/docs/user/modules/pathkit (via search result)
- https://docs.flutter.dev/platform-integration/web/renderers.html (via search result)
- https://pixijs.com/8.x/guides/components/scene-objects/graphics
- https://github.com/thorvg/thorvg
- https://two.js.org/
- http://paperjs.org/features/
- https://github.com/veltman/flubber
- https://github.com/notoriousb1t/polymorph
- https://github.com/rveciana/svg-path-properties

Refused or unreadable: `helpx.adobe.com` (HTTP 403, skipped), Apple Motion page bodies (only the table of contents came through).
