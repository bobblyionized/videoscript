/**
 * The storyboard: the same panels, numbers and arrows as on the sheets of
 * `vs board`, on the same paper. A scene is a group: its name and its time
 * over its panels, and what it is meant to be under them, once, because all of
 * its panels share it. Pressing a panel opens the timeline at its frame.
 */
import { PANELS_PER_SHEET } from "@videoscript/engine";
import { clipArrow, placeIds, type DrawnArrow } from "@videoscript/engine/board-sheet";
import { boardPanels, type Panel, type Timeline } from "@videoscript/lang";
import { el, say, svg } from "./dom.js";
import { icon } from "./icons.js";

export interface BoardView {
  root: HTMLElement;
  /** Another piece. The panels are drawn when they are looked at. */
  setTimeline(tl: Timeline | null): void;
  /** Whether the board is being looked at. */
  show(visible: boolean): void;
}

/** Between two panels, and from the paper's edge. styles.css has the same. */
const GAP = 20;
const EDGE = 28;
/** The most a panel's height may take of what is seen of the board, and the widest and narrowest a panel is meant to be. */
const HIGH = 0.5;
const WIDEST = 320;
const NARROWEST = 150;
/** The largest group: a scene has three panels at most, and they stand side by side. */
const FEWEST_COLUMNS = 3;

const HEAD_LENGTH = 12;
const HEAD_WIDTH = 10;
/** The width of a character of an ID, in 11 px JetBrains Mono, and what its plate adds. */
const CHARACTER = 6.62;
const PLATE = 8;
/** An ID longer than this part of the picture is cut. */
const ID_SHARE = 0.6;

/** A panel on the page. It is kept from one version of the piece to the next, so that its old picture stands until the new one is there. */
interface Card {
  root: HTMLButtonElement;
  picture: HTMLCanvasElement;
  arrows: SVGSVGElement;
  strip: HTMLElement;
  panel: Panel;
}

