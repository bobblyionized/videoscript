/**
 * The syntax tree of a `.vs` file: what the parser produces and what the
 * compiler and the formatter read. Plain data only, so it can be compared,
 * hashed and saved as JSON.
 *
 * The tree records what was written, not what it means. Names are not
 * resolved, units are not converted and defaults are not filled in; that is the
 * compiler's work. Comments and blank lines are statements of their own, so the
 * formatter can print a file back without losing them.
 *
 * What the parser guarantees about where statements sit, so later stages need
 * not check again:
 *   - `project`, `tempo`, `music`, `imageDecl`, `svgDecl`, `let`, `mark`, `lens`, `seed`,
 *     `scene`, `def` and `include` appear only in `File.body`.
 *   - `note` and `palettes` appear only directly in a scene's body, and
 *     `paletteLine` only in that of a `palettes`, where nothing else can but
 *     `blank` and `comment`.
 *   - `palette`, `bg`, `flash` and `expect` appear only in `File.body` or directly in a
 *     scene's body, and a `palette` says when and how only in a scene.
 *   - an element has other elements in its body only when it is a `group`, a
 *     `panel` or a layout (`holdsOthers`); so has a `def`, a `repeat` and an
 *     `each`, and they count as elements here.
 *   - `em` and `units` appear only directly in the body of a text, or of a
 *     `def` that is used in one, `units` in that of an `svg` too, and `cells` and
 *     `key` only directly in that of a `pixels`.
 *   - `use`, `prop`, `moveProp`, `blank` and `comment` can appear in any body. In that of a
 *     `use`, of an `em` and of a `units` nothing else can.
 * What it writes for a later stage: a value that has to be worked out (a
 * calculation, a function, `$i`) is an `ExprValue`, with nothing checked but its
 * form. The expansion (expand/expand.ts) puts what they come to in their place,
 * and so it does with `def`, `use`, `repeat`, `each` and `include`: the compiler
 * never meets one of them. Only what is written for each letter, word or line of
 * a text, or for each part of a drawing, is left as it is, with the names it can
 * use (`StmtBase.scope`): how many of those there are is known when the text has
 * been laid out.
 * What it leaves to the compiler: whether a property exists or applies, whether
 * a value has the right unit or count, and everything about names and time.
 */
import type { Scope } from "../expand/scope.js";

import type { PatternKind } from "../timeline/ir.js";

/**
 * A source range on one line. Lines and columns are 1-based; the end column is
 * exclusive. Columns count UTF-16 code units, so a column minus one is an index
 * into the line's text.
 */
export interface Span {
  line: number;
  col: number;
  endLine: number;
  endCol: number;
  /** The file, as the script names it, when that is not the main one but one it includes. */
  file?: string;
  /** For a value that a part, a loop or a calculation has given: where it is written, and null when it is written nowhere. */
  written?: Span | null;
}

/** The unit written after a number. `""` is a bare number. */
export type Unit = "" | "%" | "px" | "deg" | "db" | "s" | "ms" | "f" | "b" | "bar" | "fps";

export interface NumValue {
  kind: "num";
  value: number;
  unit: Unit;
  /**
   * The other parts of a sum of several units, `50% - 40px`: each is converted
   * where the value is used, and added. No parser writes it, only `evaluate`.
   */
  more?: { value: number; unit: Unit }[];
  /** How many decimals are written, when the last of them are zeros, which the number does not show: `2.50`. Only what `count` counts to has it. */
  digits?: number;
  /** Whether it is written with its "+" behind the name of an element, `title +5px -5px`: how far from there a place is. */
  plus?: true;
  span: Span;
}

/** A hex colour. `hex` is the 3, 6 or 8 digits as written, without the `#`. */
export interface ColorValue {
  kind: "color";
  hex: string;
  span: Span;
}

/** A quoted string, with its escapes already resolved. */
export interface StrValue {
  kind: "str";
  value: string;
  span: Span;
}

