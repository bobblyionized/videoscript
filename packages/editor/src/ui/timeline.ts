/**
 * The timeline: when everything happens. From the top a ruler in seconds, the
 * bars of the tempo and the marks when there are any, the scenes, a row for
 * every layer, and at the bottom which export segments are in the cache.
 *
 * The names on the left are elements, so that they can be read by whatever
 * reads a page. Everything that has a place in time is drawn on one canvas,
 * which is as high as what can be seen of the rows and is drawn again as they
 * scroll. The playhead is an element over the canvas: while the piece plays,
 * it is all that moves.
 *
 * The box of `[data-vs="timeline"]` is the time axis: its left edge is frame 0
 * and its right edge the end of the piece.
 */
import { sceneAt, type Timeline } from "@videoscript/lang";
import type { Cached } from "../api.js";
import { alive, barTicks, layerRows, rulerTicks, timecode, type Row, type Tick } from "../state.js";
import { el, say, tone } from "./dom.js";
import { grip, icon } from "./icons.js";

/** Heights in pixels. styles.css has the same ones for the names (`--ruler` and so on are set from here). */
const RULER = 26;
const BARS = 20;
const MARKS = 20;
const SCENES = 28;
const ROW = 22;
const SEGMENTS = 28;
/** How far a name is set in for every group it is in, and the most it is set in at all. */
const STEP = 10;
const DEEPEST = 90;

export interface TimelineView {
  root: HTMLElement;
  /** The handle of the playhead, to give the keyboard to. */
  playhead: HTMLElement;
  setTimeline(tl: Timeline, file: string): void;
  /** `changed` are the frames that look different from before, when that is news. */
  setSegments(segments: readonly Cached[], changed?: readonly [number, number][]): void;
  /** Moves the playhead. `settled` is false while the piece plays: then nobody is told where it is. */
  setFrame(frame: number, settled: boolean): void;
}

export interface Scrubbing {
  /** The user has taken hold of the playhead, or let go of it. */
  hold(): void;
  release(): void;
  seek(frame: number): void;
}

const face = (weight: number, size: number): string => `${weight} ${size}px "Instrument Sans", sans-serif`;
const MONO = `400 11px "JetBrains Mono", monospace`;

