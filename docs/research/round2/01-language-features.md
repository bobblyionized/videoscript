# Videoscript language research: features, LLM-authoring tactics, and incremental compile

The shared web-search budget ran out after 4 searches, so the rest of this came from fetching known doc and paper pages directly. Gaps: I did not read the Elm error-message article (the page fetch returned nothing), the Hydra function docs (the page was empty) or the CSS/jq/Datalog/Typst/LilyPond specs. The ideas taken from those come from general knowledge and are marked "(GK)". A follow-up search pass can confirm them.

---

## 1. Ranked features to add

Ranked by impact on phonk/AMV edits combined with how much LLM writing effort each saves.

| # | Feature | Why | Syntax |
|---|---|---|---|
| 1 | **Pattern strings (mini-notation)** | Strudel/Tidal pack a bar of rhythm into one string, and the syntax is common in LLM training data. One line replaces 8–16 event lines. Operators: space, `[]` subdivide, `<>` alternate per cycle, `*` `/` speed, `!` repeat, `@` weight, `?0.3` drop chance, `|` random choice, `(3,8,rot)` Euclidean rhythm, `~` rest, `,` stack. | `on "x ~ x [x x]" per bar: flash 70% 2f` · `on "<zoom shake> ~ glitch ~": $` · `on "x(3,8)" per bar: rgb_split 6px` |
| 2 | **GSAP-style relative positions + labels** | Writers place things relative to other things far more than at absolute times. GSAP has a compact, proven grammar for this: `<` means start of previous, `>` means end of previous, plus `<+=1`, `label+=2`, `-=25%`. | `mark impact at 1:42.10` · `text "LOCKED IN" at impact-2b` · `zoom 120% at <` · `flash at >-2f` · `cut at drop.start+1bar` |
| 3 | **Musical time literal** | One canonical position format means no seconds↔beats arithmetic errors. | `@ 17:3.2` (bar:beat.sixteenth), units `f ms s b bar` |
| 4 | **Selectors over clips/events** (CSS-like, GK) | Applies an effect to many clips in one rule, and the syntax is well known. | `select clips[motion>0.7][tag=face] in drop: shake 6px` · `events[kick]:nth(4n)` · `clips:last-in(section)` |
| 5 | **Style rules + cascade with specificity** (GK) | Keeps look-and-feel in one place. Precedence: pack < global < section < selector < inline, with `!lock` on top. Also enables a "why does frame t look like this?" explain view. | `style drop { grade: teal_crush; trans: whip; text: impact_white }` |
| 6 | **`def` macros with defaults** | Turns a 5-line hit into one token-cheap call. | `def hit(amt=108%, d=6f): zoom amt decay d; flash 25% 2f; sfx boom` → `on kick: hit(112%)` |
| 7 | **`let` constants + unit-typed values** | Tune once and propagate. The validator catches unit mistakes like `6px` passed to a duration. | `let punch = 110%` · `let teal = #0fa3b1` |
| 8 | **Tidal/Strudel conditional modifiers** | The usual "every 4th bar do X" variation, expressed declaratively. | `every 4 bars: invert 2f` · `last of 8: reverse 1b` · `chunk 4: shake 10px` · `sometimes(0.3): glitch 3f` · `often/rarely` |
| 9 | **Seeded randomness** | Deterministic output gives stable diffs, valid cache keys and repeatable re-renders. | `seed 42` · `choose(whip, zoom_blur, spin)` · `wchoose(whip:3, glitch:1)` · `rand(2px,8px)` |
| 10 | **Expression functions using AE names** (`linear/ease/easeIn/easeOut(t,tMin,tMax,v1,v2)`, `wiggle`, `loopOut`, `valueAtTime`, `posterizeTime`) | These names are in LLM training data and have exact signatures. | `rot: wiggle(4hz, 3deg)` · `scale: ease(t, 0, 1b, 130%, 100%)` · `pos: posterize(12fps)` |
| 11 | **Physics curves** | Decaying-sine overshoot (`amp·sin(2πft)/e^(decay·t)`) and parabola bounce (elasticity `e`, gravity `g`, `nMax`) are what make motion feel hand-animated. | `scale 100%→118% overshoot(f=3, decay=6)` · `y: bounce(e=0.5, g=4000)` |
| 12 | **Audio-reactive bindings** (Hydra `a.fft` idea, GK) | Continuous reactivity without listing events. | `scale: 100% + 6% * env(kick)` · `blur: 4px * rms(bass)` · `glow: band(2) smooth 0.6` |
| 13 | **Keyframe curve syntax** | Inline keys, named easings, cubic-bezier and spring. | `pos: 0b (0,0) out_expo -> 1b (40,0) spring(300,20) -> 2b (0,0)` |
| 14 | **Precomps / local time** (Remotion `<Sequence from>`: children see local frame 0, and nesting cascades) | Reusable title cards and inserts; time remapping. | `comp card(2bar): ...` → `place card at drop-2b speed 50% reverse` |
| 15 | **Pipe chains** (Hydra-like, same `|` as the sound syntax) | One composition operator for both video and audio. | `clip a | crop face | grade cold | dir_blur 0deg 12px` |
| 16 | **Mattes and cutout layering** | Text-behind-subject is a staple of these edits. | `behind subject(a): text "AURA"` · `matte cutout(car) of b` |
| 17 | **Flow combinators** (Motion Canvas `all/any/chain/sequence/loop`) | Staggering and grouping without computing times by hand. | `seq gap 1f over words: pop 115%` · `all { shake; flash }` |
| 18 | **Word/lyric anchors with iteration** | Kinetic typography. | `each word in line 3 stagger 1f: slam` · `on word "never": freeze 4f` |
| 19 | **Overseer locks / pauses / notes on ranges** | Required by the Beta 1 overseer flow. Locked ranges must not change (enforced by hash, see §3). | `lock 0:12-0:20` · `note 0:30-0:34 "less shake"` · `hold drop` |
| 20 | **Stable statement IDs** | Lets a note, lock or edit target one line, so Claude edits that line instead of rewriting the file. | `on kick: hit(112%) #k7` → `edit #k7 amt=108%` |
| 21 | **In-script expectations** | Catch problems before a render-and-fix loop. | `expect cuts_on_beat >= 90%` · `expect text in safe_area` · `expect no black_frames` · `expect max_cut_len < 2bar in drop` |
| 22 | **Section conditions on analysis** | One rule set adapts across the whole track. | `when section.energy > 0.7: style hype` |
| 23 | **Sound patterns + auto-duck** | The same pattern engine drives SFX, which helps break the "AI slop SFX" look. | `sfx "x ~ ~ x" per bar: boom(pitch=rand(-2st,2st))` · `duck music -6db under sfx 120ms` |
| 24 | **`use` packs and partial files** | Imports and versioned, hashed style packs. Per-section files keep diffs and invalidation small. | `use pack phonk@1 (hit, shake_heavy)` · `include sections/drop.vs` |
| 25 | **Holes / defaults** | Claude writes intent; the compiler fills in the value and reports what it chose. | `zoom ?` → `info: filled zoom=108% (pack phonk)` |
| 26 | **Variants** | A/B options for overseer review without forking the file. | `variant b for drop: trans glitch` |
| 27 | **Derived tags** (Datalog-ish facts, GK) | Analysis results become selector vocabulary. | `tag clips[faces>0][motion<0.2] as calm_face` |
| 28 | **Intent field on sections** (not a required `# why:` on every line) | Feeds review, diffs and notes cheaply. Requiring it per line costs too many tokens. | `section drop at drop for 8 bars intent "hardest hits, red grade"` |
| 29 | **Explain/query CLI** (jq-like, GK) | Debugging without rendering. | `vs explain @17:3` (computed styles plus the rule that applied each) · `vs q 'events[kick] | count'` |
| 30 | **Canonical formatter `vs fmt`** | One statement per line, sorted properties, aliases normalized. Gives minimal diffs and more cache hits (whitespace changes become no-ops). | — |

