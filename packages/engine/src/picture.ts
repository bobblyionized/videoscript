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
 * Sheets are premultiplied and clear where nothing is, and their texels are
 * counted from a point that stays where it is on the group, so what is in a
 * panel that grows lies on the same texels on every frame. Which point that is
 * decides how sharp the group is, for a texture that is read between its texels
 * loses some of its finest detail: see `gridOf`.
 */
import type { BlendMode, DrawLayer, MovingBox, Picture, RoundBox } from "@videoscript/lang";
import { createProgram, deleteProgram, uniform, type Program } from "./gl/program.js";
import { makeLevels, type Target } from "./gl/targets.js";
import { textureBox, type LayerTexture, type SeenIn, type TextureLookup } from "./layer-texture.js";
import {
  MAX_BLUR_TAPS, aimHomography, cameraOf, filterReads, invert3, isStill, layerHomography, onScreenScale, reachedBy, shiftHomography, shownPart, tapBounds, tapHomographies,
  type Rect,
} from "./math.js";
import { TargetPool } from "./pool.js";
import { MAX_TEXTURE_SIDE, contentBox, rasterSize, scaleStep, spill } from "./raster.js";
import type { Quality } from "./renderer.js";
import { BOX_FRAG } from "./shaders/box.frag.js";
import { CALM_LAYER_FRAG } from "./shaders/layer.frag.js";
import { QUAD_ATTRIBUTES, QUAD_VERT } from "./shaders/quad.vert.js";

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
/** Farther out than this, in its own pixels, nothing of a picture is drawn. */
const FAR_OUT = 1e5;
/** Lengths within this of a whole texel count as that many texels. */
const SNAP = 1e-6;

interface Size {
  width: number;
  height: number;
}

/** What is drawn into: a part of what a camera sees, at some number of pixels to one of the picture's. */
export interface View extends SeenIn, Size {
  /** How large all that the camera sees would be, in pixels. It need not be a whole number of them. */
  full: Size;
  /** Where the part that is drawn begins in that. */
  x: number;
  y: number;
  /** How far apart the reads are that make a photograph calm on the storyboard, in pixels; 0 in a video. */
  calm: number;
}

/** The view of a whole frame. */
export function frameView(picture: Picture, size: Size, quality: Quality): View {
  const scale = quality.scale > 0 && Number.isFinite(quality.scale) ? quality.scale : 1;
  return { picture, scale, full: size, x: 0, y: 0, ...size, calm: quality.look === "sketch" ? CALM * sketchReach(size.width) : 0 };
}

/**
 * The homography of a layer whose model does not hold its anchor (a text),
 * with the anchor applied: the layer's box, as its texture gives it, shifted
 * so that the anchor point lies where the model puts the box's corner.
 */
export function anchored(homography: number[], layer: DrawLayer, texture: LayerTexture): number[] {
  const box = textureBox(texture);
  return shiftHomography(homography, -layer.ax * box.width, -layer.ay * box.height);
}

/** What a layer is drawn from, and the ways from there to the view: one for every tap of its blur. */
interface Found {
  texture: LayerTexture;
  homographies: number[][];
  opacity: number;
  blend: BlendMode;
  calm: number;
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
  /** Whether the texture is read from its coarser levels. */
  levels: boolean;
  calm: number;
  /** Target pixel to layer pixel for every tap: `taps` 3x3 matrices, each column by column, one after another. */
  inverses: Float32Array;
}
/** A layer under a mask: it is drawn apart, on the part of the target it covers, and cut there. */
interface Masked {
  rect: Rect;
  opacity: number;
  blend: BlendMode;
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

export class Painter {
  private readonly pool: TargetPool;
  private readonly boxes: Program;
  /** Draws the photographs of a storyboard. Made when the first of them is: an export never needs it. */
  private calmLayers: Program | null = null;
  private sheets: Sheet[] = [];
  /** The sheets of this frame that have still to be drawn, the innermost first. */
  private due: Sheet[] = [];
  private frame = 0;
  private pictures = 0;
  /** How many stand-ins have been placed. */
  private standIns = 0;
  private extents = new Map<Picture, Rect | null>();
  private textures: TextureLookup = () => null;
  private taps = 1;

  /** `layers` is the program that draws a layer. Whoever draws has the unit square bound. */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly layers: Program) {
    this.pool = new TargetPool(gl);
    this.boxes = createProgram(gl, "box", QUAD_VERT, BOX_FRAG, QUAD_ATTRIBUTES);
  }

