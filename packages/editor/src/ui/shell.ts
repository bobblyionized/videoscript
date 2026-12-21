/** The page: the bar at the top, the view under it, and what stands there when there is nothing to view. */
import type { Link } from "../api.js";
import { counts, hasPicture, seconds, type Project } from "../state.js";
import { el, say } from "./dom.js";
import { icon } from "./icons.js";

export type View = "board" | "timeline";

export interface ShellParts {
  canvas: HTMLCanvasElement;
  transport: HTMLElement;
  timeline: HTMLElement;
  board: HTMLElement;
  side: HTMLElement;
  exportButton: HTMLElement;
}

export interface Shell {
  root: HTMLElement;
  /** What the bar says of the project, and which view is on. `shown` is null while there is nothing to view. */
  update(now: { project: Project | null; link: Link; view: View; shown: View | null }): void;
  /** Lights the status for a moment: something new has come in. */
  ping(): void;
}

export function createShell(parts: ShellParts, on: { view(view: View): void }): Shell {
  const name = el("h1");
  const facts = el("p", { class: "facts" });
  const tab = (view: View, label: string, key: string): HTMLButtonElement => {
    const button = el("button", { type: "button", class: "view-tab", "data-vs": `tab-${view}`, title: `${label} (${key})` }, icon(view), label);
    button.addEventListener("click", () => on.view(view));
    return button;
  };
  const tabs = { board: tab("board", "Storyboard", "B"), timeline: tab("timeline", "Timeline", "T") };
  const words = el("span", { class: "revision" });
  const verdict = el("span", { class: "tally" });
  const status = el("p", { class: "status", "data-vs": "status", role: "status" }, icon("dot"), words, " ", verdict);
  const top = el("header", { class: "top", "data-vs": "top" },
    el("div", { class: "piece" }, name, facts),
    el("nav", { class: "views", "aria-label": "View" }, tabs.board, tabs.timeline),
    el("div", { class: "right" }, status, parts.exportButton));

  const stage = el("div", { class: "stage", "data-vs": "stage" }, parts.canvas);
  const timeline = el("div", { class: "timeline-view" }, stage, parts.transport, parts.timeline);
  const emptyTitle = el("h2");
  const emptyWords = el("p");
  const sample = el("pre", {}, 'scene opening for 2s intent "what it is for":\n  text "Hello"');
  const empty = el("section", { class: "empty", "data-vs": "empty", hidden: true }, emptyTitle, emptyWords, sample);
  const root = el("div", { class: "desk" }, top, el("main", {}, timeline, parts.board, empty), parts.side);

  return {
    root,
    update({ project, link, view, shown }) {
      const tl = project?.timeline ?? null;
      say(name, tl?.name || project?.file || "Videoscript");
      name.title = name.textContent;
      const said = project === null ? [] : [project.file, ...(tl ? [`${tl.width}x${tl.height}`, `${Number(tl.fps.toFixed(3))} fps`, ...(tl.duration > 0 ? [seconds(tl.duration, tl.fps)] : [])] : [])];
      if (facts.dataset.said !== said.join("\n")) {
        facts.dataset.said = said.join("\n");
        facts.replaceChildren(...said.map((fact) => el("span", { title: fact }, fact)));
      }

      const { errors, warnings, words: problems } = counts(project?.diagnostics ?? []);
      const mood = link === "lost" ? "lost" : project === null ? "waiting" : errors > 0 ? "error" : warnings > 0 ? "warning" : "ok";
      status.dataset.mood = mood;
      say(words, mood === "lost" ? "Disconnected" : mood === "waiting" ? "Connecting" : `Revision ${project!.revision}`);
      say(verdict, mood === "lost" || mood === "waiting" ? "" : problems);
      document.title = [mood === "lost" ? "Disconnected" : errors > 0 ? problems : "", tl?.name || project?.file || "", "Videoscript"].filter((part) => part !== "").join(" - ");

      for (const each of ["board", "timeline"] as const) tabs[each].setAttribute("aria-pressed", String(view === each));
      timeline.hidden = shown !== "timeline";
      parts.board.hidden = shown !== "board";
      empty.hidden = project === null || hasPicture(project);
      if (!empty.hidden) {
        say(emptyTitle, tl ? "No scenes yet" : "Nothing to show yet");
        say(emptyWords, tl ? `${project!.file} compiles, but nothing happens in it. Save it with a first scene, and the storyboard starts here:`
          : `${project!.file} has not compiled since it was opened. What is wrong with it is listed on the right. The picture comes with the first save that compiles.`);
        sample.hidden = tl === null;
      }
    },
    ping() {
      // Taken off and put on again, with the page's layout in between, the animation starts anew.
      status.classList.remove("fresh");
      void status.offsetWidth;
      status.classList.add("fresh");
    },
  };
}