---

## 2. Token-efficiency and correctness tactics for LLM authoring

1. **Borrow notation LLMs already know.** SPEAC (arXiv 2406.03636) found that models "struggle to compose syntactically valid programs" in languages missing from pre-training. Its fix is an intermediate language the model already writes well, plus compiler repair of near-misses. For Videoscript that means Python-style indentation, Strudel mini-notation, CSS selectors, AE function names and signatures, and GSAP position strings. Avoid new sigils and new names for known concepts.
2. **Custom syntax for writing, JSON only as the compile target.** "Let Me Speak Freely?" (arXiv 2408.02442) reports a significant drop in reasoning under format restrictions, and stricter formats hurt more. JSON also spends tokens on quotes, braces and repeated keys; I estimate 2–3× the DSL size, but I have not measured that. Keep the JSON AST internal.
3. **Grammar-constrained decoding isn't available here; validate and repair instead.**
   - The Claude API constrains output only to JSON Schema (structured outputs / `strict: true` tools). There is no custom-grammar mode, and a Claude Code plugin writes `.vs` files through Write/Edit, so decoding can't be controlled at all.
   - The literature is mixed anyway: CRANE (2502.09061) finds restrictive grammars reduce problem-solving, and DOMINO (2403.06988) traces losses to subword/terminal misalignment.
   - So use a fast validator plus machine-applicable autofixes. A `vs_patch` MCP tool can be offered for structured single-line edits.
