/**
 * The layers of a piece while it is compiled, and how large they are.
 *
 * What is laid out by the size of an element, hugs it or goes round it is to
 * stand still while the element comes in, leaves or bobs. So an element is
 * measured as it is when it has settled.
 */
import type { Layer, Mat4, Source, Track } from "../timeline/ir.js";
import { multiply, rotationZ, transformPoint, translation, type Vec3 } from "../timeline/mat.js";
import type { Box } from "../timeline/path.js";
import { around, isPanel } from "../timeline/picture.js";
import { hasShares, placement, restPosition, shapeBox, type Share } from "../timeline/placement.js";
import { restValue } from "../timeline/tracks.js";
import { unitsOf } from "./pieces.js";
import { PLACE_TRACKS } from "./properties.js";
import type { TextLayout } from "./text.js";

/** To a thousandth of a pixel, as the letters of a text are placed, and never "-0". */
const tidy = (value: number): number => Math.round(value * 1000) / 1000 + 0;

/** The most that a size comes to; `still` is what it is without a track. What an easing goes past its end by does not count. */
const largest = (track: Track | undefined, still: number): number =>
  track === undefined ? still : (track.curve?.v ?? track.keys.map(({ v }) => v)).reduce((a, b) => Math.max(a, b), 0);

/** Whether something has its place from an edge of the frame or of a panel. It has no slot in a layout then, and what is as large as its children is no larger for it. */
export const isPinned = (layer: Layer): boolean => layer.tracks.pinX !== undefined;

/** The box that some points lie in, whatever their depth. */
function boundsOf(points: readonly Vec3[]): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The box around several, to a thousandth of a pixel; null when there is none. */
export function boxAround(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null;
  const { x, y, w, h } = boundsOf(boxes.flatMap(cornersOf));
  return { x: tidy(x), y: tidy(y), w: tidy(w), h: tidy(h) };
}

const cornersOf = ({ x, y, w, h }: Box): Vec3[] => [[x, y, 0], [x + w, y, 0], [x + w, y + h, 0], [x, y + h, 0]];

export class LayerTree {
  readonly byId = new Map<string, Layer>();
  /**
   * How every text is laid out, by the ID of its element. One that is drawn in several layers is a group, and only this
   * knows its box, its words and its baselines.
   */
  readonly texts = new Map<string, TextLayout>();
  /** How large the layouts are, by their IDs: as their slots make them, wherever in those the children stand. */
  readonly laid = new Map<string, Box>();
  /** How large the drawings are that are drawn in several layers, by the IDs of their elements. */
  readonly drawings = new Map<string, { w: number; h: number }>();
  /** What goes to where something else is, wherever that is: the group it is in is no larger for that. */
  readonly away = new Set<Layer>();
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
    const drawing = this.drawings.get(layer.id);
    if (drawing !== undefined) return drawing;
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
   * background, which is everywhere. With `ink` a text is as large as its letters are drawn, and not as its lines.
   */
  measure(layer: Layer, ink = false): Box | null {
    const text = ink ? this.texts.get(layer.id) : undefined;
    if (text !== undefined) {
      const letters = boxAround(unitsOf(text, "line").map((line) => line.ink));
      if (letters !== null) return boxAround([{ ...letters, x: letters.x - layer.anchorX * text.width, y: letters.y - layer.anchorY * text.height }]);
    }
    // A drawing has a margin in its file more often than not.
    if (ink && this.drawings.has(layer.id)) {
      const drawn = this.contents(layer, true);
      if (drawn !== null) return drawn;
    }
    const size = this.sizeOf(layer);
    if (size !== null) return boxAround([{ x: -layer.anchorX * size.w, y: -layer.anchorY * size.h, ...size }]);
    return (ink ? undefined : this.laid.get(layer.id)) ?? this.contents(layer, ink);
  }

  /**
   * The box of what is in a group, from the group's own point, or in a panel from the panel's middle. What is pinned there
   * does not count, and nor does what is somewhere else, unless there is nothing but that.
   */
  contents(group: Layer, ink = false): Box | null {
    return boxAround(this.counted(group).flatMap((child) => {
      const box = this.measure(child, ink);
      return box === null ? [] : [this.settled(child, group, box)];
    }));
  }

  /** What makes a group as large as it is. */
  private counted(group: Layer): readonly Layer[] {
    const own = this.childrenOf(group).filter((child) => !isPinned(child));
    const here = own.filter((child) => child.slot !== null || !this.away.has(child));
    return here.length === 0 ? own : here;
  }

  /**
   * How much farther away than its own point the middle of an element is: for a group half way between the nearest and the
   * farthest of what is in it. What has a box of its own lies in one plane, and so does what is in a flat picture.
   */
  depth(layer: Layer): number {
    const [near, far] = this.reach(layer);
    return tidy((near + far) / 2);
  }

  /** From where to where an element goes in depth, from its own point. */
  private reach(layer: Layer): readonly [near: number, far: number] {
    let [near, far] = [Infinity, -Infinity];
    if (layer.flat || layer.mask !== null || this.sizeOf(layer) !== null) return [0, 0];
    for (const child of this.counted(layer)) {
      const box = this.measure(child);
      if (box === null) continue;
      const own = this.poseOf(child);
      for (const z of this.reach(child)) for (const [x, y] of cornersOf(box)) {
        const deep = transformPoint(own, [x, y, z])[2];
        [near, far] = [Math.min(near, deep), Math.max(far, deep)];
      }
    }
    return near > far ? [0, 0] : [near, far];
  }

  /** From the point an element is placed by down to the line that its first letters stand on; null for what has none. */
  baseline(layer: Layer): number | null {
    const text = this.texts.get(layer.id);
    if (text !== undefined) return tidy((text.lines[0]?.baseline ?? 0) - layer.anchorY * text.height);
    for (const child of this.childrenOf(layer)) {
      const own = isPinned(child) ? null : this.baseline(child);
      if (own === null) continue;
      // What is in a panel stands from the middle of its box.
      const middle = (0.5 - layer.anchorY) * (this.sizeOf(layer)?.h ?? 0);
      return tidy(this.settled(child, layer, { x: 0, y: own, w: 0, h: 0 }).y + middle);
    }
    return null;
  }

  /** The box of the nearest panel around a layer that has a share of one. */
  private panelOf(layer: Layer): Share {
    const panel = hasShares(layer) ? around(layer, this.byId, isPanel) : null;
    const size = panel === null ? null : this.sizeOf(panel);
    return { width: size?.w ?? 0, height: size?.h ?? 0 };
  }

  /** How something stands in a group or in its slot when it has settled; for what goes to something else, how it would if it did not. */
  private poseOf(child: Layer): Mat4 {
    const here = this.away.has(child) ? { ...child, tracks: Object.fromEntries(Object.entries(child.tracks).filter(([name]) => !PLACE_TRACKS.includes(name))) } : child;
    return placement(here, restPosition(child, 0, 0), (track, fallback) => restValue(track, child.start, child.end, fallback), this.panelOf(child));
  }

  /** Where the box of something in a group lies in that group; for what goes to something else, where it would be if it did not. */
  settled(child: Layer, group: Layer, box: Box): Box {
    const own = this.poseOf(child);
    const { slot } = child;
    const [dx, dy] = slot !== null && "ring" in slot ? [slot.x ?? 0, slot.y ?? 0] : [0, 0];
    const corners = cornersOf(box).map((corner) => transformPoint(own, corner)).map(([x, y, z]): Vec3 => [x + dx, y + dy, z]);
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
