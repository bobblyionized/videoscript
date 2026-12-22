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
 *   - `project`, `palette`, `tempo`, `music`, `imageDecl`, `let`, `mark`, `lens`
 *     and `scene` appear only in `File.body`.
 *   - `note` appears only directly in a scene's body.
 *   - `bg` and `flash` appear only in `File.body` or directly in a scene's body.
 *   - an element has other elements in its body only when it is a `group` or a `panel`.
 *   - `em` appears only directly in a text's body, and has only `prop`, `blank`
 *     and `comment` in its own.
 *   - `prop`, `blank` and `comment` can appear in any body.
 * What it leaves to the compiler: whether a property exists or applies, whether
 * a value has the right unit or count, and everything about names and time.
 */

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
}

/** The unit written after a number. `""` is a bare number. */
export type Unit = "" | "%" | "px" | "deg" | "db" | "s" | "ms" | "f" | "b" | "bar";

export interface NumValue {
  kind: "num";
  value: number;
  unit: Unit;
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
 * A gradient, `linear(C1, C2, …, ANGLE)` or `radial(C1, C2, …)`, with at least
 * two stops. A solid paint is not a `PaintValue`: it is a `ColorValue` or an
 * `IdentValue` (which also covers `none`).
 */
export interface PaintValue {
  kind: "paint";
  paint: "linear" | "radial";
  stops: (ColorValue | IdentValue)[];
  /** Degrees, for `linear` only; absent when no angle was written. Always a literal: a name in the last place is a stop. */
  angle?: number;
  span: Span;
}

export type Value = NumValue | ColorValue | StrValue | IdentValue | SizeValue | FpsValue | MposValue | PaintValue;

/**
 * A number or a name that should resolve to one: sizes, counts, and every
 * duration (the `D` and `DUR` of the grammar). A point in time (the `T` and
 * `TIME` of the grammar) is a `TimeExpr`.
 */
export type Scalar = NumValue | IdentValue;

/**
 * A point in time: a base, optionally moved by a duration. The base is a time
 * (`12f`), a musical position (`@17:3`) or a name (`hit`, `end`, `scene.start`,
 * `logo.end`).
 */
export interface TimeExpr {
  base: NumValue | IdentValue | MposValue;
  /** `+DUR` or `-DUR`. The sign is kept apart, so `value` is the duration as a reader would say it. */
  offset?: { sign: "+" | "-"; value: Scalar };
  span: Span;
}

/** One `-> VALUES [ease NAME] [over DUR]` of an animation. */
export interface ChainStep {
  values: Value[];
  ease?: string;
  easeSpan?: Span;
  over?: Scalar;
  /** From the arrow to the end of the step. */
  span: Span;
}

/**
 * The right-hand side of a property: `V0 [-> V1 [ease NAME] [over DUR]]… [at T]`.
 * A static property has no steps. `start` and every step's `values` are tuples
 * of one or more values (`tilt 0deg 28deg`).
 */
export interface Chain {
  start: Value[];
  steps: ChainStep[];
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
  color: ColorValue | IdentValue;
}

/** `palette NAME COLOR, …`. */
export interface PaletteStmt extends StmtBase {
  kind: "palette";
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
}

/** `let NAME = VALUE`. */
export interface LetStmt extends StmtBase {
  kind: "let";
  name: string;
  nameSpan: Span;
  value: Value;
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

/** `bg PAINT`. */
export interface BgStmt extends StmtBase {
  kind: "bg";
  paint: ColorValue | IdentValue | PaintValue;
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
  body: BlockStmt[];
}

/** `note "…"`, directly inside a scene. */
export interface NoteStmt extends StmtBase {
  kind: "note";
  text: StrValue;
}

export type ElementKind = "group" | "panel" | "rect" | "ellipse" | "poly" | "star" | "line" | "path" | "text" | "image";

/**
 * An element header and its body. `args` are the values after the keyword, in
 * the order of the grammar:
 *   group (none) · panel W H · rect W H · ellipse W H · poly SIDES R · star POINTS R INNER ·
 *   line X1 Y1 X2 Y2 · path "data" · text "…" · image NAME
 * Numbers may be names (`Scalar`); the string of `path` and `text` may be a
 * name; the argument of `image` is always a name.
 */
export interface ElementStmt extends StmtBase {
  kind: "element";
  element: ElementKind;
  args: (Scalar | StrValue)[];
  /** `radius R` in the header of a `rect` or a `panel`. */
  radius?: Scalar;
  at?: TimeExpr;
  /** `for D`. */
  duration?: Scalar;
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
}

/** `em:` under a text: how the words between stars in it look. */
export interface EmStmt extends StmtBase {
  kind: "em";
  body: BlockStmt[];
}

/** `flash COLOR DUR [at T]`. */
export interface FlashStmt extends StmtBase {
  kind: "flash";
  color: ColorValue | IdentValue;
  duration: Scalar;
  at?: TimeExpr;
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
  | ProjectStmt | PaletteStmt | TempoStmt | MusicStmt | ImageDeclStmt | LetStmt | MarkStmt | LensStmt
  | BgStmt | SceneStmt | ElementStmt | PropStmt | FlashStmt | BlankStmt | CommentStmt;

/** What can stand inside a scene or an element. */
export type BlockStmt = NoteStmt | BgStmt | ElementStmt | EmStmt | PropStmt | FlashStmt | BlankStmt | CommentStmt;

export type Stmt = TopStmt | BlockStmt;

/** The statements that have others indented under them. */
export type BlockHeader = SceneStmt | ElementStmt | EmStmt;
export const isBlockHeader = (s: Stmt): s is BlockHeader => s.kind === "scene" || s.kind === "element" || s.kind === "em";

export interface File {
  kind: "file";
  body: TopStmt[];
}