4. **Grammar prompting.** arXiv 2305.19234 has the model first produce the BNF subset it needs, then the program. Ship a 40–60 line grammar card and the 15–20 most common forms in the always-loaded skill. Load the full reference by topic on demand (effects, sound, text, curves). My recommendation: about 1.5–2k tokens always loaded and the rest searchable.
5. **Short files and patch edits.** YieldLang (2404.05499) reports error rates above 95% for small models once DSL outputs pass 36–282 tokens. Claude is far stronger, but error rates still grow with length. Split work into per-section files, give statements stable IDs, and have Claude make line edits rather than whole-file rewrites.
6. **One canonical form, accepted leniently.** Accept `1.05`, `105%`, `zoom_blur` and `zoomblur`, then have `vs fmt` rewrite them to the canonical form. Reject only when the input is ambiguous. The docs should show only canonical forms.
7. **Strong defaults from packs.** Every optional parameter has a default that comes from the active style pack. The shortest correct line is also the idiomatic one.
8. **Error format for LLMs** (rustc/Elm/LSP-shaped, GK): one compact line per diagnostic, deduplicated, capped at about 10, ordered by position. Each carries a code, span, a "did you mean" suggestion and a machine fix, for example:
   `E203 drop.vs:14:9 unknown effect "zoomblur" → did you mean "zoom_blur"? fix: 14:9-14:17="zoom_blur"`
   `vs check --fix` applies every machine-applicable fix. Give each error code a one-paragraph explanation, available via `vs explain E203`.
9. **Semantic lints before render.** Flag off-grid cuts, overlapping transitions, a clip shorter than its slot, text outside the safe area, unused `def`s, empty selectors ("selector matched 0 clips") and a pattern longer than its section. Each warning reports the actual value it found.
10. **Cheap ways to check without a full render.** `vs check` should run in milliseconds. `vs explain @t`, a low-res contact sheet at markers (`vs thumbs`) and `vs metrics` (JSON: cut rate, on-beat %, flash count) let Claude self-verify without full renders, which cuts render-fix loops.

---

## 3. Incremental compile architecture

- **Parsing.** Scripts are small (hundreds of lines per file), so a hand-written indentation and recursive-descent parser can reparse a whole file in well under a millisecond. Incremental parsing isn't needed for speed. Tree-sitter, which is built to reparse on every keystroke and tolerate syntax errors, is still worth having for the overseer editor's highlighting and error recovery. Make the unit of invalidation the file (one per section/partial), keyed by content hash.
- **Query graph (Salsa/comemo style).** The pipeline is pure functions:
  1. `parse(file)` → AST
  2. `resolve` (imports, `let`, `def`, packs) → IR
  3. `expand` (patterns, selectors, conditions, seeded randomness) → concrete events per statement ID
  4. `schedule` → layer instances with [t0, t1)
  5. `frameRecipe(t)`

  Two Salsa mechanisms matter here:
  - **Early cutoff/backdating:** if a recomputed result is unchanged (a comment or format edit gives the same AST), nothing downstream reruns.
  - **Durability:** media analysis inputs are marked durable and scripts volatile. Analysis means beat grid, stems, transcripts, cutout masks and optical flow. A script edit then never revalidates analysis, which is the same reason rust-analyzer stopped rechecking std (about 300 ms per change before that).

  Comemo-style tracking records which analysis facts a selector actually read. Example: changing a section boundary re-expands only selectors that queried that section.