/**
 * A bare word: a `let`, palette, mark or image name, a built-in word such as
 * `white`, `none`, `center` or `end`, or a dotted name such as `logo.end`.
 */
export interface IdentValue {
  kind: "ident";
  name: string;
  /**
   * The copy the word was written in, `""` for none, when that is another than
   * the statement's: a word that was given to a part. If it names an element, it
   * is one that can be named from there. No parser writes it, only the expansion.
   */
  copy?: string;
  span: Span;
}

/** A frame size, `1080x1920`. */
export interface SizeValue {
  kind: "size";
  w: number;
  h: number;
  span: Span;
}

/** A frame rate, `@60`. */
export interface FpsValue {
  kind: "fps";
  value: number;
  span: Span;
}

/** A musical position, `@17:3` or `@17:3.2`: bar, beat and sixteenth, all 1-based. */
export interface MposValue {
  kind: "mpos";
  bar: number;
  beat: number;
  /** Absent when the position names a whole beat. */
  sixteenth?: number;
  span: Span;
}

/**
 * A gradient, `linear(C1 [PLACE], C2 [PLACE], …, ANGLE)` or
 * `radial(C1 [PLACE], C2 [PLACE], …, NAME=VALUE, …)`, with at least two stops;
 * or a pattern, `rings(GROUND, MARKS, NAME=VALUE, …)`, whose stops are its
 * colours and have no places.
 * A solid paint is not a `PaintValue`: it is a `ColorValue` or an `IdentValue`
 * (which also covers `none`).
 */
export interface PaintValue {
  kind: "paint";
  /** `map` is no paint of its own: it is the row of colours that a `gradientmap` takes, `red, blue 40%, black`. */
  paint: "linear" | "radial" | "map" | PatternKind;
  /**
   * The colours. In a `linear` the last one may turn out to be the angle: a
   * name or a calculation does not say what it stands for.
   */
  stops: ColorLike[];
  /** Where each stop is on the way, as far as that is written. Absent when no stop says. */
  places?: (Scalar | null)[];
  /** Degrees, for `linear` only; absent when no angle was written as a number. */
  angle?: number;
  /** What is given by name: `x=30%`. */
  values?: { name: string; nameSpan: Span; value: Scalar }[];
  span: Span;
}

/** A name a loop gives, `$i`, without its `$`. */
export interface VarValue {
  kind: "var";
  name: string;
  span: Span;
}

export type Operator = "+" | "-" | "*" | "/" | "<" | ">" | "<=" | ">=" | "==" | "!=";

/** A part of a calculation. Brackets are not kept: the tree says what they said. */
export type ExprNode =
  | { op: Operator; a: ExprNode; b: ExprNode }
  | { op: "neg"; a: ExprNode }
  /** `span` is that of the name. */
  | { op: "call"; name: string; args: ExprNode[]; span: Span }
  | Value | VarValue;

/** A value that has to be worked out: a calculation in brackets, a function, or a variable. */
export interface ExprValue {
  kind: "expr";
  node: ExprNode;
  span: Span;
}

/**
 * What `mix()` and `alpha()` come to: a colour made of one other or two, which
 * keeps their names, so that it can follow them when the palette changes. No
 * parser writes it, only `evaluate`.
 */
export interface MixValue {
  kind: "mix";
  of: SolidValue[];
  /** How far it is from the first colour to the second, from 0 to 1; 0 when there is one. */
  t: number;
  /** What its own opacity is multiplied by. */
  alpha: number;
  span: Span;
}

/** What stands for a value that could not be worked out, once that has been reported. Nothing more is said about it. */
export interface LostValue {
  kind: "lost";
  span: Span;
}

/** A solid colour, worked out. */
export type SolidValue = ColorValue | IdentValue | MixValue;
/** What can be written where a solid colour goes. `lost` is not written: it is what an expression that failed leaves. */
export type ColorLike = SolidValue | ExprValue | LostValue;

export type Value = NumValue | ColorValue | StrValue | IdentValue | SizeValue | FpsValue | MposValue | PaintValue | ExprValue | MixValue | LostValue;