  // -------------------------------------------------------------------------
  // Placing
  // -------------------------------------------------------------------------

  /**
   * Works out what a frame takes: for each layer that shows, its texture, a
   * rectangle of output pixels that covers it, and the way back from an output
   * pixel to a layer pixel for every tap of its motion blur. Layers that draw
   * nothing are left out, and a layer whose geometry already rules it out is
   * never looked up.
   */
  place(view: View, layers: readonly DrawLayer[], textures: TextureLookup, blurTaps: number): Placed[] {
    this.frame++;
    this.due = [];
    this.extents.clear();
    this.textures = textures;
    this.taps = blurTaps;
    return this.placeOn(view, layers);
  }

  private placeOn(view: View, layers: readonly DrawLayer[]): Placed[] {
    return layers.flatMap((layer) => {
      const found = this.find(layer, view);
      return (found && this.put(found, view)) ?? [];
    });
  }

  private find(layer: DrawLayer, view: View): Found | null {
    const opacity = Math.min(1, layer.opacity);
    if (!(opacity > 0)) return null;
    // One homography for a layer that is still, for a backdrop, and at one tap; one for every tap otherwise.
    const seen = tapHomographies(view.picture, layer, this.taps, view.full);
    if (!seen) return null;
    let homographies = view.x === 0 && view.y === 0 ? seen : seen.map((h) => aimHomography(h, view.x, view.y));

    let texture: LayerTexture | null;
    if (layer.picture !== null) {
      const sheet = this.sheetOf(layer, layer.picture, homographies, view);
      if (!sheet) return null;
      texture = sheet.texture;
      homographies = homographies.map((h) => shiftHomography(h, sheet.corner.x, sheet.corner.y));
    } else {
      texture = this.textures(layer, view);
      if (!texture) return null;
      if (texture.missing) this.standIns++;
      // The anchor of a text is a shift within its own plane: the same shift at every tap.
      if (layer.kind === "text") homographies = homographies.map((h) => anchored(h, layer, texture!));
    }
    const mask = layer.mask === null ? null : { by: this.find(layer.mask.layer, view), invert: layer.mask.invert };
    return { texture, homographies, opacity, blend: layer.blend, calm: texture.picture === true ? view.calm : 0, mask };
  }

  /** Where something is drawn on a target of this size; `null` when nothing of it shows. */
  private put(found: Found, size: Size): Placed | null {
    const { texture, homographies, opacity, blend, calm, mask } = found;
    const cover = this.cover(homographies, texture, size);
    if (!cover) return null;
    const plain: Drawn = { texture, opacity, blend, calm, ...cover };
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
    return { rect, opacity, blend, own, by: over, invert: mask.invert };
  }

  /**
   * The rectangle a texture covers when it is drawn through each of
   * `homographies` (the union of what each covers), and the inverses of them
   * all; `null` when nothing of it shows, or when one of them has no inverse.
   *
   * The layer's box is taken from the texture, not from the recipe: the
   * texture is what is drawn, and for text only the rasterizer knows the box.
   */
  private cover(homographies: number[][], texture: LayerTexture, size: Size): Pick<Drawn, "rect" | "taps" | "reads" | "levels" | "inverses"> | null {
    if (!(texture.scale > 0) || !(texture.width > 0) || !(texture.height > 0) || !(texture.pad >= 0)) return null;
    // What the texture holds inside its margin, which is the layer's box rounded up to whole texels:
    // every texel that may have ink in it is covered.
    const boxWidth = (texture.width - 2 * texture.pad) / texture.scale;
    const boxHeight = (texture.height - 2 * texture.pad) / texture.scale;
    const bounds = tapBounds(homographies, boxWidth, boxHeight, size.width, size.height, texture.pad / texture.scale);
    if (!bounds) return null;
    const taps = Math.min(homographies.length, MAX_BLUR_TAPS);
    const inverses = new Float32Array(taps * 9);
    for (let i = 0; i < taps; i++) {
      const inverse = invert3(homographies[i]!);
      // One tap that cannot be mapped back spoils the average: the layer is left out whole.
      if (!inverse) return null;
      writeNormalized(inverses, i * 9, inverse);
    }
    const { reads, levels } = filterReads(homographies, boxWidth, boxHeight, texture.pad / texture.scale, texture.scale, size);
    // A pixel whose middle lies just outside a squeezed layer still covers a part of it.
    const spare = reads > 0 ? 1 : 0;
    return {
      rect: bounds === "full" ? { x0: 0, y0: 0, x1: size.width, y1: size.height } : {
        x0: Math.max(0, bounds.x0 - spare), y0: Math.max(0, bounds.y0 - spare), x1: Math.min(size.width, bounds.x1 + spare), y1: Math.min(size.height, bounds.y1 + spare),
      },
      taps, reads, levels, inverses,
    };
  }

