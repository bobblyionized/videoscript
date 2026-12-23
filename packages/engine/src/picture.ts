/**
 * Draws pictures: the layers of a frame, and before them the groups among them
 * that are drawn as one, each into a texture of its own.
 *
 * A frame goes in two steps. First everything is placed: what each layer is
 * drawn from, where, and how it is read. All textures are looked up then,
 * since a lookup may rasterize and leave the context in any state. A group that
 * is a picture gets a *sheet*, a target large enough for the part of it that
 * shows at the size it is shown at, and what is in it is placed on that. Then
 * the sheets are drawn, the innermost first, and at last the frame.
 *
 * A sheet is kept until the next frame. When the group is the same then, in all
 * but its place, nothing in it is even looked at: a card that flies through the
 * picture costs one draw.
 *
 * The parts of a group that is no picture get one too for as long as they move as
 * one or are out of focus, so that they are blurred as one (together.ts).
 *
 * What is done to a finished picture, of a group or of anything else, comes
 * between the two: a shadow, a glow, a blur is drawn into a target of its own
 * (effects.ts), which is kept in the same way. Only what the camera has out of
 * focus is made soft where it is drawn, for how soft changes from pixel to pixel.
 *
 * Sheets are premultiplied and clear where nothing is, and their texels are
 * counted from a point that stays where it is on the group, so what is in a
 * panel that grows lies on the same texels on every frame. Which point that is
 * decides how sharp the group is, for a texture that is read between its texels
 * loses some of its finest detail: see `gridOf`.
 */
import { type BlendMode, type Defocus, type DrawLayer, type MovingBox, type Picture, type RoundBox } from "@videoscript/lang";
import { common, isEmpty } from "./blur.js";
import { isSound, isUntouched, planEffects, runEffects, sketched, treatmentNeeds, treatmentReach, type Plan, type Subject, type Treatment } from "./effects.js";
import { createProgram, deleteProgram, uniform, type Program } from "./gl/program.js";
import { createTexture, deleteTexture, makeLevels, type Target } from "./gl/targets.js";
import type { Outlines } from "./letters.js";
import { cornerOf, type LayerTexture, type SeenIn, type TextureLookup } from "./layer-texture.js";
import {
  MAX_BLUR_TAPS, MOST_SPREAD, aimHomography, cameraOf, filterReads, invert3, isStill, layerHomography, nearEdge, onScreenScale, reachedBy, shiftHomography, shownPart, spreadOf, tapBounds, tapHomographies,
  tapsOver,
  type Rect,
} from "./math.js";
import { Passes, type Lent } from "./passes.js";
import type { Filling } from "./patterns.js";
import { TargetPool } from "./pool.js";
import { scaleSeen } from "./raster-cache.js";
import { MAX_TEXTURE_SIDE, contentBox, gridShift, paintedBox, rasterSize, scaleStep, spill } from "./raster.js";
import type { Quality } from "./renderer.js";
import { BOX_FRAG } from "./shaders/box.frag.js";
import { CALM_LAYER_FRAG, SOFT_LAYER_FRAG } from "./shaders/layer.frag.js";
import { HELD_FRAG } from "./shaders/effects.frag.js";
import { QUAD_ATTRIBUTES, QUAD_VERT } from "./shaders/quad.vert.js";
import { together } from "./together.js";

type BlendFactor = "ZERO" | "ONE" | "DST_COLOR" | "SRC_ALPHA" | "ONE_MINUS_SRC_ALPHA" | "ONE_MINUS_SRC_COLOR" | "ONE_MINUS_DST_ALPHA";
type Factors = readonly [source: BlendFactor, destination: BlendFactor];

/**
 * Blend factors for the colour channels, as the names of GL constants:
 * result = source x first + destination x second. The source is premultiplied
 * and the destination opaque, so with layer colour s, coverage a and
 * destination d:
 *
 *   normal    s·a + d·(1 - a)
 *   add       s·a + d
 *   screen    s·a + d·(1 - s·a)      which is 1 - (1 - d)(1 - s) at full coverage
 *   multiply  s·a·d + d·(1 - a)      which is s·d at full coverage
 *
 * On the frame alpha is never written: it stays opaque. In a picture that is
 * clear to begin with, alpha is written as `normal` writes it in every mode,
 * and the same sums hold for colours that are premultiplied on both sides. Only
 * `multiply` lacks something there: where the picture is clear, the layer lies
 * on nothing and shows as it is, which is s·a·(1 - the picture's alpha) more,
 * and a second draw.
 */
export const BLEND_FACTORS: Record<BlendMode, Factors> = {
  normal: ["ONE", "ONE_MINUS_SRC_ALPHA"],
  add: ["ONE", "ONE"],
  screen: ["ONE", "ONE_MINUS_SRC_COLOR"],
  multiply: ["DST_COLOR", "ONE_MINUS_SRC_ALPHA"],
};
const NORMAL = BLEND_FACTORS.normal;
/** What is there stays as it is. */
const LEAVE: Factors = ["ZERO", "ONE"];
/** What is there is kept as far as the source covers it, or as far as it does not. */
const CUT: Factors = ["ZERO", "SRC_ALPHA"];
const CUT_OUT: Factors = ["ZERO", "ONE_MINUS_SRC_ALPHA"];

/** A sketch line is a pixel thick for each time this many output pixels go into the width of the frame. */
const SKETCH_WIDTH = 270;
/** How far apart the reads are that take the grain out of a picture, in widths of a line. Five of them make a row. */
const CALM = 1.5;

/**
 * How thick the sketch's lines are, in output pixels, on a frame that many
 * pixels wide, and how far its edge filter reaches. Every panel is shown at
 * the same width, so a frame drawn larger needs thicker lines to look the same
 * there: a little over a pixel on a panel 320 px wide.
 */
export function sketchReach(width: number): number {
  return Number.isFinite(width) ? Math.max(1, Math.round(width / SKETCH_WIDTH)) : 1;
}

/** Clear texels round what is on a sheet: one for an edge to fade over when it is drawn there, and one when the sheet is. */
const MARGIN = 2;
/** A picture is drawn whole while that takes no more than so many times the pixels it is shown on. Then it need not be drawn again when it moves. */
const WORTH_IT = 2;
const SMALL = 512 * 512;
/** A sheet has at most so many texels for each pixel of what it is put on, or as many as a small one may have. Only a plane in so steep a perspective asks for more that its near end alone is worth them, and then a preview would cost as much as the video does. */
const MOST_TEXELS = 10;
const ROOM = 1024 * 1024;
/** Farther out than this, in its own pixels, nothing of a picture is drawn. */
const FAR_OUT = 1e5;
/** Lengths within this of a whole texel count as that many texels. */
const SNAP = 1e-6;
/** Two sheets whose texels lie on the group to within this part of a texel in the same way are one. */
const PHASES = 256;
/** What is spread by less than this many pixels is in focus. */
const IN_FOCUS = 0.25;