/**
 * A number, a name that should resolve to one, or a calculation: sizes, counts,
 * and every duration (the `D` and `DUR` of the grammar). A point in time (the
 * `T` and `TIME` of the grammar) is a `TimeExpr`.
 */
export type Scalar = NumValue | IdentValue | ExprValue | LostValue;

/** `<` or `>` in a time: the start or the end of the statement of the same kind that is before this one in its block. */
export interface BesideValue {
  kind: "beside";
  edge: "start" | "end";
  span: Span;
}

/**
 * A point in time: a base, moved by some durations. The base is a time
 * (`12f`), a musical position (`@17:3`), a name (`hit`, `end`, `scene.start`,
 * `logo.end`), a calculation (`(hit + 1b - 2f)`), or `<` or `>`.
 */
export interface TimeExpr {
  base: NumValue | IdentValue | MposValue | ExprValue | BesideValue | LostValue;
  /**
   * `+DUR` and `-DUR`. The sign is kept apart, so `value` is the duration as a
   * reader would say it. The parser writes one at most, and a calculation may
   * come to several.
   */
  offsets: { sign: "+" | "-"; value: Scalar }[];
  span: Span;
}

/** `[ease EASE] [over DUR]`: how something gets from one value to the next. */
export interface Moving {
  /** The name of the easing. */
  ease?: string;
  /** The span of the name. */
  easeSpan?: Span;
  /** What the easing is given: `spring(0.36)`, `bezier(0.2, 0.8, 0.2, 1)`, `steps(4)`. */
  easeArgs?: Scalar[];
  over?: Scalar;
}

/** One `-> VALUES [ease EASE] [over DUR]` of an animation. */
export interface MoveStep extends Moving {
  values: Value[];
  /** From the arrow to the end of the step. */
  span: Span;
}
/** One `-> hold DUR`: the value stays what it is for that long. */
export interface HoldStep {
  hold: Scalar;
  span: Span;
}
export type ChainStep = MoveStep | HoldStep;

/**
 * The right-hand side of a property:
 * `V0 [-> V1 [ease EASE] [over DUR] | -> hold DUR]… [smooth] [every D | loop] [times N] [at T]`.
 * A static property has no steps. `start` and every step's `values` are tuples
 * of one or more values (`tilt 0deg 28deg`).
 */
export interface Chain {
  start: Value[];
  steps: ChainStep[];
  /** One curved move through all the values. Its easing and its length are those of the last step, and no other step has any. */
  smooth?: true;
  /** The chain starts again each time this much has gone by. */
  every?: Scalar;
  /** The chain starts again as soon as it is over. */
  loop?: true;
  /** How many times it runs, with `every` or `loop`. */
  times?: Scalar;
  /** When the chain starts; it belongs to the whole chain, not to the last step. */
  at?: TimeExpr;
}

/** What every statement has. */
export interface StmtBase {
  /** The statement's own line, from its first token to its last (the id included, a trailing comment not). For a block statement this is the header line only. */
  span: Span;
  /** A trailing `#name`. */
  id?: string;
  idSpan?: Span;
  /** A trailing `# text`: the text after the `#`, without the one space that follows it and without trailing spaces. */
  comment?: string;
  /**
   * The path of the copy the statement is in, a key of `File.copies`: `dot.3`,
   * `new`, `new.left`. Its own ID is one within that copy, so in the whole piece
   * it is `dot.3.ID`. No parser writes it, only the expansion.
   */
  copy?: string;
  /** Set by the expansion on a statement that had something to work out: what is in it now is not what is on its line. */
  worked?: true;
  /** Set by the expansion on a statement that is for each letter, word or line of a text by itself: the names that its values can use, once it is known which one it is worked out for. */
  scope?: Scope;
}

/** `project "NAME" [WxH] [@FPS]`. The size and the rate are optional here so that the compiler can report their absence (E211). */
export interface ProjectStmt extends StmtBase {
  kind: "project";
  name: StrValue;
  size?: SizeValue;
  fps?: FpsValue;
}