  // -------------------------------------------------------------------------
  // Sheets
  // -------------------------------------------------------------------------

  /** The sheet of a group that is a picture: one that is there already, or a new one, with everything on it placed. */
  private sheetOf(layer: DrawLayer, picture: Picture, homographies: number[][], view: View): Sheet | null {
    const all = this.extentOf(picture);
    if (!all) return null;
    const [width, height] = [all.x1 - all.x0, all.y1 - all.y0];
    const onto = homographies.map((h) => shiftHomography(h, all.x0, all.y0));
    if (!tapBounds(onto, width, height, view.width, view.height, 0)) return null;

    // As large as it is shown at the frame, wherever the shutter finds it.
    const { full } = view;
    const still = layerHomography(cameraOf(view.picture, layer).viewProj, layer.model, full.width, full.height);
    if (!still) return null;
    const shown = onScreenScale(shiftHomography(aimHomography(still, view.x, view.y), all.x0, all.y0), width, height, view);

    // All of it, unless that is much more than can be seen of it.
    const wanted = scaleStep(shown, 0, 0);
    const [w, h] = [width * wanted, height * wanted];
    const whole = Math.max(w, h) <= MAX_TEXTURE_SIDE - 2 * MARGIN && w * h <= Math.max(SMALL, WORTH_IT * view.width * view.height);
    const part = whole ? all : showing(all, onto, view);
    if (!part) return null;

    let scale = scaleStep(shown, part.x1 - part.x0, part.y1 - part.y0);
    const { x: px, y: py, column, row } = this.gridOf(layer, picture, homographies[0]!, view, scale);
    const texels = (length: number): number => Math.ceil(length * scale - SNAP);
    let grid = { left: 0, top: 0, width: 0, height: 0 };
    for (;; scale /= Math.SQRT2) {
      const [left, top] = [paired(texels(px - part.x0) + MARGIN, column) - MARGIN, paired(texels(py - part.y0) + MARGIN, row) - MARGIN];
      // A sheet has its bottom row first, so an even number of rows keeps the pairs that its top row begins.
      grid = { left, top, width: Math.max(1, left + texels(part.x1 - px)) + 2 * MARGIN, height: paired(Math.max(1, top + texels(part.y1 - py)) + 2 * MARGIN, 0) };
      if (grid.width <= MAX_TEXTURE_SIDE && grid.height <= MAX_TEXTURE_SIDE) break;
    }

    const calm = (view.calm * scale) / shown;
    const key = [scale, grid.left, grid.top, grid.width, grid.height, this.taps, calm].join(" ");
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
        const corner = box && h && spotOf(h, kind === "text" ? -one.ax * box.width : 0, kind === "text" ? -one.ay * box.height : 0, scale);
        if (!corner) continue;
        const [across, down] = [corner[0] - x * scale, corner[1] - y * scale];
        const { pad } = rasterSize(one, scale);
        return {
          x: x + (across - Math.round(across)) / scale, y: y + (down - Math.round(down)) / scale,
          column: pad - Math.round(across), row: pad - Math.round(down),
        };
      }
    }
    return { x, y, column: 0, row: 0 };
  }

  /** The fill of a panel that is not one colour. It reaches a little past the box, so that the box cuts it and not its own end. */
  private groundOf(picture: Picture, view: View): Placed | null {
    const ground = picture.layers.find((layer) => layer.kind === "backdrop");
    if (ground === undefined || picture.clip === null || ground.fill?.kind === "solid" || !(ground.width > 0 && ground.height > 0)) return null;
    const texture = this.textures(ground, view);
    if (!texture) return null;
    const all = this.boxesOf(picture.clip);
    const [x0, y0, x1, y1] = [all.x0 * view.scale - 0.5, all.y0 * view.scale - 0.5, all.x1 * view.scale + 0.5, all.y1 * view.scale + 0.5];
    const homography = aimHomography([(x1 - x0) / ground.width, 0, x0, 0, (y1 - y0) / ground.height, y0, 0, 0, 1], view.x, view.y);
    return this.put({ texture, homographies: [homography], opacity: 1, blend: "normal", calm: 0, mask: null }, view);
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
    const parts: Rect[] = clip !== null ? [this.boxesOf(clip)] : picture.layers.flatMap((layer) => this.reachOf(layer, picture) ?? []);
    if (edge !== null) parts.push(grown(this.boxesOf(edge), edge.stroke.width / 2));
    const all = parts.length === 0 ? null : parts.reduce(union);
    const kept: Rect | null = all && {
      x0: Math.max(-FAR_OUT, all.x0), y0: Math.max(-FAR_OUT, all.y0), x1: Math.min(FAR_OUT, all.x1), y1: Math.min(FAR_OUT, all.y1),
    };
    const extent = kept !== null && kept.x1 > kept.x0 && kept.y1 > kept.y0 ? kept : null;
    this.extents.set(picture, extent);
    return extent;
  }

  /** What a layer can touch of the picture it is in. */
  private reachOf(layer: DrawLayer, picture: Picture): Rect | null {
    if (!(layer.opacity > 0)) return null;
    let own: Rect | null;
    if (layer.picture !== null) own = this.extentOf(layer.picture);
    else {
      const box = contentBox(layer);
      own = box && grown({ x0: 0, y0: 0, x1: box.width, y1: box.height }, spill(layer));
      if (own && box && layer.kind === "text") own = { x0: own.x0 - layer.ax * box.width, y0: own.y0 - layer.ay * box.height, x1: own.x1 - layer.ax * box.width, y1: own.y1 - layer.ay * box.height };
    }
    if (!own) return null;
    const { viewProj, open, close } = cameraOf(picture, layer);
    const times = this.taps > 1 ? ([[viewProj, layer.model], [open, layer.open], [close, layer.close]] as const) : ([[viewProj, layer.model]] as const);
    const reached = times.flatMap(([camera, model]) => {
      const h = layerHomography(camera, model, picture.width, picture.height);
      return h === null ? [] : [reachedBy(h, own)];
    });
    return reached.length === 0 ? null : reached.reduce(union);
  }

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------

  /** Draws the sheets that the frame has placed and that are not there yet. */
  drawSheets(): void {
    const { gl } = this;
    for (const sheet of this.due) {
      const { picture, view, target } = sheet;
      this.into(target.framebuffer, view);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const ground = picture.layers.find((layer) => layer.kind === "backdrop")?.fill;
      const solid = picture.clip !== null && ground?.kind === "solid" ? ground.color : null;
      if (solid) {
        const [r, g, b, a] = solid;
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, view.width, view.height);
        gl.clearColor(r * a, g * a, b * a, a);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
      }
      this.draw(sheet.placed ?? [], target.framebuffer, view, solid !== null && solid[3] >= 1);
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
  private cut({ rect, opacity, blend, own, by, invert }: Masked): { drawn: Drawn; target: Target } {
    const { gl } = this;
    const size = { width: rect.x1 - rect.x0, height: rect.y1 - rect.y0 };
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
    writeNormalized(inverses, 0, [1, 0, -rect.x0, 0, 1, -rect.y0, 0, 0, 1]);
    const texture: LayerTexture = { tex: target.texture, ...size, scale: 1, pad: 0, drawn: { width: target.width, height: target.height } };
    return { target, drawn: { texture, opacity, blend, rect, taps: 1, reads: 0, levels: false, calm: 0, inverses } };
  }

  private into(framebuffer: WebGLFramebuffer, { width, height }: Size): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, framebuffer);
    this.gl.viewport(0, 0, width, height);
  }

  private drawOne({ texture, opacity, rect, taps, reads, levels, calm, inverses }: Drawn, size: Size, color: Factors, alpha: Factors): void {
    const { gl } = this;
    if ((levels || calm > 0) && !texture.levels) {
      makeLevels(gl, texture.tex);
      texture.levels = true;
    }
    const program = calm > 0 ? (this.calmLayers ??= createProgram(gl, "calm layers", QUAD_VERT, CALM_LAYER_FRAG, QUAD_ATTRIBUTES)) : this.layers;
    gl.useProgram(program.handle);
    gl.uniform1i(uniform(program, "uTexture"), 0);
    gl.uniform2f(uniform(program, "uSize"), size.width, size.height);
    gl.blendFuncSeparate(gl[color[0]], gl[color[1]], gl[alpha[0]], gl[alpha[1]]);
    gl.bindTexture(gl.TEXTURE_2D, texture.tex);
    // The first `taps` entries of the shader's array; it reads no further.
    gl.uniformMatrix3fv(uniform(program, "uInverse"), false, inverses);
    gl.uniform1i(uniform(program, "uTaps"), taps);
    gl.uniform1i(uniform(program, "uReads"), reads);
    if (calm > 0) gl.uniform1f(uniform(program, "uCalm"), calm);
    const { scale, pad, drawn } = texture;
    // A drawn one lies in the lower left corner of its texture, upside down.
    if (drawn) gl.uniform4f(uniform(program, "uTexel"), scale / drawn.width, -scale / drawn.height, pad / drawn.width, (texture.height - pad) / drawn.height);
    else gl.uniform4f(uniform(program, "uTexel"), scale / texture.width, scale / texture.height, pad / texture.width, pad / texture.height);
    gl.uniform4f(uniform(program, "uRect"), rect.x0, rect.y0, rect.x1, rect.y1);
    gl.uniform1f(uniform(program, "uOpacity"), opacity);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Draws a panel's box over all of its sheet: what is in it, or with `line` 0 or more the line of twice that width along its edge. */
  private drawBox({ at, open, close }: MovingBox, view: View, factors: Factors, color: readonly [number, number, number, number], line: number): void {
    const { gl, boxes } = this;
    const moves = this.taps > 1 && !(["x", "y", "w", "h", "radius"] as const).every((k) => open[k] === close[k]);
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
    gl.uniform1i(uniform(boxes, "uTimes"), moves ? MAX_BLUR_TAPS : 1);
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
    this.pool.tick();
  }

  /** Lets go of all pictures. For when what they were drawn from can no longer be trusted. */
  forget(): void {
    for (const sheet of this.sheets) this.pool.giveBack(sheet.target);
    this.sheets = [];
    this.due = [];
  }

  /** How many pictures have been drawn since the painter was made, and what it holds. */
  stats(): { pictures: number; targets: number; targetBytes: number; largest: number } {
    return { pictures: this.pictures, ...this.pool.stats() };
  }

  dispose(): void {
    this.forget();
    this.pool.dispose();
    deleteProgram(this.gl, this.boxes);
    if (this.calmLayers) deleteProgram(this.gl, this.calmLayers);
  }
}