interface Size {
  width: number;
  height: number;
}

/** What is drawn into: a part of what a camera sees, at some number of pixels to one of the picture's. */
export interface View extends SeenIn {
  /** How large all that the camera sees would be, in pixels. It need not be a whole number of them. */
  full: Size;
  /** How far apart the reads are that make a photograph calm on the storyboard, in pixels; 0 in a video. */
  calm: number;
}

/** The view of a whole frame. */
export function frameView(picture: Picture, size: Size, quality: Quality): View {
  const scale = quality.scale > 0 && Number.isFinite(quality.scale) ? quality.scale : 1;
  return { picture, scale, full: size, x: 0, y: 0, ...size, calm: quality.look === "sketch" ? CALM * sketchReach(size.width) : 0 };
}

/** How soft the camera's focus leaves a layer: at each pixel of the target by `min(most, strength * |1 - focus * near|)` pixels. */
interface Soft {
  strength: number;
  focus: number;
  most: number;
  /** One over the distance from the camera, as it changes over the target: so much for each pixel to the right and down, and what it is at the corner. */
  near: [number, number, number];
  /** The most that anything of the layer is spread. */
  reach: number;
}

/** What a layer is drawn from, and the ways from there to the view: one for every tap of its blur. */
interface Found {
  texture: LayerTexture;
  homographies: number[][];
  opacity: number;
  blend: BlendMode;
  calm: number;
  /** null for one that is in focus everywhere. */
  soft: Soft | null;
  /** What it is cut by, in the pixels of the layer from the corner of the texture's box; null for a layer that is seen whole. */
  edges: DrawLayer["edges"];
  /** `by` is null for a mask that covers nothing. */
  mask: { by: Found | null; invert: boolean } | null;
}

/** One draw of a texture. */
interface Drawn {
  texture: LayerTexture;
  opacity: number;
  blend: BlendMode;
  /** The part of the target the draw covers, in its pixels. */
  rect: Rect;
  /** How many times the layer is sampled across the shutter: 1 when it is not blurred. */
  taps: number;
  /** How many reads of the texture each of those samples takes along the way the layer is squeezed; 0 for a plain one. */
  reads: number;
  /** How many parts that way is read in, by all the samples together. */
  strips: number;
  /** Whether the texture is read from its coarser levels. */
  levels: boolean;
  calm: number;
  soft: Soft | null;
  edges: DrawLayer["edges"];
  /** Target pixel to layer pixel for every tap: `taps` 3x3 matrices, each column by column, one after another. */
  inverses: Float32Array;
}
/** A layer under a mask: it is drawn apart, on the part of the target it covers, and cut there. */
interface Masked {
  /** That part. One that is out of focus is cut before it is made soft, and then it reaches past the target. */
  apart: Rect;
  /** The part of the target it covers in the end. */
  rect: Rect;
  opacity: number;
  blend: BlendMode;
  soft: Soft | null;
  own: Drawn;
  by: Placed;
  invert: boolean;
}
export type Placed = Drawn | Masked;

/** A group as a texture. */
interface Sheet {
  picture: Picture;
  /** Everything else that decides what is on it. */
  key: string;
  target: Target;
  texture: LayerTexture;
  /** Where the texture's box begins, in the picture's pixels. */
  corner: { x: number; y: number };
  view: View;
  /** What is drawn on it; null once it is there. */
  placed: Placed[] | null;
  /** Whether it will do for another frame. One with a stand-in for an image on it will not: the image may come in. */
  lasts: boolean;
  /** The last frame that it was used on. */
  used: number;
}

/** A texture with something done to it. */
interface Treated {
  from: Subject;
  treatment: Treatment;
  /** Which part of it that is. */
  key: string;
  plan: Plan;
  /** What it is drawn in, once it is. */
  target: Target | null;
  texture: LayerTexture;
  /** Where that begins, in the layer's pixels. */
  corner: { x: number; y: number };
  used: number;
}

/** Whether something on a picture glows. Its light is added to what is behind it, and that may be more than a screen can show. */
export const glows = (picture: Picture): boolean => picture.layers.some(({ opacity, effects, picture: own }) =>
  opacity > 0 && (effects.some(({ kind, values: [radius = 0, strength = 0] }) => kind === "glow" && radius > 0 && strength > 0) || (own !== null && glows(own))));

export class Painter {
  private readonly pool: TargetPool;
  /** What is done to a texture or to a finished frame. Who draws a frame of several pictures needs them too. */
  readonly passes: Passes;
  private readonly boxes: Program;
  /** The mask of what a pattern covers all of. Made when the first of those is drawn. */
  private filled: WebGLTexture | null = null;
  /** Draws the photographs of a storyboard. Made when the first of them is: an export never needs it. */
  private calmLayers: Program | null = null;
  /** Draws what is out of focus. */
  private softLayers: Program | null = null;
  private sheets: Sheet[] = [];
  private treated: Treated[] = [];
  /** What has still to be drawn before this frame, in this order: what is in something else comes before it. */
  private due: (Sheet | Treated)[] = [];
  private frame = 0;
  private pictures = 0;
  private treatments = 0;
  /** How many stand-ins have been placed. */
  private standIns = 0;
  private extents = new Map<Picture, Rect | null>();
  private textures: TextureLookup = () => null;
  private glyphs: Outlines = {};
  private taps = 1;