export interface PaletteEntry {
  name: string;
  nameSpan: Span;
  color: ColorLike;
  /** Set by the expansion when a calculation took the colour, which leaves no name to see that by. */
  used?: true;
}

/** `palette NAME COLOR, …`; in a scene, where it gives names another colour for a while, `palette NAME COLOR, … [ease EASE] [over D] [at T]`. */
export interface PaletteStmt extends StmtBase, Moving {
  kind: "palette";
  entries: PaletteEntry[];
  at?: TimeExpr;
}

/** `palette [ease EASE] [over D] every D [times N] [at T]:` and, under it, one palette to a line: the scene goes from each to the next, again and again. */
export interface PalettesStmt extends StmtBase, Moving {
  kind: "palettes";
  every: Scalar;
  times?: Scalar;
  at?: TimeExpr;
  /** Only `paletteLine`, `blank` and `comment`. */
  body: BlockStmt[];
}

/** `NAME COLOR, …`, one palette of several. */
export interface PaletteLineStmt extends StmtBase {
  kind: "paletteLine";
  entries: PaletteEntry[];
}

/** `tempo BPM [offset T]`. */
export interface TempoStmt extends StmtBase {
  kind: "tempo";
  bpm: Scalar;
  offset?: TimeExpr;
}

/** `music "PATH" [from T] [gain DB]`. */
export interface MusicStmt extends StmtBase {
  kind: "music";
  path: StrValue;
  from?: TimeExpr;
  gain?: Scalar;
}

/** `image NAME = "PATH"`. */
export interface ImageDeclStmt extends StmtBase {
  kind: "imageDecl";
  name: string;
  nameSpan: Span;
  path: StrValue;
  /** As that of a let. */
  used?: true;
}

/** `svg NAME = "PATH"`. */
export interface SvgDeclStmt extends StmtBase {
  kind: "svgDecl";
  name: string;
  nameSpan: Span;
  path: StrValue;
  /** As that of a let. */
  used?: true;
}

/** `let NAME = VALUE`. */
export interface LetStmt extends StmtBase {
  kind: "let";
  name: string;
  nameSpan: Span;
  value: Value;
  /** Set by the expansion when a calculation took the value, which leaves no name to see that by. */
  used?: true;
}

/** `mark NAME at TIME`. */
export interface MarkStmt extends StmtBase {
  kind: "mark";
  name: string;
  nameSpan: Span;
  at: TimeExpr;
}

/** `lens N`. */
export interface LensStmt extends StmtBase {
  kind: "lens";
  value: Scalar;
}

/** `seed N`: what every random number of the piece comes from. */
export interface SeedStmt extends StmtBase {
  kind: "seed";
  value: Scalar;
}

/** What can be expected of a piece. */
export const EXPECTATIONS = ["text", "palette", "fonts", "contrast", "margin", "still"] as const;
export type Expectation = (typeof EXPECTATIONS)[number];

/**
 * `expect text readable`, `expect palette <= N`: what the author wants to be
 * told of when it is not so. At the top level it is for the piece, and in a scene for that
 * scene. All but `text` have a bound.
 */
export interface ExpectStmt extends StmtBase {
  kind: "expect";
  what: Expectation;
  bound?: { op: "<=" | ">="; value: Scalar };
}

/** `bg PAINT`, which can change over time as a property does. Every value in the chain is one paint. */
export interface BgStmt extends StmtBase {
  kind: "bg";
  chain: Chain;
}

/**
 * `scene NAME [for D] [origin X Y Z] [intent "…"]:`. The duration is optional
 * here so that the compiler can report its absence (E301). A scene with no body
 * may be written without the colon.
 */
export interface SceneStmt extends StmtBase {
  kind: "scene";
  name: string;
  nameSpan: Span;
  duration?: Scalar;
  origin?: [Scalar, Scalar, Scalar];
  intent?: StrValue;
  transition?: TransitionClause;
  body: BlockStmt[];
}