/** Something as it lies on a part of what it lay on. */
const aimed = (found: Found, x: number, y: number): Found => ({
  ...found, homographies: found.homographies.map((h) => aimHomography(h, x, y)),
  mask: found.mask && { ...found.mask, by: found.mask.by && aimed(found.mask.by, x, y) },
});

const rectOf = ({ x, y, w, h }: RoundBox): Rect => ({ x0: x, y0: y, x1: x + w, y1: y + h });
const grown = ({ x0, y0, x1, y1 }: Rect, by: number): Rect => ({ x0: x0 - by, y0: y0 - by, x1: x1 + by, y1: y1 + by });
const union = (a: Rect, b: Rect): Rect => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });

/** `n`, or one more, so that it is odd when `like` is odd and even when that is even. */
const paired = (n: number, like: number): number => n + (Math.abs(n - like) % 2);

/** Whether neither a layer nor what sees it moves while the shutter is open. */
const stands = (layer: DrawLayer, { camera }: SeenIn["picture"]): boolean => {
  const seen = cameraOf({ camera }, layer);
  return isStill(layer.open, layer.close) && isStill(seen.open, seen.close);
};

/** Where a point of a layer lies on the target, for one that is neither turned nor tilted and is shown at `scale` exactly; else `null`. */
function spotOf(h: number[], x: number, y: number, scale: number): [number, number] | null {
  const w = h[8]!;
  const flat = [h[0]! / w - scale, h[4]! / w - scale, h[1]! / w, h[3]! / w, (h[6]! / w) * MAX_TEXTURE_SIDE, (h[7]! / w) * MAX_TEXTURE_SIDE];
  // Over the whole of the largest sheet, less than a hundredth of a texel out of place.
  return flat.every((v) => Math.abs(v) * MAX_TEXTURE_SIDE < 0.01 * scale) ? [(h[0]! * x + h[2]!) / w, (h[4]! * y + h[5]!) / w] : null;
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