  /** `layers` is the program that draws a layer. Whoever draws has the unit square bound. */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly layers: Program) {
    this.pool = new TargetPool(gl);
    this.passes = new Passes(gl, this.pool);
    this.boxes = createProgram(gl, "box", QUAD_VERT, BOX_FRAG, QUAD_ATTRIBUTES);
  }

  // -------------------------------------------------------------------------
  // Placing
  // -------------------------------------------------------------------------

  /**
   * A new frame. All that is on it is placed after this and before `drawSheets`, one picture after the other where it has
   * several, and `done` says that it is drawn. `glyphs` is the recipe's table of outlines.
   */
  begin(glyphs: Outlines, textures: TextureLookup, blurTaps: number): void {
    this.frame++;
    // A frame that failed half way has left pictures behind that were placed and never drawn.
    if (this.due.length > 0) this.forget();
    this.extents.clear();
    this.glyphs = glyphs;
    this.textures = textures;
    this.taps = blurTaps;
  }

  /**
   * Works out what a picture of the frame takes: for each layer that shows, its texture, a
   * rectangle of output pixels that covers it, and the way back from an output
   * pixel to a layer pixel for every tap of its motion blur. Layers that draw
   * nothing are left out, and a layer whose geometry already rules it out is
   * never looked up.
   */
  place(view: View, layers: readonly DrawLayer[]): Placed[] {
    this.passes.calm = view.calm;
    return this.placeOn(view, layers);
  }

  private placeOn(view: View, layers: readonly DrawLayer[]): Placed[] {
    return together(view.picture, layers, { motion: this.taps > 1, focus: view.calm === 0 }).flatMap((layer) => {
      const found = this.find(layer, view);
      return (found && this.put(found, view)) ?? [];
    });
  }

  private find(layer: DrawLayer, view: View): Found | null {
    const opacity = Math.min(1, layer.opacity);
    if (!(opacity > 0) || !isSound({ ...layer, filling: fillingOf(layer) })) return null;
    if (layer.kind === "backdrop" && fillingOf(layer) !== null) return this.groundIn(layer, view, view.full.width / view.picture.width);
    // One homography for a layer that is still, for a backdrop, and at one tap; one for every tap otherwise.
    const drawn: Rect = { x0: view.x, y0: view.y, x1: view.x + view.width, y1: view.y + view.height };
    const seen = tapHomographies(view.picture, layer, this.taps, view.full, { holds: () => this.holds(layer), drawn });
    if (!seen) return null;
    const near = layer.kind === "backdrop" ? null : nearEdge(cameraOf(view.picture, layer).viewProj, layer.model, layer.width, layer.height);
    if (near === "nothing") return null;
    let homographies = view.x === 0 && view.y === 0 ? seen : seen.map((h) => aimHomography(h, view.x, view.y));
    // A storyboard shows what is in the picture and where, and its pencil draws a soft edge as two lines. So nothing is blurred there, nor out of focus.
    const { blur } = layer;
    const filling = fillingOf(layer);
    const treatment: Treatment = view.calm > 0 ? { filling, effects: sketched(layer.effects), blur: 0 } : { filling, effects: layer.effects, blur };

    let texture: LayerTexture | null;
    let edges = near === null ? layer.edges : [...(layer.edges ?? []), near];
    /** Where the layer's box begins, in the pixels that the homographies count. */
    let [x, y] = [0, 0];
    /** What is drawn in the layer's place begins at another point of it. */
    const from = (corner: { x: number; y: number }): void => {
      homographies = homographies.map((h) => shiftHomography(h, corner.x, corner.y));
      edges &&= edges.map((edge) => ({ ...edge, d: edge.d - edge.x * corner.x - edge.y * corner.y }));
      [x, y] = [x - corner.x, y - corner.y];
    };
    if (layer.picture !== null) {
      const sheet = this.sheetOf(layer, layer.picture, homographies, view, treatment);
      if (!sheet) return null;
      texture = sheet.texture;
      from(sheet.corner);
    } else {
      texture = this.textures(layer, view);
      if (!texture) return null;
      if (texture.missing) this.standIns++;
    }
    if (!isUntouched(treatment, texture.scale)) {
      // A texture has a largest size. A pattern is drawn as fine as it is seen all the same.
      const finer = filling === null ? 1 : (scaleSeen(view, layer, layer, this.glyphs) ?? 1) / texture.scale;
      const treated = this.treat(texture, { x0: x, y0: y, x1: x + layer.width, y1: y + layer.height }, treatment, layer.defocus, homographies, view, finer);
      if (!treated) return null;
      texture = treated.texture;
      from(treated.corner);
    }
    const soft = softOn(layer.defocus, homographies, boxOf(texture), view);
    const mask = layer.mask === null ? null : { by: this.find(layer.mask.layer, view), invert: layer.mask.invert };
    return { texture, homographies, opacity, blend: layer.blend, calm: texture.picture === true ? view.calm : 0, soft, edges, mask };
  }

  /** Where something is drawn on a target of this size; `null` when nothing of it shows. */
  private put(found: Found, size: Size): Placed | null {
    const { texture, homographies, opacity, blend, calm, soft, edges, mask } = found;
    if (mask !== null && soft !== null) return this.putSoft(found, soft, size);
    const cover = this.cover(homographies, texture, size, soft);
    if (!cover) return null;
    const plain: Drawn = { texture, opacity, blend, calm, soft, edges, ...cover };
    if (mask === null) return plain;
    const by = mask.by === null ? null : this.put(mask.by, size);
    if (by === null) return mask.invert ? plain : null;
    const [a, b] = [cover.rect, by.rect];
    const rect: Rect = mask.invert ? a : { x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) };
    if (!(rect.x1 > rect.x0) || !(rect.y1 > rect.y0)) return null;
    const part = { width: rect.x1 - rect.x0, height: rect.y1 - rect.y0 };
    const own = this.put({ ...aimed(found, rect.x0, rect.y0), mask: null }, part) as Drawn | null;
    if (own === null) return null;
    const over = this.put(aimed(mask.by!, rect.x0, rect.y0), part);
    if (over === null) return mask.invert ? plain : null;
    return { apart: rect, rect, opacity, blend, soft: null, own, by: over, invert: mask.invert };
  }

  /**
   * The same for a layer under a mask that is out of focus. The two of them are
   * one thing, so they are put together as if they were in focus, and what comes
   * out is made soft. For that it has to be there as far past the target as the
   * softness reaches in from outside.
   */
  private putSoft(found: Found, soft: Soft, size: Size): Placed | null {
    const past = Math.ceil(soft.reach);
    const around = { width: size.width + 2 * past, height: size.height + 2 * past };
    const inFocus = (one: Found): Found => ({ ...one, soft: null, mask: one.mask && { ...one.mask, by: one.mask.by && inFocus(one.mask.by) } });
    const put = this.put(aimed(inFocus(found), -past, -past), around);
    if (put === null) return null;
    // A mask that covers nothing, and leaves the layer as it is.
    if (!("own" in put)) return this.put({ ...found, mask: null }, size);
    const { x0, y0, x1, y1 } = put.apart;
    const apart: Rect = { x0: x0 - past, y0: y0 - past, x1: x1 - past, y1: y1 - past };
    const rect: Rect = { x0: Math.max(0, apart.x0 - past), y0: Math.max(0, apart.y0 - past), x1: Math.min(size.width, apart.x1 + past), y1: Math.min(size.height, apart.y1 + past) };
    return rect.x1 > rect.x0 && rect.y1 > rect.y0 ? { ...put, apart, rect, soft } : null;
  }

  /**
   * The rectangle a texture covers when it is drawn through each of
   * `homographies` (the union of what each covers), and the inverses of them
   * all; `null` when nothing of it shows, or when one of them has no inverse.
   *
   * The layer's box is taken from the texture, not from the recipe: the
   * texture is what is drawn.
   */
  private cover(homographies: number[][], texture: LayerTexture, size: Size, soft: Soft | null): Pick<Drawn, "rect" | "taps" | "reads" | "strips" | "levels" | "inverses"> | null {
    if (!(texture.scale > 0) || !(texture.width > 0) || !(texture.height > 0) || !(texture.pad >= 0)) return null;
    // What the texture holds inside its margin, which is the layer's box rounded up to whole texels:
    // every texel that may have ink in it is covered.
    const boxWidth = (texture.width - 2 * texture.pad) / texture.scale;
    const boxHeight = (texture.height - 2 * texture.pad) / texture.scale;
    // What is out of focus shows as far beside where it is as it is spread.
    const past = soft === null ? 0 : Math.ceil(soft.reach);
    const around = { width: size.width + 2 * past, height: size.height + 2 * past };
    const bounds = tapBounds(past === 0 ? homographies : homographies.map((h) => aimHomography(h, -past, -past)), boxWidth, boxHeight, around.width, around.height, texture.pad / texture.scale);
    if (!bounds) return null;
    const taps = Math.min(homographies.length, MAX_BLUR_TAPS);
    const inverses = new Float32Array(taps * 9);
    for (let i = 0; i < taps; i++) {
      const inverse = invert3(homographies[i]!);
      // One tap that cannot be mapped back spoils the average: the layer is left out whole.
      if (!inverse) return null;
      writeNormalized(inverses, i * 9, inverse);
    }
    const { reads, strips, levels } = filterReads(homographies, boxWidth, boxHeight, texture.pad / texture.scale, texture.scale, size);
    // A pixel whose middle lies just outside a squeezed layer still covers a part of it. The bounds are counted from outside the target: a spread layer covers `past` to each side of them.
    const spare = reads > 0 ? 1 : 0;
    const rect: Rect = bounds === "full" ? { x0: 0, y0: 0, x1: size.width, y1: size.height } : {
      x0: Math.max(0, bounds.x0 - 2 * past - spare), y0: Math.max(0, bounds.y0 - 2 * past - spare), x1: Math.min(size.width, bounds.x1 + spare), y1: Math.min(size.height, bounds.y1 + spare),
    };
    return rect.x1 > rect.x0 && rect.y1 > rect.y0 ? { rect, taps, reads, strips, levels: levels || soft !== null, inverses } : null;
  }

  // -------------------------------------------------------------------------
  // Sheets
  // -------------------------------------------------------------------------

  /**
   * The sheet of a group that is a picture: one that is there already, or a new
   * one, with everything on it placed. What is done to it afterwards can bring in
   * what lies out of sight: the shadow of a card that is off the screen.
   */
  private sheetOf(layer: DrawLayer, picture: Picture, homographies: number[][], view: View, treatment: Treatment): Sheet | null {
    const all = this.extentOf(picture);
    if (!all) return null;
    const [width, height] = [all.x1 - all.x0, all.y1 - all.y0];

    // As large as it is shown at the frame, wherever the shutter finds it.
    const { full } = view;
    const still = layerHomography(cameraOf(view.picture, layer).viewProj, layer.model, full.width, full.height);
    if (!still) return null;
    const reach = treatmentReach(treatment, all, sizeOf(layer));
    const shown = onScreenScale(shiftHomography(aimHomography(still, view.x, view.y), all.x0, all.y0), width, height, view, reach);

    const wanted = worthDrawing(reaching(all, reach), homographies, view, scaleStep(shown, 0, 0), layer.defocus);
    const part = wanted && common(all, treatmentNeeds(treatment, all, sizeOf(layer), wanted));
    if (!part || isEmpty(part)) return null;

    let scale = scaleStep(shown, part.x1 - part.x0, part.y1 - part.y0);
    const { x: px, y: py, column, row } = this.gridOf(layer, picture, homographies[0]!, view, scale);
    const texels = (length: number): number => Math.ceil(length * scale - SNAP);
    const most = Math.max(ROOM, MOST_TEXELS * view.width * view.height);
    let grid = { left: 0, top: 0, width: 0, height: 0 };
    for (;; scale /= Math.SQRT2) {
      const [left, top] = [paired(texels(px - part.x0) + MARGIN, column) - MARGIN, paired(texels(py - part.y0) + MARGIN, row) - MARGIN];
      // A sheet has its bottom row first, so an even number of rows keeps the pairs that its top row begins.
      grid = { left, top, width: Math.max(1, left + texels(part.x1 - px)) + 2 * MARGIN, height: paired(Math.max(1, top + texels(part.y1 - py)) + 2 * MARGIN, 0) };
      if (grid.width <= MAX_TEXTURE_SIDE && grid.height <= MAX_TEXTURE_SIDE && grid.width * grid.height <= most) break;
    }

    const calm = (view.calm * scale) / shown;
    // Where in a texel the point lies is part of it: a card that has come to rest between two pixels is not to stay on the sheet it moved on, or a frame would depend on the ones before it.
    const phase = (length: number): number => ((Math.round(length * scale * PHASES) % PHASES) + PHASES) % PHASES;
    const key = [scale, grid.left, grid.top, grid.width, grid.height, phase(px), phase(py), this.taps, calm].join(" ");
    const there = this.sheets.find((sheet) => sheet.key === key && sheet.lasts && sameDrawing(sheet.picture, picture));
    if (there) {
      there.used = this.frame;
      return there;
    }

    const size: Size = { width: grid.width, height: grid.height };
    const target = this.pool.borrow(size.width, size.height);
    const corner = { x: px - grid.left / scale, y: py - grid.top / scale };
    const on: View = {
      picture, scale, calm, ...size, full: { width: picture.width * scale, height: picture.height * scale },
      x: corner.x * scale - MARGIN, y: corner.y * scale - MARGIN,
    };
    const before = this.standIns;
    const placed = this.placeOn(on, picture.layers.filter((one) => one.kind !== "backdrop"));
    const ground = this.groundOf(picture, on);
    const sheet: Sheet = {
      picture, key, target, corner, view: on, placed: ground ? [ground, ...placed] : placed,
      texture: { tex: target.texture, ...size, scale, pad: MARGIN, drawn: { width: target.width, height: target.height } },
      lasts: this.standIns === before, used: this.frame,
    };
    this.sheets.push(sheet);
    this.due.push(sheet);
    return sheet;
  }

  /** A texture with its effects and its blur done to it: one that is there already, or a new one. `homographies` say where it lies, and `own` is the layer's box in the pixels they count. */
  private treat(texture: LayerTexture, own: Rect, treatment: Treatment, defocus: Defocus | null, homographies: number[][], view: View, finer = 1): Treated | null {
    const { scale } = texture;
    const [left, top] = cornerOf(texture);
    const subject: Subject = { texture, finer: finer > 1.01 ? finer : 1, box: { x0: own.x0 * scale + left, y0: own.y0 * scale + top, x1: own.x1 * scale + left, y1: own.y1 * scale + top } };
    const plan = planEffects(subject, treatment, (all, drawnAt) => {
      const box: Rect = { x0: (all.x0 - left) / scale, y0: (all.y0 - top) / scale, x1: (all.x1 - left) / scale, y1: (all.y1 - top) / scale };
      const part = worthDrawing(box, homographies, view, drawnAt, defocus);
      return part === box ? all : part && { x0: part.x0 * scale + left, y0: part.y0 * scale + top, x1: part.x1 * scale + left, y1: part.y1 * scale + top };
    });
    if (!plan) return null;
    const { x0, y0, x1, y1 } = plan.steps.at(-1)!.part;
    // The box too: a line that is drawn on has a texture as large as all of it, and may be a longer one on the next frame.
    const key = [x0, y0, x1, y1, plan.smaller, treatment.blur, view.calm > 0, ...Object.values(plan.box)].join(" ");
    const there = this.treated.find((one) => sameTexture(one.from.texture, texture, this.filled) && one.key === key
      && sameDrawing(one.treatment.effects, treatment.effects) && sameDrawing(one.treatment.filling, treatment.filling));
    if (there) {
      there.used = this.frame;
      return there;
    }
    const treated: Treated = {
      from: subject, treatment, key, plan, target: null, used: this.frame,
      // The texture itself is put in when it has been drawn: what it is drawn in is only known then.
      texture: { ...texture, width: x1 - x0, height: y1 - y0, scale: plan.scale, pad: 0, shift: [0, 0], levels: false },
      corner: { x: (x0 * plan.smaller - left) / scale, y: (y0 * plan.smaller - top) / scale },
    };
    this.treated.push(treated);
    this.due.push(treated);
    return treated;
  }

  /**
   * A point of a group, in its picture's pixels, that is to be the corner of a
   * texel. A group that stands still and is shown at the size of its sheet has
   * its texels on the pixels, and is as sharp as if it had never been a
   * picture. Any other has them where those of its first image are, or else of
   * its first text: that one is copied texel for texel then, and is read between
   * its texels once, as it would be without the group.
   *
   * `column` and `row` say which texel of that image or text it is. In a coarser
   * level two texels make one, and they have to be the same two on the sheet.
   */
  private gridOf(layer: DrawLayer, picture: Picture, onto: number[], view: View, scale: number): { x: number; y: number; column: number; row: number } {
    const [x, y] = [layer.ax * layer.width, layer.ay * layer.height];
    if (stands(layer, view.picture)) {
      const spot = spotOf(onto, x, y, scale);
      if (spot) return { x: x + (Math.round(spot[0]) - spot[0]) / scale, y: y + (Math.round(spot[1]) - spot[1]) / scale, column: 0, row: 0 };
    }
    for (const kind of ["image", "text"]) {
      for (const one of picture.layers) {
        if (one.kind !== kind || !(one.opacity > 0) || !stands(one, picture)) continue;
        const box = contentBox(one);
        const h = layerHomography(cameraOf(picture, one).viewProj, one.model, picture.width * scale, picture.height * scale);
        // A piece of a text begins part of a texel in, where the texels of the whole have it.
        const [dx, dy] = gridShift(one, scale);
        const corner = box && h && spotOf(h, -dx / scale, -dy / scale, scale);
        if (!corner) continue;
        const [across, down] = [corner[0] - x * scale, corner[1] - y * scale];
        const { pad } = rasterSize(one, scale, this.glyphs);
        return {
          x: x + (across - Math.round(across)) / scale, y: y + (down - Math.round(down)) / scale,
          column: pad - Math.round(across), row: pad - Math.round(down),
        };
      }
    }
    return { x, y, column: 0, row: 0 };
  }

  /**
   * A pattern that covers a whole view, the ground of a frame or of a panel. It
   * is drawn on the texels of the view, so that each of them is one of its own.
   * `scale` is how many of them there are to a pixel of the ground.
   */
  private groundIn(ground: DrawLayer, view: View, scale: number): Found | null {
    const filling = fillingOf(ground);
    if (filling === null || contentBox(ground) === null) return null;
    this.filled ??= createTexture(this.gl, 1, 1, new Uint8Array([255, 0, 0, 255]));
    const texture: LayerTexture = { tex: this.filled, width: view.width, height: view.height, scale, pad: 0, shift: [-view.x, -view.y] };
    const homography = [scale, 0, -view.x, 0, scale, -view.y, 0, 0, 1];
    const treated = this.treat(texture, sizeOf(ground), { filling, effects: [], blur: 0 }, null, [homography], view);
    return treated && { texture: treated.texture, homographies: [shiftHomography(homography, treated.corner.x, treated.corner.y)], opacity: Math.min(1, ground.opacity), blend: ground.blend, calm: 0, soft: null, edges: null, mask: null };
  }

  /** The fill of a panel that is not one colour. It reaches a little past the box, so that the box cuts it and not its own end. */
  private groundOf(picture: Picture, view: View): Placed | null {
    const ground = picture.layers.find((layer) => layer.kind === "backdrop");
    if (ground === undefined || picture.clip === null || ground.fill?.kind === "solid" || !(ground.width > 0 && ground.height > 0)) return null;
    if (fillingOf(ground) !== null) {
      const found = isSound({ ...ground, filling: fillingOf(ground) }) ? this.groundIn(ground, view, view.scale) : null;
      return found && this.put(found, view);
    }
    const texture = this.textures(ground, view);
    if (!texture) return null;
    const all = this.boxesOf(picture.clip);
    const [x0, y0, x1, y1] = [all.x0 * view.scale - 0.5, all.y0 * view.scale - 0.5, all.x1 * view.scale + 0.5, all.y1 * view.scale + 0.5];
    const homography = aimHomography([(x1 - x0) / ground.width, 0, x0, 0, (y1 - y0) / ground.height, y0, 0, 0, 1], view.x, view.y);
    return this.put({ texture, homographies: [homography], opacity: 1, blend: "normal", calm: 0, soft: null, edges: null, mask: null }, view);
  }

  /** The least box around a box that may move while the shutter is open. */
  private boxesOf(moving: MovingBox): Rect {
    const boxes = this.taps > 1 ? [moving.at, moving.open, moving.close] : [moving.at];
    return boxes.map(rectOf).reduce(union);
  }

  /** The part of its plane that a picture has anything on, in its own pixels; `null` for nothing. */
  private extentOf(picture: Picture): Rect | null {
    const known = this.extents.get(picture);
    if (known !== undefined) return known;
    const { clip, edge } = picture;
    const parts: Rect[] = clip !== null ? [this.boxesOf(clip)] : picture.layers.flatMap((layer) => this.touchedBy(layer, picture) ?? []);
    if (edge !== null) parts.push(grown(this.boxesOf(edge), edge.stroke.width / 2));
    const all = parts.length === 0 ? null : parts.reduce(union);
    const kept: Rect | null = all && {
      x0: Math.max(-FAR_OUT, all.x0), y0: Math.max(-FAR_OUT, all.y0), x1: Math.min(FAR_OUT, all.x1), y1: Math.min(FAR_OUT, all.y1),
    };
    const extent = kept !== null && kept.x1 > kept.x0 && kept.y1 > kept.y0 ? kept : null;
    this.extents.set(picture, extent);
    return extent;
  }

  /** The part of its own plane that a layer has anything on, what is done to it included; `null` for nothing. */
  private holds(layer: DrawLayer): Rect | null {
    let own: Rect | null;
    if (layer.picture !== null) own = this.extentOf(layer.picture);
    else {
      const box = contentBox(layer);
      own = box && grown({ x0: 0, y0: 0, x1: box.width, y1: box.height }, spill(layer, this.glyphs));
    }
    return own && reaching(own, treatmentReach(layer, own, sizeOf(layer)));
  }

  /** What a layer can touch of the picture it is in. */
  private touchedBy(layer: DrawLayer, picture: Picture): Rect | null {
    if (!(layer.opacity > 0) || !isSound(layer)) return null;
    const all = this.holds(layer);
    if (!all) return null;
    const { viewProj, open, close } = cameraOf(picture, layer);
    const moves = this.taps > 1 && layer.picture?.holdsMotion !== true;
    const times = moves ? ([[viewProj, layer.model], [open, layer.open], [close, layer.close]] as const) : ([[viewProj, layer.model]] as const);
    const reached = times.flatMap(([camera, model]) => {
      const h = layerHomography(camera, model, picture.width, picture.height);
      if (h === null) return [];
      return [grown(reachedBy(h, all), layer.defocus === null ? 0 : spreadOf(layer.defocus, h, all))];
    });
    return reached.length === 0 ? null : reached.reduce(union);
  }

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------

  /**
   * Does to a whole frame that has been drawn onto `frame` what is done to its picture. `scale` is how many texels of that there
   * are to a pixel of the frame, and `size` how much of it the frame takes.
   */
  treatFrame(frame: Target, size: Size, scale: number, { effects, blur }: Pick<Picture, "effects" | "blur">): void {
    const treatment: Treatment = this.passes.calm > 0 ? { effects: sketched(effects), blur: 0 } : { effects, blur };
    if (isUntouched(treatment, scale) || !isSound(treatment)) return;
    const all: Rect = { x0: 0, y0: 0, x1: size.width, y1: size.height };
    const subject: Subject = { texture: { tex: frame.texture, ...size, scale, pad: 0, drawn: { width: frame.width, height: frame.height } }, box: all, whole: true };
    const plan = planEffects(subject, treatment, () => all);
    if (!plan) return;
    const { gl } = this;
    const { target, ...lent } = runEffects(this.passes, subject, plan);
    // Back to where it came from, whose last row lies at the bottom. What was drawn may have a row more than the frame.
    const { smaller } = plan;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame.framebuffer);
    gl.blitFramebuffer(0, lent.height - Math.ceil(size.height / smaller), Math.ceil(size.width / smaller), lent.height, 0, 0, size.width, size.height, gl.COLOR_BUFFER_BIT, smaller === 1 ? gl.NEAREST : gl.LINEAR);
    this.pool.giveBack(target);
  }

  /** Draws the sheets that the frame has placed and that are not there yet, and what is done to textures. */
  drawSheets(): void {
    const { gl } = this;
    for (const sheet of this.due) {
      if ("plan" in sheet) {
        const { target } = runEffects(this.passes, sheet.from, sheet.plan);
        sheet.target = target;
        sheet.texture.tex = target.texture;
        sheet.texture.drawn = { width: target.width, height: target.height };
        this.treatments++;
        continue;
      }
      const { picture, view, target, texture } = sheet;
      const { width, height } = view;
      this.lit(glows(picture), { target, tex: target.texture, x: 0, y: 0, width, height, step: 1, drawn: texture.drawn! }, (on) => {
        this.into(on.target.framebuffer, view);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const ground = picture.layers.find((layer) => layer.kind === "backdrop")?.fill;
        const solid = picture.clip !== null && ground?.kind === "solid" ? ground.color : null;
        if (solid) {
          const [r, g, b, a] = solid;
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, 0, width, height);
          gl.clearColor(r * a, g * a, b * a, a);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.disable(gl.SCISSOR_TEST);
        }
        this.draw(sheet.placed ?? [], on.target.framebuffer, view, solid !== null && solid[3] >= 1);
      });
      this.into(target.framebuffer, view);
      if (picture.clip) this.drawBox(picture.clip, view, CUT, [1, 1, 1, 1], -1);
      if (picture.edge) {
        const { color: [r, g, b, a], width } = picture.edge.stroke;
        this.drawBox(picture.edge, view, NORMAL, [r * a, g * a, b * a, a], (width / 2) * view.scale);
      }
      sheet.placed = null;
      this.pictures++;
    }
    this.due = [];
  }

  /**
   * Has `draw` draw a picture onto `onto`. While something on that glows, the light on it is added up in half floats and only then
   * brought back to what a screen can show, for channel by channel it would lose its hue.
   */
  lit(isBright: boolean, onto: Lent, draw: (on: Lent) => void): void {
    if (!isBright) return draw(onto);
    const all = this.passes.frame(onto, true);
    draw(all);
    this.passes.draw("held", HELD_FRAG, onto, { Source: all });
    this.passes.giveBack(all);
  }

  /** Draws layers in order onto a target. `opaque` says that there is something behind them everywhere, and that it stays opaque. */
  draw(placed: readonly Placed[], framebuffer: WebGLFramebuffer, size: Size, opaque: boolean): void {
    const { gl } = this;
    this.into(framebuffer, size);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    for (const one of placed) {
      const apart = "own" in one ? this.cut(one) : null;
      if (apart) this.into(framebuffer, size);
      const drawn = apart?.drawn ?? (one as Drawn);
      const factors = BLEND_FACTORS[drawn.blend] ?? NORMAL;
      const more = !opaque && drawn.blend === "multiply";
      this.drawOne(drawn, size, factors, opaque || more ? LEAVE : NORMAL);
      if (more) this.drawOne(drawn, size, ["ONE_MINUS_DST_ALPHA", "ONE"], NORMAL);
      if (apart) this.pool.giveBack(apart.target);
    }
    gl.disable(gl.BLEND);
  }

  /** A layer under a mask, as a texture that lies on the part of the target it covers. Who asked for it gives the target back. */
  private cut({ apart, rect, opacity, blend, soft, own, by, invert }: Masked): { drawn: Drawn; target: Target } {
    const { gl } = this;
    const size = { width: apart.x1 - apart.x0, height: apart.y1 - apart.y0 };
    const deeper = "own" in by ? this.cut(by) : null;
    const target = this.pool.borrow(size.width, size.height);
    this.into(target.framebuffer, size);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.drawOne({ ...own, opacity: 1 }, size, NORMAL, NORMAL);
    // Over all of the target: where the mask is not, nothing is to be left.
    const mask: Drawn = { ...(deeper?.drawn ?? (by as Drawn)), rect: { x0: 0, y0: 0, x1: size.width, y1: size.height } };
    this.drawOne(mask, size, invert ? CUT_OUT : CUT, invert ? CUT_OUT : CUT);
    if (deeper) this.pool.giveBack(deeper.target);

    const inverses = new Float32Array(9);
    writeNormalized(inverses, 0, [1, 0, -apart.x0, 0, 1, -apart.y0, 0, 0, 1]);
    const texture: LayerTexture = { tex: target.texture, ...size, scale: 1, pad: 0, drawn: { width: target.width, height: target.height } };
    return { target, drawn: { texture, opacity, blend, rect, taps: 1, reads: 0, strips: 1, levels: soft !== null, calm: 0, soft, edges: null, inverses } };
  }

  private into(framebuffer: WebGLFramebuffer, { width, height }: Size): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, framebuffer);
    this.gl.viewport(0, 0, width, height);
  }

  private drawOne({ texture, opacity, rect, taps, reads, strips, levels, calm, soft, edges, inverses }: Drawn, size: Size, color: Factors, alpha: Factors): void {
    const { gl } = this;
    if ((levels || calm > 0) && !texture.levels) {
      makeLevels(gl, texture.tex);
      texture.levels = true;
    }
    // A photograph on a storyboard is as soft as that already.
    const program = calm > 0 ? (this.calmLayers ??= createProgram(gl, "calm layers", QUAD_VERT, CALM_LAYER_FRAG, QUAD_ATTRIBUTES))
      : soft !== null ? (this.softLayers ??= createProgram(gl, "soft layers", QUAD_VERT, SOFT_LAYER_FRAG, QUAD_ATTRIBUTES))
      : this.layers;
    gl.useProgram(program.handle);
    gl.uniform1i(uniform(program, "uTexture"), 0);
    gl.uniform2f(uniform(program, "uSize"), size.width, size.height);
    gl.blendFuncSeparate(gl[color[0]], gl[color[1]], gl[alpha[0]], gl[alpha[1]]);
    gl.bindTexture(gl.TEXTURE_2D, texture.tex);
    // The first `taps` entries of the shader's array; it reads no further.
    gl.uniformMatrix3fv(uniform(program, "uInverse"), false, inverses);
    gl.uniform1i(uniform(program, "uTaps"), taps);
    gl.uniform1i(uniform(program, "uReads"), reads);
    gl.uniform1f(uniform(program, "uStrips"), strips);
    gl.uniform1i(uniform(program, "uEdges"), edges?.length ?? 0);
    if (edges !== null) gl.uniform3fv(uniform(program, "uEdge"), edges.flatMap(({ x, y, d }) => [x, y, d]));
    if (calm > 0) gl.uniform1f(uniform(program, "uCalm"), calm);
    else if (soft !== null) {
      gl.uniform3f(uniform(program, "uNear"), ...soft.near);
      gl.uniform3f(uniform(program, "uFocus"), soft.strength, soft.focus, soft.most);
    }
    const { scale, drawn } = texture;
    const [left, top] = cornerOf(texture);
    // A drawn one lies in the lower left corner of its texture, upside down.
    if (drawn) gl.uniform4f(uniform(program, "uTexel"), scale / drawn.width, -scale / drawn.height, left / drawn.width, (texture.height - top) / drawn.height);
    else gl.uniform4f(uniform(program, "uTexel"), scale / texture.width, scale / texture.height, left / texture.width, top / texture.height);
    gl.uniform4f(uniform(program, "uRect"), rect.x0, rect.y0, rect.x1, rect.y1);
    gl.uniform1f(uniform(program, "uOpacity"), opacity);
    // What it is drawn on is kept only where it is.
    gl.uniform1i(uniform(program, "uEverywhere"), color === CUT ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Draws a panel's box over all of its sheet: what is in it, or with `line` 0 or more the line of twice that width along its edge. */
  private drawBox({ at, open, close }: MovingBox, view: View, factors: Factors, color: readonly [number, number, number, number], line: number): void {
    const { gl, boxes } = this;
    const moves = this.taps > 1 && !(["x", "y", "w", "h", "radius"] as const).every((k) => open[k] === close[k]);
    // How far the edge goes that goes farthest.
    const far = Math.max(...([["x", "w"], ["y", "h"]] as const).flatMap(([k, l]) => [Math.abs(close[k] - open[k]), Math.abs(close[k] + close[l] - open[k] - open[l])]), Math.abs(close.radius - open.radius));
    const [from, to] = moves ? [open, close] : [at, at];
    const set = (name: string, { x, y, w, h }: RoundBox): void => gl.uniform4f(
      uniform(boxes, name), x * view.scale - view.x, y * view.scale - view.y, (x + w) * view.scale - view.x, (y + h) * view.scale - view.y,
    );
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl[factors[0]], gl[factors[1]], gl[factors[0]], gl[factors[1]]);
    gl.useProgram(boxes.handle);
    set("uOpen", from);
    set("uClose", to);
    gl.uniform2f(uniform(boxes, "uRadius"), from.radius * view.scale, to.radius * view.scale);
    gl.uniform1i(uniform(boxes, "uTimes"), moves ? tapsOver(far * view.scale, this.taps) : 1);
    gl.uniform1f(uniform(boxes, "uLine"), line);
    gl.uniform4f(uniform(boxes, "uColor"), ...color);
    gl.uniform2f(uniform(boxes, "uSize"), view.width, view.height);
    gl.uniform4f(uniform(boxes, "uRect"), 0, 0, view.width, view.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }

  /** The frame is drawn: what it did not use is given back. */
  done(): void {
    this.sheets = this.sheets.filter((sheet) => {
      if (sheet.used === this.frame) return true;
      this.pool.giveBack(sheet.target);
      return false;
    });
    this.treated = this.treated.filter(({ used, target }) => {
      if (used === this.frame) return true;
      if (target) this.pool.giveBack(target);
      return false;
    });
    this.pool.tick();
  }

  /** Lets go of all pictures. For when what they were drawn from can no longer be trusted. */
  forget(): void {
    for (const { target } of [...this.sheets, ...this.treated]) if (target) this.pool.giveBack(target);
    this.sheets = [];
    this.treated = [];
    this.due = [];
  }

  /** How many pictures have been drawn since the painter was made, how often something was done to one or to a texture, and what it holds. */
  stats(): { pictures: number; treated: number; targets: number; targetBytes: number; largest: number } {
    return { pictures: this.pictures, treated: this.treatments, ...this.pool.stats() };
  }

  dispose(): void {
    this.forget();
    this.passes.dispose();
    this.pool.dispose();
    if (this.filled) deleteTexture(this.gl, this.filled);
    for (const program of [this.boxes, this.calmLayers, this.softLayers]) if (program) deleteProgram(this.gl, program);
  }
}

/** The pattern that a layer is filled with; null for any other fill, and for none. */
function fillingOf(layer: DrawLayer): Filling | null {
  const { fill, stroke } = layer;
  return fill !== null && "colors" in fill ? { paint: fill, over: paintedBox(layer), stroke: stroke?.color ?? null, strokeUnder: layer.kind === "text" } : null;
}

/** Whether a texture is another one, or as good as that: `filled` looks the same everywhere, and there is one for every view that needs it. */
const sameTexture = (a: LayerTexture, b: LayerTexture, filled: WebGLTexture | null): boolean =>
  a === b || (a.tex === filled && b.tex === filled && a.width === b.width && a.height === b.height && a.scale === b.scale && a.shift?.[0] === b.shift?.[0] && a.shift?.[1] === b.shift?.[1]);

/** Something as it lies on a part of what it lay on. */
const aimed = (found: Found, x: number, y: number): Found => ({
  ...found, homographies: found.homographies.map((h) => aimHomography(h, x, y)),
  soft: found.soft && { ...found.soft, near: [found.soft.near[0], found.soft.near[1], found.soft.near[2] + found.soft.near[0] * x + found.soft.near[1] * y] },
  mask: found.mask && { ...found.mask, by: found.mask.by && aimed(found.mask.by, x, y) },
});

const rectOf = ({ x, y, w, h }: RoundBox): Rect => ({ x0: x, y0: y, x1: x + w, y1: y + h });
const grown = ({ x0, y0, x1, y1 }: Rect, by: number): Rect => ({ x0: x0 - by, y0: y0 - by, x1: x1 + by, y1: y1 + by });
const reaching = ({ x0, y0, x1, y1 }: Rect, [left, top, right, bottom]: readonly [number, number, number, number]): Rect => ({ x0: x0 - left, y0: y0 - top, x1: x1 + right, y1: y1 + bottom });
/** The box of a layer on its own plane. */
const sizeOf = ({ width, height }: DrawLayer): Rect => ({ x0: 0, y0: 0, x1: width, y1: height });
const union = (a: Rect, b: Rect): Rect => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });

/** `n`, or one more, so that it is odd when `like` is odd and even when that is even. */
const paired = (n: number, like: number): number => n + (Math.abs(n - like) % 2);

/** Whether neither a layer nor what sees it moves while the shutter is open. */
const stands = (layer: DrawLayer, { camera }: SeenIn["picture"]): boolean => {
  const seen = cameraOf({ camera }, layer);
  return layer.picture?.holdsMotion === true || (isStill(layer.open, layer.close) && isStill(seen.open, seen.close));
};

/** Where a point of a layer lies on the target, for one that is neither turned nor tilted and is shown at `scale` exactly; else `null`. */
function spotOf(h: number[], x: number, y: number, scale: number): [number, number] | null {
  const w = h[8]!;
  const flat = [h[0]! / w - scale, h[4]! / w - scale, h[1]! / w, h[3]! / w, (h[6]! / w) * MAX_TEXTURE_SIDE, (h[7]! / w) * MAX_TEXTURE_SIDE];
  // Over the whole of the largest sheet, less than a hundredth of a texel out of place.
  return flat.every((v) => Math.abs(v) * MAX_TEXTURE_SIDE < 0.01 * scale) ? [(h[0]! * x + h[2]!) / w, (h[4]! * y + h[5]!) / w] : null;
}

/** What a texture covers of its layer, in the layer's pixels, with its margin. */
const boxOf = ({ width, height, pad, scale }: LayerTexture): Rect => ({ x0: -pad / scale, y0: -pad / scale, x1: (width - pad) / scale, y1: (height - pad) / scale });

