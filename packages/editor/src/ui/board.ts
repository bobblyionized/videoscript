/**
 * The storyboard: the same panels, numbers, arrows and words as on the sheets
 * of `vs board`, on the same paper. A scene is a group: its name and its time
 * over its panels, and what it is meant to be under them, once, because all of
 * its panels share it. What moves from a panel to the next is on that panel and
 * under it, and how a scene goes over into the next is before the first panel
 * of that one and under it. Pressing a panel opens the timeline at its frame.
 */
import { PANELS_PER_SHEET } from "@videoscript/engine";
import { motionOf, type DrawnArrow, type DrawnTurn } from "@videoscript/engine/board-sheet";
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
/** Most scenes have three panels, and those stand side by side. A longer scene goes on in a second row. */
const FEWEST_COLUMNS = 3;

const HEAD_LENGTH = 12;
const HEAD_WIDTH = 10;
/** The width of a character of a name, in 11 px JetBrains Mono. */
const CHARACTER = 6.62;

/** A panel on the page. It is kept from one version of the piece to the next, so that its old picture stands until the new one is there. */
interface Card {
  root: HTMLButtonElement;
  picture: HTMLCanvasElement;
  arrows: SVGSVGElement;
  strip: HTMLElement;
  /** The arrow that comes from the scene before, in the space between the pictures. */
  coming: SVGSVGElement;
  /** What is said under the picture: the notes of that moment, how its scene comes in, what the camera does, and what moves besides what has an arrow. */
  said: HTMLElement;
  comes: HTMLElement;
  camera: HTMLElement;
  moving: HTMLElement;
  panel: Panel;
}

