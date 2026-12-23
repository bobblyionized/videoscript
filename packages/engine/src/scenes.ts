/**
 * A frame that two scenes share: each is drawn by itself, a transition makes one
 * picture of the two, and what lies over both goes on top.
 */
import type { FinishDraw, FrameRecipe, Picture } from "@videoscript/lang";
import { drawFinishOver, drawOwnFinish } from "./finish.js";
import type { Lent } from "./passes.js";
import { glows, type Painter, type Placed } from "./picture.js";
import type { Quality } from "./renderer.js";
import { BEHIND, TRANSITIONS } from "./transitions.js";

/** A picture of the frame, with all that is drawn on it placed: its ground, and what stands in front of that. */
export interface Laid {
  picture: Picture;
  ground: Placed[];
  placed: Placed[];
}

/** What a frame of two scenes is made of. */
export interface Shared {
  /** null for one of the two when nothing is seen of it (see `shows`). */
  old: Laid | null;
  next: Laid | null;
  /** null when nothing lies over the two. */
  over: Laid | null;
  transition: NonNullable<FrameRecipe["transition"]>;
  apart: FrameRecipe["apart"];
}

/** Draws all layers of a picture, on black, and does to it what is done to all of it. `behind` draws its ground once more, with something on that. */
export function drawPicture(gl: WebGL2RenderingContext, painter: Painter, onto: Lent, { picture, ground, placed }: Laid, pxScale: number, behind: ((ground: Lent, onto: Lent) => void) | null = null): void {
  painter.lit(glows(picture), onto, (on) => {
    const first = behind === null ? on : painter.passes.frame(onto);
    gl.bindFramebuffer(gl.FRAMEBUFFER, first.target.framebuffer);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    painter.draw(ground, first.target.framebuffer, first, true);
    if (behind !== null) {
      behind(first, on);
      painter.passes.giveBack(first);
    }
    painter.draw(placed, on.target.framebuffer, on, true);
  });
  painter.treatFrame(onto.target, onto, pxScale, picture);
}

/** Puts a finished frame on another target of the same size. */
function copy(gl: WebGL2RenderingContext, from: Lent, onto: Lent): void {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.target.framebuffer);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, onto.target.framebuffer);
  gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, onto.width, onto.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
}

/** Draws the frame, all but the finish that both have. */
export function drawShared(gl: WebGL2RenderingContext, painter: Painter, onto: Lent, { old, next, over, transition, apart }: Shared, quality: Quality, pxScale: number): void {
  const { passes } = painter;
  const inOld = BEHIND[transition.kind];
  const behind = inOld === undefined ? null : (ground: Lent, onto: Lent): void => inOld(passes, transition, ground, onto);
  const sceneOf = (laid: Laid | null, own: FinishDraw | undefined): Lent | null => {
    if (laid === null) return null;
    const drawn = passes.frame(onto);
    drawPicture(gl, painter, drawn, laid, pxScale, laid === old ? behind : null);
    if (own === undefined) return drawn;
    const finished = passes.frame(onto);
    drawOwnFinish(passes, drawn, finished, own, quality, pxScale);
    passes.giveBack(drawn);
    return finished;
  };
  const [a, b] = [sceneOf(old, apart?.picture), sceneOf(next, apart?.next)];
  // What has a finish of its own cannot be drawn on the two: it would do to them what is done to it.
  const under = over !== null && over.placed.length > 0 && apart !== null ? passes.frame(onto) : null;
  TRANSITIONS[transition.kind](passes, transition, { old: a ?? b!, next: b ?? a!, onto: under ?? onto, scale: pxScale });
  for (const one of [a, b]) if (one) passes.giveBack(one);
  if (over === null) return;

  const isBright = glows(over.picture);
  if (under === null) {
    painter.lit(isBright, onto, (on) => {
      if (on !== onto) copy(gl, onto, on);
      painter.draw(over.placed, on.target.framebuffer, on, true);
    });
  } else {
    const alone = passes.frame(onto);
    painter.lit(isBright, alone, (on) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, on.target.framebuffer);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      painter.draw(over.placed, on.target.framebuffer, on, false);
    });
    drawFinishOver(passes, alone, under, onto, apart!.over, quality, pxScale);
    passes.giveBack(alone, under);
  }
  painter.treatFrame(onto.target, onto, pxScale, over.picture);
}