/** How soft a layer is on a view that it is put on by `homographies`; null where that would not show. */
function softOn(defocus: Defocus | null, homographies: number[][], box: Rect, { scale, calm }: View): Soft | null {
  if (defocus === null || calm > 0) return null;
  const h = homographies[homographies.length >> 1]!;
  const inverse = invert3(h);
  if (!inverse) return null;
  const most = MOST_SPREAD * scale;
  const reach = Math.min(most, spreadOf(defocus, h, box) * scale);
  return reach > IN_FOCUS ? { strength: defocus.strength * scale, focus: defocus.focus, most, near: [inverse[6]!, inverse[7]!, inverse[8]!], reach } : null;
}

/** The part of something that is drawn for a view that it is put on by `homographies`: all of it, unless that is much more than can be seen of it; `null` when none of it shows. */
function worthDrawing(all: Rect, homographies: number[][], view: View, scale: number, defocus: Defocus | null): Rect | null {
  const [width, height] = [all.x1 - all.x0, all.y1 - all.y0];
  // What is out of focus shows from as far outside of the view as it is spread.
  const past = Math.ceil(softOn(defocus, homographies, all, view)?.reach ?? 0);
  const around = { width: view.width + 2 * past, height: view.height + 2 * past };
  const onto = homographies.map((h) => shiftHomography(aimHomography(h, -past, -past), all.x0, all.y0));
  if (!tapBounds(onto, width, height, around.width, around.height, 0)) return null;
  const [w, h] = [width * scale, height * scale];
  return Math.max(w, h) <= MAX_TEXTURE_SIDE - 2 * MARGIN && w * h <= Math.max(SMALL, WORTH_IT * view.width * view.height) ? all : showing(all, onto, around);
}

