/**
 * The layers of a piece while it is compiled, and how large they are.
 *
 * What is laid out by the size of an element, hugs it or goes round it is to
 * stand still while the element comes in, leaves or bobs. So an element is
 * measured as it is when it has settled.
 */
import type { Layer, Source, Track } from "../timeline/ir.js";
import { multiply, rotationZ, transformPoint, translation, type Vec3 } from "../timeline/mat.js";
import type { Box } from "../timeline/path.js";
import { around, isPanel } from "../timeline/picture.js";
import { placement, restPosition, shapeBox, type Share } from "../timeline/placement.js";
import { restValue } from "../timeline/tracks.js";
import type { TextLayout } from "./text.js";

/** To a thousandth of a pixel, as the letters of a text are placed, and never "-0". */
const tidy = (value: number): number => Math.round(value * 1000) / 1000 + 0;

/** The most that a size comes to; `still` is what it is without a track. What an easing goes past its end by does not count. */
const largest = (track: Track | undefined, still: number): number =>
  track === undefined ? still : (track.curve?.v ?? track.keys.map(({ v }) => v)).reduce((a, b) => Math.max(a, b), 0);

/** The box that some points lie in, whatever their depth. */
function boundsOf(points: readonly Vec3[]): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const cornersOf = ({ x, y, w, h }: Box): Vec3[] => [[x, y, 0], [x + w, y, 0], [x + w, y + h, 0], [x, y + h, 0]];

export class LayerTree {
  readonly byId = new Map<string, Layer>();
  /**
   * How every text is laid out, by the ID of its element. One that is drawn in several layers is a group, and only this
   * knows its box, its words and its baselines.
   */
  readonly texts = new Map<string, TextLayout>();
  private readonly inside = new Map<string, Layer[]>();

  /** `sources` has the sizes of the pictures. It may grow, as the layers do. */
  constructor(private readonly sources: Readonly<Record<string, Source>>) {}

  add(layer: Layer): void {
    this.byId.set(layer.id, layer);
    if (layer.parent === null) return;
    const beside = this.inside.get(layer.parent);
    if (beside === undefined) this.inside.set(layer.parent, [layer]);
    else beside.push(layer);
  }

  /** What stands right in a group, in the order in which it is written. */
  childrenOf(group: Layer): readonly Layer[] {
    return this.inside.get(group.id) ?? [];
  }

  /** The size of the box that an element has of its own, where that is largest; a share of a panel is one of that panel's largest. `null` for a group and a background, which have none. */
  sizeOf(layer: Layer): { w: number; h: number } | null {
    const text = this.texts.get(layer.id);
    if (text !== undefined) return { w: text.width, h: text.height };
    const { shape, source, tracks: { w, h, wShare, hShare } } = layer;
    if (shape === null && layer.kind !== "image") return null;
    const file = source === null ? undefined : this.sources[source];
    const still = shape !== null ? shapeBox(shape) : { w: file?.width ?? 0, h: file?.height ?? 0 };
    const panel = this.panelOf(layer);
    return { w: largest(w, still.w) + largest(wShare, 0) * panel.width, h: largest(h, still.h) + largest(hShare, 0) * panel.height };
  }

  /**
   * The box of an element from the point it is placed by, without its own scale and its own turn: what a layout keeps free
   * for it. A size is its largest. What is in a group counts where it stands longest, turned and scaled as it is there and
   * seen from straight ahead, and on a ring that turns all the way round. `null` for a group with nothing in it, and for a
   * background, which is everywhere.
   */
  measure(layer: Layer): Box | null {
    const size = this.sizeOf(layer);
    const boxes = size !== null ? [{ x: -layer.anchorX * size.w, y: -layer.anchorY * size.h, ...size }] : this.childrenOf(layer).flatMap((child) => {
      const own = this.measure(child);
      return own === null ? [] : [this.settled(child, layer, own)];
    });
    if (boxes.length === 0) return null;
    const { x, y, w, h } = boundsOf(boxes.flatMap(cornersOf));
    return { x: tidy(x), y: tidy(y), w: tidy(w), h: tidy(h) };
  }

  /** The box of the nearest panel around a layer that has a share of one. */
  private panelOf(layer: Layer): Share {
    const { posXShare, posYShare, wShare, hShare } = layer.tracks;
    const shares = posXShare !== undefined || posYShare !== undefined || wShare !== undefined || hShare !== undefined;
    const panel = shares ? around(layer, this.byId, isPanel) : null;
    const size = panel === null ? null : this.sizeOf(panel);
    return { width: size?.w ?? 0, height: size?.h ?? 0 };
  }

  /** Where the box of something in a group lies in that group. */
  private settled(child: Layer, group: Layer, box: Box): Box {
    const own = placement(child, restPosition(child, 0, 0), (track, fallback) => restValue(track, child.start, child.end, fallback), this.panelOf(child));
    const corners = cornersOf(box).map((corner) => transformPoint(own, corner));
    const { slot } = child;
    if (slot === null) return boundsOf(corners);
    const at = (x: number, y: number, turn: number): Box => {
      const m = multiply(translation(x, y, 0), rotationZ(turn));
      return boundsOf(corners.map((corner) => transformPoint(m, corner)));
    };
    if (!("ring" in slot)) return at(slot.x, slot.y, slot.rotate);
    const { turn } = group.tracks;
    const radius = largest(group.tracks.radius, 0);
    if (turn === undefined || (turn.moves === undefined && turn.keys.every(({ v }) => v === turn.keys[0]?.v))) {
      const angle = slot.ring + restValue(turn, group.start, group.end, 0);
      const way = (angle * Math.PI) / 180;
      return at(radius * Math.cos(way), radius * Math.sin(way), slot.face === "out" ? angle + 90 : 0);
    }
    if (slot.face === "out") {
      // Its head points away from the middle, which is so far below it all the way round.
      const far = Math.max(...corners.map(([x, y]) => Math.hypot(x, y - radius)));
      return { x: -far, y: -far, w: 2 * far, h: 2 * far };
    }
    const { x, y, w, h } = boundsOf(corners);
    return { x: x - radius, y: y - radius, w: w + 2 * radius, h: h + 2 * radius };
  }
}