export function createBoard(on: { draw(panels: Panel[]): Promise<ImageBitmap[]>; open(panel: Panel, byKeyboard: boolean): void }): BoardView {
  const fault = el("p", { class: "board-fault", role: "alert", hidden: true });
  const sheet = el("div", { class: "sheet" });
  const root = el("section", { class: "board", "data-vs": "board", "aria-label": "Storyboard" }, fault, sheet);

  let tl: Timeline | null = null;
  let panels: Panel[] = [];
  let cards = new Map<string, Card>();
  let visible = false;
  /** Whether the panels on the page are those of `tl`. */
  let laid = false;
  /** Whether the pictures on the page are those of `tl`, at the size they are shown. */
  let current = false;
  /** Counts the times the board was drawn, so that one that was overtaken stops. */
  let run = 0;
  /** The width of a panel on the page, and the one the pictures were drawn for. */
  let panelWidth = 0;
  let drawnWidth = 0;
  /** The size of the board that the panels are laid out for. */
  let drawnFor = "";

  const keyOf = (panel: Panel): string => `${panel.scene}\n${panel.label}`;

  function card(panel: Panel, about: string): Card {
    const key = keyOf(panel);
    let made = cards.get(key);
    if (!made) {
      const picture = el("canvas", { width: 1, height: 1 });
      const arrows = svg("svg", { class: "arrows", "aria-hidden": "true" });
      const strip = el("span", { class: "strip" });
      const button = el("button", { type: "button", class: "panel", "data-vs": "panel" }, strip, el("span", { class: "shot" }, picture, arrows));
      made = { root: button, picture, arrows, strip, panel };
      const mine = made;
      // A press of the keyboard has no place on the page: `detail` counts the clicks of a hand.
      button.addEventListener("click", (event) => on.open(mine.panel, event.detail === 0));
    }
    made.panel = panel;
    const at = tl ? `${(panel.frame / tl.fps).toFixed(2)}s` : "";
    made.strip.replaceChildren(
      el("span", { class: "tab" }, String(panel.index + 1)), el("span", { class: "moment" }, panel.label), el("span", { class: "at" }, at),
      ...(panel.cameraMove ? [cameraMark()] : []));
    made.root.dataset.frame = String(panel.frame);
    made.root.setAttribute("aria-label", `Panel ${panel.index + 1}, scene ${panel.scene}, ${panel.label}, ${at}. Open it in the timeline`);
    made.root.setAttribute("aria-describedby", about);
    return made;
  }

  function cameraMark(): HTMLElement {
    const mark = el("span", { class: "camera", "data-camera": true, title: "The camera moves in this scene" }, icon("camera", 14), el("span", {}, "camera"));
    return mark;
  }

  /** Lays the panels out, each scene a group, with the pictures there are. */
  function lay(): void {
    const held = document.activeElement;
    const kept = new Map<string, Card>();
    const groups: HTMLElement[] = [];
    for (let i = 0; i < panels.length; ) {
      const first = panels[i]!;
      const mine: Panel[] = [];
      while (i < panels.length && panels[i]!.scene === first.scene) mine.push(panels[i++]!);
      const about = `about-${groups.length}`;
      const shots = mine.map((panel) => {
        const one = card(panel, about);
        kept.set(keyOf(panel), one);
        return one.root;
      });
      const { title, time, intent, notes, texts } = first.caption;
      const words = texts.map((text) => text.replace(/\s+/g, " ").trim()).filter((text) => text !== "");
      const group = el("section", { class: "scene" },
        el("header", {}, el("h2", { title }, title), el("span", { class: "time" }, time)),
        el("div", { class: "shots" }, ...shots),
        el("div", { class: "about", id: about },
          intent === null ? null : el("p", { class: "intent" }, intent),
          ...notes.map((note) => el("p", { class: "note" }, note)),
          words.length === 0 ? null : el("p", { class: "words" }, `On screen: ${words.map((text) => `"${text}"`).join(", ")}`),
          el("p", { class: "moving", hidden: true })));
      group.style.setProperty("--shots", String(mine.length));
      groups.push(group);
    }
    cards = kept;
    sheet.replaceChildren(...groups);
    drawnFor = "";
    size();
    // Moving an element takes the focus from it.
    if (held instanceof HTMLElement && held.isConnected && root.contains(held)) held.focus({ preventScroll: true });
  }

  /** How many columns there are, and with it how large a panel is. The arrows are drawn for that size. */
  function size(): void {
    if (!tl || !visible || root.clientWidth === 0) return;
    const room = `${root.clientWidth} ${root.clientHeight}`;
    if (room === drawnFor) return;
    drawnFor = room;
    const wide = root.clientWidth - 2 * EDGE;
    const wanted = Math.min(WIDEST, Math.max(NARROWEST, (HIGH * root.clientHeight * tl.width) / tl.height));
    const columns = Math.max(FEWEST_COLUMNS, Math.round((wide + GAP) / (wanted + GAP)));
    panelWidth = (wide - (columns - 1) * GAP) / columns;
    spread(columns);
    sheet.style.setProperty("--columns", String(columns));
    sheet.style.setProperty("--shape", `${tl.width} / ${tl.height}`);
    for (const one of cards.values()) drawArrows(one);
    // A picture is drawn for the size it is shown at. One that is shown much larger is drawn anew.
    if (current && panelWidth > drawnWidth * 1.3) current = false;
  }

  /** A scene that has a row to itself with room to spare has its words beside its panels. In a row that is shared they are under them, all alike. */
  function spread(columns: number): void {
    const groups = [...sheet.children] as HTMLElement[];
    const shots = groups.map((group) => group.querySelectorAll(".panel").length);
    for (let i = 0; i < groups.length; ) {
      let used = 0;
      const from = i;
      while (i < groups.length && (i === from || used + shots[i]! <= columns)) used += shots[i++]!;
      for (let g = from; g < i; g++) groups[g]!.classList.toggle("alone", i - from === 1 && used < columns);
    }
  }

  function drawArrows({ panel, arrows, root: button }: Card): void {
    if (!tl) return;
    const [w, h] = [panelWidth, (panelWidth * tl.height) / tl.width];
    const [sx, sy] = [w / tl.width, h / tl.height];
    const clipped = panel.arrows.map(({ id, from, to }) => clipArrow(id, [from[0] * sx, from[1] * sy], [to[0] * sx, to[1] * sy], w, h));
    const drawn = clipped.filter((arrow) => arrow !== null);
    const longest = Math.max(3, Math.floor((w * ID_SHARE - PLATE) / CHARACTER));
    const ids = drawn.map(({ id }) => (id.length > longest ? `${id.slice(0, longest - 1)}…` : id));
    const plates = placeIds(drawn, ids.map((id) => id.length * CHARACTER + PLATE), w, h);
    arrows.setAttribute("viewBox", `0 0 ${w} ${h}`);
    arrows.replaceChildren(
      ...drawn.map((arrow) => svg("path", { class: "under", d: `M${arrow.from.join(" ")}L${arrow.to.join(" ")}` })),
      ...drawn.map((arrow) => arrowMark(arrow)),
      ...drawn.flatMap((_, i) => {
        const plate = plates[i];
        if (!plate) return [];
        const text = svg("text", { x: plate.x + plate.w / 2, y: plate.y + plate.h / 2 + 4 }, ids[i]!);
        return [svg("rect", { x: plate.x, y: plate.y, width: plate.w, height: plate.h }), text];
      }));
    // An arrow with no room for its name on the picture, or that never comes into it, is named under the scene.
    const unnamed = [...drawn.filter((_, i) => !plates[i]).map(({ id }) => id), ...panel.arrows.filter((_, i) => clipped[i] === null).map(({ id }) => id)];
    const moving = button.closest(".scene")?.querySelector<HTMLElement>(".moving");
    if (moving && panel.arrows.length > 0) {
      moving.hidden = unnamed.length === 0;
      say(moving, unnamed.length === 0 ? "" : `Also moving: ${unnamed.join(", ")}`);
    }
  }

  function arrowMark({ id, from, to, starts }: DrawnArrow): SVGGElement {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(dx, dy);
    const [ux, uy] = [dx / length, dy / length];
    const [bx, by] = [to[0] - ux * HEAD_LENGTH, to[1] - uy * HEAD_LENGTH];
    const half = HEAD_WIDTH / 2;
    return svg("g", { "data-arrow": id },
      svg("path", { class: "shaft", d: `M${from.join(" ")}L${bx + ux} ${by + uy}` }),
      svg("path", { class: "head", d: `M${to.join(" ")}L${bx - uy * half} ${by + ux * half}L${bx + uy * half} ${by - ux * half}z` }),
      starts ? svg("circle", { cx: from[0], cy: from[1], r: 3.5 }) : null);
  }

  /** Has the pictures drawn, a sheet's worth at a time: those of a long piece do not all fit in memory at once. */
  async function draw(): Promise<void> {
    if (!visible || current || !tl || panels.length === 0) return;
    const mine = ++run;
    current = true;
    drawnWidth = panelWidth;
    const wide = Math.max(1, Math.round(panelWidth * (window.devicePixelRatio || 1)));
    const high = Math.max(1, Math.round((wide * tl.height) / tl.width));
    try {
      for (let i = 0; i < panels.length; i += PANELS_PER_SHEET) {
        const some = panels.slice(i, i + PANELS_PER_SHEET);
        const bitmaps = await on.draw(some);
        // Made smaller by the browser's best filter: a canvas's own would leave the thin lines soft.
        const fitted = await Promise.all(bitmaps.map(async (bitmap) => {
          try {
            return await createImageBitmap(bitmap, { resizeWidth: wide, resizeHeight: high, resizeQuality: "high" });
          } finally {
            bitmap.close();
          }
        }));
        fitted.forEach((bitmap, n) => {
          const picture = mine === run ? cards.get(keyOf(some[n]!))?.picture : undefined;
          if (picture) {
            [picture.width, picture.height] = [wide, high];
            picture.getContext("2d")!.drawImage(bitmap, 0, 0);
          }
          bitmap.close();
        });
        if (mine !== run) return;
      }
      fault.hidden = true;
      say(fault, "");
    } catch (err) {
      // Overtaken: by a save, or by a newer board. Whoever overtook it draws.
      if (mine !== run || (err instanceof Error && err.name === "AbortError")) return;
      // The next occasion is another try.
      current = false;
      say(fault, `The panels could not be drawn: ${err instanceof Error ? err.message : String(err)}`);
      fault.hidden = false;
    }
  }

  let settling = 0;
  new ResizeObserver(() => {
    size();
    // While a window is being pulled larger, the pictures wait for it to be done.
    clearTimeout(settling);
    settling = window.setTimeout(() => void draw(), 200);
  }).observe(root);

  /** Nothing is worked out for a board that nobody looks at: a save must not hold up the piece that is playing. */
  function refresh(): void {
    if (!visible || laid) return;
    laid = true;
    panels = tl ? boardPanels(tl) : [];
    lay();
    void draw();
  }

  return {
    root,
    setTimeline(next) {
      tl = next;
      laid = current = false;
      run++;
      refresh();
    },
    show(next) {
      if (visible === next) return;
      visible = next;
      refresh();
      // It may have been laid out before, in a window of another size, or have failed to be drawn.
      size();
      void draw();
    },
  };
}