/** `transition NAME WHAT D rows N bars C1, C2 ease NAME` in the header of a scene: how the one before goes over into it. */
export interface TransitionClause extends Omit<Moving, "over"> {
  /** Which transition. */
  name: IdentValue;
  /**
   * What stands behind the name: what the transition takes, a colour, an angle or a length, and how long it is. Each is a
   * list, with one value in it but where there are commas between several colours. Which is which only the table of the
   * transitions can say.
   */
  args: Value[][];
  /** Of a `scramble`: into how many rows it cuts the two pictures, and the colours of the bars among them. */
  rows?: Scalar;
  bars?: Value[];
  /** From the word "transition" to the end of what belongs to it. */
  span: Span;
}

/** `note "…" [at T]`, directly inside a scene. With a time it is about that moment, which the storyboard then shows. */
export interface NoteStmt extends StmtBase {
  kind: "note";
  text: StrValue;
  at?: TimeExpr;
}

/** `[at T] [for D | until T]`: when something is there. */
export interface Timed {
  at?: TimeExpr;
  /** `for D`. */
  duration?: Scalar;
  /** `until T`, in place of `for D`. */
  until?: TimeExpr;
}

/** `stagger D [from WORD]`: each copy of a loop, or each child of a layout, starts `D` later than the one before. `spread D` says how much later the last one does. */
export interface Stagger {
  /** True for `spread`. */
  total: boolean;
  by: Scalar;
  /** Which copy goes first: one of `STAGGER_FROM`. */
  from?: IdentValue;
  /** The word. */
  span: Span;
}

/** The groups that give each child a place. */
export type LayoutKind = "row" | "stack" | "grid" | "ring";
export type ElementKind = "group" | "panel" | LayoutKind | "rect" | "ellipse" | "poly" | "star" | "line" | "burst" | "path" | "pixels" | "text" | "image" | "svg";

export const isLayout = (kind: string): kind is LayoutKind => kind === "row" || kind === "stack" || kind === "grid" || kind === "ring";
/** Whether other elements can stand in it. */
export const holdsOthers = (kind: ElementKind): boolean => kind === "group" || kind === "panel" || isLayout(kind);

/** What the header of a layout says by name, each at most once. */
export interface LayoutOptions {
  /** `gap G`, and of a grid `gap GX GY` too. */
  gap?: Scalar[];
  /** `align WORD`, of a row and a stack. */
  align?: IdentValue;
  /** `cell W H`, of a grid. */
  cell?: Scalar[];
  /** `start A`, `arc A` and `face WORD`, of a ring. */
  start?: Scalar;
  arc?: Scalar;
  face?: IdentValue;
}

/** What an element is as large as in place of a size of its own. */
export type SizedBy =
  /** `panel hug PX [PY]`: by what is in it. */
  | { word: "hug" }
  /** `rect around NAME [PX [PY]]`, and the same with `ellipse`; `line under NAME [GAP]`. */
  | { word: "around" | "under"; name: IdentValue };

/**
 * An element header and its body. `args` are the values after the keyword, in
 * the order of the grammar:
 *   group (none) · panel W H · rect W H · ellipse W H · poly SIDES R · star POINTS R INNER ·
 *   line X1 Y1 X2 Y2 · burst COUNT INNER OUTER · path "data" · pixels SIZE · text "…" · image NAME · svg NAME [WIDTH] ·
 *   row (none) · stack (none) · grid COLUMNS · ring R
 * With `by` they are the distances that go with that, as many as are written.
 * Numbers may be names or calculations (`Scalar`), and so may the string of
 * `path` and `text`; the argument of `image` is always a name.
 */
export interface ElementStmt extends StmtBase, Timed {
  kind: "element";
  element: ElementKind;
  args: (Scalar | StrValue)[];
  by?: SizedBy;
  /** `radius R` in the header of a `rect` or a `panel`. */
  radius?: Scalar;
  /** What a layout says of its slots; absent when it says nothing. */
  layout?: LayoutOptions;
  /** Of a layout: its children come one after the other. */
  stagger?: Stagger;
  body: BlockStmt[];
}