/** What can be seen on a target of a part of a picture's plane, over all the taps, and a little more. `onto` maps the part, from its corner. */
function showing(all: Rect, onto: number[][], { width, height }: Size): Rect | null {
  const spare = 2 * MARGIN;
  const parts = onto.flatMap((h) => {
    const corners = shownPart(aimHomography(h, -spare, -spare), all.x1 - all.x0, all.y1 - all.y0, 0, width + 2 * spare, height + 2 * spare);
    if (corners.length === 0) return [];
    const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
    return [{ x0: all.x0 + Math.min(...xs), y0: all.y0 + Math.min(...ys), x1: all.x0 + Math.max(...xs), y1: all.y0 + Math.max(...ys) }];
  });
  return parts.length === 0 ? null : parts.reduce(union);
}

/** Whether two pictures look the same: the names in them, and how far away their layers are, show nowhere. */
function sameDrawing(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => sameDrawing(v, b[i]));
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => k === "id" || k === "depth" || sameDrawing(x[k], y[k]));
}

/**
 * Writes a 3x3 row-major matrix into `out` at `offset` as the nine floats
 * WebGL wants, column by column, scaled so its largest entry is 1. The map is
 * the same (the scale is positive, so the sign of the depth term is kept), and
 * the numbers stay inside what a 32-bit float in the shader can hold.
 */
function writeNormalized(out: Float32Array, offset: number, m: number[]): void {
  let largest = 0;
  for (const v of m) largest = Math.max(largest, Math.abs(v));
  const d = largest > 0 ? largest : 1;
  for (let column = 0; column < 3; column++) {
    for (let row = 0; row < 3; row++) out[offset + 3 * column + row] = m[3 * row + column]! / d;
  }
}