export function createBoard(on: { draw(panels: Panel[]): Promise<ImageBitmap[]>; open(panel: Panel, byKeyboard: boolean): void }): BoardView {
  const fault = el("p", { class: "board-fault", role: "alert", hidden: true });
  // The same line as at the top of a sheet of `vs board`.
  const legend = el("p", { class: "legend" }, "Red: what moves from a panel until the next one");
  const sheet = el("div", { class: "sheet" });
  const root = el("section", { class: "board", "data-vs": "board", "aria-label": "Storyboard" }, fault, legend, sheet);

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

  /** What each panel is called from one version of the piece to the next: its scene, and which start, pose or end of it this is. */
  let keys = new Map<Panel, string>();
  function nameThem(all: Panel[]): void {
    const seen = new Map<string, number>();
    keys = new Map(all.map((panel) => {
      const kind = `${panel.scene}\n${panel.label}`;
      const count = seen.get(kind) ?? 0;
      seen.set(kind, count + 1);
      return [panel, `${kind}\n${count}`];
    }));
  }

  function card(panel: Panel, about: string): Card {
    const key = keys.get(panel)!;
    let made = cards.get(key);
    if (!made) {
      const picture = el("canvas", { width: 1, height: 1 });
      const arrows = svg("svg", { class: "arrows", "aria-hidden": "true" });
      const strip = el("span", { class: "strip" });
      const coming = svg("svg", { class: "coming", viewBox: "0 0 14 10", "aria-hidden": "true", "data-coming": true }, svg("path", { d: "M0 3.7h4V0l10 5-10 5V6.3H0z" }));
      const said = el("span", { class: "said", "data-said": true });
      const comes = el("span", { class: "camera", "data-comes": true });
      const camera = el("span", { class: "camera", "data-camera": true });
      const moving = el("span", { class: "moving", "data-moving": true });
      const button = el("button", { type: "button", class: "panel", "data-vs": "panel" }, strip, el("span", { class: "shot" }, picture, arrows, coming), said, comes, camera, moving);
      made = { root: button, picture, arrows, strip, coming, said, comes, camera, moving, panel };
      const mine = made;
      // A press of the keyboard has no place on the page: `detail` counts the clicks of a hand.
      button.addEventListener("click", (event) => on.open(mine.panel, event.detail === 0));
    }
    made.panel = panel;
    made.strip.replaceChildren(
      el("span", { class: "tab" }, String(panel.index + 1)), el("span", { class: "moment" }, panel.label),
      el("span", { class: "at" }, panel.time), el("span", { class: "at" }, `${panel.frame}f`));
    const notes = panel.notes ?? [];
    made.said.replaceChildren(...notes.map((note) => el("span", {}, note)));
    made.said.hidden = notes.length === 0;
    const comes = panel.transition === null ? "" : `transition ${panel.transition.name} ${panel.transition.time}`;
    made.comes.replaceChildren(...(comes === "" ? [] : [icon("transition", 14), el("span", {}, comes)]));
    made.comes.hidden = comes === "";
    made.coming.toggleAttribute("hidden", comes === "");
    const camera = panel.camera.join(", ");
    made.camera.replaceChildren(...(camera === "" ? [] : [icon("camera", 14), el("span", {}, camera)]));
    made.camera.hidden = camera === "";
    made.root.dataset.frame = String(panel.frame);
    made.root.setAttribute("aria-label", `Panel ${panel.index + 1}, scene ${panel.scene}, ${panel.label}, ${panel.time}.${notes.map((note) => ` ${note}${/[.!?]$/.test(note) ? "" : "."}`).join("")}${comes === "" ? "" : ` It comes in by ${comes}.`}${camera === "" ? "" : ` The camera ${panel.camera.join(" and ")}.`} Open it in the timeline`);
    made.root.setAttribute("aria-describedby", about);
    return made;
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
        kept.set(keys.get(panel)!, one);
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
          words.length === 0 ? null : el("p", { class: "words" }, `On screen: ${words.map((text) => `"${text}"`).join(", ")}`)));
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

  /**
   * A scene is as wide as its panels, or as the board when it has more of them than fit beside each other. One that has
   * a row to itself with room to spare has its words beside its panels. In a row that is shared they are under them, all
   * alike. A scene of more than one row has them over its panels: under them they would be a long way down.
   */
  function spread(columns: number): void {
    const groups = [...sheet.children] as HTMLElement[];
    const shots = groups.map((group) => Math.min(columns, group.querySelectorAll(".panel").length));
    groups.forEach((group, g) => {
      group.style.setProperty("--shots", String(shots[g]));
      group.classList.toggle("long", group.querySelectorAll(".panel").length > columns);
    });
    for (let i = 0; i < groups.length; ) {
      let used = 0;
      const from = i;
      while (i < groups.length && (i === from || used + shots[i]! <= columns)) used += shots[i++]!;
      for (let g = from; g < i; g++) groups[g]!.classList.toggle("alone", i - from === 1 && used < columns);
    }
  }

  function drawArrows({ panel, arrows, moving }: Card): void {
    if (!tl) return;
    const [w, h] = [panelWidth, (panelWidth * tl.height) / tl.width];
    const motion = motionOf(panel, tl, w, h, (text) => [...text].length * CHARACTER);
    const straight = motion.arrows.map(({ arrow }) => arrowMark(arrow));
    const round = motion.turns.map(({ turn }, i) => turnMark(turn, panel.turns[i]!.degrees));
    arrows.setAttribute("viewBox", `0 0 ${w} ${h}`);
    arrows.replaceChildren(
      ...motion.arrows.map(({ arrow }) => svg("path", { class: "under", d: `M${arrow.from.join(" ")}L${arrow.to.join(" ")}` })),
      ...motion.turns.map(({ turn }) => svg("path", { class: "under", d: arcOf(turn) })),
      ...straight, ...round,
      ...[...motion.arrows, ...motion.turns].flatMap(({ label, plate }) => (plate === null ? [] : [
        svg("rect", { x: plate.x, y: plate.y, width: plate.w, height: plate.h }),
        svg("text", { x: plate.x + plate.w / 2, y: plate.y + plate.h / 2 + 4 }, label),
      ])));
    say(moving, motion.also ?? "");
    moving.hidden = motion.also === null;
  }

  const triangle = (tip: readonly number[], a: readonly number[], b: readonly number[]): SVGPathElement => svg("path", { class: "head", d: `M${tip.join(" ")}L${a.join(" ")}L${b.join(" ")}z` });

  function arrowMark({ name, from, to, starts }: DrawnArrow): SVGGElement {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(dx, dy);
    const [ux, uy] = [dx / length, dy / length];
    const [bx, by] = [to[0] - ux * HEAD_LENGTH, to[1] - uy * HEAD_LENGTH];
    const half = HEAD_WIDTH / 2;
    return svg("g", { "data-arrow": name ?? "" },
      svg("path", { class: "shaft", d: `M${from.join(" ")}L${bx + ux} ${by + uy}` }),
      triangle(to, [bx - uy * half, by + ux * half], [bx + uy * half, by - ux * half]),
      starts ? svg("circle", { cx: from[0], cy: from[1], r: 3.5 }) : null);
  }

  /** The line of a turn, up to its head. */
  function arcOf({ from, neck, radius, start, end, clockwise }: DrawnTurn): string {
    return `M${from.join(" ")}A${radius} ${radius} 0 ${Math.abs(end - start) > Math.PI ? 1 : 0} ${clockwise ? 1 : 0} ${neck.join(" ")}`;
  }
  const turnMark = (turn: DrawnTurn, degrees: number): SVGGElement =>
    svg("g", { "data-turn": String(degrees) }, svg("path", { class: "shaft", d: arcOf(turn) }), triangle(turn.tip, ...turn.base));

  /** Has the pictures drawn, a sheet's worth at a time: those of a long piece do not all fit in memory at once. */
  async function draw(): Promise<void> {
    if (!visible || current || !tl || panels.length === 0) return;
    const mine = ++run;
    const named = keys;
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
          const picture = mine === run ? cards.get(named.get(some[n]!)!)?.picture : undefined;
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
    nameThem(panels);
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