/**
 * `NAME chain`. Inside a block any word that starts a line is taken as a
 * property name; whether the property exists is the compiler's question (E202).
 */
export interface PropStmt extends StmtBase {
  kind: "prop";
  name: string;
  nameSpan: Span;
  chain: Chain;
  /**
   * What belongs to the line and not to its steps: for how long each drawing of a `wobble` is there, how often a `scramble`
   * or a `displace` is drawn again, and how far apart the copies of an `echo` are; the seed of a `scramble`; how much
   * of it the last copy of an echo has lost, and how much smaller that is.
   */
  every?: Scalar;
  seed?: Scalar;
  fade?: Scalar;
  taper?: Scalar;
}

/**
 * `wiggle NAME AMOUNT… every D [seed N] [at T]`, and the same with `sway` and
 * without a seed: a motion without an end, added to what the property does.
 */
export interface MovePropStmt extends StmtBase {
  kind: "moveProp";
  move: "wiggle" | "sway";
  /** The property. */
  name: string;
  nameSpan: Span;
  amounts: Value[];
  every: Scalar;
  seed?: Scalar;
  at?: TimeExpr;
}

/** `row "…"` under a `pixels`: one line of its picture, a character for each cell. */
export interface CellsStmt extends StmtBase {
  kind: "cells";
  text: StrValue | IdentValue | ExprValue;
}

/** `key LETTER COLOR, …` under a `pixels`: what the letters in its rows stand for. */
export interface KeyStmt extends StmtBase {
  kind: "key";
  entries: PaletteEntry[];
}

/** `em:` under a text: how the words between stars in it look. */
export interface EmStmt extends StmtBase {
  kind: "em";
  body: BlockStmt[];
}

/** What a text can be taken apart into. */
export type UnitKind = "letter" | "word" | "line";

/** `each letter [stagger …] [at T]:` under a text, or `each word`, or `each line`, and `each path` under a drawing: what each of them does by itself. */
export interface UnitsStmt extends StmtBase {
  kind: "units";
  by: UnitKind | "path";
  stagger?: Stagger;
  at?: TimeExpr;
  body: BlockStmt[];
}

/**
 * `in NAME [WHAT] [D] [by letter|word|line] [stagger …] [ease EASE] [at T]`, and the same with `out`: one of the
 * ready-made ways to come and to go.
 */
export interface MoveStmt extends StmtBase, Omit<Moving, "over"> {
  kind: "move";
  way: "in" | "out";
  /** Which move. A name that a part is given can stand for it. */
  name: IdentValue;
  /** What stands behind the name: what the move takes, a colour or an angle, and how long it is. Which is which only the table of moves can say. */
  args: Value[];
  /** Of a text: what moves by itself. */
  by?: UnitKind;
  /** The span of `by letter`. */
  bySpan?: Span;
  stagger?: Stagger;
  at?: TimeExpr;
}

/** `type [D | over D] [cursor bar|block|none] [at T]` under a text: its letters come one after the other. */
export interface TypeStmt extends StmtBase {
  kind: "type";
  /** How long each letter takes. */
  each?: Scalar;
  /** How long all of them take, in place of `each`. */
  over?: Scalar;
  /** One of `CURSORS`. */
  cursor?: IdentValue;
  at?: TimeExpr;
}

/** `decode [D] [stagger …] [at T]` under a text: every letter is looked for among others until it is found. */
export interface DecodeStmt extends StmtBase {
  kind: "decode";
  /** How long it takes until the first letter is found. */
  duration?: Scalar;
  stagger?: Stagger;
  at?: TimeExpr;
}

/** `flash COLOR DUR [at T]`. */
export interface FlashStmt extends StmtBase {
  kind: "flash";
  color: ColorLike;
  duration: Scalar;
  at?: TimeExpr;
}

export interface Param {
  name: string;
  nameSpan: Span;
  default?: Value;
}