- **Analysis cache (Bazel action cache + content-addressed store).** Key = sha256(media bytes) + tool/model version + parameters; store results in the content-addressed store on disk. Expensive steps include segmentation (fast draft model vs. quality final model are separate keys), beat tracking and stem separation. These survive every script edit and every session.
- **Frame and segment cache.** Each frame's key is the hash of its canonical render recipe: active ops, evaluated parameters, input media hashes and engine version.
  - **Temporal effects** (motion blur, echo, datamosh, feedback, frame blend) add their window's keys to the frame key.
  - **After a one-line edit,** recompute the keys (CPU-cheap), diff them, and re-render only the frames whose key changed. Expect roughly the statement's [t0, t1) plus the temporal tails.
  - **Granularity:** cache per shot segment (between cuts) as low-res proxy chunks for preview and as full-quality chunks for export, which is then concatenated.
  - **Expensive pure nodes** (matte, blur, 2.5D displacement) get their intermediate textures cached by node hash, so recompositing stays a cheap GPU pass.
- **Overseer integration.**
  - The compiler emits *dirty time ranges* after each edit. The browser UI highlights them and renders them nearest the playhead first.
  - `lock` pins the recipe hashes for a range. If a change would alter a locked hash, it fails validation with a clear `E9xx locked range` error, so locks hold mechanically.
  - **Determinism rules:** seeded RNG only, no wall clock, pinned versions for fonts and packs. Without these the hashes mean nothing.

---

## Sources
- [Strudel mini-notation](https://strudel.cc/learn/mini-notation)
- [Strudel conditional modifiers](https://strudel.cc/learn/conditional-modifiers/)
- [Strudel random modifiers](https://strudel.cc/learn/random-modifiers/)
- [TidalCycles mini-notation](https://tidalcycles.org/docs/reference/mini_notation/)
- [TidalCycles conditions](https://tidalcycles.org/docs/reference/conditions/)
- [GSAP position parameter](https://gsap.com/resources/position-parameter/)
- [GSAP llms-full.txt](https://gsap.com/llms-full.txt)
- [AE expressions: interpolation](https://ae-expressions.docsforadobe.dev/general/interpolation/)
- [AE expressions: global (posterizeTime)](https://ae-expressions.docsforadobe.dev/general/global/)
- [MotionScript: bounce and overshoot](https://docs.motionscript.com/articles/bounce-and-overshoot.html)
- [Remotion `<Sequence>`](https://www.remotion.dev/docs/sequence)
- [Motion Canvas flow](https://motioncanvas.io/docs/flow)
- [rust-analyzer: Durable Incrementality](https://rust-analyzer.github.io/blog/2023/07/24/durable-incrementality.html)
- [How Salsa works (rustc dev guide)](https://rustc-dev-guide.rust-lang.org/salsa.html)
- [Typst comemo](https://github.com/typst/comemo)
- [Tree-sitter](https://tree-sitter.github.io/tree-sitter/)
- [Bazel remote caching](https://bazel.build/remote/caching)
- [Grammar Prompting (2305.19234)](https://arxiv.org/abs/2305.19234)
- [Let Me Speak Freely? (2408.02442)](https://arxiv.org/abs/2408.02442)
- [SPEAC, very-low-resource languages (2406.03636)](https://arxiv.org/abs/2406.03636)
- [YieldLang coroutine-constrained generation (2404.05499)](https://www.arxiv.org/abs/2404.05499)
- [CRANE (2502.09061)](https://arxiv.org/pdf/2502.09061)
- [DOMINO (2403.06988)](https://arxiv.org/html/2403.06988v1)
- [Grammar masking for DSL modeling (2407.06146)](https://arxiv.org/html/2407.06146v2)
- [Claude structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [Claude strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use)