export function createTimeline(on: Scrubbing): TimelineView {
  const canvas = el("canvas", { "aria-hidden": "true" });
  const playhead = el("div", { class: "playhead", "data-vs": "playhead", role: "slider", tabindex: 0, "aria-label": "Playhead", "aria-valuemin": 0 }, grip());
  const washes = el("div", { class: "washes", "aria-hidden": "true" });
  const view = el("div", { class: "lanes-view", "data-vs": "timeline" }, canvas, washes, playhead);
  const heads = el("div", { class: "heads" });
  const names = el("ol", { class: "names", "aria-label": "Layers" });
  const cached = el("span", { class: "tally" });
  const foot = el("p", { class: "head foot", "data-vs": "segments", title: "Parts of the export that are already drawn. After an edit, only the parts it touches are drawn again." }, "Export cache", cached);
  const scroll = el("div", { class: "timeline-scroll", "data-vs": "rows" },
    el("div", { class: "timeline-content" }, el("div", { class: "gutter" }, heads, names, foot), el("div", { class: "lanes" }, view)));
  const root = el("section", { class: "timeline", "data-vs": "timeline-area", "aria-label": "Timeline" }, scroll);
  for (const [name, px] of Object.entries({ ruler: RULER, bars: BARS, marks: MARKS, scenes: SCENES, row: ROW, segments: SEGMENTS })) root.style.setProperty(`--${name}`, `${px}px`);

  let tl: Timeline | null = null;
  let rows: Row[] = [];
  let labels: HTMLElement[] = [];
  let segments: readonly Cached[] = [];
  let frame = 0;
  let width = 0;
  let height = 0;

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------

  const ctx = canvas.getContext("2d")!;
  let pending = 0;
  /** Draws before the next picture of the page, once, however often it is asked to. */
  const redraw = (): void => {
    pending ||= requestAnimationFrame(() => {
      pending = 0;
      draw();
    });
  };

  const x = (at: number): number => (tl && tl.duration > 0 ? (at / tl.duration) * width : 0);
  /** The same on a whole pixel, for whatever has an edge there. */
  const edge = (at: number): number => Math.round(x(at));

  /** The page's colours, asked for once: they do not change. */
  const inks = new Map<string, string>();
  const ink = (name: string): string => {
    let color = inks.get(name);
    if (color === undefined) inks.set(name, (color = tone(name)));
    return color;
  };

  /** A text on one line, cut with an ellipsis where the room ends. Nothing when there is no room for a word. */
  function write(text: string, left: number, middle: number, room: number): void {
    if (room < 14 || text === "") return;
    let shown = text.slice(0, 400);
    if (ctx.measureText(shown).width > room) {
      let [low, high] = [0, shown.length];
      while (low < high) {
        const mid = (low + high + 1) >> 1;
        if (ctx.measureText(`${shown.slice(0, mid)}…`).width <= room) low = mid;
        else high = mid - 1;
      }
      if (low < 2) return;
      shown = `${shown.slice(0, low).trimEnd()}…`;
    }
    ctx.fillText(shown, left, middle);
  }

  function ticks(list: readonly Tick[], top: number, high: number, color: string): void {
    for (const tick of list) {
      const at = Math.round(tick.x);
      const long = tick.label !== "";
      ctx.fillStyle = ink(long ? "rule" : "line");
      ctx.fillRect(at, top + high - (long ? 9 : 5), 1, long ? 9 : 5);
      if (!long) continue;
      ctx.fillStyle = color;
      ctx.fillText(tick.label, at + 5, top + high / 2 - 1);
    }
  }

  function draw(): void {
    const ratio = window.devicePixelRatio || 1;
    const [w, h] = [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!tl || width <= 0) return;
    ctx.textBaseline = "middle";
    const marks = Object.entries(tl.marks);
    const head = RULER + (tl.tempo ? BARS : 0) + (marks.length > 0 ? MARKS : 0) + SCENES;
    const bottom = height - SEGMENTS;

    // The rows, under everything that stays.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, head, width, Math.max(0, bottom - head));
    ctx.clip();
    ctx.fillStyle = ink("hair");
    // Where a scene begins, and where it is the only one again.
    for (const { start, transition } of tl.scenes) for (const at of transition === null ? [start] : [start, start + transition.length]) if (at > 0) ctx.fillRect(edge(at), head, 1, bottom - head);
    const offset = head - scroll.scrollTop;
    const first = Math.max(0, Math.floor((head - offset) / ROW));
    const last = Math.min(rows.length, Math.ceil((bottom - offset) / ROW));
    for (let i = first; i < last; i++) row(rows[i]!, offset + i * ROW);
    ctx.fillStyle = ink("rule");
    for (const [, at] of marks) for (let y = head; y < bottom; y += 6) ctx.fillRect(edge(at), y, 1, 3);
    ctx.restore();

    ctx.font = MONO;
    ticks(rulerTicks(tl.duration, tl.fps, width), 0, RULER, ink("muted"));
    let top = RULER;
    if (tl.tempo) {
      ticks(barTicks(tl.tempo, tl.duration, tl.fps, width), top, BARS, ink("muted"));
      top += BARS;
    }
    if (marks.length > 0) {
      drawMarks(marks, top);
      top += MARKS;
    }
    drawScenes(tl, top);
    drawSegments(bottom);
  }

  function row({ start, end, kind, moves, words }: Row, top: number): void {
    if (end <= start) return;
    const left = edge(start);
    const wide = Math.max(2, edge(end) - left - 1);
    /** A stretch of the row, never past its end. */
    const stretch = ([from, to]: [number, number], y: number, high: number): void => ctx.fillRect(edge(from), y, Math.max(2, Math.min(edge(to), left + wide) - edge(from)), high);
    const y = top + 4;
    const high = ROW - 8;
    if (kind === "group") {
      // A bracket over what is in it.
      ctx.fillStyle = ink("bar-live");
      ctx.fillRect(left, y + 5, wide, 2);
      ctx.fillRect(left, y + 2, 2, 8);
      ctx.fillRect(left + wide - 2, y + 2, 2, 8);
    } else if (kind === "backdrop") {
      ctx.strokeStyle = ink("bar-edge");
      ctx.lineWidth = 1;
      ctx.strokeRect(left + 0.5, y + 0.5, wide - 1, high - 1);
    } else {
      ctx.fillStyle = ink("bar");
      ctx.fillRect(left, y, wide, high);
    }
    if (kind !== "group") {
      ctx.fillStyle = ink("bar-live");
      for (const span of moves) stretch(span, y, high);
    } else {
      ctx.fillStyle = ink("muted");
      for (const span of moves) stretch(span, y + 5, 2);
    }
    if (words === "") return;
    ctx.font = face(500, 11);
    ctx.fillStyle = ink("bar-words");
    write(words, left + 6, y + high / 2 + 0.5, wide - 12);
  }

  function drawMarks(marks: [string, number][], top: number): void {
    ctx.font = face(500, 11);
    let taken = -1;
    for (const [name, at] of marks.sort((a, b) => a[1] - b[1])) {
      const left = edge(at);
      ctx.fillStyle = ink("muted");
      ctx.beginPath();
      ctx.moveTo(left, top + 5);
      ctx.lineTo(left + 7, top + 9);
      ctx.lineTo(left, top + 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(left, top + 5, 1, MARKS - 5);
      // A name that would run into the one before is left out: its flag still stands.
      if (left < taken) continue;
      const next = marks.find(([, f]) => f > at)?.[1];
      const room = Math.min(160, (next === undefined ? width : x(next)) - left - 18);
      const needs = ctx.measureText(name).width;
      ctx.fillStyle = ink("text");
      // At the end of the piece there may be room only on the other side of the flag.
      if (needs > room && next === undefined && left - needs - 5 > taken) ctx.fillText(name, left - needs - 5, top + 10);
      else write(name, left + 11, top + 10, room);
      taken = left + 11 + Math.min(room, needs) + 6;
    }
  }

  /** A bar for every scene. Where one goes over into the next both are there: the one that goes gets lower and the one that comes gets higher, with a slanted line between them. */
  function drawScenes(piece: Timeline, top: number): void {
    const here = sceneAt(piece, frame);
    ctx.font = face(600, 12);
    const [high, low] = [top + 3, top + SCENES - 3];
    piece.scenes.forEach((scene, i) => {
      const next = piece.scenes[i + 1]?.transition ? piece.scenes[i + 1]! : null;
      const left = edge(scene.start);
      const end = edge(scene.end);
      const right = Math.max(left + 1, end - left > 4 ? end - 1 : end);
      const comes = scene.transition === null ? left : edge(scene.start + scene.transition.length);
      const goes = next === null ? right : Math.max(left + 1, edge(next.start) - 1);
      ctx.fillStyle = ink(scene === here ? "band-here" : "band");
      ctx.beginPath();
      ctx.moveTo(comes, high);
      ctx.lineTo(right, high);
      ctx.lineTo(goes, low);
      ctx.lineTo(left, low);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = ink(scene === here ? "text" : "muted");
      write(scene.name, comes + 8, top + SCENES / 2 + 0.5, goes - comes - 14);
    });
  }

  function drawSegments(top: number): void {
    ctx.fillStyle = ink("line");
    ctx.fillRect(0, top, width, 1);
    for (const { start, end, cached: there } of segments) {
      const left = edge(start);
      const wide = edge(end) - left;
      ctx.fillStyle = ink(there ? "ok" : "bar");
      ctx.fillRect(left, top + SEGMENTS / 2 - 1, Math.max(1, wide - (wide > 5 ? 2 : 0)), 4);
    }
  }

  // -------------------------------------------------------------------------
  // The names
  // -------------------------------------------------------------------------

  function name({ id, kind, depth, line }: Row): HTMLElement {
    const label = el("li", { "data-vs": "row", title: line === null ? id : `${id}, ${line}` }, icon(kind, 12), el("span", {}, id));
    label.style.paddingLeft = `${16 + Math.min(depth * STEP, DEEPEST)}px`;
    return label;
  }

  /** Marks the layers that are on screen at the playhead. */
  function light(): void {
    rows.forEach((r, i) => labels[i]!.classList.toggle("on", alive(r, frame)));
  }

  function place(): void {
    playhead.style.transform = `translateX(${x(frame)}px)`;
  }

  // -------------------------------------------------------------------------
  // The hand
  // -------------------------------------------------------------------------

  let grabbed: { pointer: number; off: number } | null = null;
  const seekTo = (clientX: number, off: number): void => {
    if (!tl || tl.duration < 1) return;
    const box = view.getBoundingClientRect();
    const at = Math.floor(((clientX - off - box.left) / box.width) * tl.duration + 1e-6);
    on.seek(Math.min(tl.duration - 1, Math.max(0, at)));
  };
  view.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !tl || grabbed) return;
    // The focus stays where it is: a click here is not about the keyboard.
    event.preventDefault();
    const onHead = event.target instanceof Node && playhead.contains(event.target);
    grabbed = { pointer: event.pointerId, off: onHead ? event.clientX - view.getBoundingClientRect().left - x(frame) : 0 };
    view.setPointerCapture(event.pointerId);
    root.classList.add("scrubbing");
    on.hold();
    if (!onHead) seekTo(event.clientX, 0);
  });
  view.addEventListener("pointermove", (event) => {
    if (grabbed?.pointer === event.pointerId) seekTo(event.clientX, grabbed.off);
  });
  // Every way a hold can end, the ones no hand decides on among them, ends in the capture being lost.
  view.addEventListener("lostpointercapture", (event) => {
    if (grabbed?.pointer !== event.pointerId) return;
    grabbed = null;
    root.classList.remove("scrubbing");
    on.release();
  });

  // -------------------------------------------------------------------------
  // The room
  // -------------------------------------------------------------------------

  const measure = (): void => {
    height = scroll.clientHeight;
    view.style.height = `${height}px`;
    width = view.clientWidth;
    place();
    // At once: a canvas that has another size than its box is stretched until it is drawn again.
    draw();
  };
  const watch = new ResizeObserver(measure);
  watch.observe(scroll);
  watch.observe(view);
  scroll.addEventListener("scroll", redraw, { passive: true });
  // The words on the canvas were drawn in another face if the page's own came later.
  document.fonts.addEventListener("loadingdone", redraw);
  for (const font of [face(500, 11), face(600, 12), MONO]) void document.fonts.load(font);

  return {
    root,
    playhead,
    setTimeline(next, file) {
      tl = next;
      rows = layerRows(next, file);
      labels = rows.map(name);
      names.replaceChildren(...labels);
      const line = (text: string, kind: string): HTMLElement => el("p", { class: `head head-${kind}`, "data-vs": kind }, text);
      heads.replaceChildren(line("Seconds", "ruler"), ...(next.tempo ? [line("Bars", "bars")] : []), ...(Object.keys(next.marks).length > 0 ? [line("Marks", "marks")] : []), line("Scenes", "scenes"));
      playhead.setAttribute("aria-valuemax", String(Math.max(0, next.duration - 1)));
      frame = Math.min(frame, Math.max(0, next.duration - 1));
      light();
      measure();
    },
    setSegments(next, changed) {
      segments = next;
      say(cached, next.length === 0 ? "" : `${next.filter((segment) => segment.cached).length} of ${next.length}`);
      redraw();
      if (!changed || !tl) return;
      // What this save changed is lit for a moment.
      const { duration } = tl;
      washes.replaceChildren(...changed.slice(0, 200).map(([from, to]) => {
        const wash = el("i");
        wash.style.left = `${(from / duration) * 100}%`;
        wash.style.width = `${((to - from) / duration) * 100}%`;
        wash.addEventListener("animationend", () => wash.remove());
        return wash;
      }));
    },
    setFrame(next, settled) {
      const before = frame;
      frame = next;
      place();
      if (!tl) return;
      if (before !== next) light();
      if (sceneAt(tl, before) !== sceneAt(tl, next)) redraw();
      if (!settled) return;
      playhead.setAttribute("aria-valuenow", String(next));
      playhead.setAttribute("aria-valuetext", [timecode(next, tl.fps), `frame ${next}`, sceneAt(tl, next)?.name].filter(Boolean).join(", "));
    },
  };
}