/**
 * `def NAME[(PARAM [= DEFAULT], …)]:`. With something to draw in it, it is a part;
 * with nothing but properties, a style.
 */
export interface DefStmt extends StmtBase {
  kind: "def";
  name: string;
  nameSpan: Span;
  params: Param[];
  body: BlockStmt[];
}

/** One value given to a part: by its place, or by the name of the parameter. */
export interface Arg {
  name?: string;
  nameSpan?: Span;
  value: Value;
}

/** `use NAME[(VALUE, NAME=VALUE, …)] [at T] [for D | until T]`, and lines of its own for a part. */
export interface UseStmt extends StmtBase, Timed {
  kind: "use";
  name: string;
  nameSpan: Span;
  args: Arg[];
  body: BlockStmt[];
}

/** `repeat N [as NAME] [stagger …] [at T] [for D | until T]:`, or `repeat COLSxROWS`. */
export interface RepeatStmt extends StmtBase, Timed {
  kind: "repeat";
  count: Scalar | SizeValue;
  as?: string;
  asSpan?: Span;
  stagger?: Stagger;
  body: BlockStmt[];
}

/** `each NAME[, NAME …] in ITEM, ITEM, … [stagger …] [at T] [for D | until T]:`. Every item has a value for each name. */
export interface EachStmt extends StmtBase, Timed {
  kind: "each";
  names: string[];
  nameSpans: Span[];
  items: Value[][];
  stagger?: Stagger;
  body: BlockStmt[];
}

/** `include "PATH"`. */
export interface IncludeStmt extends StmtBase {
  kind: "include";
  path: StrValue;
}

/** An empty line. */
export interface BlankStmt extends StmtBase {
  kind: "blank";
}

/** A line that is only a comment. `text` follows the same rule as `StmtBase.comment`. */
export interface CommentStmt extends StmtBase {
  kind: "comment";
  text: string;
}

/** What can stand at the top level of a file. */
export type TopStmt =
  | ProjectStmt | PaletteStmt | TempoStmt | MusicStmt | ImageDeclStmt | SvgDeclStmt | LetStmt | MarkStmt | LensStmt | SeedStmt
  | DefStmt | IncludeStmt | UseStmt | RepeatStmt | EachStmt
  | BgStmt | SceneStmt | ElementStmt | PropStmt | MovePropStmt | FlashStmt | ExpectStmt | BlankStmt | CommentStmt;

/** What can stand inside a scene or an element. */
export type BlockStmt = NoteStmt | PaletteStmt | PalettesStmt | PaletteLineStmt | BgStmt | ElementStmt | EmStmt | UnitsStmt | CellsStmt | KeyStmt | UseStmt | RepeatStmt | EachStmt | PropStmt | MovePropStmt
  | MoveStmt | TypeStmt | DecodeStmt | FlashStmt | ExpectStmt | BlankStmt | CommentStmt;

export type Stmt = TopStmt | BlockStmt;

/** A statement that other lines can stand under. */
export type Header = Extract<Stmt, { body: BlockStmt[] }>;
export const isHeader = (s: Stmt): s is Header => "body" in s;

/** One copy that a loop or a part has made, and what the loop gave it. */
export interface Copy {
  /** The path of the copy this one is in. */
  outer?: string;
  /** Where the loop or the `use` is written. */
  span: Span;
  /** The name of the part, for a `use`. */
  part?: string;
  /** For a loop: which one it is, counted from 0, of how many, and how far along that is, from 0 to 1. */
  i?: number;
  n?: number;
  t?: number;
  /** How much later than the loop it starts, as it could be written. Only with a `stagger`. */
  d?: string;
}

export interface File {
  kind: "file";
  body: TopStmt[];
  /** True when something in it has to be worked out (see `ExprValue`) before it can be compiled. A file that says nothing of the kind skips that stage. */
  live?: true;
  /** Every copy in the file by its path. Only a tree that the expansion has made has any. */
  copies?: Record<string, Copy>;
}
